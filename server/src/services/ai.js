import { HttpError } from '../middleware/error.js';

/*
 * AI provider, chosen in server/.env with AI_PROVIDER:
 *
 *   gemini     Google Gemini, free tier (key from https://aistudio.google.com/apikey)   ← default
 *   groq       Groq, free tier (key from https://console.groq.com/keys)
 *   ollama     A model running locally with Ollama (no key, needs a strong PC)
 *   openai     Any other OpenAI-compatible API (set AI_BASE_URL)
 *   anthropic  Claude (paid; key from https://platform.claude.com)
 *
 * AI_API_KEY holds the key and AI_MODEL overrides the default model.
 * Run `npm run ai:models` in server/ to list the models your key can use.
 */
const PRESETS = {
  gemini: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-flash-latest', keyUrl: 'https://aistudio.google.com/apikey' },
  groq: { baseURL: 'https://api.groq.com/openai/v1', model: 'llama-3.1-8b-instant', keyUrl: 'https://console.groq.com/keys' },
  ollama: { baseURL: 'http://localhost:11434/v1', model: 'llama3.2', keyless: true },
  openai: { baseURL: process.env.AI_BASE_URL, model: undefined },
  anthropic: { model: 'claude-haiku-5-5', keyUrl: 'https://platform.claude.com' },
};

export const PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const preset = PRESETS[PROVIDER];
if (!preset) console.warn(`Unknown AI_PROVIDER "${PROVIDER}". Use one of: ${Object.keys(PRESETS).join(', ')}`);
export const MODEL = process.env.AI_MODEL || preset?.model;
const BASE_URL = (process.env.AI_BASE_URL || preset?.baseURL || '').replace(/\/+$/, '');
const API_KEY = process.env.AI_API_KEY || (PROVIDER === 'anthropic' ? process.env.ANTHROPIC_API_KEY : '') || '';

export const BASE_SYSTEM = `You are SmartCampus AI, the assistant built into a college campus management platform used by administrators, faculty and students.
Be accurate, encouraging and practical. Use the campus data you are given; never invent marks, dates, attendance or people.
If the data does not contain the answer, say so and suggest where in the app to look.
Format answers in concise Markdown (short paragraphs, bullet lists, bold for key figures).`;

const notConfigured = () => new HttpError(503, preset?.keyUrl
  ? `AI is not configured. Get a key at ${preset.keyUrl}, put it in server/.env as AI_API_KEY=..., then restart the server.`
  : 'AI is not configured. Check AI_PROVIDER, AI_BASE_URL and AI_MODEL in server/.env, then restart the server.');

function checkConfig() {
  if (!preset || !MODEL) throw notConfigured();
  if (PROVIDER !== 'anthropic' && !BASE_URL) throw notConfigured();
  if (!preset.keyless && !API_KEY && PROVIDER !== 'anthropic') throw notConfigured();
}

// ---------------------------------------------------------------- OpenAI-compatible (Gemini, Groq, Ollama…)

async function apiError(resp) {
  let detail = '';
  try { const j = await resp.json(); detail = j?.error?.message || j?.[0]?.error?.message || JSON.stringify(j).slice(0, 300); } catch { /* not JSON */ }
  if (resp.status === 401 || resp.status === 403 || /api key/i.test(detail)) return new HttpError(503, `The AI key was rejected (${detail || resp.status}). Check AI_API_KEY in server/.env and restart.`);
  if (resp.status === 404) return new HttpError(503, `AI model "${MODEL}" was not found. Run \`npm run ai:models\` in server/ and set AI_MODEL in server/.env.`);
  if (resp.status === 429) return new HttpError(429, 'The free AI quota is used up for now. Wait a minute and try again.');
  return new HttpError(502, `AI service error (${resp.status}): ${detail || resp.statusText}`);
}

async function chatRequest(body, signal) {
  let resp;
  try {
    resp = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(API_KEY && { Authorization: `Bearer ${API_KEY}` }) },
      body: JSON.stringify({ model: MODEL, ...body }),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new HttpError(503, PROVIDER === 'ollama' ? 'Cannot reach Ollama. Is it running?' : `Cannot reach the AI service: ${e.message}`);
  }
  if (!resp.ok) throw await apiError(resp);
  return resp;
}

const toOpenAIMessages = (system, messages) => [{ role: 'system', content: system }, ...messages];

async function openaiText({ system, prompt, maxTokens, json }) {
  const resp = await chatRequest({
    messages: toOpenAIMessages(system, [{ role: 'user', content: prompt }]),
    max_tokens: maxTokens,
    ...(json && { response_format: { type: 'json_object' } }),
  });
  const data = await resp.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason === 'content_filter') throw new HttpError(422, 'The AI declined this request. Try rephrasing it.');
  if (choice?.finish_reason === 'length' && json) throw new HttpError(502, 'AI response was cut off. Try a smaller request.');
  return choice?.message?.content || '';
}

