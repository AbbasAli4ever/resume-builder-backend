const resultService = require("../services/aiInterviewResult.service");

const {
    SyntaxilitYAPIResponseManager
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Result
|--------------------------------------------------------------------------
*/

exports.createResult = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resultService.createResult(
            userId,
            req.params.id,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            result,
            "Interview result created successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Result
|--------------------------------------------------------------------------
*/

exports.getResult = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resultService.getResult(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            result,
            "Interview result fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Update Result
|--------------------------------------------------------------------------
*/

exports.updateResult = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resultService.updateResult(
            userId,
            req.params.id,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            result,
            "Interview result updated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Delete Result
|--------------------------------------------------------------------------
*/

exports.deleteResult = async (req, res, next) => {

    const userId = req.userId;

    try {

        await resultService.deleteResult(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            null,
            "Interview result deleted successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Interview Summary
|--------------------------------------------------------------------------
*/

exports.getInterviewSummary = async (req, res, next) => {

    const userId = req.userId;

    try {

        const summary = await resultService.getInterviewSummary(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            summary,
            "Interview summary fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};