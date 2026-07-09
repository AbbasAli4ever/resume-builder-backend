# AI Interview — Frontend Integration Guide

Everything needed to build the frontend for the **AI Interview** module (mock-interview engine):
create an interview, attach a resume + job description, generate questions with AI, submit answers,
have AI score each answer, generate an overall AI report, and track progress/summary.

This guide is self-contained — hand it to another agent to implement the whole module.

> Scope: the `/api/ai-interviews/*` module only. (The separate `/api/ai-agent/*` chat module is
> covered in `AI_AGENT_FRONTEND_INTEGRATION.md`.)

---

## 1. Overview & lifecycle

An **AIInterview** is the root object. A typical flow:

1. **Create** an interview (`POST /`) → status `DRAFT`.
2. **Assign a resume** by referencing an existing Document id (`PUT /:id/resume`) → status `RESUME_SELECTED`.
3. **Add a job description** (`POST /:id/job`) → status `JOB_SELECTED`.
4. **Generate questions with AI** (`POST /:id/ai-questions`) — uses resume + job + difficulty/type.
   (Or add/edit questions manually via the questions endpoints.)
5. **Start answering**: create an answer per question (`POST /:id/answers`), optionally **score each
   answer with AI** (`POST /:answerId/openai`).
6. **Track progress** (`GET /:id/progress`).
7. **Generate the AI result/report** (`POST /:id/result/openai`) → auto-sets status `COMPLETED`.
   (Or create/edit the result manually.)
8. **Read summary** (`GET /:id/summary`).

**Base URL**
```
http://localhost:4000        (local dev)
```
All routes are prefixed with `/api/ai-interviews`.

---

## 2. Authentication

**Every** endpoint requires a valid JWT access token (from `POST /api/auth/login`):
```
Authorization: Bearer <accessToken>
```
- `req.userId` is derived from the token; all data is automatically scoped to the current user.
- `creditsChecker` is **not active** on this module (imported but commented out) — AI endpoints do
  **not** consume credits here, unlike the AI Agent chat module.
- A resume can be attached two ways: by **referencing an existing Document id** (`PUT /:id/resume`,
  endpoint 9) **or** by **uploading a PDF/DOCX file** (`POST /:id/resume/upload`, endpoint 9b) which
  parses the file into a new RESUME Document and links it. The upload endpoint is the only one in
  this module that uses `multipart/form-data`.

---

## 3. Response envelope (read this first)

All endpoints return the **`SyntaxilitYAPIResponseManager` envelope**:
```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",     // or HTTP_201_CREATED, HTTP_404_NOT_FOUND, ...
  "message": "…",
  "data": /* payload — SHAPE VARIES, see below */
}
```

⚠️ **The `data` shape is inconsistent across endpoints.** Handle these three cases:

| Case | Where `data` holds the payload | Which endpoints |
|------|--------------------------------|-----------------|
| **A. Raw object** | `data` is the object directly | `POST /` (createInterview) |
| **B. Real paginated list** | `data.metadata` = array, `data.pagination` = real paging | `GET /` (list interviews), `GET /:id/questions`, `GET /:id/answers` |
| **C. Single object wrapped in dummy pagination** | `data.metadata` = the object, `data.pagination` = `{total:1,page:1,limit:1,totalPages:1,hasNextPage:false,hasPrevPage:false}` | **Most** single-item endpoints: get/update interview, generate-questions, evaluate-answer, generate-result, all resume/job methods, all single question methods |
| **D. `data: null`** | payload is null | delete endpoints, and `POST/PUT` job/interview single-item deletes |

**Recommended frontend helper:** a `unwrap(res)` that returns
`res.data?.metadata !== undefined ? res.data.metadata : res.data`. That handles A, C, and the list
part of B. For B lists, also read `res.data.pagination`.

### Pagination
`?page` (default **1**) and `?limit` (default **100** in code — the Swagger docs saying 10 are
wrong). `pagination` object:
```jsonc
{ "total": 42, "page": 1, "limit": 100, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
```

### Known backend quirks to code defensively around
1. **404 arg-order bug** on `GET /:id` (getInterviewById): when not found it returns
   `{ "status": 404, "code": "HTTP_404_NOT_FOUND", "message": null, "data": "AI Interview not found." }`
   — the message is in `data`, not `message`. Read the not-found text from `data` as a fallback.
