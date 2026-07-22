# Resume Template Library — Frontend Integration Guide

How to integrate the **Resume Template Library** into a Next.js frontend: a user searches
sample resumes by profession (e.g. "Java Developer"), browses lightweight previews, opens one
to inspect it, and — if they like it — turns it into their own editable resume with one click.

None of these templates belong to any user. They're read-only reference data seeded by the
backend. The only write in the whole feature is the last step (**instantiate**), which copies
a template into a brand-new `Document` owned by the current user. The template itself is
never modified.

---

## 1. The flow

```
Search box ("Java Developer")
        │
        ▼
GET /api/templates/roles?q=...        ──►  autocomplete dropdown of canonical roles
        │  user picks a role
        ▼
GET /api/templates/search?role=...    ──►  paginated list of lightweight previews
        │  user clicks a result
        ▼
GET /api/templates/:id                ──►  full template body (read-only preview)
        │  user clicks "Use this template"
        ▼
POST /api/templates/:id/instantiate   ──►  new resume Document created for the user
        │
        ▼
Navigate to the editor with the new document.id — it opens exactly like any resume
```

All five endpoints live under `/api/templates`. The first four are **public** (no auth) —
templates are reference data, not user content. Only `instantiate` requires a JWT, since it
creates something owned by a specific user.

There's also a role-less **`GET /api/templates`** for a "browse everything" view (see §2) —
use it when the user hasn't picked a role yet; it returns the exact same preview shape as
`/search`, just spanning every role.

---

## 2. Endpoints

### `GET /api/templates/roles?q=`

Autocomplete over canonical role names — powers the search box.

| Param | Type   | Required | Notes                                  |
| ----- | ------ | -------- | --------------------------------------- |
| `q`   | string | no       | Free text filter, max 100 chars. Omit to list all roles (capped at 20). |

```
GET /api/templates/roles?q=java
```

```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Roles fetched successfully.",
  "data": [
    { "id": "468d7588-3425-4052-8e7a-c59d47a79d1c", "name": "Java Developer", "slug": "java-developer", "templateCount": 1 }
  ]
}
```

`slug` is what you pass as the `role` param to `/search` — prefer it over `id` in URLs since
it's human-readable.

---

### `GET /api/templates/search?role=&q=&page=&pageSize=`

Lightweight previews for a given role — **never** returns the full resume body.

| Param      | Type    | Required | Notes                                              |
| ---------- | ------- | -------- | --------------------------------------------------- |
| `role`     | string  | **yes**  | A `CanonicalRole` **slug or id** (from `/roles`).    |
| `q`        | string  | no       | Free text — currently matches role name only (see gotchas). |
| `page`     | integer | no       | Default `1`.                                         |
| `pageSize` | integer | no       | Default `20`, max `50`.                              |

```
GET /api/templates/search?role=python-developer&page=1&pageSize=20
```

```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Templates fetched successfully.",
  "data": {
    "data": [
      {
        "id": "01745b16-cda3-4bb6-8f7f-421a38bf5585",
        "role": "Python Developer",
        "roleSlug": "python-developer",
        "isEnriched": true,
        "snippet": "Python Developer @ AT&T Inc"
      }
    ],
    "pagination": { "page": 1, "pageSize": 20, "total": 18, "hasNextPage": false }
  }
}
```

- Note the **double-nested `data`** (outer envelope + inner results array), same pattern as
  `/api/jobs/search`.
- **Sort order:** fully-enriched templates (`isEnriched: true`) come first, so the best
  previews surface at the top of the list.
- `snippet` is derived server-side from the most recent job title/company — use it as the
  one-line preview text in a result card. It can be `null` if the template has no experience
  entries.
- `total` is a real count here (unlike job search) — safe to render "X templates" or numbered
  pages.

---

### `GET /api/templates?q=&page=&pageSize=`

Same as `/search`, but **without** a `role` filter — lists published templates across every
canonical role. Use this for a "browse all templates" landing view before the user has picked
a profession.

| Param      | Type    | Required | Notes                                              |
| ---------- | ------- | -------- | --------------------------------------------------- |
| `q`        | string  | no       | Free text — matches role name only, same as `/search`. |
| `page`     | integer | no       | Default `1`.                                         |
| `pageSize` | integer | no       | Default `20`, max `50`.                              |

