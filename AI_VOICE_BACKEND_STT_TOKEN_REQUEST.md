# Backend Request — Ephemeral Deepgram token for browser STT

**Audience:** backend team.
**Re:** follow-up to `AI_VOICE_BACKEND_PROXY_REQUEST.md` / `AI_VOICE_BACKEND_PROXY_RESPONSE.md`.
**Priority:** production hardening (dev works today; this is required **before production**).

---

## The problem

The voice interview currently uses **two** Deepgram credentials:

- **TTS** → already secure. Goes through your `POST /api/voice/tts` proxy; the real key lives only in
  the backend. ✅
- **STT (speech-to-text)** → **not secure.** The browser opens Deepgram's live WebSocket directly, so
  it needs a Deepgram key in client JS (`NEXT_PUBLIC_DEEPGRAM_API_KEY`). Anything with the
  `NEXT_PUBLIC_` prefix is **bundled into the public JS and readable by anyone** in DevTools. That is
  a real, scrapable key — it must not ship to production.

STT can't simply be proxied through the TTS endpoint (it's a live bidirectional audio stream, not a
request/response). Deepgram's designed answer is a **short-lived scoped token**: the browser asks the
backend for a temporary token right before opening the socket, uses it, and it expires in seconds. The
permanent key stays server-side.

This is the deferred `POST /api/voice/token` from the original request doc.

---

## What to build

One authenticated endpoint that mints a short-lived Deepgram token using the **server** key.

```
POST /api/voice/token
Auth: Bearer <user JWT>        ← same auth as every other /api/* route
(no request body needed)
```

**Success →** `200 OK`, JSON (your standard envelope is fine — see "response shape" below):
```jsonc
{
  "key": "<ephemeral-deepgram-token>",   // short-lived token the browser uses to open the STT socket
  "expiresIn": 30                          // seconds until it expires
}
```

**Errors:** `401` (bad/missing JWT), `503` (Deepgram grant failed or `DEEPGRAM_API_KEY` not configured).

### How to mint the token (Deepgram Grant API — preferred)

Deepgram supports minting a temporary token from your project key. Use the **grant-token** endpoint:

```
POST https://api.deepgram.com/v1/auth/grant
Authorization: Token <DEEPGRAM_API_KEY>     # your permanent server key
Content-Type: application/json
Body: { "ttl_seconds": 30 }                 # short — just long enough to open the socket
```

Response contains a temporary access token (field name per Deepgram's response, commonly
`access_token`). Return that to the browser as `key`, with `expiresIn` = the TTL you requested.

**Node/Express sketch** (adapt to your stack):
```js
router.post('/api/voice/token', jwtChecker, async (req, res) => {
  try {
    const dg = await fetch('https://api.deepgram.com/v1/auth/grant', {
      method: 'POST',
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl_seconds: 30 }),
    });
    if (!dg.ok) {
      const detail = await dg.text().catch(() => '');
      return res.status(503).json({ /* envelope */ message: 'Voice token unavailable.', detail });
    }
    const data = await dg.json();
    return res.status(200).json({ key: data.access_token, expiresIn: 30 });
  } catch (e) {
    return res.status(503).json({ /* envelope */ message: 'Voice token unavailable.' });
  }
});
```

> If your SDK version exposes it, the server-side Deepgram SDK has a helper for this
> (`deepgram.auth.grantToken()` / `manage.createProjectKey(...)` with a TTL + `usage:write` /
> `listen`-scoped grant). Either the raw `/v1/auth/grant` call above or the SDK helper is fine —
> whatever your Deepgram SDK version supports. Scope it to **STT/listen only** and a **short TTL**.

---

## Response shape note

Return `key` + `expiresIn` at the top level (like the TTS proxy returns raw audio, not the envelope).
If you prefer to wrap it in your standard `{ status, code, message, data }` envelope, put
`{ key, expiresIn }` under `data` and tell us — we'll unwrap `data`. Either is fine; just tell us which.

---

## What the frontend will do once this exists

1. Before opening the STT socket, call `POST /api/voice/token` (with the user JWT) → get a fresh token.
2. Open the Deepgram live-STT WebSocket using that **temporary** token instead of
   `NEXT_PUBLIC_DEEPGRAM_API_KEY`.
3. **Delete `NEXT_PUBLIC_DEEPGRAM_API_KEY` from the frontend entirely** — the raw key no longer exists
   in client JS. TTS already uses the server key via the proxy, so after this, **no Deepgram key is
   ever exposed to the browser.**

It's a ~10-line change on our side; the STT socket code itself doesn't change, only where the token
comes from.

---

## Env / config
- Backend `.env`: `DEEPGRAM_API_KEY` (already set for the TTS proxy — same key, reused).
- CORS: `POST /api/voice/token` must accept the frontend origin (same allowlist as `/api/voice/tts`).

---

## Acceptance checklist
- [ ] `POST /api/voice/token` returns a short-lived token (`key` + `expiresIn`) for a valid JWT.
- [ ] Token is minted server-side from `DEEPGRAM_API_KEY`; the permanent key is never returned.
- [ ] TTL is short (≈30s) and scoped to STT/listen usage.
- [ ] `401` on bad JWT, `503` on Deepgram/grant failure.
- [ ] Frontend origin allowed by CORS.
- [ ] Confirm the response shape (top-level `{key, expiresIn}` vs enveloped under `data`).

**Once shipped, ping the frontend with the final path + response shape and we'll wire it and remove the
public key the same day.**
