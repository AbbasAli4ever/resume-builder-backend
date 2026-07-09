# Backend Change Request — Emit a structured `resume` object from the AI Agent

**Audience:** backend / prompt engineering team for the `/api/ai-agent/chat` module.
**Why:** the frontend now has a **"Build Resume"** feature. When the AI analyzes a resume, the user
can press **Create New Resume** or **Apply to `<attached doc>`**, and the frontend turns the AI
output directly into a real dashboard document (populating every editor tab). To do this reliably,
the model must return the improved resume as **structured JSON** — not just free-text prose.

This is the **only backend change required.** Everything else (parsing, building the document,
create/update/navigation) is already implemented on the frontend.

---

## 1. What changes

The `/api/ai-agent/chat` assistant answer already ends with a single JSON object
(`type: "resume_analysis"` — see the main integration guide §6). **Add one new key to that JSON:
`resume`.** Nothing else about the response, SSE protocol, or endpoints changes.

- Keep emitting the markdown prose answer first.
- Keep emitting the existing analysis JSON (`ats`, `sections`, `keywords`, `suggestions`).
- **Add** a `resume` object to that same JSON, containing the improved resume in a structured,
  tab-ready shape (schema in §3).

If `resume` is omitted, the frontend degrades gracefully (it salvages the summary/skills text), but
the full feature only works when `resume` is present and complete.

---

## 2. Two usage modes (both handled frontend-side)

1. **Create new** — user builds a brand-new document from the AI output. Frontend maps `resume` →
   new document content 1:1.
2. **Apply / edit** — the chat was seeded with an existing `documentId`. Frontend fetches that
   document, **merges** your `resume` onto it (sections you return overwrite; sections you omit are
   left untouched), and saves.

**Implication for the prompt:** return **only the sections you actually improved**. For an edit,
you do not need to echo unchanged sections — omit them and the user's existing data is preserved.
For a fresh resume built from an uploaded file, return everything you extracted.

---

## 3. The `resume` object schema

Field names are **exact** — they mirror the resume editor's storage schema. Do not rename, do not
nest differently, do not add `id` fields (the frontend generates ids).

```jsonc
{
  "type": "resume_analysis",
  "title": "…", "summary": "…",
  "ats": { … }, "sections": [ … ], "keywords": { … }, "suggestions": [ … ],

  "resume": {
    "contact": {
      "fullName": "string",
      "email": "string",
      "phone": "string",
      "linkedIn": "string",          // full URL or handle
      "personalWebsite": "string",
      "country": "string",
      "state": "string"
    },

    "summaries": [
      { "label": "string", "content": "string" }   // usually one item, label e.g. "Summary"
    ],

    "experiences": [
      {
        "title": "string",           // job role
        "company": "string",
        "location": "string",
        "startDate": "YYYY-MM",
        "endDate": "YYYY-MM",         // "" = Present
        "description": "• bullet\n• bullet",   // bullet lines, each prefixed "• "
        "companyDesc": "string"       // optional one-line "what the company does"
      }
    ],

    "educations": [
      {
        "degree": "string",
        "school": "string",
        "location": "string",
        "year": "string",            // e.g. "2023" or "2019 - 2023"
        "minor": "string",
        "gpa": "string",
        "additionalInfo": "• bullet\n• bullet"
      }
    ],

    "skillSets": [
      { "category": "string", "content": "comma, separated, skills" }
      // e.g. { "category": "Languages", "content": "JavaScript, TypeScript, Python" }
    ],

    "projects": [
      {
        "title": "string",
        "organization": "string",
        "startDate": "YYYY-MM",
        "endDate": "YYYY-MM",
        "url": "string",
        "description": "• bullet\n• bullet"
      }
    ],

    "certifications": [
      { "name": "string", "issuer": "string", "year": "string", "relevance": "• bullet" }
    ],

    "coursework": [
      { "name": "string", "institution": "string", "year": "string", "skill": "string", "application": "• bullet" }
    ],

    "involvement": [
      {
        "role": "string",
        "organization": "string",
        "startDate": "YYYY-MM",
        "endDate": "YYYY-MM",
        "college": "string",
        "description": "• bullet\n• bullet"
      }
    ]
  }
}
```

Every section array is optional. Omit a whole key if there's nothing for it.

---

## 4. Field formatting rules (must follow)

