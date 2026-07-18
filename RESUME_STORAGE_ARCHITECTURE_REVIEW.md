# Resume Storage Architecture Review

> Read-only architecture review of how resume documents are stored in the backend.
> No code was modified. All findings are traced to actual files in this repository.

---

## 1. Prisma schema — where resumes live

Resumes are **not** a separate model. They are rows in the **`Document`** model, distinguished by `documentType = RESUME`. From `prisma/schema.prisma` (lines 80–100):

```prisma
model Document {
  id             String       @id @default(uuid())
  sectionId      String?
  section        Section?     @relation(fields: [sectionId], references: [id])
  userId         String?
  user           User?        @relation(fields: [userId], references: [id])
  name           String
  experience     Int?
  filterType     FilterType   @default(NAME)
  documentType   DocumentType          // RESUME | COVER_LETTER | RESIGNATION_LETTER
  downloadsLeft  Int          @default(3)

  content        Json?                 // ← the entire resume body lives here
  sectionContent String?               // present in schema, unused by resume flows
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  resumeAnalysis ResumeAnalysis[]      // ATS scores (separate table)
  interviews     AIInterview[]
  conversations  AIConversation[]
}
```

**How the resume is stored:** as a single **`Json`** column named `content`. On PostgreSQL, Prisma's `Json` type maps to **`jsonb`**. It is **not** split across multiple tables — the whole resume (contact + all sections) is one JSON blob in `Document.content`.

Related tables that reference a resume but do **not** hold its body:

- `ResumeAnalysis` — ATS/grammar/keyword/impact scores, one-per-document (`schema.prisma:177-194`)
- `ResumeTarget` — job-tailoring output (`schema.prisma:196-208`)

---

## 2. Resume creation flow

**Endpoint:** `POST /api/documents` → `routes/documents.js`
(`router.post('/', jwtChecker, creditsChecker, documentController.createDocument)`).

**Controller → Prisma** (`controllers/documentController.js:4-42`). There is no separate service layer for documents — the controller calls Prisma directly:

```js
const { name, experience, sectionId, content, documentType } = req.body;

const docData = {
  userId,
  name: name.trim(),
  experience: typeof experience === 'number' ? experience : null,
  sectionId: section ? section.id : null,
  content: content || null,          // ← stored VERBATIM, no transformation
  documentType: documentType || 'RESUME',
};

const document = await prisma.document.create({ data: docData });
```

**What is persisted:** exactly the `content` object from the request body, unmodified. The only side effect is a best-effort ATS scoring pass (`persistAtsScore`) that writes to the separate `ResumeAnalysis` table — it never mutates `content`.

Update flow (`PUT /api/documents`, `documentController.js:49-107`) is the same:
`if (typeof content !== 'undefined') data.content = content;` — stored as-is.

---

## 3. Resume retrieval flow

**`GET /api/documents/:id`** → `documentController.js:109-136`. Returns the raw Prisma row plus the flattened analysis:

```json
{
  "document": {
    "id": "…", "sectionId": "…", "userId": "…",
    "name": "…", "experience": 5,
    "filterType": "NAME",
    "documentType": "RESUME",
    "downloadsLeft": 3,
    "content": { "…": "the resume JSON, exactly as stored" },
    "sectionContent": null,
    "createdAt": "…", "updatedAt": "…",
    "section": { "…": "Section row" },
    "resumeAnalysis": { "…": "ResumeAnalysis row or null" }
  }
}
```

**Dashboard listing** — `getDashboard` (`documentController.js:226-261`) returns
`{ resumes, coverLetters, resignationLetters, sections }`, each document being the full row (including `content`).

> Note: the documents/dashboard endpoints return a **plain** shape (`{ document }` / `{ resumes, … }`). The AI modules (`ai-agent`, `ai-interview`, `resume-tailor`) wrap responses in a different envelope — see §4.

---

## 4. Is the `data.metadata.document.content` object stored as-is?

**No — that nested shape is a response envelope, not the DB layout.**

The `data → metadata → document → content` structure is the **API response wrapper** (`syntaxility-api-response-manager` / `PaginationHelper`) used by the AI modules, documented in `AI_AGENT_FRONTEND_INTEGRATION.md:183-200`. In that envelope:

- `data` = response body wrapper
- `metadata` = the actual payload (or a paginated array)
- `document` = a Document object
- `content` = the `Document.content` JSON column

In the **database**, only the innermost piece exists: the `Document` row with its `content` jsonb column. There is no `data`/`metadata` nesting persisted. The resume body itself (`content`) **is** stored exactly as the client sends it — no server-side transformation on the standard `/api/documents` create/update path.

