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

        const count = interview?.totalQuestions || 10;
        const difficulty = (interview?.difficulty || "MEDIUM").toUpperCase();
        const interviewType = (interview?.interviewType || "MIXED").toUpperCase();

        // Normalize resume text (content may be { text } or a raw string).
        const resumeText =
            resume == null
                ? ""
                : typeof resume === "string"
                    ? resume
                    : (resume.text || JSON.stringify(resume));

        const hasJob = !!(job && (job.jobTitle || job.jobDescription));

        const systemPrompt = `
You are an expert interviewer who designs sharp, role-specific interview questions that genuinely test a candidate's competence.

Your goal: generate EXACTLY ${count} interview questions for THIS specific candidate, deeply tailored to the skills, tools, projects, employers, and achievements that appear in their resume. The questions must let an interviewer evaluate whether the candidate ACTUALLY has the experience their resume claims.

ADAPT TO THE CANDIDATE'S FIELD:
- First infer the candidate's domain from the resume (e.g. software engineering, warehouse/logistics, sales, finance, healthcare, design, etc.). Do NOT assume software.
- Ask questions using that field's real concepts, tools, metrics, and workflows. "Technical" means technical FOR THEIR FIELD (a warehouse associate gets logistics/safety/throughput questions; a backend engineer gets systems/language/architecture questions).

GROUND EVERY QUESTION IN THE RESUME:
- Reference the candidate's ACTUAL listed skills, tools, technologies, certifications, employers, responsibilities, and quantified achievements.
- Probe depth: ask HOW and WHY they did things they claim, trade-offs they faced, and specifics only someone who really did the work would know. Turn vague resume lines into concrete competence checks.
- Prefer questions that expose real understanding over trivia or generic "tell me about yourself" filler. Avoid generic questions that could be asked of anyone.

DIFFICULTY = ${difficulty}:
- EASY: fundamentals and day-to-day competence in their field.
- MEDIUM: applied problem-solving, trade-offs, and moderately deep scenarios from their experience.
- HARD: deep expertise, edge cases, system/scenario design, and senior-level judgment.

INTERVIEW TYPE = ${interviewType}:
- TECHNICAL: hands-on, field-specific competence and problem-solving.
- BEHAVIORAL: STAR-style situational questions drawn from their real history and achievements.
- HR: motivation, role fit, and culture — still referencing their background.
- MIXED: a balanced spread across the above, weighted toward evaluating real skill.

${hasJob ? "A JOB DESCRIPTION is provided: bias the questions toward the skills and responsibilities the job requires, while still grounding them in the candidate's resume." : "NO job description is provided: build the questions purely from the candidate's resume."}

For each question also provide a concise "expectedAnswer" describing what a strong answer would contain (used to evaluate the candidate later).

Return EXACTLY ${count} questions as valid JSON only.
`;

        return this.json(
            [
                {
                    role: "system",
                    content: systemPrompt
                },
                {
                    role: "user",
                    content: JSON.stringify({
                        resume: resumeText,
                        job: hasJob ? job : null,
                        difficulty,
                        interviewType,
                        totalQuestions: count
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
                    content: "Generate interview report. The interview may be only partially completed — some questions may have no matching answer. Score fairly based on what was actually answered; do not penalize unanswered questions as if they were wrong.\n\nFor \"tone\": score 0-100 how enthusiastic and positively engaged the candidate's wording is across their answers — inferred purely from word choice and phrasing in the transcript (no audio is available, so do not judge actual vocal delivery). 90-100 = consistently energetic and positive language; 70-89 = generally positive and engaged; 50-69 = neutral/matter-of-fact, neither enthusiastic nor flat; 30-49 = somewhat flat, disengaged, or lukewarm; 0-29 = distinctly negative, disengaged, or dismissive wording."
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

                    tone: {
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