# Backend Response — Deepgram TTS proxy is LIVE

**To:** frontend team
**Re:** `AI_VOICE_BACKEND_PROXY_REQUEST.md`

The **TTS proxy you asked for is built, deployed to the codebase, and verified end-to-end** (real MP3
audio returned from Deepgram). You can wire the frontend now. The STT token endpoint is deferred (see
bottom) — STT keeps working from the browser as it does today.

---

## The endpoint (confirmed — matches your spec)

```
POST /api/voice/tts
Auth: Bearer <user JWT>          ← same auth as every other /api/* route
Content-Type: application/json
Body: { "text": "The line for the AI to speak.", "model": "aura-asteria-en" }   // model optional
```

**Success:** `200 OK`, `Content-Type: audio/mpeg`, body = raw MP3 bytes. Play it via a Blob/`<audio>`.

This is exactly the path + request shape from your request doc — **no changes on your side beyond
pointing `speak()` at it.**

---

## ⚠️ Three things that differ from your original sketch (please read)

1. **Error body uses our standard envelope, not `{ error }`.**
   Every error returns:
   ```jsonc
   { "status": 400, "code": "HTTP_400_BAD_REQUEST", "message": "text is required.", "data": {} }
   ```
   👉 **Check the HTTP status code, not a specific JSON field.** (Success is raw audio, so only errors
   have a JSON body.)

2. **Deepgram failures return `503`, not `502`.**
   Status codes you can get:
   | Status | Meaning | What to do |
   |--------|---------|-----------|
   | `200` | audio/mpeg MP3 | play it |
   | `400` | missing `text`, or `text` > **2000 chars** | fix input / split long text |
   | `401` | bad/missing JWT | refresh token & retry |
   | `503` | Deepgram failed **or** key not configured | show error, fall back to typed mode, retry later |

3. **2000-character limit is enforced.**
   Deepgram caps TTS at 2000 chars/request. We validate it and return `400` with
   `"text exceeds the 2000-character limit."` Interview questions are short, so this is only a concern
   if you ever send long paragraphs — chunk them if so.

---

## The frontend change (one function)

Replace the blocked direct Deepgram call in your voice wrapper's `speak(text)` with a call to the
proxy:

```ts
// speak(text): fetch MP3 from our proxy and play it
async function speak(text: string, token: string, model = "aura-asteria-en"): Promise<void> {
  const res = await fetch(`${API_BASE}/api/voice/tts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, model }),
  });

  if (!res.ok) {
    // error body is our JSON envelope: { status, code, message, data }
    let message = `TTS failed (${res.status})`;
    try { message = (await res.json()).message ?? message; } catch {}
    throw new Error(message);            // caller falls back to typed mode
  }

  const blob = await res.blob();          // audio/mpeg
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  await new Promise<void>((resolve, reject) => {
    audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
    audio.onerror = () => { URL.revokeObjectURL(url); reject(new Error("audio playback failed")); };
    audio.play().catch(reject);
  });
}
```

That's it — the rest of your interview loop (from `AI_VOICE_INTERVIEW_FRONTEND_INTEGRATION.md`) is
unchanged. `speak()` now resolves when playback ends, exactly as the loop expects.

---

## Voice model

- Default (omit `model`): `aura-asteria-en`.
- Any Aura voice works — verified `aura-2-thalia-en` too. Pass `model` in the body to switch voices.
- Pick one voice for the interviewer and keep it consistent across the session.

---

## STT — unchanged for now (token endpoint deferred)

- **Speech-to-text still works from the browser** over the Deepgram WebSocket, exactly as it does
  today. No change needed to keep the interview working.
- We **deferred** `POST /api/voice/token` (the ephemeral-key endpoint) because it's production
  hardening, not a blocker — and it needs us to verify Deepgram's key-grant API against live docs
  first. For **dev**, keep using your current browser STT setup.
- ⚠️ **Before production:** ping us to ship `/api/voice/token` so the raw Deepgram key is removed from
  client JS (`NEXT_PUBLIC_DEEPGRAM_API_KEY`). Don't ship that public key to prod.

---

## CORS

Your dev + prod frontend origins are already in the backend `CORS_ORIGIN` allowlist (localhost:3000,
the Vercel URLs, etc.). If you add a new frontend origin, tell us to add it — otherwise the browser
call will be blocked.

---

## Verified on our side (so you know it's solid)

| Test | Result |
|------|--------|
| Valid text + JWT | ✅ 200, real MP3 (MPEG ADTS layer III), ~16 KB |
| Custom `model` (`aura-2-thalia-en`) | ✅ 200, valid MP3 |
| No JWT | ✅ 401 |
| Missing `text` | ✅ 400 "text is required." |
| `text` > 2000 chars | ✅ 400 limit message |
| Key not configured | ✅ 503 "Voice service is not configured." |

**Action for you:** point `speak()` at `POST /api/voice/tts`, handle non-200 by status code (fall back
to typed mode on error), and you're live. The AI will speak.
