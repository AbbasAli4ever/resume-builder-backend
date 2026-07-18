# Password Reset & Google Sign-In — Next.js Frontend Integration

How to integrate two authentication features into a Next.js frontend:

1. **Password reset** — a user who forgot their password requests a 6-digit code by email, then sets a new password with that code.
2. **Google Sign-In** — a user authenticates with Google; the backend registers or logs them in and hands the app its own JWT tokens.

> **Response-format note:** unlike the newer feature endpoints (job search, resume tailoring) that return `{ status, code, message, data }`, the **auth endpoints use the legacy shape**: success bodies are flat (`{ message }` or `{ accessToken, refreshToken, user }`), and **errors are `{ "error": "..." }`** — not `{ message }`. Read `body.error` for auth failures. All error strings are pre-sanitized and safe to display.

---

## 1. Environment

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

All requests target your backend origin. Base auth path is `/api/auth`.

The Google flow additionally depends on a **backend** `FRONTEND_URL` env var (set on the server, not the frontend) — the backend redirects the browser back to `${FRONTEND_URL}/auth/callback` after Google sign-in. It must exactly match the origin your Next.js app runs on (e.g. `http://localhost:3000`).

---

# Part A — Password Reset

## 2. The flow

```
"Forgot password?" link
        │
        ▼
User enters email  ──►  POST /api/auth/forgot-password { email }
        │                        (always 200, generic message — no email enumeration)
        ▼
Backend emails a 6-digit code (valid 15 minutes)
        │
        ▼
User enters code + new password  ──►  POST /api/auth/reset-password { email, code, newPassword }
        │
        ▼
200 success  ──►  ALL existing sessions are invalidated
        │
        ▼
Send user to /login to sign in with the new password
```

Two important behaviors:

- **No auto-login.** Reset does **not** return tokens. On success, route the user to your login page — they must sign in again with the new password. (This is deliberate: resetting invalidates every existing session by clearing the stored refresh token, so any old access/refresh tokens stop working.)
- **Anti-enumeration.** `forgot-password` returns the **same generic 200** whether or not the email exists (and it silently no-ops for Google-only accounts that have no password). Never tell the user "no account with that email" based on this call.

## 3. Endpoints

### 3.1 Request a reset code

```
POST /api/auth/forgot-password
Content-Type: application/json
```

| Field   | Type   | Required | Notes                         |
| ------- | ------ | -------- | ----------------------------- |
| `email` | string | **yes**  | Any valid email format.       |

```json
{ "email": "john@example.com" }
```

**Success (200)** — identical for every outcome:

```json
{ "message": "If an account exists for this email, a reset code has been sent." }
```

| Status | Body                                    | Meaning                                       |
| ------ | --------------------------------------- | --------------------------------------------- |
| `200`  | `{ message }`                           | Request accepted (code sent *if* eligible).   |
| `400`  | `{ error: "Invalid email address." }`   | Malformed email — fix client-side validation. |
| `500`  | `{ error: "Failed to send password reset email." }` | Email provider failed; let the user retry. |

> **Throttling:** if a code was issued for this email in the last 60 seconds, the backend silently skips re-sending (still returns 200). Add a client-side cooldown on the "resend" button (~60s) so users aren't confused by a code that never arrives.

### 3.2 Reset the password

```
POST /api/auth/reset-password
Content-Type: application/json
```

| Field         | Type   | Required | Notes                                                                 |
| ------------- | ------ | -------- | --------------------------------------------------------------------- |
| `email`       | string | **yes**  | Same email the code was sent to.                                      |
| `code`        | string | **yes**  | The 6-digit code from the email (exactly 6 chars).                    |
| `newPassword` | string | **yes**  | Must be ≥8 chars **and** include uppercase, lowercase, a number, and a symbol. |

```json
{ "email": "john@example.com", "code": "123456", "newPassword": "NewStrong1!" }
```

**Success (200):**

```json
{ "message": "Password reset successful. Please log in with your new password." }
```

**Errors** — all `400` with an `{ error }` string you can show inline:

