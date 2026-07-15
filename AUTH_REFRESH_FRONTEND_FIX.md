# Frontend Fix — Users auto-logout after ~15 minutes (token refresh)

**Symptom:** users get logged out automatically after ~15 minutes.

**Root cause:** 15 minutes is exactly the **access-token expiry**. The backend refresh flow works
(verified end-to-end) — the frontend is either not calling it, calling the **wrong path**, or not
**saving the rotated refresh token**. This is a **frontend-only fix**; the backend needs no change.

---

## Backend facts (confirmed, don't change these)

- **Access token TTL: 15 minutes.** Refresh token TTL: **7 days.**
- Refresh endpoint is **`POST /api/auth/refresh-token`** — note: **NOT** `/api/auth/refresh`
  (that returns **404**). This mismatch is the #1 suspect.
- Refresh **rotates the refresh token**: each successful refresh returns a NEW `refreshToken` and the
  old one becomes invalid. You MUST store the new one.
- Login returns `{ accessToken, refreshToken, user }`.

### `POST /api/auth/refresh-token`
Request (JSON body — not a header):
```json
{ "refreshToken": "<the stored refresh token>" }
```
Success `200`:
```json
{ "accessToken": "<new access>", "refreshToken": "<new rotated refresh>", "user": { } }
```
Failure: `400` (missing `refreshToken`), `401` (invalid/expired/mismatched → real logout),
`404` (user not found).

---

## The task

Fix the auth layer so an expired access token is transparently refreshed instead of logging the user
out. Implement the standard "refresh on 401 and retry" pattern.

### Required behavior
1. **On login:** store BOTH `accessToken` and `refreshToken`.
2. **On every API call:** send `Authorization: Bearer <accessToken>`.
3. **On any `401` from a protected endpoint:**
   a. Call `POST /api/auth/refresh-token` with body `{ refreshToken: <stored refreshToken> }`.
   b. On success: **store BOTH** the new `accessToken` **and** the new `refreshToken` (it is rotated —
      saving only the access token will cause logout on the NEXT cycle).
   c. Retry the original request once with the new access token.
4. **Only log out if the refresh call itself fails** (401/404), or if there's no stored refresh token.
5. **Single in-flight refresh:** if multiple requests 401 at the same time, run ONE refresh and make
   the others wait for it — do not fire parallel refreshes (rotation makes the extra ones fail with
   "Refresh token mismatch").

### Common mistakes to check for (likely your current bug)
- ❌ Calling `/api/auth/refresh` instead of `/api/auth/refresh-token` → 404 → logout.
- ❌ Treating a `401` as "session over" and logging out, instead of trying refresh first.
- ❌ Sending the refresh token in a header or as `refresh_token` instead of JSON body `{ refreshToken }`.
- ❌ Not saving the NEW rotated `refreshToken` (works once, then logs out on the second refresh).
- ❌ Firing a refresh per request in parallel (only the first succeeds; others 401).

---

## Reference implementation (axios interceptor)

```ts
import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE!; // e.g. https://api.yourhost.com
const api = axios.create({ baseURL: API_BASE });

// --- token storage (adapt to your store: cookies, localStorage, memory) ---
const getAccess = () => localStorage.getItem("accessToken");
const getRefresh = () => localStorage.getItem("refreshToken");
const setTokens = (access: string, refresh: string) => {
  localStorage.setItem("accessToken", access);
  localStorage.setItem("refreshToken", refresh); // MUST save the rotated one
};
const clearTokens = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
};

// attach access token to every request
api.interceptors.request.use((config) => {
  const t = getAccess();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

// --- single in-flight refresh ---
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefresh();
  if (!refreshToken) throw new Error("no refresh token");

  // plain axios (NOT `api`) so this call doesn't loop through the interceptor
  const { data } = await axios.post(`${API_BASE}/api/auth/refresh-token`, {
    refreshToken,
  });
  setTokens(data.accessToken, data.refreshToken); // save BOTH (refresh is rotated)
  return data.accessToken;
}

// refresh on 401, then retry once
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    // don't try to refresh the refresh call itself, and only retry once
    const isRefreshCall = original?.url?.includes("/api/auth/refresh-token");
    if (status === 401 && !original._retry && !isRefreshCall) {
      original._retry = true;
      try {
        refreshing = refreshing ?? refreshAccessToken();
        const newAccess = await refreshing;
        refreshing = null;
        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original); // retry original request
      } catch (e) {
        refreshing = null;
        clearTokens();
        // redirect to login here
        return Promise.reject(e);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
```

> If you use `fetch` instead of axios: same logic — wrap fetch so that on a `401` you call
> `/api/auth/refresh-token`, save both new tokens, and retry the original request once; share one
> in-flight refresh promise; log out only if the refresh fails.

---

## How to verify the fix

1. Log in. In DevTools → Application, confirm both `accessToken` and `refreshToken` are stored.
2. Wait ~15 min (or temporarily shorten the access TTL in a dev backend) so the access token expires.
3. Trigger any authenticated action. In DevTools → Network you should see:
   - the original call → `401`,
   - a `POST /api/auth/refresh-token` → `200`,
   - the original call retried → `200`,
   - **no logout.**
4. Confirm the stored `refreshToken` **changed** after the refresh (it's rotated).
5. Leave the app idle across several 15-min cycles — the user should stay logged in for up to the
   7-day refresh-token lifetime.

## Debugging guide (what the Network tab tells you)
- **No refresh request at all** → you're logging out on 401 instead of refreshing. Add the interceptor.
- **Refresh request → 404** → wrong path; change to `/api/auth/refresh-token`.
- **Refresh request → 400** → wrong body; send JSON `{ "refreshToken": "<token>" }`.
- **Refresh → 401 "Refresh token mismatch"** → you're not saving the rotated refresh token (or firing
  parallel refreshes). Save both tokens on every refresh; use a single in-flight refresh.