---

## 5. JSON schema of the stored resume `content`

There are **two valid shapes** for `content` (confirmed in `modules/resume-tailor/utils/resumeContent.js:16-26`):

**A. Plain-text blob** (uploaded / text-created resumes):

```json
{ "text": "TARIQ MEHMOOD\n\n## SUMMARY\n..." }
```

**B. Structured shape** (editor / AI-tailored resumes). The canonical section keys are defined in code as `STRUCTURED_KEYS` and built by `buildTailoredContent` (`resumeContent.js:54-84`) and the AI agent schema (`AI_AGENT_BACKEND_RESUME_BUILD.md §3`):

| Section | Key | Item shape |
|---|---|---|
| Contact | `contact` (object) | `fullName, email, phone, linkedIn, personalWebsite, country, state` |
| Summaries | `summaries[]` | `{ id, label, content }` |
| Experience | `experiences[]` | `{ id, title, company, location, startDate, endDate, description, companyDesc, showCompanyDesc }` |
| Education | `educations[]` | `{ id, degree, school, location, year, minor, gpa, additionalInfo }` |
| Skills | `skillSets[]` | `{ id, category, content }` (`content` = comma-separated string) |
| Projects | `projects[]` | `{ id, title, organization, startDate, endDate, url, description }` |
| Certifications | `certifications[]` | `{ id, name, issuer, year, relevance }` |
| Coursework | `coursework[]` | `{ id, name, institution, year, skill, application }` |
| Involvement | `involvement[]` | `{ id, role, organization, startDate, endDate, college, description }` |
| (derived) | `text` | deterministic markdown render, kept only for the ATS scorer |

**Every section that exists in code:** `contact`, `summaries`, `experiences`, `educations`, `skillSets`, `projects`, `certifications`, `coursework`, `involvement` — plus the derived `text`. There are **no additional structured sections** beyond these nine. (`contact` is a single object; the rest are arrays.)

**Formatting rules the code/schema enforce:**

- Dates are `"YYYY-MM"` strings.
- Ongoing = `endDate: ""`.
- Bullet fields (`description`, `additionalInfo`, `relevance`, `application`) are single `\n`-joined strings, each bullet prefixed `"• "`.
- `skillSets[].content` is a comma-separated string (not an array).
- All scalars are strings (`""` never `null`).
- `id`s are server/frontend-generated (not sent by the AI).

---

## 6. Document metadata stored alongside the resume

Metadata lives as **top-level columns on the `Document` row** (not inside `content`):

| Field | Column | Notes |
|---|---|---|
| Title | `name` | required |
| Owner | `userId` | nullable FK → User |
| Section/folder | `sectionId` | nullable FK → Section |
| Years experience | `experience` | Int, nullable |
| Type | `documentType` | `RESUME`/`COVER_LETTER`/`RESIGNATION_LETTER` |
| Filter | `filterType` | `NAME`/`CREATED`/`EDITED` |
| Downloads quota | `downloadsLeft` | default 3 |
| Created | `createdAt` | auto |
| Updated | `updatedAt` | auto |

