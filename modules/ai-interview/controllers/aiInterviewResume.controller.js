const resumeService = require("../services/aiInterviewResume.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Upload & Assign Resume
|--------------------------------------------------------------------------
*/

exports.uploadResume = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resumeService.uploadAndAssignResume(
            userId,
            req.params.id,
            req.file
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Resume uploaded and assigned successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Assign Resume
|--------------------------------------------------------------------------
*/

exports.assignResume = async (req, res, next) => {

    const userId = req.userId;

    try {

        const { documentId } = req.body;

        const result = await resumeService.assignResume(
            userId,
            req.params.id,
            documentId
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Resume assigned successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Selected Resume
|--------------------------------------------------------------------------
*/

exports.getResume = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resumeService.getResume(
            userId,
            req.params.id
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Resume fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Remove Resume
|--------------------------------------------------------------------------
*/

exports.removeResume = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resumeService.removeResume(
            userId,
            req.params.id
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Resume removed successfully."
        );

    } catch (error) {
        next(error);
    }

};