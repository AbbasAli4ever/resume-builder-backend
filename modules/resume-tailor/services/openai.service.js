const OpenAI = require("openai");
const createError = require("../validations/get-errors");

// Structured-output schema the model must return. strict mode requires every
// key to be listed in `required` and additionalProperties disabled.
const TAILORED_RESUME_SCHEMA = {
    type: "object",
    additionalProperties: false,
    properties: {
        tailoredResume: {
            type: "string",
            description: "The complete tailored resume in the same markdown structure as the input."
        },
        changesSummary: {
            type: "array",
            items: { type: "string" },
            description: "Human-readable bullet points describing what was changed and why."
        },
        matchedKeywords: {
            type: "array",
            items: { type: "string" },
            description: "Keywords from the job description that the resume genuinely supports."
        },
        missingKeywords: {
            type: "array",
            items: { type: "string" },
            description: "Job-description keywords the resume does not support (gaps to note, never fabricated)."
        }
    },
    required: ["tailoredResume", "changesSummary", "matchedKeywords", "missingKeywords"]
};

const SYSTEM_PROMPT = [
    "You are an expert resume writer. You tailor an EXISTING resume to a specific job so it passes ATS screening and reads as a strong match, WITHOUT ever adding anything that is not already in the resume.",
    "",
    "You may ONLY: rephrase existing wording, reorder existing items, and re-emphasise the candidate's existing skills and experience so the most job-relevant material stands out.",
    "",
    "Hard constraints (violating any of these is a failure):",
    "- Use ONLY facts present in the base resume. Do NOT add, invent, infer, or imply anything not explicitly stated there.",
    "- Do NOT add new sections. If the base resume has no Education / Certifications / Projects section, do not create one.",
    "- Do NOT add skills, tools, technologies, employers, job titles, dates, degrees, or certifications that are not already written in the base resume — not even if the job asks for them.",
    "- Do NOT infer a skill from a related one (e.g. do not claim CI/CD, Docker, or AWS experience just because Git or Node.js is present).",
    "- Do NOT inflate seniority, years of experience, or scope.",
    "- Preserve the resume's existing section set and markdown heading structure. Keep contact details unchanged.",
    "",
    "Output:",
    "- `tailoredResume`: the complete, ready-to-use resume (not a diff), containing only reorganised/reworded existing content.",
    "- `changesSummary`: what you changed and why (must describe only reordering/rewording, never additions of new facts).",
    "- `matchedKeywords`: job-description keywords the resume genuinely already supports.",
    "- `missingKeywords`: job-description keywords the resume does NOT support. These belong ONLY here — they must never appear in `tailoredResume`."
].join("\n");

class ResumeTailorOpenAIService {

    constructor() {
        this._client = null;
    }

    // Lazily construct the client so a missing key degrades this one endpoint
    // (503) instead of crashing the app at startup.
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

    async tailorResume(resumeText, { jobTitle, companyName, jobDescription }) {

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
                            resume: resumeText,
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
