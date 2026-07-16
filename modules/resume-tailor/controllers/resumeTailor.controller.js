const resumeTailorService = require("../services/resumeTailor.service");

const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Resume Target (tailor an existing resume to a job)
|--------------------------------------------------------------------------
*/

exports.createResumeTarget = async (req, res, next) => {

    const userId = req.userId;

    try {

        const result = await resumeTailorService.createResumeTarget(
            userId,
            req.validatedBody
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            metadata,
            "Resume tailored successfully."
        );

    } catch (error) {
        next(error);
    }

};