| `error` message | Cause |
| --------------- | ----- |
| `"Email and 6-digit code are required."` | Missing/invalid email or code not exactly 6 chars. |
| `"Password must be at least 8 characters and include uppercase, lowercase, number, and symbol."` | Weak password. Mirror this rule client-side. |
| `"No reset code found for this email."` | No outstanding reset code (never requested, already used, or already expired-and-purged). |
| `"Reset code has expired."` | Older than 15 minutes. Prompt the user to request a new one. |
| `"Invalid reset code."` | Wrong code. |
| `"User not found."` | Edge case; treat like an invalid request. |

The password rule (reuse this exact regex to validate before submitting):

```ts
export const isStrongPassword = (pw: string) =>
  pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && /[!@#$%^&*(),.?":{}|<>]/.test(pw);
```

## 4. Types (`types/passwordReset.ts`)

```ts
export interface ForgotPasswordResult { message: string; }
export interface ResetPasswordResult { message: string; }

// Auth errors come back as { error: string }
export class AuthApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "AuthApiError";
  }
}
```

## 5. API client (`lib/passwordReset.ts`)

```ts
import { AuthApiError, type ForgotPasswordResult, type ResetPasswordResult } from "@/types/passwordReset";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

async function postAuth<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // auth endpoints return { error }
    throw new AuthApiError(res.status, data.error || "Request failed.");
  }
  return data as T;
}

export function forgotPassword(email: string) {
  return postAuth<ForgotPasswordResult>("forgot-password", { email });
}

export function resetPassword(email: string, code: string, newPassword: string) {
  return postAuth<ResetPasswordResult>("reset-password", { email, code, newPassword });
}
```

## 6. Example: reset page (`app/reset-password/page.tsx`)

A two-step page — request the code, then submit code + new password. (You can also split these into `/forgot-password` and `/reset-password` routes; a single page keeps `email` in state between steps.)

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { forgotPassword, resetPassword } from "@/lib/passwordReset";
import { AuthApiError } from "@/types/passwordReset";

