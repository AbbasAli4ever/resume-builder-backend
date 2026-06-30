const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

class OpenAIService {

    async streamChat({
        systemPrompt = "",
        messages = [],
        onToken = () => { }
    }) {

        const stream = await client.chat.completions.create({
            model: process.env.OPENAI_MODEL || "gpt-5.5",
            temperature: 0.7,
            stream: true,
            messages: [
                {
                    role: "system",
                    content: systemPrompt,
                },
                ...messages,
            ],
        });

        let fullResponse = "";

        for await (const chunk of stream) {

            const token = chunk.choices?.[0]?.delta?.content;

            if (!token) continue;

            fullResponse += token;

            await onToken(token);

        }

        return fullResponse;

    }

}

module.exports = new OpenAIService();