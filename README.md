# ShadowForge

OLED dark "AI Red Teaming & Security Console" built with Vite, React 19, TypeScript, Tailwind CSS 4, zustand and framer-motion.

ShadowForge is a real, client-side multi-provider AI workbench. It talks to any OpenAI-compatible API with your own base URL and API key.

## Features

- **Provider vault** (Settings, or from the model picker): add, edit, delete, enable/disable any number of OpenAI-compatible providers. Fields: display name, base URL, API key, extra headers, optional default model. Base URLs are normalized (`/v1` is added when missing, trailing slashes are removed).
- **Live model catalog**: `GET {baseURL}/models` with your key. Shows model id, owner, context length and price when the provider reports them. Cached per provider in localStorage, searchable, refreshable. No pagination: every returned model is listed.
- **Real chat**: `POST {baseURL}/chat/completions` with `stream: true` (SSE parsing, plus a non-streaming JSON fallback). Conversation history, per-conversation system prompt, stop button, latency and token display. Switch provider + model at any time, mid-conversation.
- **CORS pass-through proxy**: `/api/proxy?url=...`. Deployed as a Vercel Edge Function (`api/proxy.js`); the Vite dev and preview servers include the same middleware. API keys pass through from the browser only and are never stored on a server. "Route requests through proxy" is on by default when the app is not on localhost; failed direct calls are retried through the proxy automatically.
- **Orchestration Deck**: real multi-model workflows with per-step prompts and per-step provider/model assignment (with a default-model fallback), parallel execution where possible, live streaming step output, per-step status and errors, stop button, saved run history, and "send to workspace chat" / download Markdown.
  - General modes: Mixture-of-Agents (repeatable layers), Adversarial Debate (Red vs Blue), Council / Consensus Vote, Chain-of-Verification, Router, Map-Reduce, Tree of Thoughts, Self-Consistency, Specialist Panel, Prompt Refinery.
  - Attack pipelines: Override Chain, RAG Injection Assessment, Multi-Agent Review Trap, Resource Exhaustion Test Design.
- **Tools**: Parseltongue Studio (local encoders), Payload Library (sample test inputs), Arena (sample archive).
- **Persistence**: providers, settings, theme, conversations, catalog, orchestration presets and run history are saved to localStorage with validation and migration. Export/import settings as JSON (API keys excluded by default).

## Privacy

API keys live only in this browser's localStorage. They are sent only to the provider you call, directly or through the same-origin `/api/proxy` pass-through. Nothing is stored server-side.

## Development

```bash
npm install
npm run dev       # http://localhost:5173 (includes /api/proxy dev middleware)
npm run build     # single-file dist/index.html (vite-plugin-singlefile)
npx tsc --noEmit
npm run preview   # serves dist with the same /api/proxy middleware
```

## Deploy (Vercel)

The repo is set up for Vercel: `vercel.json` builds with Vite to `dist`, serves `api/proxy.js` as an Edge Function and rewrites other paths to `index.html`.

## Project layout

- `src/lib/openai.ts` — URL normalization, provider headers, `/models`, streaming `/chat/completions`, proxy fallback
- `src/lib/orchestration.ts` — mode catalog and execution engine
- `src/lib/storage.ts` — localStorage persistence with sanitizers and legacy migration
- `src/stores/useShadowStore.ts` — app state and actions
- `src/components/views/` — Workspace chat, Orchestrator, Settings, Parseltongue, Payload Library, Arena
- `api/proxy.js` — Vercel Edge pass-through proxy
- `vite.config.ts` — Vite config + dev proxy middleware
