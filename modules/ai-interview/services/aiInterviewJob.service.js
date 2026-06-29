const prisma = require("../../../prismaClient");
const createError = require("../validations/get-errors");

class AIInterviewJobService {

    /*
    |--------------------------------------------------------------------------
    | Create Job
    |--------------------------------------------------------------------------
    */

    async createJob(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        const existing = await prisma.aIInterviewJob.findUnique({
            where: {
                interviewId
            }
        });

        if (existing) {
            throw createError(400, "Job description already exists.");
        }

        const job = await prisma.aIInterviewJob.create({
            data: {
                interviewId,
                companyName: payload.companyName,
                jobTitle: payload.jobTitle,
                location: payload.location,
                employmentType: payload.employmentType,
                jobDescription: payload.jobDescription
            }
        });

        await prisma.aIInterview.update({
            where: {
                id: interviewId
            },
            data: {
                status: "JOB_SELECTED"
            }
        });

        return job;

    }

    /*
    |--------------------------------------------------------------------------
    | Get Job
    |--------------------------------------------------------------------------
    */

    async getJob(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        const job = prisma.aIInterviewJob.findUnique({
            where: {
                interviewId
            }
        });

        if (!job) {
            throw createError(404, "Job description not found.");
        }

        return job;

    }

    /*
    |--------------------------------------------------------------------------
    | Update Job
    |--------------------------------------------------------------------------
    */

    async updateJob(userId, interviewId, payload) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        return prisma.aIInterviewJob.update({

            where: {
                interviewId
            },

            data: {

                companyName: payload.companyName,

                jobTitle: payload.jobTitle,

                location: payload.location,

                employmentType: payload.employmentType,

                jobDescription: payload.jobDescription

            }

        });

    }

    /*
    |--------------------------------------------------------------------------
    | Delete Job
    |--------------------------------------------------------------------------
    */

    async deleteJob(userId, interviewId) {

        const interview = await prisma.aIInterview.findFirst({
            where: {
                id: interviewId,
                userId
            }
        });

        if (!interview) {
            throw createError(404, "Interview not found.");
        }

        await prisma.aIInterviewJob.delete({
            where: {
                interviewId
            }
        });

        await prisma.aIInterview.update({
            where: {
                id: interviewId
            },
            data: {
                status: "RESUME_SELECTED"
            }
        });

        return true;

    }

}

module.exports = new AIInterviewJobService();