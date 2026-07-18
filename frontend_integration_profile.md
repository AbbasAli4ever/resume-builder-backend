# User Profile — Next.js Frontend Integration

How to fetch the authenticated user's profile information for the Profile section.

> **Response-format note:** like the rest of `/api/me` and `/api/auth`, this endpoint uses the **legacy shape**: success is a flat `{ user }` object, and **errors are `{ "error": "..." }`** — not `{ message }`. Same conventions as login/signup (see `frontend_integration_google_reset.md`).

---

## 1. Environment

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

Endpoint lives under the existing `/api/me` base, alongside `/api/me/dashboard`.

---

## 2. Endpoint

```
GET /api/me/profile
Authorization: Bearer <accessToken>
```

No request body or query params — the user is identified entirely from the JWT access token (same token used for every other authenticated call).

### Success (200)

```json
{
  "user": {
    "id": "04eed7d0-c62d-4c24-bbfd-fab5a15a50de",
    "fullName": "Jane Doe",
    "email": "jane@example.com",
    "avatarUrl": null,
    "provider": "local",
    "is_verifyed": true,
    "subscriptions": false,
    "freeTrials": 2950,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-07-01T00:00:00.000Z"
  }
}
```

| Field           | Type              | Notes                                                                 |
| --------------- | ----------------- | ---------------------------------------------------------------------- |
| `id`             | string (uuid)     | Stable user identifier.                                                |
| `fullName`       | string             | Display name.                                                          |
| `email`          | string             | Account email.                                                         |
| `avatarUrl`      | string \| null     | Set for Google sign-ins with a profile photo; otherwise `null`.        |
| `provider`       | `"local"` \| `"google"` | How the account was created. Use to conditionally hide password-change UI for `"google"` accounts. |
| `is_verifyed`    | boolean            | Email verification status. (Note the spelling — matches the API field exactly.) |
| `subscriptions`  | boolean            | Whether the user has an active subscription.                          |
| `freeTrials`     | number             | Remaining free-trial credits.                                         |
| `createdAt`      | string (ISO 8601)  | Account creation timestamp.                                           |
| `updatedAt`      | string (ISO 8601)  | Last profile update timestamp.                                        |

`password`, `refreshToken`, and `googleId` are never included in this response.

### Errors

| Status | Body                                | Meaning                                                   |
| ------ | ------------------------------------ | ---------------------------------------------------------- |
| `401`  | `{ "error": "JWT token required" }`   | No `Authorization` header sent.                            |
| `401`  | `{ "error": "Invalid or expired token" }` | Access token expired or malformed — refresh via `/api/auth/refresh-token`, then retry. |
| `401`  | `{ "error": "Logged out" }`           | User has no active session (refresh token cleared) — send to `/login`. |
| `404`  | `{ "error": "User not found" }`       | Edge case (account deleted mid-session).                   |
| `500`  | `{ "error": "Unable to fetch profile." }` | Unexpected server error — safe to retry.                |

---

## 3. Types (`types/profile.ts`)

```ts
export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  provider: "local" | "google";
  is_verifyed: boolean;
  subscriptions: boolean;
  freeTrials: number;
  createdAt: string;
  updatedAt: string;
}

// Profile endpoint errors come back as { error }
export class ProfileApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ProfileApiError";
  }
}
```

---

## 4. API client (`lib/profile.ts`)

```ts
import { ProfileApiError, type UserProfile } from "@/types/profile";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

export async function getProfile(accessToken: string): Promise<UserProfile> {
  const res = await fetch(`${BASE_URL}/api/me/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ProfileApiError(res.status, data.error || "Failed to load profile.");
  }
  return data.user as UserProfile;
}
```

---

## 5. Example: Profile section (`app/profile/page.tsx`)

```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getProfile } from "@/lib/profile";
import { ProfileApiError, type UserProfile } from "@/types/profile";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const accessToken = localStorage.getItem("accessToken");
    if (!accessToken) {
      router.replace("/login");
      return;
    }

    getProfile(accessToken)
      .then(setProfile)
      .catch((err) => {
        if (err instanceof ProfileApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(err instanceof Error ? err.message : "Something went wrong.");
      });
  }, [router]);

  if (error) return <p role="alert">{error}</p>;
  if (!profile) return <p>Loading profile…</p>;

  return (
    <section>
      <h1>{profile.fullName}</h1>
      <p>{profile.email}</p>
      {profile.avatarUrl && <img src={profile.avatarUrl} alt="" width={64} height={64} />}
      {!profile.is_verifyed && <p role="alert">Please verify your email.</p>}
      {profile.provider === "local" && <a href="/settings/password">Change password</a>}
      <p>Free trials remaining: {profile.freeTrials}</p>
    </section>
  );
}
```

---

## 6. Gotchas checklist

- **Errors are `{ error }`, not `{ message }`** — same legacy shape as `/api/auth` and `/api/me/dashboard`.
- **A 401 on this endpoint doesn't always mean "log the user out"** — `Invalid or expired token` should first try `POST /api/auth/refresh-token` and retry once before redirecting to `/login`. Only `Logged out` (refresh token cleared server-side) or a failed refresh should force a redirect.
- **`is_verifyed` keeps the backend's exact spelling** — don't "fix" it to `isVerified` in the type; it must match the wire field.
- **`avatarUrl` is only populated for Google accounts with a photo** — always guard rendering with a null check, don't assume every user has one.
- **`provider` distinguishes local vs. Google accounts** — use it to decide whether to show password-change UI (Google-only accounts have no password).
- **No caching assumptions** — this always hits the DB for a fresh read; don't add client-side long-lived caching without a manual refetch on profile-editing flows once those exist.
