const crypto = require("crypto");
const { extractText } = require("../../../utils/persistAtsScore");

// Structured section keys the resume editor understands.
const STRUCTURED_KEYS = [
    "summaries",
    "experiences",
    "educations",
    "skillSets",
    "projects",
    "certifications",
    "coursework",
    "involvement"
];

// A resume document's content can be either a structured object (created via the
// editor) or a plain-text blob { text } (uploaded / text-created). Detect whether
// there is any usable structured section or contact data.
function hasStructuredContent(content) {
    if (!content || typeof content !== "object") return false;
    if (content.contact && typeof content.contact === "object" &&
        Object.values(content.contact).some((v) => v)) {
        return true;
    }
    return STRUCTURED_KEYS.some((k) => Array.isArray(content[k]) && content[k].length > 0);
}

// Build the base-resume payload handed to the AI: prefer the structured shape so
// the model preserves structure, otherwise fall back to the plain text.
function buildBaseResumeForAI(content) {
    if (hasStructuredContent(content)) {
        const structured = { contact: content.contact || {} };
        for (const key of STRUCTURED_KEYS) {
            if (Array.isArray(content[key])) structured[key] = content[key];
        }
        return structured;
    }
    return extractText(content);
}

// True if there is anything at all to tailor.
function isTailorable(content) {
    return hasStructuredContent(content) || extractText(content).trim().length > 0;
}

function withId(item) {
    return { id: crypto.randomUUID(), ...item };
}

// Turn the AI's id-less structured resume into the editor's content shape:
// inject server-side ids, add the editor-only showCompanyDesc flag, and render a
// deterministic `text` blob (kept for the ATS scorer, guaranteed to match the
// structured fields).
function buildTailoredContent(aiResume) {
    const r = aiResume || {};
    const arr = (v) => (Array.isArray(v) ? v : []);

    const content = {
        contact: {
            fullName: "",
            email: "",
            phone: "",
            linkedIn: "",
            personalWebsite: "",
            country: "",
            state: "",
            ...(r.contact || {})
        },
        summaries: arr(r.summaries).map(withId),
        experiences: arr(r.experiences).map((e) => ({
            ...withId(e),
            showCompanyDesc: Boolean(e.companyDesc)
        })),
        educations: arr(r.educations).map(withId),
        skillSets: arr(r.skillSets).map(withId),
        projects: arr(r.projects).map(withId),
        certifications: arr(r.certifications).map(withId),
        coursework: arr(r.coursework).map(withId),
        involvement: arr(r.involvement).map(withId)
    };

    content.text = renderResumeText(content);
    return content;
}

// Deterministic plain-markdown rendering of the structured resume. Only used as
// the `text` blob fed to the ATS scorer — not shown in the editor.
function renderResumeText(r) {
    const lines = [];
    const push = (s) => { if (s && String(s).trim()) lines.push(String(s)); };
    const c = r.contact || {};

    if (c.fullName) push(`# ${c.fullName}`);
    const contactBits = [
        c.email,
        c.phone,
        c.linkedIn,
        c.personalWebsite,
        [c.state, c.country].filter(Boolean).join(", ")
    ].filter(Boolean);
    if (contactBits.length) push(contactBits.join(" · "));

    if (r.summaries.length) {
        push("\n## SUMMARY");
        r.summaries.forEach((s) => { push(s.label && `**${s.label}**`); push(s.content); });
    }

    if (r.experiences.length) {
        push("\n## EXPERIENCE");
        r.experiences.forEach((e) => {
            const head = [e.title, e.company].filter(Boolean).join(", ");
            const dates = [e.startDate, e.endDate || (e.startDate ? "Present" : "")].filter(Boolean).join(" - ");
            push(`### ${head}${dates ? ` (${dates})` : ""}`);
            push(e.location);
            push(e.companyDesc);
            push(e.description);
        });
    }

    if (r.educations.length) {
        push("\n## EDUCATION");
        r.educations.forEach((e) => {
            const head = [e.degree, e.school].filter(Boolean).join(", ");
            push(`### ${head}${e.year ? ` (${e.year})` : ""}`);
            push(e.location);
            push(e.additionalInfo);
        });
    }

    if (r.skillSets.length) {
        push("\n## SKILLS");
        r.skillSets.forEach((s) => push([s.category, s.content].filter(Boolean).join(": ")));
    }

    if (r.projects.length) {
        push("\n## PROJECTS");
        r.projects.forEach((p) => {
            const head = [p.title, p.organization].filter(Boolean).join(", ");
            push(`### ${head}`);
            push(p.description);
        });
    }

    if (r.certifications.length) {
        push("\n## CERTIFICATIONS");
        r.certifications.forEach((x) => push([x.name, x.issuer, x.year].filter(Boolean).join(" · ")));
    }

    if (r.coursework.length) {
        push("\n## COURSEWORK");
        r.coursework.forEach((x) => push([x.name, x.institution, x.year].filter(Boolean).join(" · ")));
    }

    if (r.involvement.length) {
        push("\n## INVOLVEMENT");
        r.involvement.forEach((x) => {
            const head = [x.role, x.organization].filter(Boolean).join(", ");
            push(`### ${head}`);
            push(x.description);
        });
    }

    return lines.join("\n");
}

module.exports = {
    hasStructuredContent,
    buildBaseResumeForAI,
    isTailorable,
    buildTailoredContent,
    renderResumeText
};
