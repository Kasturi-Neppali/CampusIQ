import Anthropic from '@anthropic-ai/sdk';
import { HttpError } from '../middleware/error.js';

// The zero-arg client reads ANTHROPIC_API_KEY or an `ant auth login` profile.
const client = new Anthropic();
const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';

// If Claude's safety classifiers decline a request, the API retries it on
// Anthropic's recommended fallback model inside the same call. Only some models
// support this (Haiku does not), so it is sent only to those.
const FALLBACK_MODELS = ['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'];
const FALLBACK = FALLBACK_MODELS.includes(MODEL) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {};

export const BASE_SYSTEM = `You are SmartCampus AI, the assistant built into a college campus management platform used by administrators, faculty and students.
Be accurate, encouraging and practical. Use the campus data you are given; never invent marks, dates, attendance or people.
If the data does not contain the answer, say so and suggest where in the app to look.
Format answers in concise Markdown (short paragraphs, bullet lists, bold for key figures).`;

function toHttpError(err) {
  if (err instanceof HttpError) return err;
  if (err instanceof Anthropic.AuthenticationError || /credentials|api key|apiKey|authToken/i.test(err.message || '')) {
    return new HttpError(503, 'AI is not configured on the server. Run `ant auth login` or set ANTHROPIC_API_KEY in server/.env, then restart.');
  }
  if (err instanceof Anthropic.RateLimitError) return new HttpError(429, 'The AI service is busy. Please try again in a moment.');
  if (err instanceof Anthropic.APIError) return new HttpError(502, `AI service error: ${err.message}`);
  return new HttpError(500, err.message || 'AI request failed');
}

function textOf(message) {
  if (message.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined this request. Try rephrasing it.');
  return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

/** One-shot text generation. */
export async function generateText({ system = BASE_SYSTEM, prompt, effort = 'medium', maxTokens = 16000 }) {
  try {
    const message = await client.beta.messages.create({
      model: MODEL, max_tokens: maxTokens, ...FALLBACK,
      output_config: { effort },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    return textOf(message);
  } catch (err) {
    throw toHttpError(err);
  }
}

/** Generation constrained to a JSON schema; returns the parsed object. */
export async function generateJSON({ system = BASE_SYSTEM, prompt, schema, effort = 'medium', maxTokens = 16000 }) {
  try {
    const message = await client.beta.messages.create({
      model: MODEL, max_tokens: maxTokens, ...FALLBACK,
      output_config: { effort, format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    if (message.stop_reason === 'max_tokens') throw new HttpError(502, 'AI response was cut off. Try a smaller request.');
    return JSON.parse(textOf(message));
  } catch (err) {
    throw toHttpError(err);
  }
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
  try {
    const stream = client.beta.messages.stream({
      model: MODEL, max_tokens: 64000, ...FALLBACK,
      output_config: { effort },
      system,
      messages,
    });
    res.on('close', () => stream.abort());
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ text: event.delta.text });
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') send({ error: 'The AI declined this request. Try rephrasing it.' });
    else send({ done: true });
  } catch (err) {
    if (!res.writableEnded && err.name !== 'APIUserAbortError') send({ error: toHttpError(err).message });
  } finally {
    res.end();
  }
}
