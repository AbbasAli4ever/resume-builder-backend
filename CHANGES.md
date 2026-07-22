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

<!-- Related frontend change: resume-builder-frontend/CHANGES.md item 4 (endInterview() now
     calls generateResult() and routes to /results instead of just closing the call). -->
