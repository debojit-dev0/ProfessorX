# ARCHITECTURE — ProfessorX
*"Your classroom AI companion" — live-classroom AI assistant*

*This document reflects the current implementation at github.com/debojit-dev0/ProfessorX. It has diverged from the original scaffold — see "History" at the bottom.*

## 1. High-level flow

```
[Browser: Web Speech API (isFinal segments), OR manual text / demo preset]
        |
        v
[src/hooks/useSpeechRecognition.js]  -- fires pushSegment() on each finalized segment
        |
        v
[src/hooks/useAutoAnalysis.js]  -- buffers segments, ~900ms debounce after last one,
        |                          minimum word count + cooldown to avoid API spam,
        |                          12s safety-net timeout if recognition never finalizes
        v
   POST /api/analyze  (ONE combined request — not two round trips)
        |
        v
[netlify/functions/analyze.js]  -- thin wrapper
        |
        v
[netlify/functions/lib/analyzeChunk.js]
        |-- calls extractTopic.js   -> { topic, confidence, fun_fact, ... }
        |-- if confidence high enough, calls generateImage.js immediately, same request
        v
[Frontend: VisualCard.jsx]  -- shows loading skeleton instantly, swaps in real image + fact
                                 when the ~1-3s Gemini call resolves

--- manual override: "Analyze Now" button forces an immediate /api/analyze call ---

--- at "End Session" ---

[Frontend: sends full transcript]
        v
POST /api/summarize -> netlify/functions/lib/summarizeTranscript.js
        v
[Frontend: SummaryScreen.jsx]  -- summary, key points, grounded quiz
```

No database. No websockets. No fixed interval timer (replaced by speech-pause-driven triggering). State lives in the browser tab for the session.

## 2. What changed from the original scaffold (for continuity/history)

| Original design | Current implementation | Why it changed |
|---|---|---|
| Google Custom Search API for images | **Real Gemini-generated images** (`gemini-2.5-flash-image`) | Custom Search required a second API key/quota that kept breaking silently (missing env vars, quota limits); native generation removes that dependency entirely and produces on-topic illustrations instead of hit-or-miss search results |
| `setInterval` polling every 30-45s | **Speech-pause-driven trigger** (`isFinal` segments) + ~900ms debounce + 12s safety net | Removes both the polling delay and wasted calls when nothing new was said |
| Two separate calls (`/extract` then `/image-search`) | **One combined `/api/analyze` call** | Cuts a full client-server round trip per update |
| Silent "show nothing" on failure | **Honest offline fallback** — text falls back to keyword demo marked `offline: true`; images return `null` with a UI note | More transparent for a demo/judging context — never pretends a fallback is real AI output |
| Logic duplicated between local dev and Netlify Functions | **Shared `netlify/functions/lib/*.js`**, imported by both the deployed functions and a local Express dev server | One codebase, nothing to keep in sync manually |

## 3. Folder / file structure (actual, as of current repo)

```
ProfessorX/
├── .github/workflows/         # CI/CD — see note below, verify against actual repo content
├── netlify/functions/
│   ├── lib/                   # ALL real backend logic — single source of truth
│   │   ├── geminiClient.js    # shared Gemini client + model names
│   │   ├── extractTopic.js    # topic/confidence/fun-fact extraction
│   │   ├── generateImage.js   # real Gemini image generation
│   │   ├── summarizeTranscript.js  # end-of-session summary + quiz
│   │   ├── analyzeChunk.js    # combines extractTopic + generateImage in one call
│   │   └── cors.js
│   ├── analyze.js             # thin Netlify wrapper -> analyzeChunk()  [main endpoint]
│   ├── extract.js             # thin wrapper -> extractTopic()  [standalone/testing]
│   ├── generate-image.js      # thin wrapper -> generateImage()  [standalone/testing]
│   └── summarize.js           # thin wrapper -> summarizeTranscript()
├── server/
│   └── index.js                # Express server for local dev — imports the SAME lib/*.js files
├── src/
│   ├── hooks/
│   │   ├── useSpeechRecognition.js   # fires on every finalized speech segment
│   │   └── useAutoAnalysis.js        # debounces + calls /api/analyze
│   ├── components/
│   │   ├── VisualCard.jsx            # generated image + skeleton loading state
│   │   ├── LiveTranscriptBar.jsx
│   │   ├── StartStopControls.jsx     # includes "Analyze Now" manual trigger
│   │   └── SummaryScreen.jsx
│   └── lib/api.js                    # fetch wrappers for /api/*
├── tests/                            # Playwright tests
├── public/
├── index.html
├── vite.config.js             # proxies /api/* -> local Express server in dev
├── netlify.toml                # redirects /api/* -> Netlify Functions in production
├── playwright.config.js
├── lint.js
├── package.json
└── .env.example
```

## 4. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Speech-to-text | Web Speech API, `isFinal` segments | Chrome/Edge only — Simulate Speech box / demo presets used elsewhere |
| Topic extraction | `gemini-3.6-flash` | Structured JSON, offline keyword fallback if no API key |
| Image generation | `gemini-2.5-flash-image` ("Nano Banana") | Real generated image as base64 data URI, no external host/storage |
| Summary + quiz | `gemini-3.6-flash`, one call, full transcript in | Grounded quiz output |
| Frontend | React (Vite) | Dev server proxies `/api/*` to Express on `:8787` |
| Local dev backend | Express (`server/index.js`) | Imports the same `lib/*.js` used in production — not a separate implementation |
| Production backend | Netlify Functions | Thin wrappers around the shared `lib/` modules |
| Storage | None (in-memory browser state only) | Unchanged from original design |
| Testing | Playwright (`playwright.config.js`) | — |

Both models are overridable via `.env`:
```
GEMINI_TEXT_MODEL=gemini-3.6-flash
GEMINI_IMAGE_MODEL=gemini-2.5-flash-image
```

## 5. Required environment variables

| Variable | Used by | Notes |
|---|---|---|
| `GEMINI_API_KEY` | all `lib/*.js` modules | From Google AI Studio. Must be set both locally (`.env`, git-ignored) and in Netlify → Site settings → Environment variables for production |

Google Custom Search variables (`GOOGLE_SEARCH_API_KEY`, `GOOGLE_SEARCH_ENGINE_ID`) are **no longer used** — remove them from Netlify env vars if still present, they don't do anything now.

## 6. API endpoints

**POST /api/analyze** *(main endpoint — combines topic extraction and image generation)*
Input: transcript chunk → Output: `{ topic, confidence, fun_fact, image (base64 data URI or null), offline? }`

**POST /api/extract** *(standalone, mainly for testing)*
Topic/confidence/fun-fact extraction only, no image.

**POST /api/generate-image** *(standalone, mainly for testing)*
Image generation only, given a topic/query.

**POST /api/summarize**
Full transcript in → `{ summary, key_points[], quiz[] }`, grounded output.

## Note on CI/CD verification

I was not able to browse `.github/workflows/` directly on GitHub to confirm the exact current `ci.yml`/`cd.yml` contents (GitHub blocks automated directory listing). If those need to be reconciled precisely against what's actually deployed, paste their current contents and I'll update to match exactly.
