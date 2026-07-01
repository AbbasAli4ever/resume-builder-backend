const prisma = require('../../../prismaClient');

const AIAgentService = require("../services/aiAgent.service");
const SSE = require("../utils/aiAgent.sse");
const {
    SyntaxilitYAPIResponseManager,
    PaginationHelper
} = require("../../../syntaxility-api-response-manager");


class AIAgentController {

    /**
     * POST /api/ai-agent/chat
     */
    async chat(req, res) {

        try {

            SSE.init(res);

            await AIAgentService.chat(req, res);

        } catch (error) {

            SSE.error(res, error);

        }

    }

    /**
     * GET /api/ai-agent/conversations
     */
    async getConversations(req, res) {

        try {

            const { page, limit, skip } =
                PaginationHelper.getPaginationParams(req);

            const where = {
                userId: req.userId
            };

            const [conversations, total] = await Promise.all([

                prisma.aIConversation.findMany({

                    where,

                    skip,
                    take: limit,

                    orderBy: {
                        updatedAt: "desc"
                    },

                    select: {

                        id: true,
                        title: true,
                        status: true,

                        documentId: true,

                        createdAt: true,
                        updatedAt: true,

                        _count: {
                            select: {
                                messages: true
                            }
                        }

                    }

                }),

                prisma.aIConversation.count({
                    where
                })

            ]);

            const metadata =
                PaginationHelper.buildPaginationResponse(
                    conversations,
                    total,
                    page,
                    limit
                );

            return SyntaxilitYAPIResponseManager.HTTP_200_OK(
                res,
                metadata,
                "Conversations fetched successfully."
            );

        } catch (error) {

            return SyntaxilitYAPIResponseManager.HTTP_500_INTERNAL_SERVER_ERROR(
                res,
                error.message
            );

        }

    }

    /**
     * GET /api/ai-agent/conversations/:id
     */
    async getConversation(req, res) {

        try {

            const { page, limit, skip } =
                PaginationHelper.getPaginationParams(req);

            const conversation =
                await prisma.aIConversation.findFirst({

                    where: {
                        id: req.params.id,
                        userId: req.userId
                    },

                    select: {

                        id: true,
                        title: true,
                        status: true,

                        createdAt: true,
                        updatedAt: true,

                        document: {

                            select: {
                                id: true,
                                name: true,
                                documentType: true
                            }

                        }

                    }

                });

            if (!conversation) {

                return SyntaxilitYAPIResponseManager.HTTP_404_NOT_FOUND(
                    res,
                    "Conversation not found."
                );

            }

            const total =
                await prisma.aIMessage.count({

                    where: {
                        conversationId: conversation.id
                    }

                });

            const messages =
                await prisma.aIMessage.findMany({

                    where: {
                        conversationId: conversation.id
                    },

                    skip,
                    take: limit,

                    orderBy: {
                        createdAt: "asc"
                    }

                });

            const formattedMessages =
                messages.map(message => ({

                    id: message.id,

                    role: message.role.toLowerCase(),

                    content:
                        message.content?.text ??
                        message.content?.response ??
                        message.content?.prompt ??
                        message.content,

                    createdAt: message.createdAt

                }));

            const metadata =
                PaginationHelper.buildPaginationResponse(
                    {
                        ...conversation,
                        messages: formattedMessages
                    },
                    total,
                    page,
                    limit
                );

            return SyntaxilitYAPIResponseManager.HTTP_200_OK(
                res,
                metadata,
                "Conversation fetched successfully."
            );

        } catch (error) {

            return SyntaxilitYAPIResponseManager.HTTP_500_INTERNAL_SERVER_ERROR(
                res,
                error.message
            );

        }

    }

    /**
     * DELETE /api/ai-agent/conversations/:id
     */
    async deleteConversation(req, res) {

        try {

            const conversation = await prisma.aIConversation.findFirst({

                where: {

                    id: req.params.id,
                    userId: req.userId

                }

            });

            if (!conversation) {

                return res.status(404).json({

                    success: false,
                    message: "Conversation not found."

                });

            }

            await prisma.$transaction([

                prisma.aIMessage.deleteMany({

                    where: {
                        conversationId: conversation.id
                    }

                }),

                prisma.aIConversation.delete({

                    where: {
                        id: conversation.id
                    }

                })

            ]);

            return res.status(200).json({

                success: true,
                message: "Conversation deleted successfully."

            });

        } catch (error) {

            return res.status(500).json({

                success: false,
                message: error.message

            });

        }

    }

}

module.exports = new AIAgentController();