**Not present in the current schema:** no `templateId`, no `version`, no `ownerId` (it's `userId`), and no `isTemplate`/`documentSubtype` column. `scoreVersion` exists but on the separate `ResumeAnalysis` table, not on `Document`.

---

## 7. Template compatibility

**Yes — a template can use the exact same `content` JSON structure**, because `Document.content` is a schema-less `jsonb` column stored verbatim. A template is structurally identical to a real resume: the same structured shape from §5 (contact + the eight section arrays) is a valid `content` payload.

**What's missing to make templates first-class** — the current schema has **no way to mark a Document as a template or scope it as system-owned/shared**. To model templates you'd need at minimum:

- A flag/enum to distinguish templates from user documents (e.g. `isTemplate Boolean` or a new `documentSubtype`), **or** a dedicated `ResumeTemplate` model.
- Since `userId` is nullable, a global/system template could technically be a `Document` with `userId = null` — but nothing currently queries for that, and `getDashboard`/`getDocumentById` filter strictly by `userId === req.userId`, so such rows would be invisible to users and un-duplicatable through existing endpoints.
- Optional presentation metadata templates usually carry (thumbnail, display name, category, layout/`templateId`) — none exist today.

So: same JSON body works; the surrounding table needs a template marker + a retrieval/duplication path.

---

## 8. Example JSON exactly as stored in `content` (sanitized)

Structured shape (shape B), reflecting what `buildTailoredContent` writes:

```json
{
  "contact": {
    "fullName": "",
    "email": "",
    "phone": "",
    "linkedIn": "",
    "personalWebsite": "",
    "country": "Countryland",
    "state": "Stateville"
  },
  "summaries": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000001",
      "label": "Summary",
      "content": "Senior Software Engineer with 8+ years building scalable web and AI systems." }
  ],
  "experiences": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000002",
      "title": "Senior Software Engineer",
      "company": "Example Corp",
      "location": "Remote",
      "startDate": "2020-01",
      "endDate": "",
      "description": "• Led migration to microservices\n• Cut API latency by 40%",
      "companyDesc": "B2B SaaS analytics platform",
      "showCompanyDesc": true }
  ],
  "educations": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000003",
      "degree": "BS Computer Science",
      "school": "State University",
      "location": "Stateville",
      "year": "2019",
      "minor": "",
      "gpa": "3.8",
      "additionalInfo": "• Dean's List" }
  ],
  "skillSets": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000004",
      "category": "Languages",
      "content": "JavaScript, TypeScript, Python" }
  ],
  "projects": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000005",
      "title": "Resume Builder",
      "organization": "Personal",
      "startDate": "2023-03",
      "endDate": "2023-09",
      "url": "example.com/project",
      "description": "• Built structured resume editor" }
  ],
  "certifications": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000006",
      "name": "AWS Solutions Architect",
      "issuer": "Amazon",
      "year": "2022",
      "relevance": "• Cloud architecture" }
  ],
  "coursework": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000007",
      "name": "Distributed Systems",
      "institution": "State University",
      "year": "2018",
      "skill": "System design",
      "application": "• Applied to microservices work" }
  ],
  "involvement": [
    { "id": "a1b2c3d4-0000-0000-0000-000000000008",
      "role": "Team Lead",
      "organization": "Coding Club",
      "startDate": "2017-09",
      "endDate": "2019-05",
      "college": "State University",
      "description": "• Organized hackathons" }
  ],
  "text": "# \nCountryland\n\n## SUMMARY\n**Summary**\nSenior Software Engineer..."
}
```

The simpler text shape stored by upload/text flows is just: `{ "text": "…full resume as markdown…" }`.

---

## 9. Recommendation — storing templates for a low-friction "Use Template" duplicate

Because `Document.content` is verbatim `jsonb` and creation is a straight
`prisma.document.create({ data: { ...content } })`, **the cheapest path is to store templates in the same structured `content` shape and duplicate at the row level.**

### Option A (recommended — minimal migration): reuse `Document` with a template flag

- Add `isTemplate Boolean @default(false)` (and optionally `templateCategory String?`, `thumbnailUrl String?`) to `Document`. Store the template body in `content` using the exact §5 structured shape.
- "Use Template" becomes a pure copy: read the template row, then `prisma.document.create` with
  `{ userId: currentUser, name, sectionId, documentType: 'RESUME', content: template.content, isTemplate: false }`.
  **Zero transformation of `content`** — it's already the editor's native shape.
- One thing to strip on copy: regenerate the per-item `id`s (they're just `crypto.randomUUID()`), exactly as `buildTailoredContent`/`withId` already do, so the new document doesn't reuse template ids. That's the only transform needed.
- Add a public template-list endpoint (templates aren't user-owned, so they must bypass the current `userId === req.userId` filter).

### Option B (cleaner separation): a dedicated `ResumeTemplate` model

- New model: `id, name, category, thumbnailUrl, content Json`.
- Same duplication logic, but templates never pollute user dashboards and don't need a nullable-owner hack.
- Slightly more code (new model, routes, service) but better long-term.

**Either way, store templates in the structured `content` schema from §5, not the `{ text }` blob** — the structured shape is what the editor and every downstream feature (ATS, tailoring, AI agent merge) already understand, so "Use Template" reduces to *copy row → new ids → assign owner*, with no format conversion.

---

## Key takeaways

1. Resumes = `Document` rows with `documentType = RESUME`; the whole body is one `jsonb` column, `content`.
2. `content` is stored **verbatim** on create/update — no server-side transformation.
3. The `data.metadata.document.content` shape is an **API response envelope** (AI modules only), not the DB layout.
4. Nine sections exist: `contact`, `summaries`, `experiences`, `educations`, `skillSets`, `projects`, `certifications`, `coursework`, `involvement` (+ derived `text`).
5. There is **no template concept** in the schema today — a small marker/model + retrieval path is required.
