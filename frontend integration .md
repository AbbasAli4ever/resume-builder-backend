# Frontend Integration

This document describes the REST and WebSocket integration details frontend code needs to interact with the Resume App backend.

---

## Base URLs

- REST API base: `http://localhost:4000` (default). The server uses `process.env.PORT` if set.
- Swagger docs: `http://localhost:4000/api/docs`
- WebSocket (Socket.IO): `ws://localhost:4000` — Socket.IO clients typically connect to `http://localhost:4000` and supply auth in the handshake.

All REST requests that send JSON should include the header: `Content-Type: application/json`.

---

## Authentication (JWT)

- How to send the token (REST): set header `Authorization: Bearer <accessToken>`.
- Alternate token sources (supported by the server): `req.body.token` or `?token=<token>` for REST routes (useful for some POST forms).
- Socket.IO: provide token in the handshake either via `auth: { token }` or via `extraHeaders: { Authorization: 'Bearer <token>' }`.
- Token lifetimes (backend): access tokens expire after 15 minutes; refresh tokens expire after 7 days.
- Note: the server verifies the access token and also checks the user's stored `refreshToken` to ensure the user hasn't been explicitly logged out.

---

## REST Endpoints

Common response shapes:
- Success (simple): `{ message: string, ... }`
- Error: `{ error: string }`

All route paths below are relative to the REST base above.

### Auth

- POST `/api/auth/signup`
  - Auth: none
  - Body: { fullName: string, email: string, password: string }
  - Success 201:
    ```json
    { "message": "Verification code sent to email.", "user": { "id": "...", "fullName": "...", "email": "...", "is_verifyed": false, "createdAt": "...", "updatedAt": "..." } }
    ```
  - Errors: 400 validation; 500 email/send failure

- POST `/api/auth/verify-code`
  - Auth: none
  - Body: { email: string, code: string } (6-digit code)
  - Success 200:
    ```json
    { "accessToken": "<jwt>", "refreshToken": "<jwt>", "user": { "id":"...", "fullName":"...", "email":"..." } }
    ```
  - Errors: 400 invalid/expired code

- POST `/api/auth/resend-otp`
  - Auth: none
  - Body: { email: string }
  - Success 200:
    ```json
    { "message": "Verification code resent.", "attemptsLeft": 2, "resendCount": 1 }
    ```
  - 429 Too many attempts: `{ error: "Too many resend attempts. Try again in X hour(s)." }`

- POST `/api/auth/login`
  - Auth: none
  - Body: { email: string, password: string }
  - Success 200:
    ```json
    { "accessToken": "<jwt>", "refreshToken": "<jwt>", "user": { "id":"...", "fullName":"...", "email":"..." } }
    ```
  - Errors: 400 validation; 401 invalid credentials; 403 email not verified

- POST `/api/auth/logout`
  - Auth: optional header or body token
  - Send token either in header `Authorization: Bearer <token>` or body `{ token: "<jwt>" }`.
  - Success 200: `{ message: "Logged out successfully." }`
  - Errors: 400 missing token; 401 invalid token; 404 user not found

### Documents

- POST `/api/documents`
  - Auth: required (JWT)
  - Middleware: `creditsChecker` — creating a document consumes credits / free trial or requires active subscription
  - Body (JSON):
    ```json
    {
      "name": "Senior Software Engineer Resume",
      "experience": 5,
      "sectionId": "<optional-section-id>",
      "content": { /* structure up to frontend */ },
      "documentType": "RESUME" /* or COVER_LETTER, RESIGNATION_LETTER */
    }
    ```
  - Success 201:
    ```json
    { "message": "Document created.", "document": { /* document object — includes `downloadsLeft`: integer (default 3) */ } }
    ```
  - Errors: 400 validation; 401 unauthorized; 403 insufficient credits

- PUT `/api/documents`
  - Auth: required
  - Body: must include `id` or `name` to identify the document. Optional update fields: `newName`, `experience`, `sectionId` (nullable), `content`, `documentType`.
  - Success 200: `{ message: 'Document updated.', document: { ... } }`
  - Errors: 400 missing identifier or no updates; 404 not found; 403 forbidden

