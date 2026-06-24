const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

class OpenAIService {

    async chat(messages) {
        console.log(`[OpenAIService - chat] messages: ${JSON.stringify(messages, null, 4)}`);
        const response =
            await client.chat.completions.create({
                model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
                messages,
            });
        console.log(`[OpenAIService - chat] response: ${JSON.stringify(response, null, 4)}`);

        return response.choices[0].message.content;
    }
}

module.exports = new OpenAIService();