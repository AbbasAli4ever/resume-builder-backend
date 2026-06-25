const prisma = require('../../../prismaClient');
const openAIService = require("./openai.service");

class ResumeAnalysisService {

    async analyze(documentId) {

        const document = await prisma.document.findUnique({
            where: { id: documentId }
        });

        if (!document) {
            throw new Error(`Document '${documentId}' not found.`);
        }

        const prompt = `
            Analyze this resume.

            ${JSON.stringify(document.content)}

            Return JSON:
            {
                atsScore,
                grammarScore,
                keywordScore,
                impactScore,
                recommendations
            }
        `;

        const result =
            await openAIService.chat([
                {
                    role: "user",
                    content: prompt
                }
            ]);

        const analysis = JSON.parse(result);

        return prisma.resumeAnalysis.create({
            data: {
                documentId,
                ...analysis
            }
        });
    }

    async getAnalysis(documentId) {

        return prisma.resumeAnalysis.findFirst({
            where: {
                documentId
            },
            orderBy: {
                createdAt: "desc"
            }
        });
    }
}

module.exports = new ResumeAnalysisService();