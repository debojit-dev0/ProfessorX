# ProfessorX — Live Classroom AI Assistant

ProfessorX listens to (or reads text from) a live lecture, uses **Gemini** to
figure out what topic is being discussed right now, and generates a real
**Gemini-drawn illustration** plus a short fun fact — automatically, as the
professor talks. At the end of a session it produces a summary, key points,
and a grounded 5-question quiz.

---

## What changed in this update

This pass fixed three things that were broken/slow in the original build:

1. **Real AI-generated images, not stock photos.**
   The old `image-search.js` matched keywords against a hard-coded list of
   Unsplash URLs. It never called an image model. It has been replaced with
   `netlify/functions/lib/generateImage.js`, which calls Gemini's native
   image model (`gemini-2.5-flash-image`, aka "Nano Banana") and returns a
   real, freshly-generated image as a base64 data URI — no external image
   host or storage needed.

2. **Delay.** The old flow polled every 7 seconds *and* made two separate
   client -> server round trips (topic extraction, then a second call for
   images) even when there was nothing new to say. It has been replaced with:
   - Triggering off the browser's **own natural pause detection** in
     speech recognition (`isFinal` results) instead of a fixed timer —
     see `src/hooks/useSpeechRecognition.js`.
   - A short debounce (~900ms) so a fast run of short sentences doesn't
     spam the API — see `src/hooks/useAutoAnalysis.js`.
   - **One** combined `/api/analyze` request that does topic extraction
     *and* image generation server-side, instead of two client-driven
     round trips — see `netlify/functions/lib/analyzeChunk.js`.
   - An instant loading skeleton (`VisualCard.jsx`) so the ~1-3s Gemini
     call never feels like the app hung.

3. **One codebase, not two copies to keep in sync.** All real logic now
   lives in `netlify/functions/lib/*.js`. Both the deployed Netlify
   functions *and* the local Express dev server (`server/index.js`) import
   those exact same files. Editing the logic once updates local dev and
   production together — nothing to copy/paste or forget to update.

---

## Project structure

```
GDG-main/
├─ netlify/functions/
│  ├─ lib/                       ALL real backend logic lives here (single source of truth)
│  │  ├─ geminiClient.js         shared Gemini client + model names
│  │  ├─ extractTopic.js         "what topic is being discussed right now"
│  │  ├─ generateImage.js        real Gemini image generation
│  │  ├─ summarizeTranscript.js  end-of-session summary + quiz
│  │  ├─ analyzeChunk.js         combines extractTopic + generateImage in one call
│  │  └─ cors.js
│  ├─ analyze.js                 thin Netlify wrapper -> analyzeChunk()   [main endpoint]
│  ├─ extract.js                 thin Netlify wrapper -> extractTopic()   [standalone/testing]
│  ├─ generate-image.js          thin Netlify wrapper -> generateImage()  [standalone/testing]
│  └─ summarize.js               thin Netlify wrapper -> summarizeTranscript()
├─ server/
│  └─ index.js                   Express server for local dev — imports the SAME lib/*.js files
├─ src/
│  ├─ hooks/
│  │  ├─ useSpeechRecognition.js   fires on every finalized speech segment
│  │  └─ useAutoAnalysis.js        debounces + calls /api/analyze
│  ├─ components/
│  │  ├─ VisualCard.jsx          shows the generated image + skeleton loading state
│  │  ├─ LiveTranscriptBar.jsx
│  │  ├─ StartStopControls.jsx
│  │  └─ SummaryScreen.jsx
│  └─ lib/api.js                 fetch wrappers for /api/*
├─ vite.config.js                proxies /api/* -> local Express server
├─ netlify.toml                  redirects /api/* -> Netlify Functions in production
└─ .env.example
```

---

## Running locally

**Requirements:** Node.js 18+, a Gemini API key (optional but needed for real
AI output — see below).

```bash
# 1. Install dependencies
npm install

# 2. Add your Gemini API key
cp .env.example .env
# then open .env and paste your key:
#   GEMINI_API_KEY=your_key_here

# 3. Run everything
npm run dev
```

`npm run dev` starts **both** processes together, in one terminal:

- the Vite frontend on **http://localhost:3000**
- the Express API server on **http://localhost:8787**

Vite proxies any request to `/api/*` straight through to Express, so the
browser only ever talks to `localhost:3000` — exactly like it only talks to
one domain in production. You don't need `netlify dev` or the Netlify CLI to
develop locally.

If you ever want to run the two halves separately (e.g. to watch server logs
on their own):

```bash
npm run dev:server   # Express API on :8787
npm run dev:client   # Vite frontend on :3000
```

### No API key yet?

The app still runs. Every endpoint has an **honest offline fallback**:
topic/fun-fact extraction uses a small keyword-based demo (clearly marked
`offline: true` in the response), and image generation returns `null` with
a note in the UI to add a key — it will **not** show a fake stock photo
pretending to be AI-generated. Get a free key at
[Google AI Studio](https://aistudio.google.com/apikey).

---

## How the live-analysis loop works now

1. You speak (or type into the transcript box / use a demo preset).
2. The browser's `SpeechRecognition` engine finalizes a segment shortly
   after a natural pause — this fires `pushSegment()`.
3. `useAutoAnalysis` buffers segments and, ~900ms after the last one comes
   in (with a minimum word count and a small cooldown to avoid API spam),
   calls `POST /api/analyze` **once**.
4. The server extracts the topic + a confidence score. If confidence is
   high enough, it immediately generates a matching image with Gemini —
   same request, no extra round trip.
5. The card shows a skeleton the instant analysis starts, then swaps in
   the real image and fun fact as soon as they arrive.

There's also a safety net: if speech recognition never finalizes a segment
for an unusually long stretch (some browsers behave differently), buffered
text is still analyzed after ~12 seconds so nothing gets silently stuck.

You can also force an immediate check any time with the **"Analyze Now"**
button.

---

## Models used

| Task | Model | Notes |
|---|---|---|
| Topic extraction / summarization | `gemini-3.6-flash` | Structured JSON output |
| Image generation | `gemini-2.5-flash-image` | Returns a base64 image, no storage needed |

Both are overridable via `.env`:

```
GEMINI_TEXT_MODEL=gemini-3.6-flash
GEMINI_IMAGE_MODEL=gemini-2.5-flash-image
```

---

## Deploying to Netlify

```bash
npm run build
```

Push to a repo connected to Netlify (or run `netlify deploy`). Netlify picks
up `netlify.toml`, which:
- builds the frontend to `dist/`
- deploys everything in `netlify/functions/` (including the shared `lib/`
  folder) as serverless functions
- redirects `/api/*` to `/.netlify/functions/*`

**Set the environment variable in the Netlify dashboard** (Site settings ->
Environment variables): `GEMINI_API_KEY`. The local `.env` file is never
deployed (it is git-ignored) — this is a separate step.

---

## Troubleshooting

- **"GEMINI_API_KEY: MISSING" in the server log** — you have not created
  `.env` yet, or it is missing the key. Copy `.env.example` -> `.env` and
  fill it in, then restart `npm run dev`.
- **Images never appear, but topics/facts do** — check the terminal running
  `dev:server` for `[generateImage] Gemini image call failed: ...` — this
  usually means the API key is invalid, has no billing enabled, or hit a
  rate limit.
- **Port already in use** — change `PORT` in `.env` (and update the proxy
  target in `vite.config.js` if you do).
- **Speech recognition does not work** — the Web Speech API is Chrome/Edge
  only. Use the "Simulate Speech" box or the demo presets in other browsers.
