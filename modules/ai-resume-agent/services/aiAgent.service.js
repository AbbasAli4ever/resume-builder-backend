const prisma = require('../../../prismaClient');

const openAIService = require("./openAI/openAI.service");
const SSE = require("../utils/aiAgent.sse");

class AIAgentService {

    async chat(req, res) {

        try {

            const userId = req.userId;

            const {
                prompt,
                conversationId,
                documentId
            } = req.body;

            console.log("BODY:", req.body);
            console.log("FILE:", req.file);
            console.log("HEADERS:", req.headers["content-type"]);

            if (!prompt) {
                throw new Error("Prompt is required.");
            }

            SSE.progress(res, "Preparing conversation...");

            //-------------------------------------------------------
            // Conversation
            //-------------------------------------------------------

            let conversation;

            if (conversationId) {

                conversation = await prisma.aiConversation.findFirst({
                    where: {
                        id: conversationId,
                        userId
                    },
                    include: {
                        messages: {
                            orderBy: {
                                createdAt: "asc"
                            }
                        }
                    }
                });

                if (!conversation) {
                    throw new Error("Conversation not found.");
                }

            } else {

                conversation = await prisma.aiConversation.create({
                    data: {
                        userId,
                        title: prompt.substring(0, 80),
                        documentId: documentId || null
                    },
                    include: {
                        messages: true
                    }
                });

            }

            SSE.conversation(res, conversation.id);

            //-------------------------------------------------------
            // Existing document
            //-------------------------------------------------------

            let documentContext = "";

            if (documentId) {

                SSE.progress(res, "Loading document...");

                const document = await prisma.document.findFirst({
                    where: {
                        id: documentId,
                        userId
                    }
                });

                if (!document) {
                    throw new Error("Document not found.");
                }

                if (document.sectionContent) {
                    documentContext = document.sectionContent;
                }

                if (document.content) {

                    if (typeof document.content === "string") {
                        documentContext += "\n" + document.content;
                    } else {
                        documentContext += "\n" + JSON.stringify(document.content);
                    }

                }

            }

            //-------------------------------------------------------
            // Uploaded file
            //-------------------------------------------------------

            if (req.file) {

                SSE.progress(res, "Reading uploaded document...");

                documentContext +=
                    "\n\nUploaded File: " +
                    req.file.originalname;

                // TODO:
                // Extract text from PDF/DOCX here if needed.

            }

            //-------------------------------------------------------
            // Save User Message
            //-------------------------------------------------------

            await prisma.aIMessage.create({
                data: {
                    conversationId: conversation.id,
                    role: "USER",
                    content: {
                        prompt
                    }
                }
            });

            //-------------------------------------------------------
            // Build Chat History
            //-------------------------------------------------------

            const history = [];

            const oldMessages =
                await prisma.aIMessage.findMany({
                    where: {
                        conversationId: conversation.id
                    },
                    orderBy: {
                        createdAt: "asc"
                    }
                });

            for (const item of oldMessages) {

                history.push({

                    role:
                        item.role === "USER"
                            ? "user"
                            : "assistant",

                    content:
                        typeof item.content === "string"
                            ? item.content
                            : JSON.stringify(item.content)

                });

            }

            history.push({
                role: "user",
                content:
                    documentContext
                        ? `${prompt}

Document:

${documentContext}`
                        : prompt
            });

            //-------------------------------------------------------
            // AI
            //-------------------------------------------------------

            SSE.progress(res, "Generating response...");

            const assistantResponse =
                await openAIService.streamChat({

                    systemPrompt: `
You are SwiftNine AI Resume Assistant.

If user hasn't provided enough information,
ask only for the missing fields.

You can:

- Improve Resume
- Create Resume
- ATS Optimization
- Cover Letter
- Resignation Letter
- Resume Review
- Resume Summary
- Skills Suggestions
- Experience Improvement
`,

                    messages: history,

                    onToken: async (token) => {

                        SSE.token(res, token);

                    }

                });

            //-------------------------------------------------------
            // Save Assistant Message
            //-------------------------------------------------------

            await prisma.aIMessage.create({

                data: {

                    conversationId: conversation.id,

                    role: "ASSISTANT",

                    content: {
                        response: assistantResponse
                    }

                }

            });

            //-------------------------------------------------------
            // Finish
            //-------------------------------------------------------

            SSE.done(res, {

                conversationId: conversation.id

            });

        } catch (error) {

            console.error(error);

            SSE.error(res, error);

        }

    }

}

module.exports = new AIAgentService();