# Job Search — Next.js Frontend Integration Guide

How to integrate the backend **Job Search** feature (`GET /api/jobs/search`) into a Next.js frontend.

The frontend never talks to JSearch/RapidAPI directly — it only calls our backend, which normalizes every provider into a stable shape. Treat `source` as informational only; do not branch UI logic on it.

---

## 1. Endpoint

```
GET /api/jobs/search
```

- **Auth:** required. Send the user's JWT access token as `Authorization: Bearer <accessToken>`.
  The token comes from the existing auth flow (`POST /api/auth/login` → `accessToken`).
- **Base URL:** your backend origin, e.g. `http://localhost:4000` in dev.

### Query parameters

Only these are supported (they map 1:1 to what JSearch actually honors — anything else is ignored):

| Param            | Type    | Required | Notes                                                                                     |
| ---------------- | ------- | -------- | ----------------------------------------------------------------------------------------- |
| `query`          | string  | **yes**  | Job title / keyword, 1–200 chars.                                                         |
| `location`       | string  | no       | Free text, e.g. `Lahore`. Folded into the search query server-side.                       |
| `employmentType` | enum    | no       | One of `FULLTIME`, `PARTTIME`, `CONTRACTOR`, `INTERN`.                                     |
| `remote`         | boolean | no       | `true` returns work-from-home jobs only.                                                   |
| `experience`     | enum    | no       | One of `under_3_years_experience`, `more_than_3_years_experience`, `no_experience`, `no_degree`. |
| `page`           | integer | no       | Default `1`, min `1`.                                                                      |
| `pageSize`       | integer | no       | Default `20`, min `1`, max `50`.                                                           |

> **No salary filter.** JSearch's search endpoint can't filter by salary, so there is no `salaryMin`/`salaryMax` input. Salary values *do* come back on each result (for display), you just can't filter by them.

Example:

```
GET /api/jobs/search?query=Backend%20Engineer&location=Lahore&employmentType=FULLTIME&page=1&pageSize=20
```

---

## 2. Response shapes

### Success (200)

Note the **double-nested `data`** — the outer `data` is the standard API envelope, the inner `data` is the jobs array.

```json
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Jobs fetched successfully.",
  "data": {
    "data": [ /* Job[] */ ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": null,
      "hasNextPage": true
    }
  }
}
```

- `total` is **always `null`** — JSearch does not return a reliable total count. Build pagination on `hasNextPage`, not on `total`. Use "Next/Previous" or infinite scroll, not numbered pages / "X of Y results".

### Job object

```ts
interface Job {
  id: string;
  title: string | null;
  company: string;              // "Unknown" if the provider omitted it
  location: string | null;      // e.g. "Lahore, PK"
  employmentType: string | null;// display value, e.g. "Full-time"
  salary: {
    min: number | null;
    max: number | null;
  };
  salaryCurrency: string | null;// usually null from JSearch search results
  salaryPeriod: string | null;
  description: string;          // "" if absent (can be long — clamp in UI)
  applyUrl: string | null;
  companyLogo: string | null;
  postedAt: string | null;      // ISO 8601, e.g. "2026-07-01T00:00:00.000Z"
  remote: boolean;
  source: string;               // "jsearch" (informational only)
}
```

### Errors

All errors use the same envelope with an empty `data`:

```json
{ "status": 400, "code": "HTTP_400_BAD_REQUEST", "message": "\"query\" is required", "data": {} }
```

| Status | When                                                        | Suggested UI                                             |
| ------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| `400`  | Invalid params (missing `query`, bad enum, `pageSize` > 50) | Show `message` inline near the search form.              |
| `401`  | Missing/expired token                                       | Redirect to login / trigger token refresh.               |
| `429`  | Upstream rate limit reached                                 | "Too many searches, please try again in a moment."       |
| `503`  | Search temporarily unavailable (misconfig / provider down)  | Generic "Job search is unavailable right now." + retry.  |

Never surface raw provider errors — the backend already sanitizes them into these messages.

> **Latency & client timeout:** real JSearch latency scales with the page number (the backend over-fetches more upstream data for higher pages). Page 1 is typically fast (a few seconds); deeper pages are slower. The backend's worst-case single request is bounded at **~42s** (page 3+). **Set `NEXT_PUBLIC_API_TIMEOUT` to at least 50–55s** so the client doesn't abort before the backend can respond (its own error, if any, arrives within ~42s). Identical repeat searches are cached server-side for 30 min and return near-instantly. Always show a loading state.

---

## 3. Environment

Add your backend origin to `.env.local`:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

---

## 4. Types (`types/job.ts`)