2. **`getJob`** has an ineffective null-check server-side; treat a missing job as "no job yet".
3. Errors from services throw with a `statusCode` and go through global error middleware — expect a
   generic error body on failures; always guard on the HTTP status.

---

## 4. Data model (response object shapes)

These are the Prisma models — the objects you receive as `data` / `data.metadata`.

### Enums
- **InterviewStatus:** `DRAFT`, `RESUME_SELECTED`, `JOB_SELECTED`, `READY`, `STARTED`, `PAUSED`, `COMPLETED`, `CANCELLED`
- **InterviewDifficulty:** `EASY`, `MEDIUM`, `HARD`
- **InterviewType:** `HR`, `TECHNICAL`, `BEHAVIORAL`, `MIXED`
- **DocumentType** (resume link): `RESUME`, `COVER_LETTER`, `RESIGNATION_LETTER`

### AIInterview
```jsonc
{
  "id": "uuid",
  "userId": "uuid",
  "title": "Senior Backend Interview",     // nullable; default "Untitled Interview"
  "status": "DRAFT",
  "difficulty": "MEDIUM",                   // default MEDIUM
  "interviewType": "MIXED",                 // default MIXED
  "duration": 30,                           // minutes, nullable; default 30
  "totalQuestions": 10,                     // nullable; default 10
  "resumeId": "uuid|null",
  "startedAt": "ISO|null",
  "completedAt": "ISO|null",
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```
**`GET /:id` (getInterviewById)** additionally includes: `resume` (full Document), `job` (full),
`questions` (ordered by `order asc`), `answers` (full), `result` (full).
**`GET /` (list)** each row includes: `resume {id,name}`, `job {id,companyName,jobTitle}`,
`result {overallScore}`.

### AIInterviewJob
```jsonc
{ "id":"uuid", "interviewId":"uuid", "companyName":"Acme|null", "jobTitle":"Backend Engineer",
  "location":"Remote|null", "employmentType":"Full-time|null", "jobDescription":"…",
  "createdAt":"ISO", "updatedAt":"ISO" }
```

### AIInterviewQuestion
```jsonc
{ "id":"uuid", "interviewId":"uuid", "question":"…", "expectedAnswer": {…}|null,
  "order": 1, "createdAt":"ISO" }
```

### AIInterviewAnswer
```jsonc
{ "id":"uuid", "interviewId":"uuid", "questionId":"uuid",
  "answer": { "text":"…" }|null,   // JSON; after AI eval also holds feedback/strengths/weaknesses
  "duration": 0,                    // seconds, nullable; default 0
  "score": 8.5|null,                // Float
  "createdAt":"ISO",
  "question": { …AIInterviewQuestion }  // included on create/get/update/list answers
}
```

### AIInterviewResult
```jsonc
{ "id":"uuid", "interviewId":"uuid",
  "overallScore": 82.0, "communication": 80, "technical": 85, "confidence": 78, "grammar": 88,
  "recommendation": ["…"], "strengths": ["…"], "weaknesses": ["…"],   // JSON arrays
  "createdAt":"ISO" }
```

---

## 5. Endpoints

All require `Authorization: Bearer <token>`. `:id` = interview id unless noted.

