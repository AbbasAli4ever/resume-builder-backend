const jobService = require("../services/aiInterviewJob.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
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

        const metadata = PaginationHelper.buildPaginationResponse(
            job,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            metadata,
            "Job description created successfully."
        );

    } catch (error) {
        return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
            res,
            error
        )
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

        const metadata = PaginationHelper.buildPaginationResponse(
            job,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Job description fetched successfully."
        );

    } catch (error) {
        return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
            res,
            error
        )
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

        const metadata = PaginationHelper.buildPaginationResponse(
            job,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Job description updated successfully."
        );

    } catch (error) {
        return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
            res,
            error
        )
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
        return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
            res,
            error
        )
    }

};