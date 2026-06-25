const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

class AIResumeStreamService {

    init(res) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");

        if (res.flushHeaders) {
            res.flushHeaders();
        }
    }

    send(res, event, data) {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    }

    close(res) {
        this.send(res, "done", {});
        res.end();
    }

    async streamChat(req, res) {

        this.init(res);

        const { message } = req.body;

        this.send(res, "started", {
            status: "started"
        });

        const stream = await client.chat.completions.create({
            model: process.env.OPENAI_MODEL || "gpt-5.5",
            stream: true,
            messages: [
                {
                    role: "user",
                    content: message
                }
            ]
        });

        let fullText = "";

        for await (const chunk of stream) {

            const token =
                chunk.choices?.[0]?.delta?.content || "";

            if (!token) continue;

            fullText += token;

            this.send(res, "token", {
                token
            });
        }

        this.send(res, "completed", {
            content: fullText
        });

        this.close(res);
    }

    async streamAnalysis(req, res) {

        this.init(res);

        this.send(res, "progress", {
            progress: 10,
            message: "Reading resume..."
        });

        this.send(res, "progress", {
            progress: 40,
            message: "Extracting skills..."
        });

        this.send(res, "progress", {
            progress: 70,
            message: "Calculating ATS score..."
        });

        this.send(res, "progress", {
            progress: 100,
            message: "Completed."
        });

        this.close(res);
    }

    async streamOptimization(req, res) {

        this.init(res);

        this.send(res, "progress", {
            progress: 20
        });

        this.send(res, "progress", {
            progress: 50
        });

        this.send(res, "progress", {
            progress: 80
        });

        this.send(res, "completed", {
            status: "optimized"
        });

        this.close(res);
    }

    async streamGeneration(req, res) {

        this.init(res);

        this.send(res, "section", {
            section: "Summary"
        });

        this.send(res, "section", {
            section: "Experience"
        });

        this.send(res, "section", {
            section: "Projects"
        });

        this.send(res, "section", {
            section: "Skills"
        });

        this.send(res, "completed", {});

        this.close(res);
    }

    async streamTargetResume(req, res) {

        this.init(res);

        this.send(res, "progress", {
            progress: 15,
            step: "Reading Job Description"
        });

        this.send(res, "progress", {
            progress: 45,
            step: "Finding Keywords"
        });

        this.send(res, "progress", {
            progress: 75,
            step: "Matching Resume"
        });

        this.send(res, "progress", {
            progress: 100,
            step: "Completed"
        });

        this.close(res);
    }
}

module.exports = new AIResumeStreamService();