/** Yields text pieces from an OpenAI-style SSE stream. */
async function* openaiStream({ system, messages, signal }) {
  const resp = await chatRequest({ messages: toOpenAIMessages(system, messages), stream: true }, signal);
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') return;
      try {
        const text = JSON.parse(payload).choices?.[0]?.delta?.content;
        if (text) yield text;
      } catch { /* ignore keep-alive or partial lines */ }
    }
  }
}

// ---------------------------------------------------------------- Anthropic (Claude, paid)

let anthropicClient;
async function anthropic() {
  if (!anthropicClient) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    anthropicClient = new Anthropic(API_KEY ? { apiKey: API_KEY } : undefined);
  }
  return anthropicClient;
}
// Server-side refusal fallback exists only on some Claude models.
const FALLBACK_MODELS = ['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'];
const claudeExtras = () => (FALLBACK_MODELS.includes(MODEL) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {});

function claudeError(err) {
  if (err instanceof HttpError) return err;
  const status = err?.status;
  if (status === 401 || /credentials|api key|apiKey|authToken/i.test(err?.message || '')) return notConfigured();
  if (status === 429) return new HttpError(429, 'The AI service is busy. Please try again in a moment.');
  if (status) return new HttpError(502, `AI service error: ${err.message}`);
  return new HttpError(500, err?.message || 'AI request failed');
}

function claudeText(message) {
  if (message.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined this request. Try rephrasing it.');
  return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

// ---------------------------------------------------------------- Public API (used by routes/ai.js)

/** Pull a JSON object out of a model reply, tolerating ```json fences or surrounding prose. */
function parseJSON(text) {
  const cleaned = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
  }
  throw new HttpError(502, 'The AI returned an unreadable answer. Please try again.');
}

/** One-shot text generation. */
export async function generateText({ system = BASE_SYSTEM, prompt, effort = 'medium', maxTokens = 8000 }) {
  checkConfig();
  if (PROVIDER !== 'anthropic') return openaiText({ system, prompt, maxTokens });
  try {
    const c = await anthropic();
    return claudeText(await c.beta.messages.create({
      model: MODEL, max_tokens: maxTokens, ...claudeExtras(),
      output_config: { effort }, system, messages: [{ role: 'user', content: prompt }],
    }));
  } catch (err) { throw claudeError(err); }
}

/** Generation that must return an object matching `schema`; returns the parsed object. */
export async function generateJSON({ system = BASE_SYSTEM, prompt, schema, effort = 'medium', maxTokens = 8000 }) {
  checkConfig();
  if (PROVIDER !== 'anthropic') {
    const jsonSystem = `${system}\n\nReply with a single JSON object only (no Markdown, no code fences) that matches this JSON Schema exactly:\n${JSON.stringify(schema)}`;
    return parseJSON(await openaiText({ system: jsonSystem, prompt, maxTokens, json: true }));
  }
  try {
    const c = await anthropic();
    const message = await c.beta.messages.create({
      model: MODEL, max_tokens: maxTokens, ...claudeExtras(),
      output_config: { effort, format: { type: 'json_schema', schema } }, system, messages: [{ role: 'user', content: prompt }],
    });
    if (message.stop_reason === 'max_tokens') throw new HttpError(502, 'AI response was cut off. Try a smaller request.');
    return JSON.parse(claudeText(message));
  } catch (err) { throw claudeError(err); }
}

/**
 * Streams a chat reply to an Express response as Server-Sent Events:
 *   data: {"text": "..."}   (repeated)
 *   data: {"done": true}    or   data: {"error": "..."}
 */
export async function streamChat(res, { system, messages, effort = 'low' }) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const abort = new AbortController();
  res.on('close', () => abort.abort());
  try {
    checkConfig();
    if (PROVIDER !== 'anthropic') {
      for await (const text of openaiStream({ system, messages, signal: abort.signal })) send({ text });
      send({ done: true });
    } else {
      const c = await anthropic();
      const stream = c.beta.messages.stream({ model: MODEL, max_tokens: 16000, ...claudeExtras(), output_config: { effort }, system, messages });
      abort.signal.addEventListener('abort', () => stream.abort());
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ text: event.delta.text });
      }
      const final = await stream.finalMessage();
      send(final.stop_reason === 'refusal' ? { error: 'The AI declined this request. Try rephrasing it.' } : { done: true });
    }
  } catch (err) {
    const aborted = err?.name === 'AbortError' || err?.name === 'APIUserAbortError';
    if (!res.writableEnded && !aborted) send({ error: (PROVIDER === 'anthropic' ? claudeError(err) : err instanceof HttpError ? err : new HttpError(500, err.message)).message });
  } finally {
    res.end();
  }
}
