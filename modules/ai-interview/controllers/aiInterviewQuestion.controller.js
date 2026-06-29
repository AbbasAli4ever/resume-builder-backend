const questionService = require("../services/aiInterviewQuestion.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Question
|--------------------------------------------------------------------------
*/

exports.createQuestion = async (req, res, next) => {

    const userId = req.userId;

    try {

        const question = await questionService.createQuestion(
            userId,
            req.params.id,
            req.body
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            question,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            metadata,
            "Interview question created successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Questions
|--------------------------------------------------------------------------
*/

exports.getQuestions = async (req, res, next) => {

    const userId = req.userId;

    try {

        const { page, limit } =
            PaginationHelper.getPaginationParams(req);

        const questions = await questionService.getQuestions(
            userId,
            req.params.id
        );

        const metadata =
            PaginationHelper.buildPaginationResponse(
                questions,
                questions.length,
                page,
                limit
            );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview questions fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Get Question By Id
|--------------------------------------------------------------------------
*/

exports.getQuestionById = async (req, res, next) => {

    const userId = req.userId;

    try {

        const question =
            await questionService.getQuestionById(
                userId,
                req.params.questionId
            );
        
        const metadata = PaginationHelper.buildPaginationResponse(
            question,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview question fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Update Question
|--------------------------------------------------------------------------
*/

exports.updateQuestion = async (req, res, next) => {

    const userId = req.userId;

    try {

        const question =
            await questionService.updateQuestion(
                userId,
                req.params.questionId,
                req.body
            );
        
        const metadata = PaginationHelper.buildPaginationResponse(
            question,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview question updated successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Delete Question
|--------------------------------------------------------------------------
*/

exports.deleteQuestion = async (req, res, next) => {

    const userId = req.userId;

    try {

        await questionService.deleteQuestion(
            userId,
            req.params.questionId
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            null,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview question deleted successfully."
        );

    } catch (error) {
        next(error);
    }

};

/*
|--------------------------------------------------------------------------
| Reorder Questions
|--------------------------------------------------------------------------
*/

exports.reorderQuestions = async (req, res, next) => {

    const userId = req.userId;

    try {

        const questions =
            await questionService.reorderQuestions(
                userId,
                req.params.id,
                req.body.questions
            );
        
        const metadata = PaginationHelper.buildPaginationResponse(
            questions,
            1,
            1,
            1
        )

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Interview questions reordered successfully."
        );

    } catch (error) {
        next(error);
    }

};