| Rule | Detail |
|------|--------|
| **Dates** | `"YYYY-MM"` strings only (e.g. `"2023-10"`). No day, no free text. |
| **Present / ongoing** | Set `endDate` to `""` (empty string). |
| **Bullet fields** | `description`, `additionalInfo`, `relevance`, `application` → **one string**, each bullet on its own line, prefixed with `"• "` and separated by `\n`. Example: `"• Built X\n• Reduced Y by 30%"`. |
| **Skills** | `skillSets[].content` is a **comma-separated string**, NOT an array. One `skillSet` per category (Languages, Frameworks, Tools, …). |
| **No ids** | Never include `id`/`_id` on any item — the frontend assigns them. |
| **Strings only** | All scalar values are strings (including `year`, `gpa`). No numbers, no nulls — use `""`. |
| **Edit mode** | Return only the sections you improved; omit the rest to preserve the user's current data. |

---

## 5. Worked example (abridged)

Prose answer first, then the JSON. Only the `resume` key is shown expanded here:

```jsonc
{
  "type": "resume_analysis",
  "title": "Corrected Resume and ATS Analysis",
  "ats": { "score": 82, "grammar": 86, "impact": 78, "keywords": 84 },
  "keywords": { "existing": ["React.js"], "missing": ["TypeScript"], "recommended": ["TypeScript"] },
  "suggestions": ["Add a professional summary.", "Quantify achievements."],

  "resume": {
    "contact": {
      "fullName": "Abbas Ali",
      "email": "abbasali44ever@gmail.com",
      "phone": "+92-306-5480051",
      "linkedIn": "linkedin.com/in/abbas-ali-6847152a7",
      "personalWebsite": "github.com/AbbasAli4ever",
      "country": "Pakistan",
      "state": "Punjab"
    },
    "summaries": [
      { "label": "Summary", "content": "Full-Stack Software Engineer with experience building scalable web applications, dashboards, and AI-powered products using React, Next.js, NestJS, and PostgreSQL." }
    ],
    "experiences": [
      {
        "title": "Associate Software Engineer",
        "company": "Swiftnine",
        "location": "Lahore, PK",
        "startDate": "2024-01",
        "endDate": "",
        "description": "• Shipped multiple applications including dashboards and eCommerce sites using React, Next.js, NestJS, and PostgreSQL.\n• Built end-to-end AI products (Interior Designer, PDF Scanner, Shopify Assistant).\n• Optimized Core Web Vitals and managed deployments in an Agile, Git-based workflow.",
        "companyDesc": ""
      }
    ],
    "educations": [
      {
        "degree": "Bachelor of Science in Computer Science",
        "school": "Government College University",
        "location": "Lahore, Pakistan",
        "year": "2019 - 2023",
        "minor": "",
        "gpa": "",
        "additionalInfo": "• "
      }
    ],
    "skillSets": [
      { "category": "Languages", "content": "JavaScript, TypeScript, Python, Java, C/C++, SQL" },
      { "category": "Frameworks", "content": "React, Next.js, Node.js, NestJS, Django, React Native" },
      { "category": "Tools", "content": "Git, Docker, VS Code, Postman, AWS" }
    ]
  }
}
```

The frontend will:
- create a new RESUME document (or merge into the attached one),
- populate the Contact, Summary, Experience, Education, and Skills tabs from the objects above,
- generate ids per item,
- open the document editor.

---

## 6. Suggested system-prompt addition

Append something like this to the existing system prompt that already asks for the analysis JSON:

> In addition to the analysis fields, include a `resume` object containing the corrected/improved
> resume in structured form. Use these exact keys: `contact`, `summaries`, `experiences`,
> `educations`, `skillSets`, `projects`, `certifications`, `coursework`, `involvement`.
> - Dates must be `"YYYY-MM"`; use `""` for an ongoing end date.
> - For bullet fields (`description`, `additionalInfo`, `relevance`, `application`) put each bullet
>   on its own line prefixed with `"• "`.
> - `skillSets[].content` is a single comma-separated string per category.
> - Do NOT include any `id` fields; use empty strings for unknown values.
> - When the user provided an existing document to edit, include only the sections you changed.

---

## 7. Acceptance checklist

- [ ] `/api/ai-agent/chat` responses include a `resume` object inside the trailing analysis JSON.
- [ ] All dates are `"YYYY-MM"` (or `""`); no free-text dates.
- [ ] Bullet fields are newline-joined `"• "` strings; `skillSets[].content` is comma-separated.
- [ ] No `id` fields anywhere in `resume`.
- [ ] For an uploaded resume, all extractable sections are returned.
- [ ] For an edit (existing `documentId`), only changed sections are returned.
- [ ] `OPENAI_API_KEY` / `OPENAI_MODEL` are valid (unrelated but currently failing — see main guide §8).

> **Frontend reference:** the exact TypeScript shape lives in `src/types/aiAgent.ts`
> (`AIResumeContent`), and the mapping/merge logic in `src/utils/buildResumeContent.ts`. If you
> change a field name, it must match those files.
