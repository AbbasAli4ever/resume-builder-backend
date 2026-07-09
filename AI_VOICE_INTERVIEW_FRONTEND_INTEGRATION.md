# AI Voice Interviewer — Frontend Integration Guide

Everything the frontend needs to build the **voice interviewer**: a candidate is interviewed by
voice, with questions generated from their resume, answers transcribed, scored, and turned into a
final report.

This is the **client-orchestrated** design (confirmed): the **browser holds the user JWT and makes
all backend calls**; **Deepgram** only does the voice (mic → speech-to-text, text → speech, and the
turn-taking loop) in the browser. There is **no server-to-server** call from Deepgram to the backend.

> Companion docs: `AI_INTERVIEW_FRONTEND_INTEGRATION.md` (full REST reference for the interview
> module) and `AI_AGENT_FRONTEND_INTEGRATION.md` (resume chat). This doc focuses on the **voice layer
> + the interview loop**.

---

## 1. Architecture — who does what

```
┌─────────────────────────── Browser (your frontend) ───────────────────────────┐
│                                                                                │
│   Mic ──► Deepgram Voice Agent (STT + turn-taking) ──► transcript              │
│                                                             │                  │
│                                     ┌───────────────────────┘                  │
│                                     ▼                                          │
│   Your orchestrator (JS)  ── calls your backend REST endpoints (with JWT) ──►  │
│     • gets next question                                                       │
│     • submits the transcript as the answer                                     │
│     • triggers AI scoring / final report                                       │
│                                     │                                          │
│              question text ◄────────┘                                          │
│                     │                                                          │
│                     ▼                                                          │
│   Deepgram TTS (Aura) ──► speaker (AI speaks the question)                     │
│                                                                                │
└────────────────────────────────────────────────────────────────────────────────┘
```

- **Deepgram** = ears (STT — **Nova-3**, or **Flux** for built-in turn detection) + mouth (TTS —
  **Aura-2**) + orchestration (turn detection, barge-in).
- **Your backend** = the interview brain (already built & tested). The browser calls it.
- **OpenAI** = used *by the backend* to generate questions and score answers — the frontend never
  calls OpenAI directly.

**Two ways to wire the "brain" into Deepgram** — pick ONE:
- **(A) Frontend orchestrates (recommended, simplest):** You control the loop in JS. Deepgram is used
  only for STT + TTS. After each transcript, *you* call the backend and *you* feed the next question
  text to Deepgram to speak. Full control, easiest to reason about.
- **(B) Deepgram Voice Agent with function-calling:** Deepgram runs the whole conversation and calls
  your backend via its function-calling. Because our backend requires a **user JWT** (no service
  auth), those calls must still carry the logged-in user's token from the browser session. More
  moving parts. Only use if you want Deepgram to manage turn-taking end-to-end.

This guide documents **(A)** as the primary path (it needs zero extra backend work) and notes (B)
where relevant.

---

## 2. Prerequisites

- **Deepgram API key** — get one at console.deepgram.com ($200 free credit covers STT + TTS). Do
  **not** ship the raw key in client JS in production; see §7 (Security) for the ephemeral-token
  pattern.
- **User must be logged in** — all backend calls need `Authorization: Bearer <accessToken>` from
  `POST /api/auth/login`.
- **A resume must exist** — either an existing RESUME Document, or upload one (see §4, step 2).
- Backend base URL, e.g. `http://localhost:4000`.

### Deepgram SDK version — use **v3 (`@deepgram/sdk@^3.13`)**, not v5

Install exactly:
```bash
npm install @deepgram/sdk@^3.13
```
**Why v3, not v5** (decided — this doc's code targets v3):
- This guide's reference code targets the **v3 browser API** — `createClient(key)`,
  `client.listen.live({...})`, `LiveTranscriptionEvents.Transcript` / `UtteranceEnd`,
  `client.speak.request({ text }, { model })`. It maps 1:1 to v3.
- v3 is mature and battle-tested for **browser STT/TTS** — the vast majority of tutorials and
  Deepgram's own browser examples use it. Fewer surprises, easier debugging.
- v5 (5.5) is a major rewrite (Fern-generated typed clients: `listen`, `read`, `speak`, `agent`)
  with sparse browser examples today; the code below would **not** map cleanly.
- v5's headline addition is a first-class **`agent` client** — but that is **Path B** (Deepgram runs
  the whole conversation), which we deliberately did **not** choose. So v5's main advantage doesn't
  apply to Path A.

