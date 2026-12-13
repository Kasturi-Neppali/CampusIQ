// Lists the models your AI key can use:  npm run ai:models
import { PROVIDER, MODEL } from './services/ai.js';

const bases = { gemini: 'https://generativelanguage.googleapis.com/v1beta/openai', groq: 'https://api.groq.com/openai/v1', ollama: 'http://localhost:11434/v1' };
const base = (process.env.AI_BASE_URL || bases[PROVIDER] || '').replace(/\/+$/, '');
const key = process.env.AI_API_KEY || '';
console.log(`Provider: ${PROVIDER}   Current AI_MODEL: ${MODEL}`);
if (PROVIDER === 'anthropic') { console.log('For Claude models see https://platform.claude.com/docs/en/about-claude/models'); process.exit(0); }
if (!base) { console.error('Set AI_BASE_URL in server/.env'); process.exit(1); }
if (!key && PROVIDER !== 'ollama') { console.error('Put your key in server/.env as AI_API_KEY=... first.'); process.exit(1); }
const resp = await fetch(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
if (!resp.ok) {
  console.error(`Request failed (${resp.status}): ${(await resp.text()).slice(0, 300)}`);
  if (resp.status === 400 || resp.status === 401 || resp.status === 403) console.error(`\nThe key was rejected. A Gemini key is 39 characters and starts with AIza; yours is ${key.length}.`);
  process.exitCode = 1;
} else {
const ids = ((await resp.json()).data || []).map((m) => m.id.replace(/^models\//, '')).sort();
console.log(`\n${ids.length} models available:\n  ${ids.join('\n  ')}`);
console.log(`\nTo use one, set AI_MODEL=<name> in server/.env and restart the server.`);
}
