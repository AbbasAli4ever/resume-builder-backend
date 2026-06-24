const openAIService = require("./openai.service");

class ResumeGenerationService {

    async generate(data) {

        return openAIService.chat([
            {
                role: "user",
                content: `
Generate professional resume.

${JSON.stringify(data)}
`
            }
        ]);
    }
}

module.exports =
    new ResumeGenerationService();