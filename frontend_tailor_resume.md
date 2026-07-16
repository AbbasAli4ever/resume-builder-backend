# Tailor Resume to Job — Next.js Frontend Integration

How to integrate the **resume tailoring** feature into a Next.js frontend: a user picks a job (from job search) and one of their existing resumes, and the backend uses AI to generate a **new, job-specific version** of that resume. The original is never modified.

> For the job search endpoint that produces the job data used here, see `frontend.md`. This document covers only the tailoring step and is otherwise self-contained.

---

## 1. The flow

```
Job search result  ──►  "Tailor my resume" button
                              │
                              ▼
                  User picks one of their resumes
                              │
                              ▼
        POST /api/resume-targets  { documentId, jobTitle, companyName, jobDescription }
                              │  (AI runs ~5–15s)
                              ▼
        New tailored resume Document is created (original untouched)
                              │
                              ▼
   Show the tailored resume + "what changed" + "skills you're missing"
```

The three job fields (`jobTitle`, `companyName`, `jobDescription`) come **directly from the job search result** the user clicked — no extra lookup needed. `documentId` is the resume the user selects.

---

## 2. Endpoint

```
POST /api/resume-targets
Authorization: Bearer <accessToken>
Content-Type: application/json
```

- **Auth required.**
- **Consumes one credit / free trial per call.** A `403` with message `"Insufficient credits"` means the user is out.
- **Slow:** the AI call typically takes **5–15 seconds**. Always show a loading state and disable the trigger button until it resolves.
- **Base URL:** your backend origin, e.g. `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`.

### Request body

| Field            | Type   | Required | Notes                                                                                  |
| ---------------- | ------ | -------- | -------------------------------------------------------------------------------------- |
| `documentId`     | string (uuid) | **yes** | An existing `RESUME` document the user owns.                                    |
| `jobTitle`       | string | **yes**  | From the job result. 1–200 chars.                                                      |
| `jobDescription` | string | **yes**  | From the job result. ~30–20000 chars.                                                  |
| `companyName`    | string | no       | From the job result.                                                                   |
| `resumeName`     | string | no       | Custom name for the new copy. Defaults to `"<original name> — <jobTitle> (Tailored)"`. |

```json
{
  "documentId": "fee10269-492f-4300-970c-b037150a1cc6",
  "jobTitle": "Frontend Developer",
  "companyName": "Minhasoft Inc.",
  "jobDescription": "<full JD text from the job search result>"
}
```

### Success response (201)

The payload sits under **`data.metadata`** (the backend wraps single objects with its pagination helper — note this differs from the job search list, which uses `data.data`).

```jsonc
{
  "status": 201,
  "code": "HTTP_201_CREATED",
  "message": "Resume tailored successfully.",
  "data": {
    "metadata": {
      "document": {
        "id": "348b44cf-f030-4980-a678-ece17bbe286f",
        "name": "John Doe Resume — Frontend Developer (Tailored)",
        "documentType": "RESUME",
        "content": {
          "text": "# John Doe\n## SUMMARY\nFrontend Developer with 4 years...",  // kept for ATS; not the editor's source of truth
          "contact": { "fullName": "John Doe", "email": "…", "phone": "…", "linkedIn": "…", "personalWebsite": "…", "country": "…", "state": "…" },
          "summaries": [{ "id": "…", "label": "", "content": "…" }],
          "experiences": [{ "id": "…", "title": "…", "company": "…", "location": "…", "startDate": "2022-03", "endDate": "", "description": "• …\n• …", "companyDesc": "", "showCompanyDesc": false }],
          "educations": [{ "id": "…", "degree": "…", "school": "…", "location": "…", "year": "2020", "minor": "", "gpa": "", "additionalInfo": "" }],
          "skillSets": [{ "id": "…", "category": "Frontend", "content": "React, JavaScript, CSS" }],
          "projects": [],          // sections not present on the base resume come back as empty arrays
          "certifications": [],
          "coursework": [],
          "involvement": []
        },
        "experience": 4,
        "sectionId": null,
        "userId": "…",
        "createdAt": "2026-07-16T…",
        "updatedAt": "2026-07-16T…"
      },
      "resumeTarget": {
        "id": "…",
        "documentId": "fee10269-…",          // the ORIGINAL resume it was tailored from
        "jobTitle": "Frontend Developer",
        "companyName": "Minhasoft Inc.",
        "jobDescription": "…",
        "generatedData": {
          "tailoredDocumentId": "348b44cf-…", // the NEW resume (same as document.id)
          "changesSummary": ["…"],
          "matchedKeywords": ["…"],
          "missingKeywords": ["…"]
        },
        "createdAt": "2026-07-16T…"
      },
      "tailoring": {
        "changesSummary": [
          "Updated the SUMMARY to emphasize 'Frontend Developer' experience…",
          "Reordered SKILLS to surface Responsive Design, JavaScript, React…"
        ],
        "matchedKeywords": ["Frontend Developer", "responsive design", "React", "HTML", "CSS"],
        "missingKeywords": ["Bootstrap", "design systems", "WCAG standards", "usability testing"]
      }
    },
    "pagination": { "total": 1, "page": 1, "limit": 1, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
  }
}
```

