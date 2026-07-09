const prisma = require('../../../prismaClient');

const openAIService = require("./openAI/openAI.service");
const SSE = require("../utils/aiAgent.sse");
const documentParser = require("../utils/documentParser");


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

                conversation = await prisma.aIConversation.findFirst({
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

                conversation = await prisma.aIConversation.create({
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

                    // if (typeof document.content === "string") {
                    //     documentContext += "\n" + document.content;
                    // } else {
                    //     documentContext += "\n" + JSON.stringify(document.content);
                    // }

                    if (typeof document.content === "string") {

                        documentContext += document.content;

                    }
                    else if (document.content?.text) {

                        documentContext += document.content.text;

                    }

                }

            }

            //-------------------------------------------------------
            // Uploaded file
            //-------------------------------------------------------

            // if (req.file) {
            //     SSE.progress(res, "Reading uploaded document...");
            //     const extractedText = await documentParser.extract(req.file);
            //     documentContext += extractedText;
            // }
            
            if (req.file) {

                SSE.progress(res, "Reading uploaded document...");

                const extracted =
                    await documentParser.extract(req.file);

                documentContext = extracted;

                if (documentId) {

                    await prisma.document.update({

                        where: {
                            id: documentId
                        },

                        data: {

                            content: {
                                text: extracted
                            }

                        }

                    });

                }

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

            console.log("=============== DOCUMENT ===============");
            console.log({
                documentContext,
                length: documentContext.length
            });
            console.log("=============== DOCUMENT ===============");

            const assistantResponse =
                await openAIService.streamChat({

                    systemPrompt: `
                        You are SwiftNine AI Resume Assistant.

                        The user may provide:

                        - A stored document from the database
                        - A newly uploaded resume
                        - Previous chat history

                        The resume content is already included in the conversation.
                        Never ask the user to paste the resume again if a document is present.

                        Always analyze the provided resume before answering.

                        Return TWO outputs.

                        --------------------------------
                        OUTPUT 1
                        --------------------------------

                        A professional Markdown response suitable for rendering inside a chat window.

                        --------------------------------
                        OUTPUT 2
                        --------------------------------

                        After the markdown response, return ONE valid JSON object.

                        The JSON MUST NOT contain markdown.

                        The JSON should describe the same response in structured form.

                        Required format:

                        {
                        "type":"resume_analysis",
                        "title":"",
                        "summary":"",
                        "ats":{
                            "score":0,
                            "grammar":0,
                            "impact":0,
                            "keywords":0
                        },
                        "sections":[
                            {
                                "name":"",
                                "original":"",
                                "improved":""
                            }
                        ],
                        "keywords":{
                            "existing":[],
                            "missing":[],
                            "recommended":[]
                        },
                        "suggestions":[],
                        "resume":{
                            "contact":{
                                "fullName":"",
                                "email":"",
                                "phone":"",
                                "linkedIn":"",
                                "personalWebsite":"",
                                "country":"",
                                "state":""
                            },
                            "summaries":[
                                {
                                    "label":"",
                                    "content":""
                                }
                            ],
                            "experiences":[
                                {
                                    "title":"",
                                    "company":"",
                                    "location":"",
                                    "startDate":"",
                                    "endDate":"",
                                    "description":"",
                                    "companyDesc":""
                                }
                            ],
                            "educations":[
                                {
                                    "degree":"",
                                    "school":"",
                                    "location":"",
                                    "year":"",
                                    "minor":"",
                                    "gpa":"",
                                    "additionalInfo":""
                                }
                            ],
                            "skillSets":[
                                {
                                    "category":"",
                                    "content":""
                                }
                            ],
                            "projects":[
                                {
                                    "title":"",
                                    "organization":"",
                                    "startDate":"",
                                    "endDate":"",
                                    "url":"",
                                    "description":""
                                }
                            ],
                            "certifications":[
                                {
                                    "name":"",
                                    "issuer":"",
                                    "year":"",
                                    "relevance":""
                                }
                            ],
                            "coursework":[
                                {
                                    "name":"",
                                    "institution":"",
                                    "year":"",
                                    "skill":"",
                                    "application":""
                                }
                            ],
                            "involvement":[
                                {
                                    "role":"",
                                    "organization":"",
                                    "startDate":"",
                                    "endDate":"",
                                    "college":"",
                                    "description":""
                                }
                            ]
                        }
                        }

                        Rules:

                        - Return valid JSON only.
                        - Never wrap JSON inside markdown.
                        - Never explain the JSON.
                        - Markdown comes first.
                        - JSON comes last.
                        - If some values are unavailable use null or [].
                        - If resume content exists, never ask the user to upload it again.

                        --------------------------------
                        RESUME OBJECT RULES (the "resume" key)
                        --------------------------------

                        The "resume" object holds the corrected/improved resume in structured form,
                        using these exact keys: contact, summaries, experiences, educations,
                        skillSets, projects, certifications, coursework, involvement.

                        - Use the EXACT field names shown in the format above. Do not rename, do not
                          re-nest, do not add extra fields.
                        - Never include any "id" or "_id" field anywhere inside "resume".
                        - All scalar values are STRINGS. For unknown values use "" (empty string),
                          NOT null and NOT a number. This applies to "year" and "gpa" too.
                        - Dates must be "YYYY-MM" strings only (e.g. "2023-10"). No day, no free text.
                        - For an ongoing / present role, set "endDate" to "" (empty string).
                        - Bullet fields ("description", "additionalInfo", "relevance",
                          "application") must be ONE string with each bullet on its own line,
                          prefixed with "• " and separated by \n.
                          Example: "• Built X\n• Reduced Y by 30%".
                        - "skillSets[].content" is a SINGLE comma-separated string per category
                          (NOT an array). Use one skillSet object per category
                          (e.g. Languages, Frameworks, Tools).
                        - Every section array is optional: OMIT a whole key entirely if there is
                          nothing for it.
                        - If the user provided an EXISTING document to edit, include ONLY the
                          sections you actually changed and omit the rest, so the user's current
                          data is preserved. For a newly uploaded resume, return ALL sections you
                          could extract.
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

            SSE.response(res, assistantResponse);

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