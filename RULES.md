# RULES — ProfessorX
*Read this before adding any dependency or writing any AI-facing code. Reflects the current implementation — see ARCHITECTURE.md's "History" section for what changed and why.*

## 1. Use / Avoid

**Use:**
- Web Speech API (`isFinal` segments) as the trigger for analysis, with a manual text-input / demo-preset fallback for reliability — no fixed interval timer
- **Real Gemini-generated images** (`gemini-2.5-flash-image`) for the visual card — this reverses the original V1 rule; Google Custom Search image lookup is no longer used anywhere in this project
- One combined `/api/analyze` call per update (topic + image together) — do not split this back into two round trips
- React (Vite) frontend; Express (`server/index.js`) for local dev, importing the exact same `netlify/functions/lib/*.js` modules used in production
- Shared logic in `netlify/functions/lib/` — if you're duplicating logic between local dev and a Netlify function, you're doing it wrong; put it in `lib/` and import it from both places

**Avoid:**
- Reintroducing Google Custom Search / any external image search API — the whole point of the current design is that image generation is self-contained and doesn't depend on a second API key or search quota
- A fixed polling interval — the speech-pause-driven trigger (debounced ~900ms, 12s safety net) replaced it; don't add a `setInterval` loop back in
- Splitting `/api/analyze` back into separate extract + image-search calls
- Any new npm package not agreed on in a team discussion
- WebSockets — not needed
- A database — state lives in browser memory for the session
- Committing API keys — `.env` is git-ignored; the Netlify dashboard holds the production key

## 2. Required environment variable

`GEMINI_API_KEY` — set locally in `.env` (never committed) and in Netlify → Site settings → Environment variables for production. This is the **only** required key now. If `GOOGLE_SEARCH_API_KEY` / `GOOGLE_SEARCH_ENGINE_ID` are still set in Netlify from the earlier design, they can be safely removed — nothing reads them anymore.

## 3. Error handling standards — honest fallback, not silence

- **No API key present:** every endpoint still runs. Topic/fact extraction falls back to a small keyword-based demo, explicitly marked `offline: true` in the response — never presented as if it were real model output.
- **Image generation with no key or a failed call:** returns `null`, with the UI showing a note to add a key. **Never show a stock/placeholder photo pretending to be AI-generated** — this was a deliberate design decision to keep the Track C "verifiable, not hallucinated" claim honest end-to-end, including in the failure path.
- If `/api/analyze` fails outright, the frontend shows a quiet, visible failure state (per `VisualCard.jsx`'s skeleton/error handling) — never a crash or blank screen.
- Guard `/api/summarize` against very short/empty transcripts before calling the model.

## 4. Boundaries for AI calls

- `extractTopic.js`, `generateImage.js`, and `summarizeTranscript.js` must base every output only on the transcript text (or extracted topic) provided in that call — no outside knowledge injected, no assumptions.
- Structured JSON output only — no manual regex-parsing of free-text model output.
- Quiz output from `/api/summarize` must stay grounded in the transcript — no inventing facts not covered in the lecture.

## 5. Team discipline

- Any architectural change of this size (like the Custom-Search-to-Gemini-image pivot) needs to be reflected in ARCHITECTURE.md and RULES.md **at the time it happens**, not discovered later by diffing the repo against outdated docs — that's what happened here, and it cost time reconciling.
- Only one person prompts the AI coding agent against the repo at a time, to avoid parallel/conflicting PRs.
- Commit continuously and in small units.
