const prisma = require("../../../prismaClient");

class AIInterviewResumeService {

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