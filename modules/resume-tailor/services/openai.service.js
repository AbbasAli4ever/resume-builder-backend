const OpenAI = require("openai");
const createError = require("../validations/get-errors");

// ---------------------------------------------------------------------------
// Structured-output schema
// ---------------------------------------------------------------------------
// The AI returns the tailored resume in the SAME structured shape the resume
// editor / POST /api/documents already use. Field names must match exactly.
// Per app convention: no `id` fields (added server-side), all scalars are
// strings ("" when empty). strict mode requires every property to be listed in
// `required` and additionalProperties disabled — build that programmatically.

const str = { type: "string" };
const strArray = { type: "array", items: { type: "string" } };

function strictObject(properties) {
    return {
        type: "object",
        additionalProperties: false,
        required: Object.keys(properties),
        properties
    };
}

function arrayOf(itemProperties) {
    return { type: "array", items: strictObject(itemProperties) };
}

const RESUME_SCHEMA = strictObject({
    contact: strictObject({
        fullName: str,
        email: str,
        phone: str,
        linkedIn: str,
        personalWebsite: str,
        country: str,
        state: str
    }),
    summaries: arrayOf({ label: str, content: str }),
    experiences: arrayOf({
        title: str,
        company: str,
        location: str,
        startDate: str,
        endDate: str,
        description: str,
        companyDesc: str
    }),
    educations: arrayOf({
        degree: str,
        school: str,
        location: str,
        year: str,
        minor: str,
        gpa: str,
        additionalInfo: str
    }),
    skillSets: arrayOf({ category: str, content: str }),
    projects: arrayOf({
        title: str,
        organization: str,
        startDate: str,
        endDate: str,
        url: str,
        description: str
    }),
    certifications: arrayOf({ name: str, issuer: str, year: str, relevance: str }),
    coursework: arrayOf({ name: str, institution: str, year: str, skill: str, application: str }),
    involvement: arrayOf({
        role: str,
        organization: str,
        startDate: str,
        endDate: str,
        college: str,
        description: str
    })
});

const TAILORED_RESUME_SCHEMA = strictObject({
    resume: RESUME_SCHEMA,
    changesSummary: strArray,
    matchedKeywords: strArray,
    missingKeywords: strArray
});

const SYSTEM_PROMPT = [
    "You are an expert resume writer. You tailor an EXISTING resume to a specific job so it passes ATS screening and reads as a strong match, WITHOUT adding anything that is not already in the resume, and you return it as STRUCTURED data.",
    "",
    "You may ONLY: rephrase existing wording, reorder existing items, and re-emphasise the candidate's existing skills and experience so the most job-relevant material stands out.",
    "",
    "Hard constraints (violating any is a failure):",
    "- Use ONLY facts present in the base resume. Do NOT add, invent, infer, or imply anything not explicitly stated there.",
    "- Do NOT add skills, tools, technologies, employers, titles, dates, degrees, or certifications not already in the base resume — not even if the job asks for them.",
    "- Do NOT infer a skill from a related one (e.g. do not claim CI/CD, Docker, or AWS just because Git or Node.js is present).",
    "- If the base resume has no data for a section, return an empty array for it. Never invent a section's contents.",
    "- Do NOT inflate seniority, years, or scope. Keep contact details unchanged.",
    "",
    "Output shape (use these EXACT keys, matching the resume editor):",
    "- `resume.contact`: { fullName, email, phone, linkedIn, personalWebsite, country, state }.",
    "- `resume.summaries[]`: { label, content }.",
    "- `resume.experiences[]`: { title, company, location, startDate, endDate, description, companyDesc }.",
    "- `resume.educations[]`: { degree, school, location, year, minor, gpa, additionalInfo }.",
    "- `resume.skillSets[]`: { category, content } — content is a SINGLE comma-separated string per category.",
    "- `resume.projects[]`: { title, organization, startDate, endDate, url, description }.",
    "- `resume.certifications[]`: { name, issuer, year, relevance }.",
    "- `resume.coursework[]`: { name, institution, year, skill, application }.",
    "- `resume.involvement[]`: { role, organization, startDate, endDate, college, description }.",
    "",
    "Formatting rules:",
    "- Every scalar value is a STRING. Use \"\" (empty string) for anything unknown/absent — never null, never a number (including year/gpa).",
    "- Do NOT include any `id` field anywhere.",
    "- Dates are \"YYYY-MM\" strings only (e.g. \"2023-10\"). For an ongoing role, set endDate to \"\".",
    "- Bullet fields (description, additionalInfo, relevance, application) are ONE string with each bullet on its own line, prefixed \"• \" and separated by \\n.",
    "",
    "Also return:",
    "- `changesSummary`: what you changed and why (reordering/rewording only — never additions of new facts).",
    "- `matchedKeywords`: job-description keywords the resume genuinely already supports.",
    "- `missingKeywords`: job keywords the resume does NOT support. These belong ONLY here — never add them to the resume."
].join("\n");

class ResumeTailorOpenAIService {

    constructor() {
        this._client = null;
    }

    getClient() {
        if (!process.env.OPENAI_API_KEY) {
            throw createError(503, "Resume tailoring is temporarily unavailable.");
        }
        if (!this._client) {
            this._client = new OpenAI({
                apiKey: process.env.OPENAI_API_KEY,
                timeout: 60000,
                maxRetries: 1
            });
        }
        return this._client;
    }

    /**
     * Tailor a base resume to a job.
     * @param {object|string} baseResume structured resume content object, or plain resume text
     * @returns {Promise<{ resume: object, changesSummary: string[], matchedKeywords: string[], missingKeywords: string[] }>}
     */
    async tailorResume(baseResume, { jobTitle, companyName, jobDescription }) {

        const client = this.getClient();

        let response;
        try {
            response = await client.chat.completions.create({
                model: process.env.OPENAI_MODEL || "gpt-4o",
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: JSON.stringify({
                            baseResume,
                            jobTitle,
                            companyName: companyName ?? null,
                            jobDescription
                        })
                    }
                ],
                response_format: {
                    type: "json_schema",
                    json_schema: {
                        name: "tailored_resume",
                        strict: true,
                        schema: TAILORED_RESUME_SCHEMA
                    }
                }
            });
        } catch (error) {
            console.error("Resume tailoring OpenAI request failed:", {
                status: error?.status,
                code: error?.code
            });
            if (error?.status === 429) {
                throw createError(429, "Resume tailoring is busy right now. Please try again shortly.");
            }
            throw createError(503, "Unable to tailor the resume at this time.");
        }

        const content = response?.choices?.[0]?.message?.content;

        if (!content) {
            throw createError(502, "Empty response from the resume tailoring service.");
        }

        try {
            return JSON.parse(content);
        } catch (error) {
            throw createError(502, "Unexpected response from the resume tailoring service.");
        }

    }

}

module.exports = new ResumeTailorOpenAIService();
module.exports.ResumeTailorOpenAIService = ResumeTailorOpenAIService;
