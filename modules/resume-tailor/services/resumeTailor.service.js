const prisma = require("../../../prismaClient");
const { extractText, persistAtsScore } = require("../../../utils/persistAtsScore");
const createError = require("../validations/get-errors");
const openaiService = require("./openai.service");

class ResumeTailorService {

    constructor(ai = openaiService) {
        this.ai = ai;
    }

    /*
    |--------------------------------------------------------------------------
    | Create Resume Target
    |--------------------------------------------------------------------------
    | Fetches the user's existing resume (base), tailors it to the given job
    | via OpenAI, and persists the result as a NEW resume document plus a
    | ResumeTarget record. The base resume is never modified.
    */

    async createResumeTarget(userId, payload) {

        const { documentId, jobTitle, companyName, jobDescription, resumeName } = payload;

        // 1. Load and authorize the base resume.
        const baseDocument = await prisma.document.findUnique({
            where: { id: documentId }
        });

        if (!baseDocument) {
            throw createError(404, "Resume not found.");
        }

        if (baseDocument.userId !== userId) {
            throw createError(403, "You do not have access to this resume.");
        }

        if (baseDocument.documentType !== "RESUME") {
            throw createError(400, "Only resumes can be tailored.");
        }

        const resumeText = extractText(baseDocument.content);

        if (!resumeText.trim()) {
            throw createError(400, "Selected resume has no content to tailor.");
        }

        // 2. Tailor via OpenAI.
        const ai = await this.ai.tailorResume(resumeText, {
            jobTitle,
            companyName,
            jobDescription
        });

        // 3. Persist the new tailored resume + target record atomically.
        const tailoredName = (resumeName && resumeName.trim())
            ? resumeName.trim()
            : `${baseDocument.name} — ${jobTitle} (Tailored)`;

        const { tailoredDocument, resumeTarget } = await prisma.$transaction(async (tx) => {

            const tailoredDocument = await tx.document.create({
                data: {
                    userId,
                    name: tailoredName,
                    experience: baseDocument.experience,
                    sectionId: baseDocument.sectionId,
                    documentType: "RESUME",
                    content: { text: ai.tailoredResume }
                }
            });

            const resumeTarget = await tx.resumeTarget.create({
                data: {
                    documentId: baseDocument.id,
                    jobTitle,
                    companyName: companyName ?? null,
                    jobDescription,
                    generatedData: {
                        tailoredDocumentId: tailoredDocument.id,
                        changesSummary: ai.changesSummary,
                        matchedKeywords: ai.matchedKeywords,
                        missingKeywords: ai.missingKeywords
                    }
                }
            });

            return { tailoredDocument, resumeTarget };

        });

        // 4. Best-effort ATS scoring for the new resume (never fail the request).
        try {
            await persistAtsScore(tailoredDocument.id, tailoredDocument.content);
        } catch (scoreErr) {
            console.error("Resume tailor ATS scoring error:", scoreErr);
        }

        return {
            document: tailoredDocument,
            resumeTarget,
            tailoring: {
                changesSummary: ai.changesSummary,
                matchedKeywords: ai.matchedKeywords,
                missingKeywords: ai.missingKeywords
            }
        };

    }

}

module.exports = new ResumeTailorService();
module.exports.ResumeTailorService = ResumeTailorService;
