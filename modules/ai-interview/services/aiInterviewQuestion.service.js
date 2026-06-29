const prisma = require("../../../prismaClient");


class AIInterviewQuestionService {

    /*
    |--------------------------------------------------------------------------
    | Create Question
    |--------------------------------------------------------------------------
    */

    async createQuestion(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return prisma.aIInterviewQuestion.create({
            data: {
                interviewId,
                question: payload.question,
                expectedAnswer: payload.expectedAnswer || null,
                order: payload.order || 1
            }
        });

    }

    /*
    |--------------------------------------------------------------------------
    | Get Questions
    |--------------------------------------------------------------------------
    */

    async getQuestions(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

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
    | Get Question By Id
    |--------------------------------------------------------------------------
    */

    async getQuestionById(userId, questionId) {

        const question = await prisma.aIInterviewQuestion.findUnique({

            where: {
                id: questionId
            },

            include: {
                interview: true
            }

        });

        if (!question) {
            throw new Error("Question not found.");
        }

        if (question.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        delete question.interview;

        return question;

    }

    /*
    |--------------------------------------------------------------------------
    | Update Question
    |--------------------------------------------------------------------------
    */

    async updateQuestion(userId, questionId, payload) {

        const question = await prisma.aIInterviewQuestion.findUnique({

            where: {
                id: questionId
            },

            include: {
                interview: true
            }

        });

        if (!question) {
            throw new Error("Question not found.");
        }

        if (question.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        return prisma.aIInterviewQuestion.update({

            where: {
                id: questionId
            },

            data: {

                question: payload.question,

                expectedAnswer: payload.expectedAnswer,

                order: payload.order

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Delete Question
    |--------------------------------------------------------------------------
    */

    async deleteQuestion(userId, questionId) {

        const question = await prisma.aIInterviewQuestion.findUnique({

            where: {
                id: questionId
            },

            include: {
                interview: true
            }

        });

        if (!question) {
            throw new Error("Question not found.");
        }

        if (question.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        await prisma.aIInterviewQuestion.delete({

            where: {
                id: questionId
            }

        });

        return true;

    }

    /*
    |--------------------------------------------------------------------------
    | Reorder Questions
    |--------------------------------------------------------------------------
    */

    async reorderQuestions(userId, interviewId, questions) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        const operations = questions.map((item) => {

            return prisma.aIInterviewQuestion.update({

                where: {
                    id: item.id
                },

                data: {
                    order: item.order
                }

            });

        });

        await prisma.$transaction(operations);

        return prisma.aIInterviewQuestion.findMany({

            where: {
                interviewId
            },

            orderBy: {
                order: "asc"
            }

        });

    }

}

module.exports = new AIInterviewQuestionService();