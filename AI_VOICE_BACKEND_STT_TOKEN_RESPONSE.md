# Backend Response — Ephemeral Deepgram STT token is LIVE

**To:** frontend team
**Re:** `AI_VOICE_BACKEND_STT_TOKEN_REQUEST.md`

The `POST /api/voice/token` endpoint is **built and verified end-to-end** (returns a real short-lived
Deepgram JWT). You can now wire browser STT to use it and **delete `NEXT_PUBLIC_DEEPGRAM_API_KEY`**.
After this, **no Deepgram key is exposed to the browser** — TTS goes through the proxy, STT uses these
ephemeral tokens.

---

## The endpoint (confirmed)

```
POST /api/voice/token
Auth: Bearer <user JWT>        ← same auth as every other /api/* route
(no request body)
```

**Success →** `200 OK`, **top-level JSON** (not wrapped in the envelope — as you preferred):
```jsonc
{
  "key": "<ephemeral-deepgram-JWT>",   // short-lived token to open the STT socket
  "expiresIn": 30                       // seconds until it expires
}
```
`key` is a real JWT (3-part), scoped to voice usage, ~30s TTL, minted server-side from our permanent
key. The permanent key is never returned.

**Errors** (check by HTTP status; body is our `{ status, code, message, data }` envelope):
| Status | Meaning | What to do |
|--------|---------|-----------|
| `200` | `{ key, expiresIn }` | open the STT socket with `key` |
| `401` | bad/missing JWT | refresh token & retry |
| `503` | Deepgram grant failed / not configured | show error, fall back to typed mode, retry |

---

## The frontend change (~10 lines, per your plan)

**1. Fetch a fresh token right before opening the STT socket:**
```ts
async function getSttToken(token: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/voice/token`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    let msg = `token failed (${res.status})`;
    try { msg = (await res.json()).message ?? msg; } catch {}
    throw new Error(msg);
  }
  const { key } = await res.json();   // { key, expiresIn }
  return key;
}
```

**2. Open the Deepgram live-STT socket with that token instead of the public key:**
```ts
const key = await getSttToken(userJwt);
const dg = createClient(key);                 // was: createClient(process.env.NEXT_PUBLIC_DEEPGRAM_API_KEY)
const connection = dg.listen.live({ model: "nova-3", /* ...same options as today */ });
// ...rest of your STT socket code is UNCHANGED
```

**3. Delete `NEXT_PUBLIC_DEEPGRAM_API_KEY`** from the frontend env and code entirely.

> Fetch a new token **each time you open a socket** (tokens expire in ~30s — that's by design, just
> long enough to connect). Don't cache it.

---

## Notes

- **Same key covers both endpoints.** We use one server-side `DEEPGRAM_API_KEY` (Owner-role) for both
  `/tts` and `/token`. Nothing extra for you.
- **CORS:** `/api/voice/token` is under the same allowlist as `/api/voice/tts` — your origins are
  already allowed.
- **`expiresIn`** is returned in case you want to display/track it, but you generally don't need it —
  just fetch a fresh token per connection.

---

## Verified on our side

| Test | Result |
|------|--------|
| Valid JWT | ✅ 200, `{ key: <real JWT>, expiresIn: 30 }`, key ≠ server key |
| No JWT | ✅ 401 |
| TTS still works with same key | ✅ 200 audio/mpeg |

**Action for you:** swap the STT socket to fetch `POST /api/voice/token` first, use the returned `key`,
and remove `NEXT_PUBLIC_DEEPGRAM_API_KEY`. After that, the browser holds no Deepgram credentials at
all — safe for production.
