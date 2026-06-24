const agentService = require("../services/aiResumeAgent.service");

exports.createAgent = async (req, res, next) => {
    try {
        const result = await agentService.createAgent(
            req.user.id,
            req.body
        );

        res.status(201).json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAgents = async (req, res, next) => {
    try {
        const result = await agentService.getAgents(req.user.id);

        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAgentById = async (req, res, next) => {
    try {
        const result = await agentService.getAgentById(
            req.params.id
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.updateAgent = async (req, res, next) => {
    try {
        const result = await agentService.updateAgent(
            req.params.id,
            req.body
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.deleteAgent = async (req, res, next) => {
    try {
        await agentService.deleteAgent(req.params.id);

        res.json({
            success: true
        });
    } catch (error) {
        next(error);
    }
};