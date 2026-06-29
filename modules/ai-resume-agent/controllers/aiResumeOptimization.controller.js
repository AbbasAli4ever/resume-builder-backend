const optimizationService = require(
    "../services/aiResumeOptimization.service"
);

exports.optimizeResume = async (req, res, next) => {
    try {
        const result = await optimizationService.optimize(
            req.params.documentId
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};