```ts
export type EmploymentType = "FULLTIME" | "PARTTIME" | "CONTRACTOR" | "INTERN";

export type ExperienceLevel =
  | "under_3_years_experience"
  | "more_than_3_years_experience"
  | "no_experience"
  | "no_degree";

export interface Job {
  id: string;
  title: string | null;
  company: string;
  location: string | null;
  employmentType: string | null;
  salary: { min: number | null; max: number | null };
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  description: string;
  applyUrl: string | null;
  companyLogo: string | null;
  postedAt: string | null;
  remote: boolean;
  source: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number | null;
  hasNextPage: boolean;
}

export interface JobSearchParams {
  query: string;
  location?: string;
  employmentType?: EmploymentType;
  remote?: boolean;
  experience?: ExperienceLevel;
  page?: number;
  pageSize?: number;
}

export interface JobSearchResult {
  data: Job[];
  pagination: Pagination;
}

// Standard backend envelope
interface ApiEnvelope<T> {
  status: number;
  code: string;
  message: string;
  data: T;
}

export type JobSearchResponse = ApiEnvelope<JobSearchResult>;
export type ApiErrorResponse = ApiEnvelope<Record<string, never>>;
```

---

## 5. API client (`lib/jobSearch.ts`)

```ts
import type { JobSearchParams, JobSearchResult, JobSearchResponse } from "@/types/job";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

export class JobSearchError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "JobSearchError";
  }
}

function buildQueryString(params: JobSearchParams): string {
  const sp = new URLSearchParams();
  sp.set("query", params.query);
  if (params.location) sp.set("location", params.location);
  if (params.employmentType) sp.set("employmentType", params.employmentType);
  if (params.remote !== undefined) sp.set("remote", String(params.remote));
  if (params.experience) sp.set("experience", params.experience);
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));
  return sp.toString();
}

export async function searchJobs(
  params: JobSearchParams,
  token: string,
  signal?: AbortSignal
): Promise<JobSearchResult> {
  const res = await fetch(`${BASE_URL}/api/jobs/search?${buildQueryString(params)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal,
  });

  const body = (await res.json()) as JobSearchResponse;

  if (!res.ok) {
    // body.message is already user-safe (sanitized by the backend)
    throw new JobSearchError(res.status, body.message || "Job search failed.");
  }

  return body.data; // -> { data: Job[], pagination }
}
```

---

## 6. React hook (`hooks/useJobSearch.ts`)

Handles loading, errors, request cancellation, and page-based navigation.

```ts
"use client";

import { useCallback, useRef, useState } from "react";
import { searchJobs, JobSearchError } from "@/lib/jobSearch";
import type { Job, JobSearchParams, Pagination } from "@/types/job";

export function useJobSearch(token: string) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (params: JobSearchParams) => {
      // cancel any in-flight request (query latency can be several seconds)
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const result = await searchJobs(params, token, controller.signal);
        setJobs(result.data);
        setPagination(result.pagination);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return; // superseded
        const msg = err instanceof JobSearchError ? err.message : "Something went wrong.";
        setError(msg);
        setJobs([]);
        setPagination(null);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  return { jobs, pagination, loading, error, search: run };
}
```

---

## 7. Example component (`components/JobSearch.tsx`)

```tsx
"use client";

import { useState } from "react";
import { useJobSearch } from "@/hooks/useJobSearch";
import type { JobSearchParams } from "@/types/job";

