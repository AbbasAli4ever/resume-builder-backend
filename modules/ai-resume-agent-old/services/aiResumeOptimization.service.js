const prisma = require('../../../prismaClient');
const openAIService = require("./openai.service");

class ResumeOptimizationService {

    async optimize(documentId) {

        const document =
            await prisma.document.findUnique({
                where: {
                    id: documentId
                }
            });

        const prompt = `
Optimize this resume for ATS.

${JSON.stringify(document.content)}
`;

        const optimized =
            await openAIService.chat([
                {
                    role: "user",
                    content: prompt
                }
            ]);

        return {
            optimized
        };
    }
}

module.exports =
    new ResumeOptimizationService();