- **`data.metadata.document`** — the brand-new tailored resume, same shape as any doc from `/api/documents/:id`. Its `content` carries the **structured editor fields** (`content.contact`, `content.experiences[]`, `content.educations[]`, `content.skillSets[]`, `projects`/`certifications`/`coursework`/`involvement`), so the editor opens it directly with no text parsing. `content.text` is also present but is only a rendering kept for the backend ATS scorer — don't treat it as the source of truth.
  - Each structured list item has a server-assigned `id`. Sections the base resume didn't have come back as **empty arrays** (the editor treats those as "not shown").
  - Skills follow the app convention: `skillSets[].content` is a single comma-separated string per `category`.
- **`tailoring.changesSummary`** — a ready-made "here's what we changed" panel.
- **`tailoring.missingKeywords`** — skills the job wants that the resume genuinely lacks. The AI **deliberately does not fabricate these into the resume**, so present them as honest "consider adding" suggestions the user can act on themselves.

### Errors

| Status | Meaning                                                              | Suggested UI                                        |
| ------ | ------------------------------------------------------------------- | --------------------------------------------------- |
| `400`  | Invalid body, the document isn't a resume, or the resume is empty   | Show `message` inline.                              |
| `401`  | Missing/expired token                                               | Redirect to login / refresh token.                  |
| `403`  | Out of credits **or** the resume isn't the user's                   | If message is "Insufficient credits" → upsell/paywall; otherwise a generic access error. |
| `404`  | `documentId` not found                                              | "That resume no longer exists."                     |
| `503`  | Tailoring temporarily unavailable (AI/config)                       | "Try again in a moment."                            |

All error messages are pre-sanitized by the backend and safe to show.

---

## 3. Environment

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

---

## 4. Types (`types/tailor.ts`)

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

// Structured resume content — the shape the editor reads. `text` is a rendering
// kept for the backend ATS scorer; the structured fields are the source of truth.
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

export interface ResumeDocument {
  id: string;
  name: string;
  documentType: "RESUME" | "COVER_LETTER" | "RESIGNATION_LETTER";
  content: ResumeContent | null;
  experience: number | null;
  sectionId: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TailoringSummary {
  changesSummary: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
}

export interface ResumeTarget {
  id: string;
  documentId: string;          // the original resume
  jobTitle: string;
  companyName: string | null;
  jobDescription: string;
  generatedData: {
    tailoredDocumentId: string;
    changesSummary: string[];
    matchedKeywords: string[];
    missingKeywords: string[];
  };
  createdAt: string;
}

export interface TailorResumeParams {
  documentId: string;
  jobTitle: string;
  jobDescription: string;
  companyName?: string;
  resumeName?: string;
}

export interface TailorResumeResult {
  document: ResumeDocument;    // the NEW tailored resume
  resumeTarget: ResumeTarget;
  tailoring: TailoringSummary;
}
```

---

## 5. API client (`lib/tailorResume.ts`)

```ts
import type { TailorResumeParams, TailorResumeResult } from "@/types/tailor";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL!;

export class TailorResumeError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "TailorResumeError";
  }
}

export async function tailorResume(
  params: TailorResumeParams,
  token: string,
  signal?: AbortSignal
): Promise<TailorResumeResult> {
  const res = await fetch(`${BASE_URL}/api/resume-targets`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
    signal,
  });

  const body = await res.json();

  if (!res.ok) {
    throw new TailorResumeError(res.status, body.message || "Failed to tailor resume.");
  }

  // Single-object endpoint → payload is under data.metadata
  return body.data.metadata as TailorResumeResult;
}
```

---

## 6. React hook (`hooks/useTailorResume.ts`)

```ts
"use client";

import { useCallback, useRef, useState } from "react";
import { tailorResume, TailorResumeError } from "@/lib/tailorResume";
import type { TailorResumeParams, TailorResumeResult } from "@/types/tailor";

