const agentService = require("../services/aiResumeAgent.service");
const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");


exports.createAgent = async (req, res, next) => {
    
    const userId = req.userId;

    try {

        const result = await agentService.createAgent(
            userId,
            req.body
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
            "Agent created successfully"
        );
    } catch (error) {
        next(error);
    }
};

exports.getAgents = async (req, res, next) => {

    const userId = req.userId;

    try {
        const { page, limit, skip } = PaginationHelper.getPaginationParams(req);

        const result = await agentService.getAgents(userId);

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            result.length,
            page,
            limit
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Agents fetched successfully",
        );
    } catch (error) {
        next(error);
    }
};

exports.getAgentById = async (req, res, next) => {
    const userId = req.userId;
    try {
        const { page, limit, skip } = PaginationHelper.getPaginationParams(req);

        const result = await agentService.getAgentById(
            req.params.id
        );

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            result.length,
            page,
            limit
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Agent details fetched successfully",
        );
    } catch (error) {
        next(error);
    }
};

exports.updateAgent = async (req, res, next) => {
    const userId = req.userId;
    try {
        const result = await agentService.updateAgent(
            req.params.id,
            req.body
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
            "Agent updated successfully",
        );
    } catch (error) {
        next(error);
    }
};

exports.deleteAgent = async (req, res, next) => {
    const userId = req.userId;
    try {
        const result = await agentService.deleteAgent(req.params.id);

        const metadata = PaginationHelper.buildPaginationResponse(
            result,
            1,
            1,
            1
        );

        return SyntaxilitYAPIResponseManager.HTTP_200_OK(
            res,
            metadata,
            "Agent deleted successfully",
        );
    } catch (error) {
        next(error);
    }
};