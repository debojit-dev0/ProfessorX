# AGENTS_AND_SKILLS.md

*Documents the custom agent and custom skill used in this project's Agent-Driven Lifecycle, satisfying the corresponding non-negotiable checkpoint. Updated to reflect the current implementation.*

## Custom Agent: "ProfessorX Constrained Build Agent"

Work on this project was driven through scoped, role-constrained briefs to our AI coding agent (Jules) rather than open-ended prompting. Early phases (scaffold, initial Gemini text wiring, grounding/testing/CI setup, and a bug-fix pass removing a stray hardcoded-keyword image pipeline) are documented in `MASTER_PROMPT.md` and `JULES_PROMPT_2` through `JULES_PROMPT_4`.

A later, larger pass — replacing Google Custom Search image lookup with real Gemini image generation (`gemini-2.5-flash-image`), replacing fixed-interval polling with speech-pause-driven triggering, and consolidating two API calls into one combined `/api/analyze` endpoint — represents the same disciplined approach applied to a bigger architectural change: a defined problem statement (search results were unreliable and required a second, fragile API key/quota dependency), a scoped fix (generate images natively instead), and a single-source-of-truth refactor (`netlify/functions/lib/`) so local dev and production can't drift apart.

Each brief in this process shares the same shape:
- A fixed **file/module boundary** for what the agent may touch
- A fixed **contract** — input/output shapes — kept in sync with ARCHITECTURE.md
- A **plan-first requirement** before code changes
- Explicit **out-of-scope callouts**

This is what the hackathon's "Agent Engineering" criterion is asking for: evidence of deliberately steering the agent within a written contract, including when that contract itself needed to change — not blind, one-shot prompting.

## Custom Skill: "Grounded, Honest-Failure JSON Generation"

A reusable pattern applied across `extractTopic.js`, `generateImage.js`, and `summarizeTranscript.js`:

1. **Schema-constrained structured output** — no manual parsing of free-text model responses.
2. **Source-grounding instruction** — every call is scoped to only the transcript/topic text provided, with no outside knowledge injected.
3. **Honest fallback on failure** — rather than a generic empty state, failures are explicit and typed: text extraction falls back to a keyword demo marked `offline: true`; image generation returns `null` with a UI note. Neither ever presents a fallback as if it were real AI output.

This skill is what lets the project make its Track C claim ("grounded and verifiable, does not hallucinate") as a property engineered into the system's failure paths as well as its success paths — not just a description in the pitch deck.