| # | Method | Path | Purpose | `data` shape |
|---|--------|------|---------|--------------|
| 1 | POST | `/` | Create interview | A (raw) |
| 2 | GET | `/` | List interviews (paginated) | B (list) |
| 3 | GET | `/:id` | Get one interview (with relations) | C (wrapped) |
| 4 | PUT | `/:id` | Update interview | C |
| 5 | DELETE | `/:id` | Delete interview | D (null) |
| 6 | POST | `/:aiInterviewId/ai-questions` | **AI**: generate questions | C |
| 7 | POST | `/:answerId/openai` | **AI**: evaluate one answer | C |
| 8 | POST | `/:aiInterviewId/result/openai` | **AI**: generate result/report | C |
| 9 | PUT | `/:id/resume` | Assign resume (by documentId) | C |
| 9b | POST | `/:id/resume/upload` | **Upload a resume file** (PDF/DOCX) → creates RESUME Document + assigns | C |
| 10 | GET | `/:id/resume` | Get assigned resume | C |
| 11 | DELETE | `/:id/resume` | Remove resume | C |
| 12 | POST | `/:id/job` | Create job description | C |
| 13 | GET | `/:id/job` | Get job description | C |
| 14 | PUT | `/:id/job` | Update job description | C |
| 15 | DELETE | `/:id/job` | Delete job description | D (null) |
| 16 | POST | `/:id/questions` | Create question (manual) | C |
| 17 | GET | `/:id/questions` | List questions | B (list) |
| 18 | GET | `/questions/:questionId` | Get one question | C |
| 19 | PUT | `/questions/:questionId` | Update question | C |
| 20 | DELETE | `/questions/:questionId` | Delete question | C (metadata null) |
| 21 | PATCH | `/:id/questions/reorder` | Reorder questions | C |
| 22 | POST | `/:id/answers` | Create answer | A (raw) |
| 23 | GET | `/:id/answers` | List answers | B (list) |
| 24 | GET | `/answers/:answerId` | Get one answer | A (raw) |
| 25 | PUT | `/answers/:answerId` | Update answer | A (raw) |
| 26 | DELETE | `/answers/:answerId` | Delete answer | D (null) |
| 27 | GET | `/:id/progress` | Progress stats | A (raw) |
| 28 | POST | `/:id/result` | Create result (manual) | A (raw) |
| 29 | GET | `/:id/result` | Get result | A (raw) |
| 30 | PUT | `/:id/result` | Update result | A (raw) |
| 31 | DELETE | `/:id/result` | Delete result | D (null) |
| 32 | GET | `/:id/summary` | Interview summary | A (raw) |

> **Route caveat:** `/questions/:questionId` and `/answers/:answerId` are literal-segment routes
> (not under `/:id/…`). Use exactly those paths for single question/answer by id.

---

### 5.1 Interviews

**1. POST `/` — Create interview**
Body (all optional; defaults applied):
```jsonc
{ "title":"Senior Backend Interview", "difficulty":"MEDIUM",
  "interviewType":"TECHNICAL", "duration":30, "totalQuestions":10 }
```
→ `201`, `data` = the raw AIInterview (status `DRAFT`).

**2. GET `/` — List interviews** · query `?page&limit` → `200`, `data.metadata` = array of interviews
(each with `resume{id,name}`, `job{id,companyName,jobTitle}`, `result{overallScore}`),
`data.pagination` = real paging.

**3. GET `/:id` — Get one** → `200`, `data.metadata` = full interview + relations
(`resume`, `job`, `questions[]`, `answers[]`, `result`). Not found → 404 (message in `data`, see §3).

**4. PUT `/:id` — Update** · body any of `{title, difficulty, interviewType, duration, totalQuestions, status}`
→ `200`, `data.metadata` = updated interview.

**5. DELETE `/:id`** → `200`, `data: null`.

---

### 5.2 AI generation (no streaming — plain JSON, may take several seconds)

These call OpenAI server-side with **structured JSON output** (model `OPENAI_MODEL` or default
`gpt-4.1-mini`). They are **synchronous** — one HTTP request, one JSON response, **no SSE**. Show a
loading spinner; responses can take several seconds.

**6. POST `/:aiInterviewId/ai-questions` — Generate questions**
Requires the interview to have a resume + job attached. Server wipes existing answers+questions,
generates new ones from `{resume.content, job, interview}`, saves them (order = index+1).
→ `200`, `data.metadata` = fresh questions array (each `{id, interviewId, question, expectedAnswer, order, createdAt}`).
Errors: 404 (interview/resume/job missing), 401, 503/500 (OpenAI failure).

**7. POST `/:answerId/openai` — Evaluate one answer** *(path param is the **answer** id)*
Scores the submitted answer, merges AI feedback into it.
→ `200`, `data.metadata` = updated answer with `score` (Float) and `answer` JSON now containing
`feedback`, `strengths[]`, `weaknesses[]`.

