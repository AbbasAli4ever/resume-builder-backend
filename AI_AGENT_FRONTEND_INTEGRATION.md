# AI Resume Agent — Frontend Integration Guide

This document describes **everything** needed to build the frontend for the **AI Resume Agent**
module (Rezi.ai-style resume chat assistant). It covers every endpoint, request/response shape,
the **Server-Sent Events (SSE) streaming protocol** for the chat endpoint, file upload rules,
auth, error handling, and the data model.

> Scope: the `/api/ai-agent/*` module only. (The separate `/api/ai-interviews/*` module is not
> covered here.)

---

## 1. Overview

The AI Agent lets a user chat with an assistant that analyzes and improves their resume /
cover letter / resignation letter. A conversation can be seeded from:

- an **existing stored document** (`documentId`), and/or
- a **freshly uploaded file** (PDF / DOCX), and/or
- just a **text prompt**.

The assistant **streams** its answer token-by-token over SSE, then returns a final Markdown
answer. Conversations and messages are persisted, so the UI can list past conversations and
reopen them.

**Base URL**
```
http://localhost:4000        (local dev)
```
All routes below are prefixed with `/api/ai-agent`.

---

## 2. Authentication

Every AI Agent endpoint requires a valid **JWT access token** (the same token returned by
`POST /api/auth/login`).

Send it as a Bearer token:
```
Authorization: Bearer <accessToken>
```

Notes from the backend auth middleware:
- The token may also be passed as `?token=` query param or a `token` body field, but **prefer the
  `Authorization` header**.
- `401 { "error": "Invalid or expired token" }` → refresh via `POST /api/auth/refresh-token` and retry.
- `401 { "error": "Logged out" }` → the user's refresh token was cleared; send them to login.

### Credits
`POST /api/ai-agent/chat` also passes through a **credits check** (`creditsChecker`):
- If the user has `freeTrials > 0`, one free trial is consumed per chat call.
- Otherwise an active subscription with remaining tries is consumed.
- If neither is available → **`403 { "error": "Insufficient credits" }`**. The UI should surface
  an "out of credits / upgrade" state.

The other three endpoints (list/get/delete conversations) do **not** consume credits.

---

## 3. Two response envelope styles ⚠️

This module mixes two response formats — handle both.

**A. Standard JSON envelope** (used by `GET /conversations` and `GET /conversations/:id`):
```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Conversations fetched successfully.",
  "data": { /* payload */ }
}
```
Error variant (e.g. 404, 500) uses the same shape with the matching `status`/`code` and the
payload usually empty. So read `response.data` for success.

**B. Plain `{ success, message }`** (used by `DELETE /conversations/:id`):
```jsonc
{ "success": true,  "message": "Conversation deleted successfully." }
{ "success": false, "message": "Conversation not found." }   // 404 / 500
```

**C. SSE stream** (used by `POST /chat`) — see §5.

---

## 4. Endpoints

| # | Method | Path | Auth | Credits | Response type |
|---|--------|------|------|---------|---------------|
| 1 | POST | `/api/ai-agent/chat` | ✅ | ✅ consumes | **SSE stream** |
| 2 | GET | `/api/ai-agent/conversations` | ✅ | — | JSON envelope (paginated) |
| 3 | GET | `/api/ai-agent/conversations/:id` | ✅ | — | JSON envelope (paginated messages) |
| 4 | DELETE | `/api/ai-agent/conversations/:id` | ✅ | — | `{ success, message }` |

---

### 4.1 POST `/api/ai-agent/chat` — Start or continue a chat (SSE streaming)

Starts a new conversation (if no `conversationId`) or continues an existing one, then streams
the assistant's answer.

**Content-Type:** `multipart/form-data` (because a file may be attached). Even with no file,
send it as multipart form data.

**Form fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | string | **yes** | The user's message. Also used as the conversation title (first 80 chars) when creating a new conversation. |
| `conversationId` | string (uuid) | no | Continue an existing conversation. Omit/null to start a new one. |
| `documentId` | string (uuid) | no | Attach a stored document as context. Its `sectionContent` + `content.text` are fed to the model. If a file is also uploaded, the file's extracted text is saved back into this document's `content.text`. |
| `file` | binary | no | A resume/CV/cover/resignation file to analyze. **PDF or DOCX only**, max **10 MB**. (`.doc` is declared allowed but only `.pdf`/`.docx` are actually parsed — treat `.doc` as unsupported.) |