```
GET /api/templates?page=1&pageSize=20
```

Response shape is **identical** to `/search` (see above) — same `{data: TemplatePreview[],
pagination}` envelope, same enriched-first sort, just spanning all roles instead of one. No new
types or client code needed: reuse `searchTemplates`/`useTemplateSearch` with `role` omitted
(see §5–6).

---

### `GET /api/templates/:id`

Full template body, in the **exact same shape** the resume editor already reads from
`document.content` on any resume.

```
GET /api/templates/01745b16-cda3-4bb6-8f7f-421a38bf5585
```

```jsonc
{
  "status": 200,
  "code": "HTTP_200_OK",
  "message": "Template fetched successfully.",
  "data": {
    "text": "",
    "contact": { "fullName": "Your Name", "email": "you@example.com", "phone": "(555) 555-0100", "linkedIn": "linkedin.com/in/your-profile", "personalWebsite": "", "country": "", "state": "MA" },
    "summaries": [{ "id": "…", "label": "", "content": "Python Developer with 8+ years…" }],
    "experiences": [{ "id": "…", "title": "Python Developer", "company": "AT&T Inc", "location": "…", "startDate": "01/2018", "endDate": "Present", "description": "- Built…\n- Maintained…", "companyDesc": "", "showCompanyDesc": false }],
    "educations": [{ "id": "…", "degree": "…", "school": "…", "location": "…", "year": "…", "minor": "", "gpa": "", "additionalInfo": "" }],
    "skillSets": [{ "id": "…", "category": "Python & Data", "content": "Python, Pandas, NumPy" }],
    "projects": [],
    "certifications": [],
    "coursework": [],
    "involvement": []
  }
}
```

- **`data` is the content object directly** — not wrapped in `{ document: {...} }` like
  `/api/documents/:id`. Feed it straight into the same editor component you already use for a
  real resume's `content`.
- `contact` fields are always **placeholders** (`"Your Name"`, `you@example.com`, etc.) — never
  real PII. Show them as-is or blank them out for a cleaner preview; either is fine.
- `projects`, `certifications`, `coursework`, `involvement` are always empty arrays on every
  template — that's intentional, not a loading bug. The editor should render its normal "add a
  project" empty state for these sections.
- `startDate`/`endDate` are **free-text as originally written** (`"01/2018"`, `"2013/"`,
  `"Present"`) — don't attempt to parse or reformat them, just display as-is like any other
  resume's dates.

---

### `POST /api/templates/:id/instantiate`

Copies the template into a new resume `Document` owned by the current user.

```
POST /api/templates/:id/instantiate
Authorization: Bearer <accessToken>
```

- **Auth required.**
- **Does not consume a credit** — unlike AI-generated content (e.g. resume tailoring), copying
  a static template is free.
- No request body needed.

```jsonc
{
  "status": 201,
  "code": "HTTP_201_CREATED",
  "message": "Resume created from template.",
  "data": {
    "documentId": "3fcaa588-8fe3-4776-90c0-a6596eddb78d",
    "document": {
      "id": "3fcaa588-8fe3-4776-90c0-a6596eddb78d",
      "name": "Python Developer Resume",
      "documentType": "RESUME",
      "content": { /* identical to the GET /:id response above */ },
      "experience": null,
      "sectionId": null,
      "userId": "…",
      "createdAt": "2026-07-20T…",
      "updatedAt": "2026-07-20T…"
    }
  }
}
```

- `data.documentId` (or `data.document.id`) is what you navigate to — open it in the editor
  exactly like any other resume, e.g. `router.push(`/resumes/${data.documentId}`)`.
- `name` defaults to `"{Role} Resume"` (e.g. `"Python Developer Resume"`) — let the user rename
  it afterward like any resume.
- This is a genuinely **new** document — it does not reference the template afterward, and
  editing/deleting it has zero effect on the template (other users can instantiate the same
  template again).

### Errors (all endpoints)