**8. POST `/:aiInterviewId/result/openai` — Generate result/report**
Validates all questions are answered, generates the overall report, **upserts** the result, and
(via the flow) marks the interview complete.
→ `200`, `data.metadata` = AIInterviewResult
(`overallScore, communication, technical, confidence, grammar, recommendation[], strengths[], weaknesses[]`).

---

### 5.3 Resume (by reference — no upload)

**9. PUT `/:id/resume` — Assign resume (by reference)**
```jsonc
{ "documentId": "uuid-of-a-RESUME-document" }
```
Server validates the Document belongs to the user and is `documentType: "RESUME"`, sets `resumeId`,
status → `RESUME_SELECTED`. → `200`, `data.metadata` = updated interview with `resume` (full Document).

**9b. POST `/:id/resume/upload` — Upload a resume file** ✅ *(implemented & tested)*
`Content-Type: multipart/form-data`, single field **`file`** — **PDF or DOCX, ≤ 10 MB**.
The server parses the file (via `pdf-parse`/`mammoth`), creates a new `Document` with
`documentType: "RESUME"` and `content: { text: <parsed text> }` (name derived from the uploaded
file name, extension stripped), links it to the interview (`resumeId`), and sets status →
`RESUME_SELECTED`.
→ `200`, envelope **case C**: `data.metadata` = updated interview with `resume` (the **full new
Document**, including its new `id` and `content.text`), plus a dummy `data.pagination`.

Example success (`data.metadata`):
```jsonc
{
  "id": "interview-uuid",
  "status": "RESUME_SELECTED",
  "resumeId": "new-document-uuid",
  "resume": {
    "id": "new-document-uuid",
    "name": "resume",                 // from filename "resume.docx"
    "documentType": "RESUME",
    "content": { "text": "Abbas Ali - Senior Backend Engineer. Skills: …" },
    "createdAt": "ISO", "updatedAt": "ISO"
    // …other Document fields
  }
  // …other interview fields
}
```
Errors (all via the standard envelope):
- `400` `"Resume file is required."` — no file sent.
- `400` `"Only PDF and DOCX files are allowed."` — wrong extension.
- `400` (multer) — file exceeds 10 MB, or `"Unable to read the uploaded document."` if parsing fails.
- `404` `"Interview not found."` — interview missing / not owned.
- `401` — missing/invalid token.

> This is the counterpart to endpoint 9: use **9b** when the user uploads a new file, use **9** when
> they pick an existing resume Document. Both leave the interview in `RESUME_SELECTED`. Frontend
> upload rules: accept `.pdf`/`.docx` only, validate ≤ 10 MB before sending, send as
> `multipart/form-data` with the field name `file` (do **not** set `Content-Type` manually — let the
> browser set the multipart boundary).

**10. GET `/:id/resume`** → `200`, `data.metadata` = `{id, name, experience, documentType, createdAt, updatedAt}` (not full content).

**11. DELETE `/:id/resume`** → clears `resumeId`, status → `DRAFT`. → `200`, `data.metadata` = updated interview.

> To let users pick a resume, list their documents via `GET /api/me/dashboard` (returns `resumes[]`)
> and pass the chosen `id` as `documentId`.

---

### 5.4 Job description

**12. POST `/:id/job` — Create**
```jsonc
{ "jobTitle":"Backend Engineer", "jobDescription":"…",   // required
  "companyName":"Acme", "location":"Remote", "employmentType":"Full-time" }  // optional
```
Fails 400 if a job already exists for the interview. Sets status → `JOB_SELECTED`.
→ `201`, `data.metadata` = job.

**13. GET `/:id/job`** → `200`, `data.metadata` = job (or null-ish if none).
**14. PUT `/:id/job`** · body any of the job fields → `200`, `data.metadata` = updated job.
**15. DELETE `/:id/job`** → status → `RESUME_SELECTED`. → `200`, `data: null`.

---

### 5.5 Questions (manual CRUD)

