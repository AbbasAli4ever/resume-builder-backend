const answerService = require("../services/aiInterviewAnswer.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Answer
|--------------------------------------------------------------------------
*/

exports.createAnswer = async (req, res, next) => {

    const userId = req.userId;

    try {

        const answer = await answerService.createAnswer(
            userId,
            req.params.id,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            answer,
            "Interview answer created successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Answers
|--------------------------------------------------------------------------
*/

exports.getAnswers = async (req, res, next) => {

    const userId = req.userId;

    try {

        const { page, limit } =
            PaginationHelper.getPaginationParams(req);

        const answers = await answerService.getAnswers(
            userId,
            req.params.id
        );

        const metadata =
            PaginationHelper.buildPaginationResponse(
                answers,
                answers.length,
                page,
                limit
            );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview answers fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Answer By Id
|--------------------------------------------------------------------------
*/

exports.getAnswerById = async (req, res, next) => {

    const userId = req.userId;

    try {

        const answer = await answerService.getAnswerById(
            userId,
            req.params.answerId
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            answer,
            "Interview answer fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Update Answer
|--------------------------------------------------------------------------
*/

exports.updateAnswer = async (req, res, next) => {

    const userId = req.userId;

    try {

        const answer = await answerService.updateAnswer(
            userId,
            req.params.answerId,
            req.body
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            answer,
            "Interview answer updated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Delete Answer
|--------------------------------------------------------------------------
*/

exports.deleteAnswer = async (req, res, next) => {

    const userId = req.userId;

    try {

        await answerService.deleteAnswer(
            userId,
            req.params.answerId
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            null,
            "Interview answer deleted successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Interview Progress
|--------------------------------------------------------------------------
*/

exports.getInterviewProgress = async (req, res, next) => {

    const userId = req.userId;

    try {

        const progress = await answerService.getInterviewProgress(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            progress,
            "Interview progress fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Next Unanswered Question
|--------------------------------------------------------------------------
*/

exports.getNextQuestion = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await answerService.getNextQuestion(
            userId,
            req.params.id
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            result,
            "Next question fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};