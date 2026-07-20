# Task: Seed Resume Template Library + Build API Endpoints

## Context

I'm adding a "Resume Template Library" feature to my Resume AI platform. Users search by
profession (e.g. "Java Developer"), see a list of pre-written sample resumes, pick one, and
it becomes an editable resume using our existing internal resume schema.

I have a batch of already-cleaned, already-enriched resume template data in JSON, ready to
seed into the database. I need you to:

1. Inspect this codebase first — find our existing stack (framework, ORM/query layer, DB,
   existing `/api/documents` route and its request/response shape, migration tooling) — and
   match its conventions. Don't introduce a new framework, ORM, or folder structure if one
   already exists.
2. Design and create the database schema for storing these templates.
3. Write a seeding script that loads the JSON file(s) below into that schema.
4. Build the API endpoints the frontend needs to search, preview, and instantiate templates.

## Input data

- `enriched_test_batch_22.json` — 22 fully-enriched sample records, ready to seed now. Each
  record has this shape:

```json
{
  "data": {
    "metadata": {
      "canonicalRole": "Python Developer",
      "sourcePersonId": 17626,
      "document": {
        "content": {
          "text": "",
          "contact": {
            "fullName": "Your Name",
            "email": "you@example.com",
            "phone": "(555) 555-0100",
            "linkedIn": "linkedin.com/in/your-profile",
            "personalWebsite": "",
            "country": "",
            "state": ""
          },
          "summaries": [{ "id": "...", "label": "", "content": "..." }],
          "experiences": [
            {
              "id": "...",
              "title": "...",
              "company": "...",
              "location": "...",
              "startDate": "...",
              "endDate": "...",
              "description": "...",
              "companyDesc": "",
              "showCompanyDesc": false
            }
          ],
          "educations": [
            { "id": "...", "degree": "...", "school": "...", "location": "...", "year": "...", "minor": "", "gpa": "", "additionalInfo": "" }
          ],
          "skillSets": [{ "id": "...", "category": "...", "content": "..." }],
          "projects": [],
          "certifications": [],
          "coursework": [],
          "involvement": []
        }
      }
    }
  }
}
```

- `transformed_resumes.json` — the full pool of ~1,564 records for the same 91 canonical
  roles, in the same shape but with `summaries[0].content` and `experiences[].description`
  still empty (not yet enriched). Only ~22 are enriched right now; the rest will be
  backfilled over time using the same schema. **Seed all records regardless of enrichment
  status** — an un-enriched template is still valid to display (title/company/dates/skills
  are real; the user can add their own bullets), it just has emptier summary/description
  fields. Don't block seeding on enrichment completeness.

`projects`, `certifications`, `coursework`, and `involvement` are intentionally empty on every
record — do not populate or fabricate these; they're left for the end user to fill in
themselves once they've picked a template.

## 1. Database schema

Design tables for:

- **`canonical_roles`** — id, name, slug, optional `family`/category grouping. Populate from
  the distinct `canonicalRole` values found in the source JSON (91 distinct roles).
- **`resume_templates`** — one row per seeded record. Store the resume body as JSON/JSONB
  (matching the `document.content` shape above verbatim, since that's what the frontend and
  our existing resume schema already expect). Also store, as separate indexed columns:
  - `canonical_role_id` (FK)
  - `source_person_id` (the `sourcePersonId` value, provenance only — never expose as if it
    were a real user)
  - `is_enriched` (boolean — true if `summaries[0].content` is non-empty)
  - `quality_score` (nullable numeric for now — we don't have a real score yet, just reserve
    the column)
  - `version` (int, default 1)
  - `status` (`'published'` by default)
  - `created_at`
- Add whatever indexes make `WHERE canonical_role_id = ? ORDER BY quality_score DESC` and a
  basic text search over role name / skills fast. If our stack already has full-text search
  or a vector extension available, use it; otherwise a standard B-tree/GIN index is fine for
  this data volume (~1,500-2,000 rows total — this does not need to be over-engineered).
- Write this as a proper migration using whatever migration tool this project already uses.

## 2. Seeding script

- Reads both JSON files, upserts `canonical_roles` first, then `resume_templates`.
- Idempotent: running it twice must not create duplicate rows (key on `source_person_id` +
  `canonical_role_id`, or add a unique constraint).
- Log a summary at the end: total roles created, total templates seeded, how many are
  enriched vs. not.
- Put this behind whatever "scripts" or "tasks" convention this project already uses (e.g.
  `npm run seed:templates`, a management command, etc. — match existing patterns).

## 3. API endpoints

Match our existing API conventions (auth middleware, error format, response envelope, etc. —
check how `/api/documents` and similar existing routes are structured and mirror that).

### `GET /api/templates/roles?q=`
Autocomplete/search over canonical role names. Returns role name + id + template count.
Used to power the search box.

### `GET /api/templates/search`
Query params: `role` (canonical role id or slug), `q` (free text, optional), `page`,
`pageSize` (default 20).
Returns **lightweight previews only** — role, a short snippet (e.g. most recent job title +
company), `isEnriched` flag — NOT the full resume body. Sort by `is_enriched` first (show
fully-polished templates before bare ones), then by whatever tie-breaker makes sense given
existing conventions (e.g. id).

### `GET /api/templates/:id`
Returns the full template body — the `document.content` object, in the exact same shape our
resume builder already consumes.

### `POST /api/templates/:id/instantiate`
Authenticated. Copies the template's `document.content` into a **new resume owned by the
current user**, using whatever existing document-creation logic `/api/documents` already
has (don't duplicate that logic — call into it or reuse its service layer). Strip out
`sourcePersonId`/template-only metadata before saving as the user's document. Return the new
document's id the same way `/api/documents` currently does on creation.

## Constraints / things to get right

- The template body must **already match our internal resume schema exactly** — do not
  transform or rename any fields inside `document.content` when reading from JSON or
  returning from the API. It should pass straight through into whatever the resume builder
  frontend already expects from `/api/documents`.
- Templates are read-only reference data — nothing in the search/preview/detail endpoints
  should ever mutate a `resume_templates` row. Only `instantiate` creates something new (a
  user document), and it must never write back to the template.
- Don't expose `source_person_id` to unauthenticated responses or treat it as if it belongs
  to a real, identifiable user — it's internal provenance only, already stripped of all real
  PII at the JSON level (contact fields are placeholders in every record).
- Keep this scoped to what's described above — don't add authentication systems, new state
  management, or unrelated features. If something about our existing stack conflicts with an
  instruction here (e.g. we already have a different search mechanism), tell me instead of
  guessing.

## Before you start

First explore the repo and tell me: what stack/framework/ORM you found, where `/api/documents`
lives and what it looks like, and what migration/seeding conventions already exist — then
confirm your plan before writing code.
