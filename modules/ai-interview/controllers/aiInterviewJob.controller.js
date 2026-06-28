const jobService = require("../services/aiInterviewJob.service");

const {
    SyntaxilitYAPIResponseManager
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Job
|--------------------------------------------------------------------------
*/

exports.createJob = async (req, res, next) => {

    const userId = req.userId;

    try {

        const job = await jobService.createJob(
            userId,
            req.params.id,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            job,
            "Job description created successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Job
|--------------------------------------------------------------------------
*/

exports.getJob = async (req, res, next) => {

    const userId = req.userId;

    try {

        const job = await jobService.getJob(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            job,
            "Job description fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Update Job
|--------------------------------------------------------------------------
*/

exports.updateJob = async (req, res, next) => {

    const userId = req.userId;

    try {

        const job = await jobService.updateJob(
            userId,
            req.params.id,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            job,
            "Job description updated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Delete Job
|--------------------------------------------------------------------------
*/

exports.deleteJob = async (req, res, next) => {

    const userId = req.userId;

    try {

        await jobService.deleteJob(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            null,
            "Job description deleted successfully."
        );

    } catch (error) {
        next(error);
    }

};