> **Upgrade path (future):** if the conversation feels too rigid and you decide to move to **Path B**
> (Deepgram Voice Agent runs turn-taking/interruptions end-to-end), switch to **SDK v5** and use its
> `agent` client — and rewrite §5–§6 around it. **The backend does not change** (same `/start`,
> `/next-question`, `/answers`, scoring, and report endpoints), so this is a voice-layer-only
> migration you can do later with low risk.

---

## 3. The backend endpoints this feature uses

All under `/api/ai-interviews`, all require `Authorization: Bearer <token>`. Responses use the
`{ status, code, message, data }` envelope. **Heads-up on `data` shape** (it's inconsistent across
the module — see the main interview doc §3): some return the object at `data`, some at
`data.metadata`. The table's "unwrap" column tells you where the payload is.

| Step | Method + Path | Purpose | Payload at |
|------|---------------|---------|------------|
| Create | `POST /` | Create interview | `data` (raw) |
| Attach resume (ref) | `PUT /:id/resume` | Link an existing RESUME Document | `data.metadata` |
| Attach resume (upload) | `POST /:id/resume/upload` | Upload PDF/DOCX → new RESUME Document + link | `data.metadata` |
| Attach job | `POST /:id/job` | Add job description | `data.metadata` |
| Generate questions | `POST /:id/ai-questions` | **AI** — resume+job → questions | `data.metadata` |
| **Start** | `POST /:id/start` | Set status STARTED + startedAt | `data.metadata` |
| **Next question** | `GET /:id/next-question` | The next unanswered question | `data` (raw) |
| Submit answer | `POST /:id/answers` | Save the transcript as an answer | `data` (raw) |
| Evaluate answer | `POST /:answerId/openai` | **AI** — score one answer | `data.metadata` |
| Progress | `GET /:id/progress` | Counts + % | `data` (raw) |
| Generate result | `POST /:id/result/openai` | **AI** — final report | `data.metadata` |
| Summary | `GET /:id/summary` | Full summary | `data` (raw) |

> The **`/start`** and **`/next-question`** endpoints were added specifically for this voice flow.
> `/next-question` returns `{ nextQuestion: <question|null>, remaining: <int>, completed: <bool> }` —
> use it to drive the loop instead of tracking order yourself.

### Key request/response shapes

**`GET /:id/next-question`** →
```jsonc
{ "status":200, "code":"HTTP_200_OK", "message":"Next question fetched successfully.",
  "data": {
    "nextQuestion": { "id":"uuid", "interviewId":"uuid", "question":"Tell me about…",
                      "expectedAnswer": {…}|null, "order":1, "createdAt":"ISO" },
    "remaining": 5,
    "completed": false
  } }
```
When done: `"nextQuestion": null, "remaining": 0, "completed": true`.

**`POST /:id/answers`** — body:
```jsonc
{ "questionId": "uuid",              // required
  "answer": { "text": "<transcript>" },  // the Deepgram transcript goes here
  "duration": 42 }                   // seconds the candidate spoke (optional)
```
→ `data` = the created answer (incl. its `id`, needed for scoring). **One answer per question** — to
revise, use `PUT /answers/:answerId`, not another POST (a second POST errors "Answer already exists").

**`POST /:answerId/openai`** (note: path param is the **answer** id) → `data.metadata` = answer with
`score` (Float) and `answer.feedback / .strengths[] / .weaknesses[]`.

---

## 4. The full flow to implement

### Phase 1 — Setup (before voice starts; normal forms/buttons, not voice)
1. **Create interview** → `POST /` with `{ title, difficulty, interviewType }`. Keep `interviewId`.
2. **Attach a resume**:
   - existing: `PUT /:id/resume` with `{ documentId }`, or
   - upload: `POST /:id/resume/upload` (multipart, field `file`, PDF/DOCX ≤10MB).
3. **Attach a job** → `POST /:id/job` with `{ jobTitle, jobDescription, ... }`.
4. **Generate questions** → `POST /:id/ai-questions` (AI, takes a few seconds — show a spinner).

