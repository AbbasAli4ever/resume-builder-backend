const interviewService = require("../services/aiInterview.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Interview
|--------------------------------------------------------------------------
*/

exports.createInterview = async (req, res, next) => {

    const userId = req.userId;

    try {

        const interview = await interviewService.createInterview(
            userId,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            interview,
            "AI Interview created successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Interviews
|--------------------------------------------------------------------------
*/

exports.getInterviews = async (req, res, next) => {

    const userId = req.userId;

    try {

        const { page, limit } =
            PaginationHelper.getPaginationParams(req);

        const result =
            await interviewService.getInterviews(
                userId,
                page,
                limit
            );

        const metadata =
            PaginationHelper.buildPaginationResponse(
                result.rows,
                result.total,
                page,
                limit
            );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "AI Interviews fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Interview
|--------------------------------------------------------------------------
*/

exports.getInterviewById = async (req, res, next) => {

    const userId = req.userId;

    try {

        const interview =
            await interviewService.getInterviewById(
                userId,
                req.params.id
            );

        if (!interview) {

            return SyntaxilitYAPIResponseManager.HTTP_404_NOT_FOUND(
                res,
                null,
                "AI Interview not found."
            );

        }

        const metadata = PaginationHelper.buildPaginationResponse(
            interview,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "AI Interview fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Update Interview
|--------------------------------------------------------------------------
*/

exports.updateInterview = async (req, res, next) => {

    const userId = req.userId;

    try {

        const interview =
            await interviewService.updateInterview(
                userId,
                req.params.id,
                req.body
            );
        
        const metadata = PaginationHelper.buildPaginationResponse(
            interview,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "AI Interview updated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Delete Interview
|--------------------------------------------------------------------------
*/

exports.deleteInterview = async (req, res, next) => {

    const userId = req.userId;

    try {

        await interviewService.deleteInterview(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            null,
            "AI Interview deleted successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| GENERATE AI QUESTIONS
|--------------------------------------------------------------------------
*/

exports.GENERATE_AI_QUESTIONS = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await interviewService.generateQuestions(
            userId,
            req.params.aiInterviewId   // AI Interview ID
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
            "AI Questions generated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| EVALUATE ANSWER
|--------------------------------------------------------------------------
*/
exports.EVALUATE_ANSWER = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await interviewService.evaluateAnswer(
            userId,
            req.params.answerId   // AI Interview Answer ID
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
            "Answer evaluated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| GENERATE AI RESULT
|--------------------------------------------------------------------------
*/
exports.GENERATE_AI_RESULT = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await interviewService.generateResult(
            userId,
            req.params.aiInterviewId   // AI Interview ID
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
            "AI Result generated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| START INTERVIEW
|--------------------------------------------------------------------------
*/
exports.START_INTERVIEW = async (req, res, next) => {

    const userId = req.userId;

    try {

        const interview = await interviewService.startInterview(
            userId,
            req.params.id
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            interview,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "AI Interview started successfully."
        );

    } catch (error) {
        next(error);
    }

};