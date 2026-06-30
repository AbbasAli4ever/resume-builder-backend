const prisma = require('../../../prismaClient');
const openAIService = require("./openai.service");

class ResumeTargetingService {

    async targetResume(documentId, jobData) {

        const document =
            await prisma.document.findUnique({
                where: {
                    id: documentId
                }
            });

        const response =
            await openAIService.chat([
                {
                    role: "user",
                    content: `
Target resume for:

${jobData.jobTitle}

${jobData.jobDescription}

Resume:

${JSON.stringify(document.content)}
`
                }
            ]);

        return prisma.resumeTarget.create({
            data: {
                documentId,
                jobTitle: jobData.jobTitle,
                companyName: jobData.companyName,
                jobDescription: jobData.jobDescription,
                generatedData: JSON.parse(response)
            }
        });
    }
}

module.exports =
    new ResumeTargetingService();