### Phase 2 — The voice interview loop
5. **Start** → `POST /:id/start` (records STARTED + startedAt). Initialize the Deepgram voice session.
6. **Loop until `completed`:**
   1. `GET /:id/next-question`. If `completed === true` → break to Phase 3.
   2. **Speak** `nextQuestion.question` via Deepgram TTS (Aura). Track `nextQuestion.id`.
   3. **Listen** — Deepgram STT streams the candidate's speech; on turn-end you get the final
      transcript. Measure `duration` (seconds spoken) if you can.
   4. `POST /:id/answers` with `{ questionId: nextQuestion.id, answer: { text: transcript }, duration }`.
      Keep the returned answer `id`.
   5. *(Optional, can be deferred to the end)* `POST /:answerId/openai` to score that answer.
   6. Update a progress bar from `GET /:id/progress` (or from `remaining`).
7. Provide a **manual "next / skip / repeat"** control too — voice turn-detection isn't perfect, so
   let the user re-ask or move on.

### Phase 3 — Wrap up
8. **Generate the report** → `POST /:id/result/openai` (AI; validates all questions answered — if you
   skipped scoring per-answer, that's fine, the report re-reads the answers). Spinner.
9. **Show results** → `GET /:id/summary` → render `overallScore`, sub-scores
   (`communication/technical/confidence/grammar`), `strengths[]`, `weaknesses[]`, `recommendation[]`,
   and per-question answers with their `score`/`feedback`.

---

## 5. Reference orchestrator (TypeScript, path A)

```ts
const BASE = "http://localhost:4000/api/ai-interviews";

async function api<T = any>(path: string, opts: { method?: string; token: string; body?: any } ) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: { Authorization: `Bearer ${opts.token}`, ...(opts.body ? { "Content-Type": "application/json" } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || (typeof json.data === "string" ? json.data : `HTTP ${res.status}`));
  return json as { status: number; code: string; message: string; data: any };
}
// payload lives at data.metadata for some endpoints, at data for others
const unwrap = (env: { data: any }) =>
  env.data && typeof env.data === "object" && "metadata" in env.data && "pagination" in env.data
    ? env.data.metadata : env.data;

async function runVoiceInterview(interviewId: string, token: string, voice: DeepgramVoice) {
  await api(`/${interviewId}/start`, { method: "POST", token });

  while (true) {
    const nq = (await api(`/${interviewId}/next-question`, { token })).data;
    if (nq.completed || !nq.nextQuestion) break;

    const q = nq.nextQuestion;
    await voice.speak(q.question);                       // Deepgram TTS
    const { transcript, seconds } = await voice.listen(); // Deepgram STT (resolves on turn-end)

    await api(`/${interviewId}/answers`, {
      method: "POST", token,
      body: { questionId: q.id, answer: { text: transcript }, duration: seconds },
    });
    // optional live scoring:
    // const ans = unwrap(await api(`/${interviewId}/answers`, ...)); await api(`/${ans.id}/openai`, { method:"POST", token });
  }

  await api(`/${interviewId}/result/openai`, { method: "POST", token }); // AI report
  return unwrap(await api(`/${interviewId}/summary`, { token }));
}
```

`DeepgramVoice` is your thin wrapper around the Deepgram browser SDK exposing `speak(text)` and
`listen(): Promise<{ transcript, seconds }>`. See §6.

---

## 6. The Deepgram voice layer (`speak` / `listen`)

Use Deepgram's official JS SDK / WebSocket APIs in the browser:

- **TTS (Aura-2) — `speak(text)`:** `client.speak.request({ text }, { model: "aura-2-..." })` — get an
  audio stream and play it through an `<audio>` element / Web Audio. Resolve the promise when playback
  ends.
- **STT (Nova-3, or Flux) — `listen()`:** `client.listen.live({ model: "nova-3", ... })` — capture the
  mic (`getUserMedia`), stream audio to Deepgram's live STT WebSocket, accumulate interim transcripts
  (`LiveTranscriptionEvents.Transcript`), and **resolve on `UtteranceEnd`** (Deepgram's turn signal).
  Return the final transcript and elapsed seconds. **Tip:** consider the **Flux** model here — its
  built-in turn detection makes Path A feel much less robotic without moving to Path B.
- **Barge-in (optional but nice):** if the mic detects speech while TTS is playing, stop playback and
  start listening — so the candidate can interrupt.

> Path B alternative: instead of hand-rolling `speak`/`listen`, use **Deepgram's Voice Agent API**
> (single WebSocket that does STT + turn-taking + TTS, with a configurable LLM and function-calling).
> If you go this route, wire its function-calls to the same REST endpoints above, passing the user's
> JWT. Path A is simpler and recommended for the first version.

Implementation notes:
- Request mic permission up front (before the loop) so the first question doesn't stall.
- Handle the "no speech / silence timeout" case → let the user retry that question.
- Keep a visible transcript on screen so the candidate can confirm what was heard.

---

## 7. Security & config (don't skip)

- **Never expose your raw Deepgram API key in production client JS.** Deepgram supports **short-lived
  scoped tokens** — add a tiny backend route (or serverless function) that mints an ephemeral
  Deepgram token for the logged-in user, and have the browser use that. (This is the one small piece
  of backend you *may* add later; it is not part of the interview module.)
- **CORS:** the production frontend origin must be in the backend's `CORS_ORIGIN` env (comma-separated
  list), or browser calls will be blocked. This is a deploy-config change, not code.
- **JWT expiry:** access tokens are short-lived (15 min). A long interview may outlast one — implement
  refresh via `POST /api/auth/refresh-token` and retry on `401`.

---

## 8. Error & edge-case handling

- **AI endpoints are slow & can fail** (`/ai-questions`, `/:answerId/openai`, `/result/openai`) — they
  call OpenAI synchronously (no streaming). Show spinners; on `500/503` show a retry. If the backend
  returns an OpenAI-key error, surface "AI service unavailable" and let the user retry.
- **One answer per question** — if `POST /:id/answers` returns "Answer already exists", the question
  was already answered; use `PUT /answers/:answerId` to overwrite with a corrected transcript.
- **Empty / garbled transcript** — let the user re-record before submitting.
- **`/result/openai` requires all questions answered** — it 400s otherwise; use `remaining` from
  `/next-question` to only enable "Finish" when `completed`.
- **Interview not owned / not found** → `404` (backend now scopes by user). Treat as "interview
  unavailable".
- **Mid-interview token expiry** → refresh + retry the failed call; don't lose the transcript (buffer
  it client-side until the POST succeeds).

