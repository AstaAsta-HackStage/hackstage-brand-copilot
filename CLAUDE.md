# CLAUDE.md
- Read @AGENTS.md, @DESIGN.md, and @src/types/schema.ts at session start.
- Respect strict folder ownership (P1–P6); never edit teammate directories unannounced.
- Follow @DESIGN.md (clean whitespace, mobile-first on Creator & Pitch, no badge confetti).
- Run `npx tsc --noEmit` before pushing to your feature branch.
- After every `git pull origin main`, read `@SYNC_LOG.md` and run `npm run typecheck`; whenever modifying `src/types/schema.ts`, `/api/*` shapes, or `DESIGN.md`, append a 1-line tagged note in `SYNC_LOG.md`. Always use `@google/genai` (never `@google/generative-ai`).
