const prisma = require('../../../prismaClient');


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

}

module.exports = new AIInterviewService();