- GET `/api/documents/:id/downloads`
  - Auth: required
  - Path parameter: `id` (string) — document id
  - Headers: `Authorization: Bearer <accessToken>`
  - Success 200:
    ```json
    { "documentId": "<id>", "downloadsLeft": 2 }
    ```
  - Errors:
    - 400: `{ error: 'Document id required.' }`
    - 401: `{ error: 'Unauthorized.' }` (missing/invalid token or logged out)
    - 404: `{ error: 'Document not found.' }`

  - Example curl:

    ```bash
    curl -H "Authorization: Bearer $ACCESS_TOKEN" \
      http://localhost:4000/api/documents/<docId>/downloads
    ```

  - Example fetch (browser/node):

    ```javascript
    const res = await fetch(`http://localhost:4000/api/documents/${docId}/downloads`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const data = await res.json();
    // data: { documentId, downloadsLeft }
    ```

- PATCH `/api/documents/:id/download`
  - Auth: required
  - Path parameter: `id` (string) — document id
  - Headers: `Authorization: Bearer <accessToken>`
  - Behavior: Atomically decrements `downloadsLeft` by 1 if the document belongs to the authenticated user and `downloadsLeft > 0`. The value will never go below 0.
  - Success 200 (when decremented):
    ```json
    { "message": "Download recorded.", "documentId": "<id>", "downloadsLeft": 1 }
    ```
  - Success 200 (when already at 0):
    ```json
    { "message": "No downloads left.", "documentId": "<id>", "downloadsLeft": 0 }
    ```
  - Errors:
    - 400: `{ error: 'Document id required.' }`
    - 401: `{ error: 'Unauthorized.' }` (missing/invalid token or logged out)
    - 404: `{ error: 'Document not found.' }`

  - Example curl:

    ```bash
    curl -X PATCH -H "Authorization: Bearer $ACCESS_TOKEN" \
      http://localhost:4000/api/documents/<docId>/download
    ```

  - Example fetch (browser/node):

    ```javascript
    const res = await fetch(`http://localhost:4000/api/documents/${docId}/download`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const data = await res.json();
    // data: { message, documentId, downloadsLeft }
    ```

- GET `/api/documents/:id`
  - Auth: required
  - Success 200: `{ document: { id, name, content, userId, documentType, downloadsLeft, createdAt, updatedAt, section?: {...} } }`
  - Errors: 400; 401; 403; 404

- DELETE `/api/documents/:id`
  - Auth: required
  - Success 200: `{ message: 'Document deleted.', document: { ... } }`
  - Errors: 400; 401; 403; 404

- PUT `/api/documents/:id/section`
  - Auth: required
  - Body: `{ sectionId: string }` (required)
  - Success 200: `{ message: 'Document assigned to section.', document: { ... } }`

- DELETE `/api/documents/:id/section`
  - Auth: required
  - Success 200: `{ message: 'Document removed from section.', document: { ... } }`

### Sections

- POST `/api/sections`
  - Auth: required
  - Body: `{ name: string }`
  - Success 201: `{ message: 'Section created.', section: { id, userId, name, createdAt } }`

- PUT `/api/sections`
  - Auth: required
  - Body: provide `id` or `name` to identify, and `newName` for update
  - Success 200: `{ message: 'Section updated.', section: { ... } }`

- DELETE `/api/sections/:id`
  - Auth: required
  - Behavior: deletes the section and all documents in it (for that user)
  - Success 200: `{ message: 'Section and its documents deleted.' }`

### Me / Dashboard

- GET `/api/me/dashboard`
  - Auth: required
  - Success 200:
    ```json
    {
      "resumes": [ /* array of resume docs (each includes `downloadsLeft`) */ ],
      "coverLetters": [ /* ... */ ],
      "resignationLetters": [ /* ... */ ],
      "sections": [ { "id": "...", "name": "Work Experience", "documents": [ /* docs (each includes `downloadsLeft`) */ ] } ]
    }
    ```

---

## WebSocket (Socket.IO) Integration

Connect example (socket.io-client):

```javascript
import { io } from 'socket.io-client';
const socket = io('http://localhost:4000', { auth: { token: accessToken } });
// or with header
// const socket = io('http://localhost:4000', { extraHeaders: { Authorization: `Bearer ${accessToken}` } });
```

Available client events and server responses:

- `joinDocument` (client -> server)
  - Payload: `{ docId: string }` (required)
  - On success: server emits to the sender `joined` with `{ docId, document }`
  - On failure: server emits `joinError` with `{ error: 'docId required' | 'Document not found' | 'Forbidden' | 'Unable to join document' }`

- `doc:update` (client -> server)
  - Payload: `{ docId: string, content: string|object }` (both required)
  - Server actions: persist the document, emit to other clients in same room `doc:remoteChange` with `{ docId, content, updatedAt }`, emit to sender `doc:saved` with `{ docId, updatedAt }`
  - On failure: server emits `socket:error` (sometimes a string, sometimes object) with messages like `'docId required'`, `'Document not found'`, `'Forbidden'`, `'Unable to save document'`.
  - Note: frontend should handle both string and object error payloads.

- `leaveDocument` (client -> server)
  - Payload: `{ docId: string }` — server silently removes socket from room.

Server-side events to listen for:
- `joined` — receive document when joining
- `joinError` — join failed
- `doc:saved` — confirmation for sender
- `doc:remoteChange` — content updates from other users
- `socket:error` — general errors

Socket connection notes:
- The socket must complete handshake with a valid access token; invalid/missing tokens will cause the server to emit `socket:error` and disconnect.
- The server expects the socket to supply a user id inside the token; otherwise the socket is disconnected.

---

## Examples (fetch)

Login and store tokens (example):

```javascript
// login
const res = await fetch('http://localhost:4000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'john@example.com', password: 'Password1!' })
});
const data = await res.json();
// on success: data.accessToken, data.refreshToken, data.user

// protected request
const docsRes = await fetch('http://localhost:4000/api/documents', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${data.accessToken}` },
  body: JSON.stringify({ name: 'New Resume' })
});
```

---

## Notes & gotchas

- Error shape is usually `{ error: string }`. Some socket errors are raw strings; handle both.
- Logout clears stored refresh token in database — if the user is logged out server will return `401: { error: 'Logged out' }` to protected endpoints.
- `creditsChecker` can return `403: { error: 'Insufficient credits' }` when creating documents.
- For resend OTP the server enforces a 3-tries policy and returns `429` when rate-limited.

If you want, I can also commit this file, add a short README section, or open the Swagger docs at `/api/docs` to capture example responses.
