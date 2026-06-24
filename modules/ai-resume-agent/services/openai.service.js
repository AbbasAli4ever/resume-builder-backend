const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

class OpenAIService {

    async chat(messages) {

        const response =
            await client.chat.completions.create({
                model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
                messages,
                temperature: 0.7
            });

        return response.choices[0].message.content;
    }
}

module.exports = new OpenAIService();