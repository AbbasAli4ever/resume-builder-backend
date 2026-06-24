const prisma = require('../../../prismaClient');
const openAIService = require("./openai.service");

console.log("AVAILABLE MODELS:");
console.log(Object.keys(prisma));

class AIResumeAgentService {

    async createAgent(userId, payload) {
        console.log(`[AIResumeAgentService - createAgent] payload: ${JSON.stringify(payload, null, 4)}`);
        return prisma.aiResumeAgent.create({
            data: {
                userId,
                title: payload.title,
                prompt: payload.prompt
            }
        });
    }

    async getAgents(userId) {
        return prisma.aiResumeAgent.findMany({
            where: { userId },
            orderBy: {
                createdAt: "desc"
            }
        });
    }

    async getAgentById(id) {
        return prisma.aiResumeAgent.findUnique({
            where: { id },
            include: {
                conversations: true
            }
        });
    }

    async updateAgent(id, payload) {
        return prisma.aiResumeAgent.update({
            where: { id },
            data: payload
        });
    }

    async deleteAgent(id) {
        return prisma.aiResumeAgent.delete({
            where: { id }
        });
    }

    async chat(agentId, message) {

        const agent = await prisma.aiResumeAgent.findUnique({
            where: { id: agentId }
        });

        await prisma.aIConversation.create({
            data: {
                agentId,
                role: "USER",
                content: message
            }
        });

        const response = await openAIService.chat([
            {
                role: "system",
                content: agent.prompt || "You are Resume Expert."
            },
            {
                role: "user",
                content: message
            }
        ]);

        await prisma.aIConversation.create({
            data: {
                agentId,
                role: "ASSISTANT",
                content: response
            }
        });

        return {
            response
        };
    }
}

module.exports = new AIResumeAgentService();