**16. POST `/:id/questions`** · `{ "question":"…", "expectedAnswer": {…}, "order": 1 }` (only
`question` required; `expectedAnswer` default null, `order` default 1) → `201`, `data.metadata` = question.
**17. GET `/:id/questions`** → `200`, `data.metadata` = array ordered by `order asc`; real pagination fields present.
**18. GET `/questions/:questionId`** → `200`, `data.metadata` = question (interview object stripped).
**19. PUT `/questions/:questionId`** · `{question?, expectedAnswer?, order?}` → `200`, `data.metadata` = updated question.
**20. DELETE `/questions/:questionId`** → `200`, `data.metadata: null`.
**21. PATCH `/:id/questions/reorder`**
```jsonc
{ "questions": [ { "id":"uuid", "order":1 }, { "id":"uuid", "order":2 } ] }
```
→ `200`, `data.metadata` = full reordered list.

---

### 5.6 Answers

**22. POST `/:id/answers` — Create answer**
```jsonc
{ "questionId":"uuid",              // required
  "answer": { "text":"my answer" }, // JSON, optional (default null)
  "duration": 45,                    // seconds, optional (default 0)
  "score": null }                    // optional
```
**One answer per question** — creating a second for the same question fails ("Answer already exists").
→ `201`, `data` (raw) = answer **with `question` included**.

**23. GET `/:id/answers`** → `200`, `data.metadata` = answers array (each with `question`), ordered `createdAt asc`; real pagination.
**24. GET `/answers/:answerId`** → `200`, `data` (raw) = answer with `question`.
**25. PUT `/answers/:answerId`** · `{answer?, duration?, score?}` → `200`, `data` (raw) = updated answer.
**26. DELETE `/answers/:answerId`** → `200`, `data: null`.
**27. GET `/:id/progress`** → `200`, `data` (raw):
```jsonc
{ "totalQuestions": 10, "answeredQuestions": 4, "remainingQuestions": 6,
  "progressPercentage": 40, "completed": false }
```

---

### 5.7 Result (manual CRUD + summary)

**28. POST `/:id/result` — Create result manually**
```jsonc
{ "overallScore":82, "communication":80, "technical":85, "confidence":78, "grammar":88,
  "recommendation":["…"], "strengths":["…"], "weaknesses":["…"] }   // all optional
```
Fails if a result already exists. **Side effect:** interview status → `COMPLETED`, `completedAt` set.
→ `201`, `data` (raw) = result.

**29. GET `/:id/result`** → `200`, `data` (raw) = result (or null if none).
**30. PUT `/:id/result`** · same fields as create → `200`, `data` (raw) = updated result.
**31. DELETE `/:id/result`** → **side effect:** status → `STARTED`, `completedAt` cleared. → `200`, `data: null`.
**32. GET `/:id/summary`** → `200`, `data` (raw):
```jsonc
{ "interviewId":"uuid", "title":"…", "status":"COMPLETED",
  "resume": { "id":"uuid", "name":"…" }, "job": { …full job },
  "totalQuestions": 10, "answeredQuestions": 10, "unansweredQuestions": 0,
  "result": { …full AIInterviewResult },
  "startedAt":"ISO|null", "completedAt":"ISO|null", "createdAt":"ISO" }
```

---

## 6. Reference API client (TypeScript)

```ts
const BASE = "http://localhost:4000/api/ai-interviews";

async function api<T = any>(
  path: string,
  { method = "GET", token, body }: { method?: string; token: string; body?: any } = { token: "" }
): Promise<{ status: number; code: string; message: string | null; data: T }> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    // note the 404 arg-order quirk: message may be null and text may be in data
    throw new Error(json.message || (typeof json.data === "string" ? json.data : `Request failed (${res.status})`));
  }
  return json;
}

// unwrap the inconsistent `data` shape (raw object OR { metadata, pagination })
function unwrap<T = any>(env: { data: any }): T {
  const d = env.data;
  return d && typeof d === "object" && "metadata" in d && "pagination" in d ? d.metadata : d;
}

// examples
const created   = unwrap(await api("/", { method: "POST", token, body: { title: "Backend", interviewType: "TECHNICAL" } }));
const list      = await api("/?page=1&limit=20", { token });      // list.data.metadata, list.data.pagination
const withRel   = unwrap(await api(`/${id}`, { token }));
await api(`/${id}/resume`, { method: "PUT", token, body: { documentId } });
await api(`/${id}/job`, { method: "POST", token, body: { jobTitle, jobDescription } });
const questions = unwrap(await api(`/${id}/ai-questions`, { method: "POST", token })); // AI, slow
const answer    = unwrap(await api(`/${id}/answers`, { method: "POST", token, body: { questionId, answer: { text } } }));
const scored    = unwrap(await api(`/${answer.id}/openai`, { method: "POST", token }));  // AI eval (answerId!)
const progress  = unwrap(await api(`/${id}/progress`, { token }));
const result    = unwrap(await api(`/${id}/result/openai`, { method: "POST", token }));  // AI report, slow
const summary   = unwrap(await api(`/${id}/summary`, { token }));
```