**Validation / errors:**
- Missing `prompt` → SSE `error` event `"Prompt is required."`
- `conversationId` not found (or not owned by user) → SSE `error` `"Conversation not found."`
- `documentId` not found (or not owned) → SSE `error` `"Document not found."`
- Bad file type → multer rejects with `"Only PDF and DOCX files are allowed."` (this comes back as
  a normal HTTP error before streaming starts, not an SSE event).
- `403 Insufficient credits` (JSON, before streaming) if no credits.

**Response:** `200 OK` with `Content-Type: text/event-stream`. See §5 for the full event protocol.

---

### 4.2 GET `/api/ai-agent/conversations` — List conversations

Returns the user's conversations, most recently updated first, paginated.

**Query params:**
| Param | Default | Description |
|-------|---------|-------------|
| `page` | `1` | Page number |
| `limit` | `100` | Items per page |

**Response `200`:**
```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Conversations fetched successfully.",
  "data": {
    "metadata": [
      {
        "id": "8c6a7257-4e4f-4d7d-aed9-dfb89b73c5d6",
        "title": "Improve my resume for a Senior Backend...",
        "status": "ACTIVE",                       // ACTIVE | ARCHIVED (enum AIConversationStatus)
        "documentId": "77a01d62-82d5-4af9-bfa2-cb5b8205e53c", // or null
        "createdAt": "2026-07-07T10:00:00.000Z",
        "updatedAt": "2026-07-07T10:05:00.000Z",
        "_count": { "messages": 4 }               // number of messages in the conversation
      }
    ],
    "pagination": {
      "total": 12,
      "page": 1,
      "limit": 100,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

### 4.3 GET `/api/ai-agent/conversations/:id` — Get one conversation with messages

Returns a single conversation plus its messages (paginated, oldest first).

**Path param:** `id` — conversation uuid.
**Query params:** `page` (default 1), `limit` (default 100) — paginate the **messages**.

**Response `200`:**
```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Conversation fetched successfully.",
  "data": {
    "metadata": {
      "id": "8c6a7257-...",
      "title": "Improve my resume...",
      "status": "ACTIVE",
      "createdAt": "2026-07-07T10:00:00.000Z",
      "updatedAt": "2026-07-07T10:05:00.000Z",
      "document": {                       // null if no documentId
        "id": "77a01d62-...",
        "name": "My Resume",
        "documentType": "RESUME"          // RESUME | COVER_LETTER | RESIGNATION_LETTER
      },
      "messages": [
        {
          "id": "msg-uuid",
          "role": "user",                 // lowercased: "user" | "assistant" | "system"
          "content": "Improve my resume for a Senior Backend Developer role.",
          "createdAt": "2026-07-07T10:00:01.000Z"
        },
        {
          "id": "msg-uuid-2",
          "role": "assistant",
          "content": "Here is your improved resume...\n\n{ ...json... }",
          "createdAt": "2026-07-07T10:00:30.000Z"
        }
      ]
    },
    "pagination": { "total": 4, "page": 1, "limit": 100, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
  }
}
```

**Note on `content`:** it is normalized by the backend from a stored JSON blob. It resolves to
the first available of `content.text` → `content.response` → `content.prompt` → the raw object.
For assistant messages this is the full Markdown+JSON string the model produced (see §6).

**Errors:** `404` envelope `"Conversation not found."` if missing/not owned.

---

### 4.4 DELETE `/api/ai-agent/conversations/:id` — Delete a conversation

Deletes the conversation and all its messages (transaction).

**Path param:** `id` — conversation uuid.

**Response `200`:** `{ "success": true, "message": "Conversation deleted successfully." }`
**Errors:** `404` `{ "success": false, "message": "Conversation not found." }`, `500` `{ "success": false, "message": "<error>" }`.

---

## 5. SSE streaming protocol (the `/chat` endpoint)

The chat endpoint responds as an **event stream**. Each event has a named `event:` and a JSON
`data:` payload. Events arrive in roughly this order:

| `event:` | `data` payload | Meaning / UI action |
|----------|----------------|---------------------|
| `progress` | `{ "message": "Preparing conversation..." }` | Status text. Other messages: `"Loading document..."`, `"Reading uploaded document..."`, `"Generating response..."`. Show as a loading/status line. |
| `conversation` | `{ "conversationId": "<uuid>" }` | Fired early. **Capture this id** — it's the conversation to reuse for follow-up messages and to refresh the list. |
| `token` | `"<text chunk>"` (a raw JSON string) | Incremental answer text. **Append each token** to the streaming message bubble. Many of these arrive. |
| `response` | `{ "markdown": "<full answer>", "plainText": null, "html": null }` | The complete assistant answer once streaming finishes. Use `markdown` as the source of truth (render it). |
| `done` | `{ "success": true, "conversationId": "<uuid>" }` | Stream finished successfully. Close the reader, mark message complete. |
| `error` | `{ "success": false, "message": "<reason>" }` | Something failed (e.g. `"Prompt is required."`, `"Document not found."`). Stream ends. Show error, stop the spinner. |

> There is also a `json_response` event type defined in the backend SSE util, but the current
> chat flow does **not** emit it — the JSON is instead embedded at the end of the `markdown`
> answer (see §6). Handle it defensively (ignore if unknown).

### Important: `fetch` + `EventSource` caveat
`EventSource` (native SSE) **cannot send `Authorization` headers or POST a multipart body**. Since
this endpoint is a `POST` with a Bearer token and a file, you must consume the stream manually via
`fetch` + a `ReadableStream` reader (or use a library like `@microsoft/fetch-event-source`).

### Reference client (fetch + manual SSE parse)

```ts
async function streamChat({
  baseUrl,
  token,
  prompt,
  conversationId,
  documentId,
  file,
  onEvent,          // (eventName: string, data: any) => void
}: {
  baseUrl: string;
  token: string;
  prompt: string;
  conversationId?: string;
  documentId?: string;
  file?: File;
  onEvent: (event: string, data: any) => void;
}) {
  const form = new FormData();
  form.append("prompt", prompt);
  if (conversationId) form.append("conversationId", conversationId);
  if (documentId) form.append("documentId", documentId);
  if (file) form.append("file", file);

  const res = await fetch(`${baseUrl}/api/ai-agent/chat`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }, // do NOT set Content-Type; browser sets multipart boundary
    body: form,
  });

  // Non-stream errors (e.g. 403 insufficient credits, 401, bad file) arrive as JSON, not SSE.
  if (!res.ok || !res.headers.get("content-type")?.includes("text/event-stream")) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.message || `Request failed (${res.status})`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE frames are separated by a blank line
    const frames = buffer.split("\n\n");
    buffer = frames.pop() || ""; // keep incomplete tail

    for (const frame of frames) {
      let eventName = "message";
      let dataStr = "";
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      let data: any;
      try { data = JSON.parse(dataStr); } catch { data = dataStr; }
      onEvent(eventName, data);
    }
  }
}
```

### Usage in a chat UI

```ts
let assistantText = "";
let convId = conversationId; // may be undefined for a new chat

