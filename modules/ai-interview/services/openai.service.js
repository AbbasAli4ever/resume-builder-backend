const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

class OpenAIService {

    async json(messages, schemaName, schema) {

        const response = await client.chat.completions.create({
            model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
            messages,
            response_format: {
                type: "json_schema",
                json_schema: {
                    name: schemaName,
                    schema
                }
            }
        });

        return JSON.parse(
            response.choices[0].message.content
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Generate Interview Questions
    |--------------------------------------------------------------------------
    */

    async generateQuestions(resume, job, interview) {

        return this.json(
            [
                {
                    role: "system",
                    content: `
                    You are a Senior Technical Interviewer.

                    Generate interview questions.

                    Use:

                    - Resume
                    - Job Description
                    - Difficulty
                    - Interview Type

                    Return only JSON.
                    `
                },
                {
                    role: "user",
                    content: JSON.stringify({
                        resume,
                        job,
                        interview
                    })
                }
            ],

            "interview_questions",

            {
                type: "object",

                properties: {

                    questions: {

                        type: "array",

                        items: {

                            type: "object",

                            properties: {

                                question: {
                                    type: "string"
                                },

                                expectedAnswer: {
                                    type: "string"
                                }

                            },

                            required: [
                                "question",
                                "expectedAnswer"
                            ]
                        }
                    }
                },

                required: [
                    "questions"
                ]
            }
        );

    }

    /*
    |--------------------------------------------------------------------------
    | Evaluate Answer
    |--------------------------------------------------------------------------
    */

    async evaluateAnswer(question, answer) {

        return this.json(

            [
                {
                    role: "system",
                    content: "Evaluate interview answer."
                },

                {
                    role: "user",
                    content: JSON.stringify({
                        question,
                        answer
                    })
                }

            ],

            "answer_score",

            {

                type: "object",

                properties: {

                    score: {
                        type: "number"
                    },

                    feedback: {
                        type: "string"
                    },

                    strengths: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    },

                    weaknesses: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    }

                },

                required: [
                    "score",
                    "feedback"
                ]

            }

        );

    }

    /*
    |--------------------------------------------------------------------------
    | Final Interview Report
    |--------------------------------------------------------------------------
    */

    async generateReport(interview) {

        return this.json(

            [

                {
                    role: "system",
                    content: "Generate interview report."
                },

                {
                    role: "user",
                    content: JSON.stringify(interview)
                }

            ],

            "interview_report",

            {

                type: "object",

                properties: {

                    overallScore: {
                        type: "number"
                    },

                    communication: {
                        type: "number"
                    },

                    technical: {
                        type: "number"
                    },

                    confidence: {
                        type: "number"
                    },

                    grammar: {
                        type: "number"
                    },

                    recommendation: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    },

                    strengths: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    },

                    weaknesses: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    }

                },

                required: [
                    "overallScore"
                ]

            }

        );

    }

}

module.exports = new OpenAIService();