# Change Log — resume-builder-backend

Tracks backend changes made for the AI voice interview agent fix list. Frontend changes are
logged separately in `resume-builder-frontend/CHANGES.md`.

---

## 1. Allow partial scoring on hang-up + fix status-consistency bug (2026-07-21)

**Why:** Hanging up mid-interview left the interview stuck at `STARTED` status forever with no
result — `generateResult()` required every question to be answered (400 otherwise), so a
candidate who hung up early had no way to get scored. Separately, `generateResult()` never
updated `AIInterview.status` at all even on success — only the unrelated manual `createResult()`
endpoint ever set `COMPLETED`, so `status` could stay `STARTED` indefinitely even after a real
AI result existed.

**What changed** — `modules/ai-interview/services/aiInterview.service.js`, `generateResult()`:

- Removed the `unanswered.length > 0` 400 check. Partial completion is now allowed — a
  candidate is scored on whatever they answered. The `answers.length === 0` guard is kept (at
  least one real answer is still required), as is the `invalidAnswers` check (whatever answers
  exist must still be well-formed).
- The `AIInterviewResult` upsert and the `AIInterview` status update (`status: "COMPLETED",
  completedAt: new Date()`) now run together in a single `prisma.$transaction([...])`, so they
  can never happen atomically-inconsistently (result exists but status wasn't updated, or vice
  versa).

**What changed** — `modules/ai-interview/services/openai.service.js`, `generateReport()`:

- The system prompt (previously just `"Generate interview report."`) now explicitly tells the
  model the interview may be partially completed and to score fairly based on what was actually
  answered, rather than treating unanswered questions as wrong answers. This wasn't a code
  requirement (the function already just serializes the whole `interview` object, answers and
  all, to the model) — it's a quality safeguard now that partial interviews are a real, expected
  input rather than a validation-blocked edge case.

**Known limitation, not solved here:** report quality for very incomplete interviews (e.g. 1 of
10 questions answered) hasn't been validated against real OpenAI output — the prompt tweak is a
reasonable safeguard, not a tested guarantee. Worth spot-checking with a genuinely partial
interview once this is live.

**Verification:** `node -c` syntax-checked both modified files; `aiInterview.service.js` was
also required directly to confirm it loads without error. No automated test suite exists in
this repo to run against these changes.

---

## 2. Add a real "tone" (enthusiasm) score to the interview result (2026-07-22)

**Why:** A colleague's "Interview Screen Improvements" merge (commit `9178e67`, pulled into
`umair/dev` via merge commit `3371e28`) had already built a "Tone" panel on the frontend results
page with 3 chips — Clarity, Confidence, Enthusiasm — but the Enthusiasm chip was wired to
`result.technical` (the Technical score) as a placeholder, which has no real relationship to
enthusiasm. Clarity (← `communication`) and Confidence (← `confidence`) were legitimate reuses
of existing scores; only Enthusiasm needed a genuinely new data source.

**What changed:**

- **`prisma/schema.prisma`**: added `tone Float?` to `AIInterviewResult` (same nullable-float
  pattern as `communication`/`technical`/`confidence`/`grammar`, sibling fields, not an array —
  the frontend chip renders one score → one word label, matching how Clarity/Confidence work
  today). Migration `20260722104041_add_tone_to_interview_result` applied successfully.
  **Note:** `npx prisma generate` failed afterward with `EPERM` (Windows file lock on
  `query_engine-windows.dll.node`), almost certainly because a running dev server (nodemon) has
  the Prisma Client loaded. The migration itself is applied and the DB is in sync — but the
  generated `@prisma/client` bindings won't recognize `tone` as a valid field until `prisma
  generate` succeeds. **Stop the backend dev server and re-run `npx prisma generate`** before
  relying on this in a live process.
- **`modules/ai-interview/services/openai.service.js`**, `generateReport()`: added `tone` to the
  JSON schema, plus a rubric in the system prompt scoped specifically to *enthusiasm/positive
  engagement* (not the broader "professionalism" framing considered earlier) — 90-100 =
  consistently energetic/positive wording, down to 0-29 = distinctly negative/disengaged/
  dismissive wording. Explicitly inferred from transcript wording only, since no audio is
  analyzed anywhere in this pipeline.
- **`modules/ai-interview/services/aiInterview.service.js`**, `generateResult()`: added
  `tone: report.tone` to both the `update` and `create` blocks of the result upsert.
- **`modules/ai-interview/services/aiInterviewResult.service.js`**, `createResult()`/
  `updateResult()` (the separate manual result-entry endpoints): added `tone: payload.tone` for
  consistency, so the manual endpoint isn't left behind relative to the AI-generated one.
- **`modules/ai-interview/routes/aiInterview.routes.js`**: added `tone` to the Swagger request
  body docs for `POST /:id/result` and `PUT /:id/result`.

**Decision made (per product input):** a single scalar `tone` field, not a per-question array
and not multiple tone-related fields — only the one broken chip (Enthusiasm) needed new data;
Clarity/Confidence keep reusing their existing legitimate scores.

**Verification:** `node -c` syntax-checked all four modified files. Migration applied and
confirmed in sync with the DB. `prisma generate` still needs a clean re-run (see note above).

---

<!-- Related frontend change: resume-builder-frontend/CHANGES.md items 4-5. -->
