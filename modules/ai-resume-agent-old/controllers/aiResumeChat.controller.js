const agentService = require("../services/aiResumeAgent.service");

exports.chat = async (req, res, next) => {
    try {
        const result = await agentService.chat(
            req.params.id,
            req.body.message
        );

        res.json(result);
    } catch (error) {
        next(error);
    }
};