await streamChat({
  baseUrl, token, prompt, conversationId, documentId, file,
  onEvent: (event, data) => {
    switch (event) {
      case "progress":     setStatus(data.message); break;
      case "conversation": convId = data.conversationId; break;   // save for follow-ups
      case "token":        assistantText += data; renderStreaming(assistantText); break;
      case "response":     assistantText = data.markdown; renderStreaming(assistantText); break;
      case "done":         finalizeMessage(assistantText, data.conversationId); break;
      case "error":        showError(data.message); break;
    }
  },
});
```

---

## 6. Assistant answer format (the model's output contract)

The system prompt instructs the model to return **two things in one response**:

1. **Markdown** — a professional, chat-renderable answer (comes first).
2. **A single JSON object** appended **after** the markdown (no code fences around it).

The JSON block has this schema:
```jsonc
{
  "type": "resume_analysis",
  "title": "",
  "summary": "",
  "ats": { "score": 0, "grammar": 0, "impact": 0, "keywords": 0 },
  "sections": [ { "name": "", "original": "", "improved": "" } ],
  "keywords": { "existing": [], "missing": [], "recommended": [] },
  "suggestions": []
}
```

**Frontend responsibility:** the `markdown` you receive (via `response` event or by concatenating
`token`s) contains the prose answer **followed by** this JSON object. To power structured UI
(ATS score cards, keyword chips, section diffs), you should:
1. Render the markdown portion in the chat bubble.
2. Extract the trailing JSON object (find the last `{ ... }` block, `JSON.parse` it) and use it for
   an "Analysis" panel (ATS scores, missing keywords, section improvements, suggestions).

Because the model may not always comply perfectly, **wrap JSON extraction in try/catch** and fall
back to showing only the markdown.

---

## 7. Data model (Prisma)

```prisma
enum AIConversationStatus { ACTIVE ARCHIVED }   // status field
enum AIMessageRole        { USER ASSISTANT SYSTEM }

