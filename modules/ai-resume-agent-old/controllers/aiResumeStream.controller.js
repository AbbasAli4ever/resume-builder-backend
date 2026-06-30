const streamService = require("../services/aiResumeStream.service");

exports.streamChat = (req, res, next) => {
    streamService.streamChat(req, res).catch(next);
};

exports.streamAnalysis = (req, res, next) => {
    streamService.streamAnalysis(req, res).catch(next);
};

exports.streamOptimization = (req, res, next) => {
    streamService.streamOptimization(req, res).catch(next);
};

exports.streamGeneration = (req, res, next) => {
    streamService.streamGeneration(req, res).catch(next);
};

exports.streamFileGeneration = (req, res, next) => {
    streamService.streamFileGeneration(req, res).catch(next);
};

exports.streamTargetResume = (req, res, next) => {
    streamService.streamTargetResume(req, res).catch(next);
};