const agentService = require("../services/aiResumeAgent.service");

exports.createAgent = async (req, res, next) => {
    console.log(`Creating agent...`);
    
    console.log(`Body: ${JSON.stringify(req.body, null, 4)}`);
    
    const userId = req.userId;
    console.log(`User id: ${userId}`);

    try {
        const result = await agentService.createAgent(
            userId,
            req.body
        );

        console.log(`Created agent: ${JSON.stringify(result, null, 4)}`);

        res.status(201).json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAgents = async (req, res, next) => {
    console.log(`Getting agents...`);

    const userId = req.userId;
    console.log(`User id: ${userId}`);

    try {
        const result = await agentService.getAgents(userId);

        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAgentById = async (req, res, next) => {
    console.log(`Getting agents by id...`);

    const userId = req.userId;
    console.log(`User id: ${userId}`);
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
    console.log(`Updating agents...`);

    const userId = req.userId;
    console.log(`User id: ${userId}`);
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
    console.log(`Deleting agents...`);

    const userId = req.userId;
    console.log(`User id: ${userId}`);
    try {
        await agentService.deleteAgent(req.params.id);

        res.json({
            success: true
        });
    } catch (error) {
        next(error);
    }
};