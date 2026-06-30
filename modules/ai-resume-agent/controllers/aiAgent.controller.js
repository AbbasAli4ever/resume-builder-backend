const prisma = require('../../../prismaClient');

const AIAgentService = require("../services/openAI/openAI.service");
const SSE = require("../utils/aiAgent.sse");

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

            const conversations = await prisma.aIConversation.findMany({

                where: {
                    userId: req.user.id
                },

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

            });

            return res.status(200).json({

                success: true,
                data: conversations

            });

        } catch (error) {

            return res.status(500).json({

                success: false,
                message: error.message

            });

        }

    }

    /**
     * GET /api/ai-agent/conversations/:id
     */
    async getConversation(req, res) {

        try {

            const conversation = await prisma.aIConversation.findFirst({

                where: {

                    id: req.params.id,
                    userId: req.user.id

                },

                include: {

                    document: {

                        select: {
                            id: true,
                            name: true,
                            documentType: true
                        }

                    },

                    messages: {

                        orderBy: {
                            createdAt: "asc"
                        }

                    }

                }

            });

            if (!conversation) {

                return res.status(404).json({

                    success: false,
                    message: "Conversation not found."

                });

            }

            return res.status(200).json({

                success: true,
                data: conversation

            });

        } catch (error) {

            return res.status(500).json({

                success: false,
                message: error.message

            });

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
                    userId: req.user.id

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