model AIConversation {
  id         String   @id @default(uuid())
  userId     String
  title      String?
  documentId String?                       // optional linked Document
  status     AIConversationStatus @default(ACTIVE)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  messages   AIMessage[]
}

model AIMessage {
  id             String        @id @default(uuid())
  conversationId String
  role           AIMessageRole
  content        Json          // { prompt } for user, { response } for assistant
  createdAt      DateTime      @default(now())
}
```

A linked `Document` (via `documentId`) has: `id`, `name`, `documentType`
(`RESUME | COVER_LETTER | RESIGNATION_LETTER`), `content` (JSON, `content.text` holds parsed
resume text), and `sectionContent` (string).

---

## 8. Backend environment (for reference / running locally)

The AI module calls **OpenAI**. Backend `.env` must include:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o           # optional; backend default is a placeholder — set a real model id
```
File parsing uses `pdf-parse` (PDF) and `mammoth` (DOCX).

> ⚠️ Frontend devs: if `/chat` returns an SSE `error` immediately with an OpenAI-related message,
> the backend likely has a missing/invalid `OPENAI_API_KEY` or an invalid `OPENAI_MODEL`. Flag it
> to the backend team.

---

## 9. Suggested frontend build checklist

- [ ] **Auth wiring**: attach `Authorization: Bearer <accessToken>`; handle `401` (refresh via
      `/api/auth/refresh-token`) and `403 Insufficient credits` (upgrade prompt).
- [ ] **Conversation list** (`GET /conversations`): sidebar with title, message count, updatedAt;
      pagination via `page`/`limit`.
- [ ] **Conversation view** (`GET /conversations/:id`): render messages (`role` = user/assistant),
      markdown for assistant bubbles, paginate messages.
- [ ] **New chat / follow-up** (`POST /chat`): multipart form (`prompt` + optional
      `conversationId`, `documentId`, `file`); consume the SSE stream; capture `conversationId`
      from the `conversation` event; append `token`s live; finalize on `response`/`done`.
- [ ] **File upload**: PDF/DOCX only, ≤ 10 MB; client-side validate before sending.
- [ ] **Analysis panel**: parse the trailing JSON from the assistant answer (try/catch) → ATS
      scores, keyword chips (existing/missing/recommended), section original→improved diffs,
      suggestions list.
- [ ] **Delete conversation** (`DELETE /conversations/:id`): confirm dialog; handle
      `{ success, message }`.
- [ ] **Error/empty states**: SSE `error` event, network drop mid-stream (reader ends), empty
      conversation list.

---

## 10. Quick reference — cURL

```bash
# 1. Chat (new conversation, with a file) — streams SSE
curl -N -X POST http://localhost:4000/api/ai-agent/chat \
  -H "Authorization: Bearer $TOKEN" \
  -F "prompt=Improve my resume for a Senior Backend Developer role." \
  -F "file=@/path/to/resume.pdf"

# 2. Chat (continue existing conversation, text only)
curl -N -X POST http://localhost:4000/api/ai-agent/chat \
  -H "Authorization: Bearer $TOKEN" \
  -F "prompt=Now tailor it for a fintech company." \
  -F "conversationId=8c6a7257-4e4f-4d7d-aed9-dfb89b73c5d6"

# 3. List conversations
curl http://localhost:4000/api/ai-agent/conversations?page=1&limit=20 \
  -H "Authorization: Bearer $TOKEN"

# 4. Get one conversation with messages
curl http://localhost:4000/api/ai-agent/conversations/8c6a7257-... \
  -H "Authorization: Bearer $TOKEN"

# 5. Delete a conversation
curl -X DELETE http://localhost:4000/api/ai-agent/conversations/8c6a7257-... \
  -H "Authorization: Bearer $TOKEN"
```
