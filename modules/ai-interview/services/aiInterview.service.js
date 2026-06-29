const prisma = require('../../../prismaClient');
const openAI = require("./openai.service");


class AIInterviewService {

    /*
    |--------------------------------------------------------------------------
    | Create Interview
    |--------------------------------------------------------------------------
    */

    async createInterview(userId, payload) {

        return prisma.aIInterview.create({
            data: {
                userId,

                title: payload.title || "Untitled Interview",

                difficulty: payload.difficulty || "MEDIUM",

                interviewType: payload.interviewType || "MIXED",

                duration: payload.duration || 30,

                totalQuestions: payload.totalQuestions || 10,

                status: "DRAFT"
            }
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Get Interviews
    |--------------------------------------------------------------------------
    */

    async getInterviews(userId, page, limit) {

        const skip = (page - 1) * limit;

        const [rows, total] = await Promise.all([

            prisma.aIInterview.findMany({

                where: {
                    userId
                },

                include: {

                    resume: {
                        select: {
                            id: true,
                            name: true
                        }
                    },

                    job: {
                        select: {
                            id: true,
                            companyName: true,
                            jobTitle: true
                        }
                    },

                    result: {
                        select: {
                            overallScore: true
                        }
                    }

                },

                orderBy: {
                    createdAt: "desc"
                },

                skip,

                take: limit

            }),

            prisma.aIInterview.count({
                where: {
                    userId
                }
            })

        ]);

        return {
            rows,
            total
        };
    }

    /*
    |--------------------------------------------------------------------------
    | Get Interview By Id
    |--------------------------------------------------------------------------
    */

    async getInterviewById(userId, interviewId) {

        return prisma.aIInterview.findFirst({

            where: {
                id: interviewId,
                userId
            },

            include: {

                resume: true,

                job: true,

                questions: {
                    orderBy: {
                        order: "asc"
                    }
                },

                answers: true,

                result: true

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Update Interview
    |--------------------------------------------------------------------------
    */

    async updateInterview(userId, interviewId, payload) {

        return prisma.aIInterview.update({

            where: {
                id: interviewId
            },

            data: {

                title: payload.title,

                difficulty: payload.difficulty,

                interviewType: payload.interviewType,

                duration: payload.duration,

                totalQuestions: payload.totalQuestions,

                status: payload.status

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Delete Interview
    |--------------------------------------------------------------------------
    */

    async deleteInterview(userId, interviewId) {

        return prisma.aIInterview.delete({

            where: {
                id: interviewId
            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | GENERATE AI QUESTIONS
    |--------------------------------------------------------------------------
    */
    async generateQuestions(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {
                id: interviewId,
                userId
            },

            include: {

                resume: true,

                job: true

            }

        });

        if (!interview)
            throw new Error("Interview not found.");

        const ai =
            await openAI.generateQuestions(

                interview.resume?.content,

                interview.job,

                interview

            );

        await prisma.$transaction(async (tx) => {

            await tx.aIInterviewAnswer.deleteMany({
                where: {
                    interviewId
                }
            });

            await tx.aIInterviewQuestion.deleteMany({
                where: {
                    interviewId
                }
            });

        });

        const rows = [];

        for (let i = 0; i < ai.questions.length; i++) {

            rows.push(

                prisma.aIInterviewQuestion.create({

                    data: {

                        interviewId,

                        question: ai.questions[i].question,

                        expectedAnswer: ai.questions[i].expectedAnswer,

                        order: i + 1

                    }

                })

            );

        }

        await prisma.$transaction(rows);

        return prisma.aIInterviewQuestion.findMany({

            where: {
                interviewId
            },

            orderBy: {
                order: "asc"
            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | EVALUATE ANSWER
    |--------------------------------------------------------------------------
    */
    async evaluateAnswer(answerId) {

        const answer = await prisma.aIInterviewAnswer.findUnique({

            where: {
                id: answerId
            },

            include: {
                question: true
            }

        });

        if (!answer) {
            throw new Error("Interview answer not found.");
        }

        if (!answer.question) {
            throw new Error("Interview question not found.");
        }

        if (!answer.answer) {
            throw new Error("Answer has not been submitted yet.");
        }

        const ai = await openAI.evaluateAnswer(
            answer.question.question,
            answer.answer
        );

        return prisma.aIInterviewAnswer.update({

            where: {
                id: answerId
            },

            data: {

                score: ai.score,

                answer: {
                    ...(typeof answer.answer === "object"
                        ? answer.answer
                        : { text: answer.answer }),

                    feedback: ai.feedback,
                    strengths: ai.strengths,
                    weaknesses: ai.weaknesses
                }

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | GENERATE AI RESULT
    |--------------------------------------------------------------------------
    */
    async generateResult(interviewId) {

        const interview =
            await prisma.aIInterview.findUnique({

                where: {
                    id: interviewId
                },

                include: {

                    job: true,

                    resume: true,

                    questions: true,

                    answers: true

                }

            });

        const report =
            await openAI.generateReport(interview);

        return prisma.aIInterviewResult.upsert({

            where: {
                interviewId
            },

            update: {

                overallScore: report.overallScore,

                communication: report.communication,

                technical: report.technical,

                confidence: report.confidence,

                grammar: report.grammar,

                recommendation: report.recommendation,

                strengths: report.strengths,

                weaknesses: report.weaknesses

            },

            create: {

                interviewId,

                overallScore: report.overallScore,

                communication: report.communication,

                technical: report.technical,

                confidence: report.confidence,

                grammar: report.grammar,

                recommendation: report.recommendation,

                strengths: report.strengths,

                weaknesses: report.weaknesses

            }

        });

    }

}

module.exports = new AIInterviewService();