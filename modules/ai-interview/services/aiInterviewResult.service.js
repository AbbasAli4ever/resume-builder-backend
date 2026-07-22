const prisma = require("../../../prismaClient");

class AIInterviewResultService {

    /*
    |--------------------------------------------------------------------------
    | Create Result
    |--------------------------------------------------------------------------
    */

    async createResult(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        const exists = await prisma.aIInterviewResult.findUnique({
            where: {
                interviewId
            }
        });

        if (exists) {
            throw new Error("Interview result already exists.");
        }

        const result = await prisma.aIInterviewResult.create({

            data: {

                interviewId,

                overallScore: payload.overallScore,

                communication: payload.communication,

                technical: payload.technical,

                confidence: payload.confidence,

                grammar: payload.grammar,

                tone: payload.tone,

                recommendation: payload.recommendation || [],

                strengths: payload.strengths || [],

                weaknesses: payload.weaknesses || []

            }

        });

        await prisma.aIInterview.update({

            where: {
                id: interviewId
            },

            data: {

                status: "COMPLETED",

                completedAt: new Date()

            }

        });

        return result;

    }

    /*
    |--------------------------------------------------------------------------
    | Get Result
    |--------------------------------------------------------------------------
    */

    async getResult(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {

                id: interviewId,

                userId

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return prisma.aIInterviewResult.findUnique({

            where: {
                interviewId
            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Update Result
    |--------------------------------------------------------------------------
    */

    async updateResult(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({

            where: {

                id: interviewId,

                userId

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return prisma.aIInterviewResult.update({

            where: {

                interviewId

            },

            data: {

                overallScore: payload.overallScore,

                communication: payload.communication,

                technical: payload.technical,

                confidence: payload.confidence,

                grammar: payload.grammar,

                tone: payload.tone,

                recommendation: payload.recommendation,

                strengths: payload.strengths,

                weaknesses: payload.weaknesses

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Delete Result
    |--------------------------------------------------------------------------
    */

    async deleteResult(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {

                id: interviewId,

                userId

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        await prisma.aIInterviewResult.delete({

            where: {

                interviewId

            }

        });

        await prisma.aIInterview.update({

            where: {

                id: interviewId

            },

            data: {

                status: "STARTED",

                completedAt: null

            }

        });

        return true;

    }

    /*
    |--------------------------------------------------------------------------
    | Interview Summary
    |--------------------------------------------------------------------------
    */

    async getInterviewSummary(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {

                id: interviewId,

                userId

            },

            include: {

                resume: {

                    select: {

                        id: true,

                        name: true

                    }

                },

                job: true,

                questions: true,

                answers: true,

                result: true

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return {

            interviewId: interview.id,

            title: interview.title,

            status: interview.status,

            resume: interview.resume,

            job: interview.job,

            totalQuestions: interview.questions.length,

            answeredQuestions: interview.answers.length,

            unansweredQuestions:
                interview.questions.length -
                interview.answers.length,

            result: interview.result,

            startedAt: interview.startedAt,

            completedAt: interview.completedAt,

            createdAt: interview.createdAt

        };

    }

}

module.exports = new AIInterviewResultService();