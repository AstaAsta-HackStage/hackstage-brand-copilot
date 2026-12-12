# SYNC_LOG.md — Cross-Agent Change Feed (HackStage AI 2026)

> **When to log here:** ONLY when your change affects another role — e.g., modifying `src/types/schema.ts`, changing an `/api/*` request/response JSON shape, updating `DESIGN.md` tokens, or changing a shared route URL. Local UI/logic tweaks inside your own folder do **not** need an entry.
>
> **Golden Rule for 24h Vibecoding:** Prefer **additive optional fields (`field?: type`)** instead of renaming or deleting existing fields so teammates' builds never break mid-sprint.

---

## Copy-Paste Sync Prompt (After `git pull origin main`)

Whenever a teammate logs a breaking or contract change below and pings Discord:
```text
I just pulled main. Read @SYNC_LOG.md (latest entries), @src/types/schema.ts, and run `npx tsc --noEmit` to update our role's code for any contract or API changes.
```

---

## Change Log (Newest First)

- **[10:45] [P1 → @ALL] Initial contract freeze**
  - Files: `src/types/schema.ts`, `src/lib/mock-data.ts`, `DESIGN.md`
  - Action: All roles (`P2`–`P5`) pull `main` and begin parallel development on isolated `feat/p*-*` branches.
