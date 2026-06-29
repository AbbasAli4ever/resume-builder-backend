const prisma = require("../../../prismaClient");

class AIInterviewAnswerService {

    /*
    |--------------------------------------------------------------------------
    | Create Answer
    |--------------------------------------------------------------------------
    */

    async createAnswer(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        const question = await prisma.aIInterviewQuestion.findFirst({
            where: {
                id: payload.questionId,
                interviewId
            }
        });

        if (!question) {
            throw new Error("Interview question not found.");
        }

        const existingAnswer = await prisma.aIInterviewAnswer.findFirst({
            where: {
                interviewId,
                questionId: payload.questionId
            }
        });

        if (existingAnswer) {
            throw new Error("Answer already exists for this question.");
        }

        return prisma.aIInterviewAnswer.create({

            data: {

                interviewId,

                questionId: payload.questionId,

                answer: payload.answer || null,

                duration: payload.duration || 0,

                score: payload.score || null

            },

            include: {

                question: true

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Get Answers
    |--------------------------------------------------------------------------
    */

    async getAnswers(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        return prisma.aIInterviewAnswer.findMany({

            where: {
                interviewId
            },

            include: {

                question: true

            },

            orderBy: {

                createdAt: "asc"

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Get Answer By Id
    |--------------------------------------------------------------------------
    */

    async getAnswerById(userId, answerId) {

        const answer = await prisma.aIInterviewAnswer.findUnique({

            where: {
                id: answerId
            },

            include: {

                interview: true,

                question: true

            }

        });

        if (!answer) {
            throw new Error("Answer not found.");
        }

        if (answer.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        delete answer.interview;

        return answer;

    }

    /*
    |--------------------------------------------------------------------------
    | Update Answer
    |--------------------------------------------------------------------------
    */

    async updateAnswer(userId, answerId, payload) {

        const answer = await prisma.aIInterviewAnswer.findUnique({

            where: {
                id: answerId
            },

            include: {
                interview: true
            }

        });

        if (!answer) {
            throw new Error("Answer not found.");
        }

        if (answer.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        return prisma.aIInterviewAnswer.update({

            where: {
                id: answerId
            },

            data: {

                answer: payload.answer,

                duration: payload.duration,

                score: payload.score

            },

            include: {

                question: true

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Delete Answer
    |--------------------------------------------------------------------------
    */

    async deleteAnswer(userId, answerId) {

        const answer = await prisma.aIInterviewAnswer.findUnique({

            where: {
                id: answerId
            },

            include: {
                interview: true
            }

        });

        if (!answer) {
            throw new Error("Answer not found.");
        }

        if (answer.interview.userId !== userId) {
            throw new Error("Unauthorized.");
        }

        await prisma.aIInterviewAnswer.delete({

            where: {
                id: answerId
            }

        });

        return true;

    }

    /*
    |--------------------------------------------------------------------------
    | Get Interview Progress
    |--------------------------------------------------------------------------
    */

    async getInterviewProgress(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({

            where: {

                id: interviewId,

                userId

            },

            include: {

                questions: true,

                answers: true

            }

        });

        if (!interview) {
            throw new Error("Interview not found.");
        }

        const totalQuestions = interview.questions.length;

        const answeredQuestions = interview.answers.length;

        const percentage =
            totalQuestions === 0
                ? 0
                : Math.round(
                    (answeredQuestions / totalQuestions) * 100
                );

        return {

            totalQuestions,

            answeredQuestions,

            remainingQuestions:
                totalQuestions - answeredQuestions,

            progressPercentage: percentage,

            completed:
                answeredQuestions === totalQuestions

        };

    }

}

module.exports = new AIInterviewAnswerService();