export default function JobSearch({ token }: { token: string }) {
  const { jobs, pagination, loading, error, search } = useJobSearch(token);
  const [filters, setFilters] = useState<JobSearchParams>({ query: "", page: 1, pageSize: 20 });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!filters.query.trim()) return;
    const next = { ...filters, page: 1 };
    setFilters(next);
    search(next);
  }

  function goToPage(page: number) {
    const next = { ...filters, page };
    setFilters(next);
    search(next);
  }

  return (
    <div>
      <form onSubmit={submit}>
        <input
          value={filters.query}
          onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          placeholder="Job title (e.g. Backend Engineer)"
          required
        />
        <input
          value={filters.location ?? ""}
          onChange={(e) => setFilters({ ...filters, location: e.target.value || undefined })}
          placeholder="Location (e.g. Lahore)"
        />
        <select
          value={filters.employmentType ?? ""}
          onChange={(e) =>
            setFilters({ ...filters, employmentType: (e.target.value || undefined) as JobSearchParams["employmentType"] })
          }
        >
          <option value="">Any type</option>
          <option value="FULLTIME">Full-time</option>
          <option value="PARTTIME">Part-time</option>
          <option value="CONTRACTOR">Contract</option>
          <option value="INTERN">Internship</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={filters.remote ?? false}
            onChange={(e) => setFilters({ ...filters, remote: e.target.checked || undefined })}
          />
          Remote only
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      {!loading && !error && jobs.length === 0 && pagination && (
        <p>No jobs found. Try a broader search.</p>
      )}

      <ul>
        {jobs.map((job) => (
          <li key={job.id}>
            {job.companyLogo && <img src={job.companyLogo} alt="" width={40} height={40} />}
            <h3>{job.title ?? "Untitled role"}</h3>
            <p>{job.company}{job.location ? ` · ${job.location}` : ""}{job.remote ? " · Remote" : ""}</p>
            {job.employmentType && <span>{job.employmentType}</span>}
            {(job.salary.min || job.salary.max) && (
              <p>
                {job.salary.min ?? "?"}–{job.salary.max ?? "?"}
                {job.salaryCurrency ? ` ${job.salaryCurrency}` : ""}
                {job.salaryPeriod ? ` / ${job.salaryPeriod}` : ""}
              </p>
            )}
            {job.applyUrl && (
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">Apply</a>
            )}
          </li>
        ))}
      </ul>

      {pagination && (
        <div>
          <button disabled={pagination.page <= 1 || loading} onClick={() => goToPage(pagination.page - 1)}>
            Previous
          </button>
          <span>Page {pagination.page}</span>
          <button disabled={!pagination.hasNextPage || loading} onClick={() => goToPage(pagination.page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
```

---

## 8. Gotchas checklist

- **`response.data.data`** is the jobs array — don't stop at the first `data`.
- **`total` is always `null`** — page with `hasNextPage`, never render "X results" or numbered page counts.
- **Reset to `page: 1`** whenever any filter (query/location/type/remote/experience) changes; keep the page number only when the user explicitly paginates.
- **Cancel in-flight requests** on new searches (the hook does this) — first-hit latency can be multiple seconds and stale responses would otherwise clobber fresh ones.
- **Nullable fields:** `title`, `location`, `applyUrl`, `companyLogo`, salary values can all be `null`. Guard before rendering (e.g. only show an "Apply" button when `applyUrl` exists).
- **Enum values are exact** — send `FULLTIME` (not `Full-time`) and the `*_experience` strings exactly; anything else returns a 400 with a message you can show inline.
- **Never call JSearch/RapidAPI from the frontend** — no API keys in the browser. Always go through this backend endpoint.

---

## 9. Tailor a resume to a job (`POST /api/resume-targets`)

When a user clicks a job result, let them pick one of their existing resumes and have AI curate a **new, job-specific copy** of it. The original resume is never modified — a new resume Document is created.

### Flow

```
Click job result  →  pick one of the user's resumes  →  POST /api/resume-targets  →  open the new tailored resume
```

You already have everything the endpoint needs: the job's `title`, `company`, and `description` come straight from the job search result; `documentId` is the resume the user selected.

### Endpoint

```
POST /api/resume-targets      (Authorization: Bearer <accessToken>)
```

- **Auth required.** **Consumes one credit / free trial per call** — a `403 "Insufficient credits"` means the user is out.
- **Slow call:** OpenAI tailoring typically takes ~5–15s. Show a clear loading state and disable the button.

### Request body

```jsonc
{
  "documentId": "7d7d75fc-...",         // an existing RESUME the user owns
  "jobTitle": "Backend Engineer",         // from the job result
  "companyName": "Acme",                  // from the job result (optional)
  "jobDescription": "<full JD text>",     // from the job result (min ~30 chars)
  "resumeName": "Backend Engineer - Acme" // optional; defaults to "<original name> — <jobTitle> (Tailored)"
}
```

### Success response (201)

Note the envelope nesting: `data.metadata` holds the payload (the backend wraps single objects via its pagination helper).

```jsonc
{
  "status": 201,
  "code": "HTTP_201_CREATED",
  "message": "Resume tailored successfully.",
  "data": {
    "metadata": {
      "document": { /* the NEW tailored resume Document — has its own id, content.text, etc. */ },
      "resumeTarget": { /* record linking the original resume + job */ },
      "tailoring": {
        "changesSummary": ["Reordered skills to surface Node.js…", "…"],
        "matchedKeywords": ["Node.js", "Express", "PostgreSQL"],
        "missingKeywords": ["AWS", "Docker"]   // real gaps — surface these as "skills to consider adding"
      }
    },
    "pagination": { "total": 1, "page": 1, "limit": 1, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
  }
}
```

- **`data.metadata.document`** is the brand-new tailored resume — route the user to it (same shape as any Document from `/api/documents/:id`, content in `content.text`).
- **`tailoring.changesSummary`** is a good "here's what we changed" panel.
- **`tailoring.missingKeywords`** are skills the job wants that the resume genuinely lacks — the AI will **not** fabricate them into the resume, so present them as honest suggestions for the user to add themselves.

### Errors

| Status | Meaning                                                        |
| ------ | ------------------------------------------------------------- |
| `400`  | Invalid body, selected document isn't a resume, or empty resume |
| `401`  | Missing/expired token                                          |
| `403`  | Out of credits, **or** the resume doesn't belong to the user  |
| `404`  | `documentId` not found                                        |
| `503`  | Tailoring temporarily unavailable (AI/config issue)           |

### Client function

```ts
export interface TailorResumeParams {
  documentId: string;
  jobTitle: string;
  companyName?: string;
  jobDescription: string;
  resumeName?: string;
}

export async function tailorResume(params: TailorResumeParams, token: string) {
  const res = await fetch(`${BASE_URL}/api/resume-targets`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message || "Failed to tailor resume.");
  return body.data.metadata; // { document, resumeTarget, tailoring }
}
```

### Gotchas

- **`data.metadata`**, not `data.data`, here — this endpoint wraps a single object, unlike the job search list.
- **Credit is spent even if generation fails** partway (the credit is reserved up front). Warn users, and consider disabling the button after one click until the response returns.
- **Only resumes** (`documentType: "RESUME"`) can be tailored — cover letters etc. return 400.
- **It's a new document** — refresh the user's resume list / navigate to the new `document.id`; don't assume the original changed.
