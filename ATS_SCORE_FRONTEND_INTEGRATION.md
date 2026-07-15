# ATS Score — Frontend Integration Guide

How to show a resume's **ATS score** on preview. The backend computes and persists the score
**automatically** whenever a resume is created or updated — the frontend just **reads** it. No compute
call, no trigger to fire.

> Applies to both **manually-created** and **AI-created** resumes — they go through the same document
> save path and are scored by the same rules.

---

## 1. What it is (and the key guarantee)

Every `RESUME` document has a persisted **ATS analysis**: an overall `atsScore` (0–100) plus four
sub-scores and a list of recommendations.

**The score is deterministic.** The same resume content always yields the **same** score — 68 stays 68
on re-check. It's computed by a fixed rule set in the backend (not an LLM), so you can show it as a
stable, trustworthy number. It only changes when the resume **content** changes.

- Scored automatically **on create and on content update** of a `RESUME` document.
- Stored **one score per document** (latest content wins).
- **Not** produced for non-resume documents (cover letters, resignation letters) → their score is `null`.

---

## 2. The data shape

The ATS analysis object:

```jsonc
{
  "id": "uuid",
  "documentId": "uuid",
  "atsScore": 82,          // 0-100 overall — headline number for the UI
  "grammarScore": 100,     // 0-100
  "keywordScore": 75,      // 0-100
  "impactScore": 60,       // 0-100
  "recommendations": [     // ordered, human-readable improvement tips
    "Quantify achievements with metrics (e.g. \"reduced load time by 30%\").",
    "Include more relevant skills and technologies (keywords)."
  ],
  "scoreVersion": 1,       // rule-set version (bumps if scoring rules change)
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

`null` means the resume hasn't been scored yet (e.g. created before this feature, or a non-resume
document).

---

## 3. Two ways to read it

### Option A — comes with the document (recommended for preview)
`GET /api/documents/:id` now includes the analysis inline, so opening a resume for preview gives you
the score for free — no extra request.

```
GET /api/documents/:id
Auth: Bearer <user JWT>
```
Response:
```jsonc
{
  "document": {
    "id": "uuid",
    "name": "Senior Software Engineer Resume",
    "documentType": "RESUME",
    "content": { "text": "..." },
    "section": { ... } | null,
    "resumeAnalysis": {          // ← the ATS object (shape in §2), or null
      "atsScore": 82,
      "grammarScore": 100,
      "keywordScore": 75,
      "impactScore": 60,
      "recommendations": [ ... ],
      "scoreVersion": 1,
      "createdAt": "ISO",
      "updatedAt": "ISO"
    }
  }
}
```
👉 Read `document.resumeAnalysis`. If `null`, show "Not scored yet" (or trigger a save — see §5).

### Option B — dedicated endpoint (for a standalone "ATS" widget / refresh)
```
GET /api/documents/:id/ats-score
Auth: Bearer <user JWT>
```
Response:
```jsonc
{ "documentId": "uuid", "atsScore": { ...the ATS object from §2... } }
```
Note the nesting: the analysis object is under **`atsScore`** (so `res.atsScore.atsScore` is the
numeric overall score). `atsScore` is `null` if unscored.

Errors (both endpoints): `401` (no/invalid JWT), `403` (not the owner), `404` (document not found).

---

## 4. How scoring gets triggered (you don't call anything)

It's automatic on the existing document endpoints — no new "score" action:

| You do… | Backend does… |
|---------|---------------|
| `POST /api/documents` with `documentType: "RESUME"` + `content.text` | scores it, saves the analysis |
| `PUT /api/documents` updating a resume's `content` | re-scores, updates the analysis (same row) |
| `PUT` that doesn't change `content` | no re-score (score unchanged) |
| create/update a non-resume doc | no analysis |

So the flow is simply: **save the resume → then read the score** from the document (Option A) or the
endpoint (Option B).

---

## 5. Recommended UI wiring

1. **On resume preview open:** `GET /api/documents/:id` → read `document.resumeAnalysis`.
   - If present: render the score (see below).
   - If `null`: either show "Save to see your ATS score" or, if you just saved, re-fetch.
2. **After the user edits & saves** (`PUT /api/documents` with new `content`): the response is the
   updated document, but the analysis isn't in the `PUT` response — **re-fetch** `GET /api/documents/:id`
   (or `GET /:id/ats-score`) to get the fresh score. (The score is already recomputed server-side by
   the time the `PUT` resolves.)
3. **Display:**
   - Headline: `atsScore` as a big number / ring gauge (0–100).
   - Breakdown bars: `keywordScore`, `impactScore`, `grammarScore` (and derive a "sections/contact"
     feel from recommendations if you like).
   - **Recommendations list:** render `recommendations[]` as actionable tips — this is what tells the
     user *how* to raise the score.
4. **Re-scoring is free and instant** — it happens on every content save, so the number the user sees
   always matches their current resume.

### Minimal example
```ts
async function getResumeWithScore(id: string, token: string) {
  const res = await fetch(`${API_BASE}/api/documents/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Failed to load document (${res.status})`);
  const { document } = await res.json();
  return {
    document,
    ats: document.resumeAnalysis ?? null,   // null = not scored yet
  };
}

// render
const { ats } = await getResumeWithScore(id, token);
if (ats) {
  showScoreRing(ats.atsScore);                 // 0-100
  showBars({ keyword: ats.keywordScore, impact: ats.impactScore, grammar: ats.grammarScore });
  showTips(ats.recommendations);
} else {
  showEmptyState("Save your resume to see its ATS score.");
}
```

---

## 6. Notes & gotchas

- **Deterministic:** identical content → identical score. Don't cache stale scores across edits; just
  re-fetch after a content save.
- **`PUT` response doesn't include the analysis** — re-fetch the document (or hit `/ats-score`) to get
  the updated score after an edit.
- **Only resumes are scored.** `documentType` other than `RESUME` → `resumeAnalysis`/`atsScore` is
  `null`. Don't show the ATS widget for cover/resignation letters.
- **`scoreVersion`** — if the backend ever changes its scoring rules, this integer bumps and existing
  resumes will re-score on their next save. You can surface it or ignore it; not required for display.
- **Scores are integers 0–100** for `atsScore`, `grammarScore`, `keywordScore`, `impactScore`.
- **Content shape:** resumes are stored as `content.text` (plain text / Markdown). The score reflects
  that text; if you build resumes from structured fields, make sure the saved `content.text` is the
  full resume text so the score is meaningful.

---

## 7. Quick reference

```
# read score with the document (preview)
GET /api/documents/:id                 → { document: { ..., resumeAnalysis: {…}|null } }

# read score standalone
GET /api/documents/:id/ats-score       → { documentId, atsScore: {…}|null }

# scoring happens automatically on:
POST /api/documents      (RESUME + content.text)
PUT  /api/documents      (RESUME, when content changes)

# ATS object
{ atsScore, grammarScore, keywordScore, impactScore, recommendations[], scoreVersion, createdAt, updatedAt }
```
