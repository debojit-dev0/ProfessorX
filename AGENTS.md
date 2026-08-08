# AGENTS.md — Agent Rules / Project Constitution

*This file is the canonical rules/constitution file for this project, satisfying the "Agent rules" non-negotiable checkpoint for Deploy or Die: HowToAlgo x GDG on Campus KIIT Hackathon. Updated to reflect the current implementation — see ARCHITECTURE.md for the full history of what changed from the original scaffold.*

## Project name and track

**ProfessorX** — "Your classroom AI companion." Built for **Track C — Knowledge and Compliance Agents**: takes messy, unstructured input (a live lecture, spoken or typed) and produces structured, verifiable output — a topic-linked generated illustration, a fun fact, and a grounded end-of-session summary and quiz — without inventing facts not present in the source, and without ever presenting a fallback as if it were real model output.

## Use / Avoid

**Use:**
- Web Speech API (`isFinal` segments) as the analysis trigger, debounced ~900ms, with a 12s safety-net fallback and a manual "Analyze Now" override
- **Real Gemini image generation** (`gemini-2.5-flash-image`) for the visual card — not search, not stock photos
- `gemini-3.6-flash` for topic extraction and summarization, structured JSON output
- One combined `/api/analyze` call per update, not split into separate extraction/image round trips
- Shared logic in `netlify/functions/lib/*.js`, imported by both the deployed functions and the local Express dev server

**Avoid:**
- Google Custom Search or any external image search API — removed from the design entirely
- A fixed polling interval — replaced by the speech-pause-driven trigger
- Any new dependency not agreed on in a team discussion
- A database, WebSockets — state lives in browser memory for the session

## Grounding rules (core to the Track C compliance framing)

- Every extraction/generation call is based only on the transcript text (or the topic extracted from it) provided in that request — no outside knowledge, no assumptions.
- If confidence is too low, or an API key is missing, the system says so explicitly — offline text fallback is marked `offline: true`; a missing/failed image returns `null` with a UI note. **Never a fake result presented as real.** This honesty-in-failure behavior is itself part of the Track C claim, not just the happy path.
- Quiz output from `/api/summarize` stays grounded in the transcript — no invented facts.

## Human-in-the-loop requirement

All AI coding agent output must be reviewed by a team member before merging. Only one team member prompts the coding agent against this repo at a time — a prior parallel-session mistake caused a merge conflict and a stray hardcoded-keyword feature that had to be removed.

## Team discipline

- Architecture-level changes (like the shift from Custom Search to native Gemini image generation) must be reflected in ARCHITECTURE.md and this file at the time they happen.
- Commit continuously and in small units — a single end-of-day commit dump is penalized by the hackathon's judging criteria.
