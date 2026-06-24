const analysisService = require("../services/aiResumeAnalysis.service");

exports.analyzeResume = async (req, res, next) => {
    try {
        const result = await analysisService.analyze(
            req.params.documentId
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAnalysis = async (req, res, next) => {
    try {
        const result = await analysisService.getAnalysis(
            req.params.documentId
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};