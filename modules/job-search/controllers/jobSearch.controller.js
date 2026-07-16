const jobSearchService = require("../services/jobSearch.service");
const { SyntaxilitYAPIResponseManager } = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Search Jobs
|--------------------------------------------------------------------------
*/

exports.searchJobs = async (req, res, next) => {

    try {

        const result = await jobSearchService.searchJobs(req.validatedQuery);

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            result,
            "Jobs fetched successfully."
        );

    } catch (error) {
        next(error);
    }

};
