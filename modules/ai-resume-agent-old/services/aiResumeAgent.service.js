const prisma = require('../../../prismaClient');
const openAIService = require("./openai.service");

class AIResumeAgentService {

    async createAgent(userId, payload) {
        console.log(`[AIResumeAgentService - createAgent] payload: ${JSON.stringify(payload, null, 4)}`);
        return prisma.aIResumeAgent.create({
            data: {
                userId,
                title: payload.title,
                prompt: payload.prompt
            }
        });
    }

    async processNewResumeResponse(
        res, agent, document, sectionState,
        userMessage, history
    ) {
        // 1. Save user message
        await prisma.aIConversation.create({ ...});

        // 2. Update document immediately
        const updatedContent = document.content || {};
        updatedContent[currentSection] = userMessage;
        await prisma.document.update({
            where: { id: document.id },
            data: { content: updatedContent }
        });

        // 3. Track completion
        const completedSections = [...sectionState.completedSections];

        // 4. Decide next action
        if (allRequired) {
            // Generate final resume
            const resumeJson = await this.generateResumeJson(updatedContent);
        } else {
            // Ask next section
            const nextSection = this.REQUIRED_SECTIONS[nextIndex];
            const prompt = this.generateSectionPrompt(nextSection);
            await prisma.aIConversation.create({ ...});
        }
    }

    async getAgents(userId) {
        return prisma.aIResumeAgent.findMany({
            where: { userId },
            orderBy: {
                createdAt: "desc"
            }
        });
    }

    async getAgentById(id) {
        return prisma.aIResumeAgent.findUnique({
            where: { id },
            include: {
                conversations: true
            }
        });
    }

    async updateAgent(id, payload) {
        return prisma.aIResumeAgent.update({
            where: { id },
            data: payload
        });
    }

    async deleteAgent(id) {
        return prisma.aIResumeAgent.delete({
            where: { id }
        });
    }

    async chat(agentId, message) {

        const agent = await prisma.aIResumeAgent.findUnique({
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