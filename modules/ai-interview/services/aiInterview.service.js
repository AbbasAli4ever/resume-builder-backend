const prisma = require('../../../prismaClient');
const openAI = require("./openai.service");
const createError = require("../validations/get-errors");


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

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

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
    | Start Interview
    |--------------------------------------------------------------------------
    | Marks the interview as STARTED and records startedAt (once). Re-calling
    | does not overwrite the original start time.
    */

    async startInterview(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        return prisma.aIInterview.update({

            where: {
                id: interviewId
            },

            data: {

                status: "STARTED",

                startedAt: interview.startedAt || new Date()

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
    async evaluateAnswer(userId, answerId) {

        const answer = await prisma.aIInterviewAnswer.findUnique({

            where: {
                id: answerId
            },

            include: {
                question: true,
                interview: true
            }

        });

        if (!answer) {
            throw createError(404, "Interview answer not found.");
        }

        if (!answer.interview || answer.interview.userId !== userId) {
            throw createError(404, "Interview answer not found.");
        }

        if (!answer.question) {
            throw createError(404, "Interview question not found.");
        }

        if (!answer.answer) {
            throw createError(400, "Answer has not been submitted yet.");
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
    async generateResult(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {
                id: interviewId,
                userId
            },

            include: {

                job: true,

                resume: true,

                questions: {
                    orderBy: {
                        order: "asc"
                    }
                },

                answers: {
                    include: {
                        question: true
                    }
                }

            }

        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        if (!interview.job) {
            throw createError(400, "Job description not found.");
        }

        if (!interview.resume) {
            throw createError(400, "Resume not found.");
        }

        if (interview.questions.length === 0) {
            throw createError(400, "Interview questions have not been generated.");
        }

        if (interview.answers.length === 0) {
            throw createError(400, "Interview answers have not been submitted.");
        }

        // Partial completion is allowed here on purpose — a candidate who hangs up
        // mid-interview still gets scored on whatever they answered, rather than
        // being blocked from a result until every question has a response.

        const invalidAnswers = interview.answers.filter(
            a => !a.question || !a.answer
        );

        if (invalidAnswers.length > 0) {
            throw createError(
                400,
                "Some interview answers are invalid or missing."
            );
        }

        const report = await openAI.generateReport(interview);

        // Result upsert + status transition happen atomically — generateResult()
        // previously left AIInterview.status stuck at "STARTED" forever, even
        // after a real result existed, because only the separate manual
        // createResult() endpoint ever set "COMPLETED".
        const [result] = await prisma.$transaction([

            prisma.aIInterviewResult.upsert({

                where: {
                    interviewId
                },

                update: {

                    overallScore: report.overallScore,

                    communication: report.communication,

                    technical: report.technical,

                    confidence: report.confidence,

                    grammar: report.grammar,

                    tone: report.tone,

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

                    tone: report.tone,

                    recommendation: report.recommendation,

                    strengths: report.strengths,

                    weaknesses: report.weaknesses

                }

            }),

            prisma.aIInterview.update({

                where: {
                    id: interviewId
                },

                data: {
                    status: "COMPLETED",
                    completedAt: new Date()
                }

            })

        ]);

        return result;

    }

}

module.exports = new AIInterviewService();