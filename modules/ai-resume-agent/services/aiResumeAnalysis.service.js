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

        const analysis = await openAIService.chat([
            {
                role: "user",
                content: prompt
            }
        ]);

        const scoresSection = analysis.content.find(
            item => item.title === "Scores"
        );

        const recommendationSection = analysis.content.find(
            item => item.type === "recommendation"
        );

        const text = scoresSection?.text || "";

        const ats =
            Number(text.match(/ATS Score:\s*(\d+)/)?.[1]);

        const grammar =
            Number(text.match(/Grammar Score:\s*(\d+)/)?.[1]);

        const keyword =
            Number(text.match(/Keyword Score:\s*(\d+)/)?.[1]);

        const impact =
            Number(text.match(/Impact Score:\s*(\d+)/)?.[1]);

        const metadata = await prisma.resumeAnalysis.create({
            data: {
                documentId,
                atsScore: ats,
                grammarScore: grammar,
                keywordScore: keyword,
                impactScore: impact,
                recommendations: recommendationSection?.items || []
            }
        });

        return metadata;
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