| Status | When                                                        | Suggested UI                                  |
| ------ | ----------------------------------------------------------- | ---------------------------------------------- |
| `400`  | Invalid query/params (e.g. `pageSize` > 50, malformed `id`) | Show `message` inline.                          |
| `401`  | `instantiate` called without/with an expired token           | Redirect to login / refresh token.              |
| `404`  | Unknown `role` (search) or unknown template `id`             | "Template not found" / "That role isn't in our library yet." |

All error bodies use the standard envelope with an empty `data`:
```json
{ "status": 404, "code": "HTTP_404_NOT_FOUND", "message": "Template not found.", "data": {} }
```

---

## 3. Environment

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

---

## 4. Types (`types/resumeTemplate.ts`)

Reuses the same structured resume shape as the rest of the app (see `types/tailor.ts` if you
already have it — these are identical).

```ts
export interface ResumeContact {
  fullName: string; email: string; phone: string; linkedIn: string;
  personalWebsite: string; country: string; state: string;
}
export interface ResumeSummary { id: string; label: string; content: string; }
export interface ResumeExperience {
  id: string; title: string; company: string; location: string;
  startDate: string; endDate: string; description: string;
  companyDesc: string; showCompanyDesc: boolean;
}
export interface ResumeEducation {
  id: string; degree: string; school: string; location: string;
  year: string; minor: string; gpa: string; additionalInfo: string;
}
export interface ResumeSkillSet { id: string; category: string; content: string; }
export interface ResumeProject {
  id: string; title: string; organization: string; startDate: string;
  endDate: string; url: string; description: string;
}
export interface ResumeCertification { id: string; name: string; issuer: string; year: string; relevance: string; }
export interface ResumeCoursework { id: string; name: string; institution: string; year: string; skill: string; application: string; }
export interface ResumeInvolvement {
  id: string; role: string; organization: string; startDate: string;
  endDate: string; college: string; description: string;
}

// Same shape as document.content anywhere else in the app.
export interface ResumeContent {
  text: string;
  contact: ResumeContact;
  summaries: ResumeSummary[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  skillSets: ResumeSkillSet[];
  projects: ResumeProject[];
  certifications: ResumeCertification[];
  coursework: ResumeCoursework[];
  involvement: ResumeInvolvement[];
}

export interface CanonicalRole {
  id: string;
  name: string;
  slug: string;
  templateCount: number;
}

export interface TemplatePreview {
  id: string;
  role: string;
  roleSlug: string;
  isEnriched: boolean;
  snippet: string | null;
}

export interface TemplatePagination {
  page: number;
  pageSize: number;
  total: number;
  hasNextPage: boolean;
}

export interface TemplateSearchResult {
  data: TemplatePreview[];
  pagination: TemplatePagination;
}

export interface InstantiateResult {
  documentId: string;
  document: {
    id: string;
    name: string;
    documentType: "RESUME" | "COVER_LETTER" | "RESIGNATION_LETTER";
    content: ResumeContent;
    experience: number | null;
    sectionId: string | null;
    userId: string | null;
    createdAt: string;
    updatedAt: string;
  };
}

interface ApiEnvelope<T> {
  status: number;
  code: string;
  message: string;
  data: T;
}

export type RolesResponse = ApiEnvelope<CanonicalRole[]>;
export type TemplateSearchResponse = ApiEnvelope<TemplateSearchResult>;
export type TemplateDetailResponse = ApiEnvelope<ResumeContent>;
export type InstantiateResponse = ApiEnvelope<InstantiateResult>;
```

---

## 5. API client (`lib/resumeTemplates.ts`)