const isStrongPassword = (pw: string) =>
  pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && /[!@#$%^&*(),.?":{}|<>]/.test(pw);

export default function ResetPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      const { message } = await forgotPassword(email.trim());
      setNotice(message);        // generic message — don't infer whether the account exists
      setStep("reset");
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (!isStrongPassword(newPassword)) {
      setError("Password must be ≥8 chars with uppercase, lowercase, a number, and a symbol.");
      return;
    }
    setLoading(true); setError(null);
    try {
      await resetPassword(email.trim(), code.trim(), newPassword);
      // Sessions are invalidated server-side — go log in with the new password.
      router.push("/login?reset=success");
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (step === "request") {
    return (
      <form onSubmit={handleRequest}>
        <h1>Reset your password</h1>
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={loading}>{loading ? "Sending…" : "Send reset code"}</button>
      </form>
    );
  }

  return (
    <form onSubmit={handleReset}>
      <h1>Enter your code</h1>
      {notice && <p>{notice}</p>}
      <label>6-digit code
        <input inputMode="numeric" maxLength={6} value={code}
               onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required />
      </label>
      <label>New password
        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={loading || code.length !== 6}>{loading ? "Resetting…" : "Set new password"}</button>
      <button type="button" disabled={loading} onClick={() => { setStep("request"); setError(null); }}>
        Use a different email
      </button>
    </form>
  );
}
```

---

# Part B — Google Sign-In

## 7. How it works (server-side redirect — **not** a fetch call)

This is a full-page **browser redirect** OAuth flow, not an AJAX/fetch API. You cannot `fetch()` it (Google's consent page is cross-origin and can't be read by JS). Instead:

```
User clicks "Continue with Google"
        │  window.location.href = `${API}/api/auth/google`   (full-page navigation)
        ▼
Backend redirects browser → Google consent screen
        │  user approves
        ▼
Google redirects → backend  GET /api/auth/google/callback
        │  backend verifies, creates/links the user, issues app JWTs
        ▼
Backend redirects browser → `${FRONTEND_URL}/auth/callback?accessToken=…&refreshToken=…`
        │
        ▼
Your /auth/callback page reads the tokens, stores them, sends the user into the app
```

On **failure**, the backend redirects to `${FRONTEND_URL}/login?error=google` instead — handle that query param on your login page.

Account behavior handled by the backend automatically:
- **New email** → creates a verified, password-less account (`provider: "google"`).
- **Existing email that signed up with a password** → links Google onto that same account (keeps the password; marks it verified). The user can then use either method.
- Returned tokens are the app's own JWTs: **access token ~15 min, refresh token ~7 days**, same as email/password login — reuse your existing token handling and the `POST /api/auth/refresh-token` endpoint.

## 8. The button (`components/GoogleSignInButton.tsx`)

```tsx
"use client";

export default function GoogleSignInButton() {
  const startGoogle = () => {
    // Full-page navigation — do NOT use fetch() here.
    window.location.href = `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/google`;
  };

  return (
    <button type="button" onClick={startGoogle}>
      Continue with Google
    </button>
  );
}
```

## 9. The callback page (`app/auth/callback/page.tsx`)

The backend lands the browser here with `accessToken` and `refreshToken` in the query string. Read them, persist them the same way your login flow does, then **scrub them from the URL** (they'd otherwise sit in browser history).

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function GoogleCallbackPage() {
  const router = useRouter();
  const params = useSearchParams();
  const done = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    const accessToken = params.get("accessToken");
    const refreshToken = params.get("refreshToken");

    if (!accessToken || !refreshToken) {
      setError("Google sign-in failed. Please try again.");
      return;
    }

    // Persist tokens using your app's normal mechanism (context, secure cookie, etc.).
    localStorage.setItem("accessToken", accessToken);
    localStorage.setItem("refreshToken", refreshToken);

    // Remove tokens from the URL/history before navigating on.
    window.history.replaceState({}, "", "/auth/callback");
    router.replace("/dashboard");
  }, [params, router]);

  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        <a href="/login">Back to login</a>
      </div>
    );
  }
  return <p>Signing you in…</p>;
}
```

> **Security note on tokens-in-URL.** The redirect delivers tokens as query params, which briefly exposes them in browser history and (potentially) referrer/server logs. The callback page above mitigates this by immediately clearing the query with `history.replaceState`. If you want to avoid it entirely, the backend can be switched to set the tokens in an `httpOnly` cookie on the callback and redirect to a clean URL instead — flag this if you'd prefer that approach.

## 10. Handle the failure redirect on your login page

```tsx
// app/login/page.tsx (excerpt)
const params = useSearchParams();
const googleError = params.get("error") === "google";
// ...
{googleError && <p role="alert">Google sign-in didn’t complete. Please try again.</p>}
{params.get("reset") === "success" && <p>Password updated — please sign in.</p>}
```

## 11. Login guard for Google-only accounts

If a user created their account **via Google** (no password) and later tries the email/password login form, the backend responds:

```
401  { "error": "This account uses Google Sign-In. Please continue with Google." }
```

Detect this message on your login screen and surface the Google button prominently instead of a generic "invalid credentials" error.

---

## 12. Gotchas checklist

**Password reset**
- **Errors are `{ error }`, not `{ message }`** — these auth endpoints use the legacy shape. Success bodies use `{ message }`.
- **`forgot-password` is always 200** and generic — never infer account existence from it; don't show "no such email."
- **No tokens on reset** — the user is **not** logged in afterward. Route to `/login`. Resetting **invalidates all existing sessions** (old access/refresh tokens die), so any currently-open tab must re-authenticate.
- **Code is 6 digits, valid 15 minutes**, single-use. After success (or expiry) it's gone → a second attempt returns `"No reset code found"`.
- **Mirror the password rule client-side** (≥8 chars + upper + lower + number + symbol) to avoid a round-trip 400.
- **60s resend throttle** — add a client cooldown so users don't spam "resend" expecting a fresh email that the backend intentionally suppresses.

**Google Sign-In**
- **It's a full-page redirect, not `fetch`** — use `window.location.href`. You can't AJAX the Google consent screen.
- **Backend `FRONTEND_URL` must match your app origin exactly**, or the post-login redirect lands nowhere useful. The `GOOGLE_CALLBACK_URL` must also be registered verbatim in Google Cloud Console (protocol/host/port/path) or Google rejects with `redirect_uri_mismatch`.
- **Create an `/auth/callback` route** — the whole flow dead-ends without it. Read `accessToken`/`refreshToken` from the query, store them, and `history.replaceState` to scrub them.
- **Failure lands on `/login?error=google`** — handle that param.
- **Tokens are the same JWTs** as email/password login (15m/7d) — reuse your existing storage + `refresh-token` logic; no special handling.
- **Google accounts arrive pre-verified** — no email-verification/OTP step for them.
```
