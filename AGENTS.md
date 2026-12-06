# AGENTS.md

## What this repo is
A **prompt kit**, not the finished app. It contains instructions for building a
"lyric-to-code" video generator (dark VS Code editor, TypeScript typed to lyric
timestamps, 3D camera, vertical 1080x1920 60fps MP4 with audio).

- `starter/` — a complete standalone Remotion 4.0.548 project (composition "Dumes").
  It is the Phase 1 starting point; copy it into `packages/video` of a new repo.
- `prompts/00-master.md` — global context, stack, and rules. Read this first.
- `prompts/01`–`08` — one prompt per phase, run **in order, one phase per session**.

## Working rules
- A phase is done only when all its "Kriteria selesai" are met. Commit per phase.
- Before coding, state the plan (files to create/change), then execute. Afterward run
  typecheck/tests and report honestly, including what is unfinished.
- Prefer pure functions (parser, scorer, timeline) + one manual verification script
  over test frameworks. No "AI slop": no filler comments, no over-abstraction.
- Prompts and code comments are in Indonesian; keep that language.
- For ambiguous design choices, pick the simplest and log it in `docs/decisions.md`.

## Target architecture (built across phases, not present yet)
Monorepo: `packages/video` (Remotion), `apps/api` (Bun + Hono: lyric resolver,
yt-dlp, queue, render), `apps/web` (Nuxt 4 + Vue 3, one-page UI, thin Nitro proxy).
Heavy render work runs in `apps/api`, never inside Nuxt/Nitro.

## Starter commands (run inside `starter/`)
- `npm run dev` — Remotion Studio
- `npm run build` — `remotion bundle`
- `npm run lint` — `eslint src && tsc` (the only check script; no test script)
- Requires Node `^20.19 || ^22.13 || >=24`. Config in `remotion.config.ts`; `src/script.ts`
  is the single place for timings/geometry/colors; `src/Root.tsx` defines the composition.

## Constraints to remember
- Render is CPU-heavy (~25 min for 54s on 1 core); target server ≥4 cores.
- Downloading YouTube audio violates ToS and lyrics are copyrighted — always provide
  a self-upload audio path. Remotion is free for personal use; for-profit orgs >3
  people need a license.