```ts
import type {
  CanonicalRole,
  ResumeContent,
  InstantiateResult,
  RolesResponse,
  TemplateSearchResponse,
  TemplateSearchResult,
  TemplateDetailResponse,
  InstantiateResponse,
} from "@/types/resumeTemplate";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

export class ResumeTemplateError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ResumeTemplateError";
  }
}

async function unwrap<T>(res: Response, fallbackMessage: string): Promise<T> {
  const body = await res.json();
  if (!res.ok) {
    throw new ResumeTemplateError(res.status, body.message || fallbackMessage);
  }
  return body.data as T;
}

export async function fetchCanonicalRoles(q?: string, signal?: AbortSignal): Promise<CanonicalRole[]> {
  const sp = new URLSearchParams();
  if (q) sp.set("q", q);
  const res = await fetch(`${BASE_URL}/api/templates/roles?${sp.toString()}`, { signal });
  return unwrap<CanonicalRole[]>(res, "Failed to load roles.");
}

// Omit `role` to browse across every canonical role (hits GET /api/templates);
// pass it to scope results to one role (hits GET /api/templates/search). Same
// response shape either way.
export async function searchTemplates(
  params: { role?: string; q?: string; page?: number; pageSize?: number },
  signal?: AbortSignal
): Promise<TemplateSearchResult> {
  const sp = new URLSearchParams();
  if (params.role) sp.set("role", params.role);
  if (params.q) sp.set("q", params.q);
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));

  const path = params.role ? "/api/templates/search" : "/api/templates";
  const res = await fetch(`${BASE_URL}${path}?${sp.toString()}`, { signal });
  return unwrap<TemplateSearchResult>(res, "Failed to fetch templates.");
}

export async function getTemplate(id: string, signal?: AbortSignal): Promise<ResumeContent> {
  const res = await fetch(`${BASE_URL}/api/templates/${id}`, { signal });
  return unwrap<ResumeContent>(res, "Failed to load template.");
}

export async function instantiateTemplate(id: string, token: string): Promise<InstantiateResult> {
  const res = await fetch(`${BASE_URL}/api/templates/${id}/instantiate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  return unwrap<InstantiateResult>(res, "Failed to create resume from template.");
}
```

---

## 6. React hooks

### `hooks/useTemplateSearch.ts`

```ts
"use client";

import { useCallback, useRef, useState } from "react";
import { searchTemplates, ResumeTemplateError } from "@/lib/resumeTemplates";
import type { TemplatePreview, TemplatePagination } from "@/types/resumeTemplate";

