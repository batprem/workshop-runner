# AGENTS rules

- Don't verbose; users don't want to see something like "things to know", "worth knowing" etc...

## Project

- Forward Deploy Learning: teachers create courses and workshops, students tick off steps, TAs answer help requests. Next.js App Router + MongoDB, no ORM.
- Check changes with `npx tsc --noEmit` and `npm run lint`. There are no tests.
- Status, ranking and display-name logic is computed on read in `src/lib/status.ts` (`overallFor`, `buildBoard`, `buildLeaderboard`, `displayNames`). Don't store derived values in MongoDB.
- Students can share a name. Always label them through `displayNames`, never raw `studentName`.
- A workshop's students are its `progress` docs. A course's students are its `enrollments` plus anyone with progress in its workshops (joined by workshop code).
- Count progress by iterating `workshop.steps`, not the keys of `progress.steps`, so removed steps are ignored.
- A course also holds reading (`readings`, read receipts in `reads`, comments in `comments`) and quizzes (`quizzes`, answers in `responses`). A quiz is `mode: "self"` (one submit per student) or `"live"` (teacher-run, timed). They exist only inside a course and are open to enrolled students (`isEnrolled`); TAs of the course can read and comment on readings. Their actions are in `src/app/content-actions.ts`.
- Quiz and live scores are computed on read in `src/lib/quiz.ts` (`quizScore`, `livePoints`, `buildLiveView`). Live screens poll `/api/quizzes/[id]/live`; the answer is only sent once the question is revealed.
- The course leaderboard is teacher-only (`src/app/teacher/courses/[id]/page.tsx`). TA and student course pages don't show it.
- Server pages stay live with `<AutoRefresh />`; the workshop dashboard polls `/api/workshops/[id]/board` instead.
- UI is built from `Window`, `Meter`, `OverallBadge` and the `badge` / `btn` / `num` / `pix` classes in `globals.css`. Reuse them before adding styles.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
