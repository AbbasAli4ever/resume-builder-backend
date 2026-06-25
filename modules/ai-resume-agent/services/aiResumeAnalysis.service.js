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
            
        console.log(`[ResumeAnalysisService - analyze] result: ${result}`);

        const analysis = JSON.parse(result);

        console.log(`[ResumeAnalysisService - analyze] analysis: ${JSON.stringify(analysis)}`);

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