export function useTemplateSearch() {
  const [templates, setTemplates] = useState<TemplatePreview[]>([]);
  const [pagination, setPagination] = useState<TemplatePagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Omit `role` to browse all templates (GET /api/templates); pass it to scope
  // to one role (GET /api/templates/search).
  const run = useCallback(async (params: { role?: string; q?: string; page?: number; pageSize?: number }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const result = await searchTemplates(params, controller.signal);
      setTemplates(result.data);
      setPagination(result.pagination);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const msg = err instanceof ResumeTemplateError ? err.message : "Something went wrong.";
      setError(msg);
      setTemplates([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, []);

  return { templates, pagination, loading, error, search: run };
}
```

### `hooks/useInstantiateTemplate.ts`

```ts
"use client";

import { useCallback, useRef, useState } from "react";
import { instantiateTemplate, ResumeTemplateError } from "@/lib/resumeTemplates";

export function useInstantiateTemplate(token: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const instantiate = useCallback(
    async (templateId: string) => {
      if (inFlight.current) return null; // guard against double-submit
      inFlight.current = true;
      setLoading(true);
      setError(null);
      try {
        return await instantiateTemplate(templateId, token);
      } catch (err) {
        const msg = err instanceof ResumeTemplateError ? err.message : "Something went wrong.";
        setError(msg);
        return null;
      } finally {
        setLoading(false);
        inFlight.current = false;
      }
    },
    [token]
  );

  return { instantiate, loading, error };
}
```

---

## 7. Example: template picker (`components/TemplatePicker.tsx`)

A minimal search-and-pick flow: role autocomplete → results grid → "Use this template".

```tsx
"use client";

import { useEffect, useState } from "react";
import { fetchCanonicalRoles } from "@/lib/resumeTemplates";
import { useTemplateSearch } from "@/hooks/useTemplateSearch";
import { useInstantiateTemplate } from "@/hooks/useInstantiateTemplate";
import type { CanonicalRole } from "@/types/resumeTemplate";

export default function TemplatePicker({
  token,
  onCreated, // (documentId) => navigate to the new resume
}: {
  token: string;
  onCreated: (documentId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [roles, setRoles] = useState<CanonicalRole[]>([]);
  const [selectedRole, setSelectedRole] = useState<CanonicalRole | null>(null);

  const { templates, pagination, loading, error, search } = useTemplateSearch();
  const { instantiate, loading: instantiating, error: instantiateError } = useInstantiateTemplate(token);

  // Autocomplete roles as the user types.
  useEffect(() => {
    const controller = new AbortController();
    fetchCanonicalRoles(query, controller.signal).then(setRoles).catch(() => {});
    return () => controller.abort();
  }, [query]);

  function pickRole(role: CanonicalRole) {
    setSelectedRole(role);
    search({ role: role.slug, page: 1, pageSize: 20 });
  }

  async function useTemplate(templateId: string) {
    const result = await instantiate(templateId);
    if (result) onCreated(result.documentId);
  }

  return (
    <div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by profession, e.g. Java Developer"
      />

      {!selectedRole && (
        <ul>
          {roles.map((role) => (
            <li key={role.id}>
              <button onClick={() => pickRole(role)}>
                {role.name} ({role.templateCount})
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedRole && (
        <>
          <button onClick={() => setSelectedRole(null)}>← Back to roles</button>
          <h3>{selectedRole.name} templates</h3>

          {error && <p role="alert">{error}</p>}
          {instantiateError && <p role="alert">{instantiateError}</p>}

          <ul>
            {templates.map((t) => (
              <li key={t.id}>
                <p>{t.snippet ?? t.role}</p>
                {t.isEnriched && <span>✓ Polished</span>}
                <button onClick={() => useTemplate(t.id)} disabled={instantiating}>
                  {instantiating ? "Creating…" : "Use this template"}
                </button>
              </li>
            ))}
          </ul>

          {pagination && pagination.total > pagination.pageSize && (
            <div>
              <button
                disabled={pagination.page <= 1 || loading}
                onClick={() => search({ role: selectedRole.slug, page: pagination.page - 1, pageSize: pagination.pageSize })}
              >
                Previous
              </button>
              <span>Page {pagination.page}</span>
              <button
                disabled={!pagination.hasNextPage || loading}
                onClick={() => search({ role: selectedRole.slug, page: pagination.page + 1, pageSize: pagination.pageSize })}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
```

---

## 8. Gotchas checklist

- **First four endpoints are public** (root list, `roles`, `search`, `:id`) — don't gate the
  browsing experience behind login; only require a token for the final "Use this template" click.
- **`GET /api/templates` and `GET /api/templates/search` return the identical shape** — the only
  difference is whether `role` is scoped. Build one results list/grid component and feed it from
  either call rather than writing two.
- **`role` param on `/search` takes a slug or id** — always pass the `slug` from `/roles` for
  readable URLs (e.g. `?role=java-developer`); the id also works if you already have it.
- **`q` on `/search` matches role name only** (not individual skills inside the template body)
  — it's meant to narrow within a role's results by name text, not as a full resume-content
  search engine.
- **`GET /:id` returns the content object directly**, not wrapped in `{ document: {...} }` like
  `/api/documents/:id` — feed `data` straight into your editor's content prop.
- **`projects`/`certifications`/`coursework`/`involvement` are always empty** on every
  template — this is intentional (left for the user to fill in), not missing data.
- **Dates are free text** (`"01/2018"`, `"2013/"`, `"Present"`) — never parse them, just render
  as-is like any other resume date field.
- **Instantiate is free** — no credit/insufficient-credits handling needed here, unlike AI
  features (resume tailoring, AI agent, etc.).
- **Instantiate creates a brand-new document** — it has no ongoing link to the template. Treat
  `data.documentId` exactly like any other resume id from then on (open it in the editor, list
  it in the user's dashboard, etc.).
- **`snippet` can be `null`** — guard before rendering (fall back to the role name).

---

## 9. Quick reference

```
GET  /api/templates/roles?q=                        → { data: CanonicalRole[] }
GET  /api/templates?q=&page=&pageSize=               → { data: { data: TemplatePreview[], pagination } }
GET  /api/templates/search?role=&q=&page=&pageSize= → { data: { data: TemplatePreview[], pagination } }
GET  /api/templates/:id                             → { data: ResumeContent }
POST /api/templates/:id/instantiate  (auth)          → { data: { documentId, document } }
```
