const prisma = require("../../../prismaClient");
const documentParser = require("../../ai-resume-agent/utils/documentParser");
const createError = require("../validations/get-errors");

class AIInterviewResumeService {

    /*
    |--------------------------------------------------------------------------
    | Upload & Assign Resume
    |--------------------------------------------------------------------------
    | Parses an uploaded PDF/DOCX into a new RESUME Document, links it to the
    | interview, and sets the interview status to RESUME_SELECTED.
    */

    async uploadAndAssignResume(userId, interviewId, file) {

        if (!file) {
            throw createError(400, "Resume file is required.");
        }

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        let extractedText;

        try {
            extractedText = await documentParser.extract(file);
        } catch (err) {
            throw createError(400, "Unable to read the uploaded document.");
        }

        // Derive a readable document name from the uploaded file name.
        const baseName = (file.originalname || "Uploaded Resume")
            .replace(/\.[^.]+$/, "")
            .trim() || "Uploaded Resume";

        const document = await prisma.document.create({
            data: {
                userId,
                name: baseName,
                documentType: "RESUME",
                content: {
                    text: extractedText
                }
            }
        });

        return prisma.aIInterview.update({
            where: {
                id: interviewId
            },
            data: {
                resumeId: document.id,
                status: "RESUME_SELECTED"
            },
            include: {
                resume: true
            }
        });

    }

    /*
    |--------------------------------------------------------------------------
    | Assign Resume
    |--------------------------------------------------------------------------
    */

    async assignResume(userId, interviewId, documentId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        const resume = await prisma.document.findFirst({
            where: {
                id: documentId,
                userId,
                documentType: "RESUME"
            }
        });

        if (!resume) {
            throw new Error("Resume not found.");
        }

        return prisma.aIInterview.update({
            where: {
                id: interviewId
            },
            data: {
                resumeId: documentId,
                status: "RESUME_SELECTED"
            },
            include: {
                resume: true
            }
        });

    }

    /*
    |--------------------------------------------------------------------------
    | Get Selected Resume
    |--------------------------------------------------------------------------
    */

    async getResume(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {
                id: interviewId,
                userId
            },

            include: {

                resume: {

                    select: {

                        id: true,
                        name: true,
                        experience: true,
                        documentType: true,
                        createdAt: true,
                        updatedAt: true

                    }

                }

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return interview.resume;

    }

    /*
    |--------------------------------------------------------------------------
    | Remove Resume
    |--------------------------------------------------------------------------
    */

    async removeResume(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return prisma.aIInterview.update({

            where: {
                id: interviewId
            },

            data: {

                resumeId: null,

                status: "DRAFT"

            }

        });

    }

}

module.exports = new AIInterviewResumeService();