export function useTailorResume(token: string) {
  const [result, setResult] = useState<TailorResumeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(
    async (params: TailorResumeParams) => {
      if (inFlight.current) return; // guard against double-submit (each call costs a credit)
      inFlight.current = true;
      setLoading(true);
      setError(null);
      try {
        const res = await tailorResume(params, token);
        setResult(res);
        return res;
      } catch (err) {
        const msg = err instanceof TailorResumeError ? err.message : "Something went wrong.";
        setError(msg);
        return null;
      } finally {
        setLoading(false);
        inFlight.current = false;
      }
    },
    [token]
  );

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { result, loading, error, tailor: run, reset };
}
```

> **Why a double-submit guard, not request cancellation?** Each call consumes a credit and creates a document server-side. Aborting the fetch client-side would **not** undo the credit spend or the created resume — so it's safer to block a second click entirely until the first resolves.

---

## 7. Example: "Tailor to this job" modal (`components/TailorResumeModal.tsx`)

Assumes you pass in the clicked job (from job search) and the user's list of resumes (from wherever your app already loads them).

```tsx
"use client";

import { useState } from "react";
import { useTailorResume } from "@/hooks/useTailorResume";
import type { ResumeDocument } from "@/types/tailor";

interface Job {
  title: string | null;
  company: string;
  description: string;
}

export default function TailorResumeModal({
  token,
  job,
  resumes,          // the user's existing RESUME documents
  onClose,
  onTailored,       // (newResumeId) => navigate to the new resume
}: {
  token: string;
  job: Job;
  resumes: Pick<ResumeDocument, "id" | "name">[];
  onClose: () => void;
  onTailored: (newResumeId: string) => void;
}) {
  const { result, loading, error, tailor } = useTailorResume(token);
  const [selectedId, setSelectedId] = useState(resumes[0]?.id ?? "");

  async function handleTailor() {
    if (!selectedId) return;
    await tailor({
      documentId: selectedId,
      jobTitle: job.title ?? "Role",
      companyName: job.company,
      jobDescription: job.description,
    });
  }

  // Success view
  if (result) {
    const { document, tailoring } = result;
    return (
      <div role="dialog">
        <h2>Resume tailored ✓</h2>
        <p>Created <strong>{document.name}</strong></p>

        <h3>What changed</h3>
        <ul>{tailoring.changesSummary.map((c, i) => <li key={i}>{c}</li>)}</ul>

        {tailoring.missingKeywords.length > 0 && (
          <>
            <h3>Skills this job wants that your resume doesn’t mention</h3>
            <p>We didn’t invent these — consider adding them if they apply to you:</p>
            <ul>{tailoring.missingKeywords.map((k) => <li key={k}>{k}</li>)}</ul>
          </>
        )}

        <button onClick={() => onTailored(document.id)}>Open tailored resume</button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  }

  // Form view
  return (
    <div role="dialog">
      <h2>Tailor a resume to “{job.title}” at {job.company}</h2>

      {resumes.length === 0 ? (
        <p>You don’t have any resumes yet. Create one first.</p>
      ) : (
        <label>
          Choose a resume
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} disabled={loading}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </label>
      )}

      {error && <p role="alert">{error}</p>}

      <button onClick={handleTailor} disabled={loading || !selectedId}>
        {loading ? "Tailoring… (this can take ~10s)" : "Tailor my resume"}
      </button>
      <button onClick={onClose} disabled={loading}>Cancel</button>
    </div>
  );
}
```

---

## 8. Wiring it to a job result

In your job search results list (see `frontend.md`), add a button per job that opens this modal:

```tsx
<button onClick={() => setJobToTailor(job)}>Tailor my resume to this job</button>

{jobToTailor && (
  <TailorResumeModal
    token={token}
    job={{ title: jobToTailor.title, company: jobToTailor.company, description: jobToTailor.description }}
    resumes={myResumes}
    onClose={() => setJobToTailor(null)}
    onTailored={(id) => router.push(`/resumes/${id}`)}
  />
)}
```

---

## 9. Gotchas checklist

- **Payload is under `data.metadata`** (single-object endpoint), **not** `data.data` like the job search list.
- **It creates a NEW resume** — the original is untouched. Refresh the user's resume list and navigate to `document.id`; don't assume the original changed.
- **A credit is spent even if the AI call fails** midway (credit is reserved up front). Guard against double-clicks (the hook does), and surface `403 "Insufficient credits"` distinctly from a permissions 403.
- **Expect 5–15s latency** — never leave the button live without a spinner.
- **`missingKeywords` are intentional gaps** — the backend refuses to fabricate them into the resume, so show them as suggestions, not as something already added.
- **Only `RESUME` documents** can be tailored — cover letters etc. return 400.
- **`job.title` can be null** from job search — pass a sensible fallback (`jobTitle` is required by the endpoint).
- **`jobDescription` must be ~30+ chars** — the job search results carry a full description, so pass it straight through; don't truncate it before sending.
