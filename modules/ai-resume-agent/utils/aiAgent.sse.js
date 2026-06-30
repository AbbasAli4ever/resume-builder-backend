/**
 * utils/aiAgent.sse.js
 */

class SSE {

    init(res) {

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");

        if (res.flushHeaders) {
            res.flushHeaders();
        }

        return res;

    }

    send(res, event, data) {

        res.write(
            `event: ${event}\n` +
            `data: ${JSON.stringify(data)}\n\n`
        );

    }

    token(res, token) {

        this.send(res, "token", token);

    }

    conversation(res, conversationId) {

        this.send(res, "conversation", {
            conversationId
        });

    }

    progress(res, message) {

        this.send(res, "progress", {
            message
        });

    }

    response(res, content) {

        this.send(res, "response", {
            content
        });

    }

    done(res, data = {}) {

        this.send(res, "done", {
            success: true,
            ...data
        });

        res.end();

    }

    error(res, error) {

        this.send(res, "error", {
            success: false,
            message:
                error?.message ||
                "Something went wrong."
        });

        res.end();

    }

}

module.exports = new SSE();