---

## 9. Build checklist

- [ ] **Auth**: attach Bearer token to every call; refresh on 401; keep the user logged in.
- [ ] **Setup UI** (non-voice): create interview → attach resume (pick existing OR upload) → attach
      job → generate questions (spinner).
- [ ] **Deepgram voice wrapper**: `speak(text)` (Aura TTS) and `listen()` (Nova STT, resolve on
      utterance-end), mic permission, optional barge-in.
- [ ] **Interview loop**: `/start` → repeat[`/next-question` → speak → listen → `/answers`] until
      `completed`; live progress bar; manual next/repeat/skip controls; on-screen transcript.
- [ ] **Scoring**: either per-answer (`/:answerId/openai`) live, or skip and rely on `/result/openai`.
- [ ] **Results screen**: `/result/openai` then `/summary` → overallScore + sub-scores +
      strengths/weaknesses/recommendation + per-question feedback.
- [ ] **Ephemeral Deepgram token** endpoint before production (don't ship the raw key).
- [ ] **CORS**: add the frontend origin to backend `CORS_ORIGIN` for each environment.
- [ ] **Error/edge states**: AI failures, silence, duplicate answer, token expiry mid-interview.

---

## 10. Quick reference — the loop in one glance

```
POST   /:id/start                     → STARTED + startedAt
loop:
  GET  /:id/next-question             → { nextQuestion, remaining, completed }
       break if completed
  (TTS) speak nextQuestion.question
  (STT) listen → transcript, seconds
  POST /:id/answers { questionId, answer:{text:transcript}, duration:seconds }
  (opt) POST /:answerId/openai        → score this answer
POST   /:id/result/openai             → final AI report
GET    /:id/summary                   → render scores + feedback
```