---

## 7. Suggested build checklist

- [ ] **Auth**: attach Bearer token to every call; handle 401 (refresh via `/api/auth/refresh-token`).
- [ ] **`unwrap()` helper** for the A/C `data` shape; separate handling for B lists (read `data.pagination`).
- [ ] **Interview list + create** (endpoints 1–2): grid/table with status/difficulty/type chips, paging.
- [ ] **Interview detail** (endpoint 3): render relations (resume, job, questions, answers, result) + status.
- [ ] **Setup wizard**: assign resume (pick from `GET /api/me/dashboard` → `resumes[]`, send `documentId`) →
      add job → generate/edit questions.
- [ ] **AI actions with spinners** (endpoints 6–8): plain JSON (no SSE), can take seconds; disable buttons while pending, handle 503/500 OpenAI errors.
- [ ] **Answering flow** (22–27): one answer per question (guard duplicates), track duration, show progress bar from `GET /:id/progress`.
- [ ] **Per-answer AI feedback** (endpoint 7): display `score`, and `feedback/strengths/weaknesses` from the answer JSON. Remember the path param is the **answerId**.
- [ ] **Results screen** (28–32): render `overallScore` + sub-scores, `recommendation/strengths/weaknesses` arrays, and the summary counts.
- [ ] **Status handling**: reflect `InterviewStatus` transitions (assigning/removing resume/job and creating/deleting result change status server-side — re-fetch after those calls).
- [ ] **404 quirk**: on `GET /:id`, read not-found text from `data` when `message` is null.

---

## 8. Backend environment (reference)

The AI endpoints call **OpenAI** with structured (`json_schema`) output. Backend `.env` needs:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o        # optional; module default is "gpt-4.1-mini"
```
No file parsing/upload here (resume is by Document reference). If AI endpoints return 503/500 with an
OpenAI-related message, flag missing/invalid `OPENAI_API_KEY`/`OPENAI_MODEL` to the backend team.

---

## 9. Quick reference — cURL

```bash
TOKEN=... ; ID=<interviewId>

# create
curl -X POST http://localhost:4000/api/ai-interviews/ -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Backend","interviewType":"TECHNICAL"}'

# list
curl "http://localhost:4000/api/ai-interviews/?page=1&limit=20" -H "Authorization: Bearer $TOKEN"

# assign resume by reference (existing RESUME document)
curl -X PUT http://localhost:4000/api/ai-interviews/$ID/resume -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"documentId":"<docId>"}'
# OR upload a resume file (PDF/DOCX) -> creates the RESUME document + assigns it
curl -X POST http://localhost:4000/api/ai-interviews/$ID/resume/upload -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/resume.pdf"
curl -X POST http://localhost:4000/api/ai-interviews/$ID/job -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"jobTitle":"Backend Engineer","jobDescription":"..."}'

# AI: generate questions -> answer -> evaluate -> result
curl -X POST http://localhost:4000/api/ai-interviews/$ID/ai-questions -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:4000/api/ai-interviews/$ID/answers -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"questionId":"<qid>","answer":{"text":"..."},"duration":45}'
curl -X POST http://localhost:4000/api/ai-interviews/<answerId>/openai -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:4000/api/ai-interviews/$ID/result/openai -H "Authorization: Bearer $TOKEN"

# progress + summary
curl http://localhost:4000/api/ai-interviews/$ID/progress -H "Authorization: Bearer $TOKEN"
curl http://localhost:4000/api/ai-interviews/$ID/summary  -H "Authorization: Bearer $TOKEN"
```
