const analysisService = require("../services/aiResumeAnalysis.service");
const {PaginationHelper, SyntaxilitYAPIResponseManager} = require("../../../syntaxility-api-response-manager");

exports.analyzeResume = async (req, res, next) => {
    try {
        const result = await analysisService.analyze(
            req.params.documentId
        );

        console.log(
            "[exports.analyzeResume - analyze] result:",
            JSON.stringify(result, null, 2)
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
            "Resume analyzed successfully",
        );
    } catch (error) {
        next(error);
    }
};

exports.getAnalysis = async (req, res, next) => {
    try {
        const result = await analysisService.getAnalysis(
            req.params.documentId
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
            "Resume analyzed successfully",
        );
    } catch (error) {
        next(error);
    }
};