const express = require("express");

const jwtChecker = require("../../../middleware/jwtChecker");
const creditsChecker = require("../../../middleware/creditsChecker");
const upload = require("../../ai-resume-agent/middleware/upload.middleware");

// Wrap multer so file-type / size errors surface as a 400 through the
// global error handler (which reads err.statusCode) instead of a 500.
const uploadResumeFile = (req, res, next) => {
    upload.single("file")(req, res, (err) => {
        if (err) {
            err.statusCode = 400;
            return next(err);
        }
        next();
    });
};

const aiInterviewController = require("../controllers/aiInterview.controller");
const aiInterviewResumeController = require("../controllers/aiInterviewResume.controller");
const aiInterviewJobController = require("../controllers/aiInterviewJob.controller");
const aiInterviewQuestionController = require("../controllers/aiInterviewQuestion.controller");
const aiInterviewAnswerController = require("../controllers/aiInterviewAnswer.controller");
const aiInterviewResultController = require("../controllers/aiInterviewResult.controller");

const router = express.Router();



/**
 * @swagger
 * tags:
 *   - name: AI Interviews
 *     description: AI Interview Session Management APIs
 */

/**
 * @openapi
 * /api/ai-interviews:
 *   post:
 *     summary: Create a new AI Interview
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 example: Senior Backend Engineer Interview
 *               difficulty:
 *                 type: string
 *                 enum:
 *                   - EASY
 *                   - MEDIUM
 *                   - HARD
 *               interviewType:
 *                 type: string
 *                 enum:
 *                   - HR
 *                   - TECHNICAL
 *                   - BEHAVIORAL
 *                   - MIXED
 *               duration:
 *                 type: integer
 *                 example: 30
 *               totalQuestions:
 *                 type: integer
 *                 example: 10
 *     responses:
 *       201:
 *         description: AI Interview created successfully
 *       401:
 *         description: Unauthorized
 */
router.post(
    "/",
    jwtChecker,
    // creditsChecker,
    aiInterviewController.createInterview
);

/**
 * @openapi
 * /api/ai-interviews:
 *   get:
 *     summary: Get all AI Interviews
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Interview list returned successfully
 *       401:
 *         description: Unauthorized
 */
router.get(
    "/",
    jwtChecker,
    aiInterviewController.getInterviews
);

/**
 * @openapi
 * /api/ai-interviews/{id}:
 *   get:
 *     summary: Get AI Interview Details
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Interview fetched successfully
 *       404:
 *         description: Interview not found
 */
router.get(
    "/:id",
    jwtChecker,
    aiInterviewController.getInterviewById
);

/**
 * @openapi
 * /api/ai-interviews/{aiInterviewId}/ai-questions:
 *   post:
 *     summary: Generate AI Questions
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: aiInterviewId
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: AI Questions generated successfully
 *       404:
 *         description: Interview not found
 *       401:
 *         description: Unauthorized
 *       503:
 *         description: Service unavailable
 *       500:
 *         description: Internal server error
*/
router.post(
    "/:aiInterviewId/ai-questions",
    jwtChecker,
    aiInterviewController.GENERATE_AI_QUESTIONS
);

/**
 * @openapi
 * /api/ai-interviews/{answerId}/openai:
 *   post:
 *     summary: Evaluate AI Answer
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: answerId
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: AI Answer evaluated successfully
 *       404:
 *         description: Interview not found
 *       401:
 *         description: Unauthorized
 *       503:
 *         description: Service unavailable
 *       500:
 *         description: Internal server error
*/
router.post(
    "/:answerId/openai",
    jwtChecker,
    aiInterviewController.EVALUATE_ANSWER
);

/**
 * @openapi
 * /api/ai-interviews/{aiInterviewId}/openai:
 *   post:
 *     summary: Generate AI Result
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: aiInterviewId
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: AI Result generated successfully
 *       404:
 *         description: Interview not found
 *       401:
 *         description: Unauthorized
 *       503:
 *         description: Service unavailable
 *       500:
 *         description: Internal server error
*/
router.post(
    "/:aiInterviewId/result/openai",
    jwtChecker,
    aiInterviewController.GENERATE_AI_RESULT
);

/**
 * @openapi
 * /api/ai-interviews/{id}:
 *   put:
 *     summary: Update AI Interview
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               difficulty:
 *                 type: string
 *                 enum:
 *                   - EASY
 *                   - MEDIUM
 *                   - HARD
 *               interviewType:
 *                 type: string
 *                 enum:
 *                   - HR
 *                   - TECHNICAL
 *                   - BEHAVIORAL
 *                   - MIXED
 *               duration:
 *                 type: integer
 *               totalQuestions:
 *                 type: integer
 *               status:
 *                 type: string
 *                 enum:
 *                   - DRAFT
 *                   - RESUME_SELECTED
 *                   - JOB_SELECTED
 *                   - READY
 *                   - STARTED
 *                   - PAUSED
 *                   - COMPLETED
 *                   - CANCELLED
 *     responses:
 *       200:
 *         description: Interview updated successfully
 *       404:
 *         description: Interview not found
 */
router.put(
    "/:id",
    jwtChecker,
    // creditsChecker,
    aiInterviewController.updateInterview
);

/**
 * @openapi
 * /api/ai-interviews/{id}:
 *   delete:
 *     summary: Delete AI Interview
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Interview deleted successfully
 *       404:
 *         description: Interview not found
 */
router.delete(
    "/:id",
    jwtChecker,
    aiInterviewController.deleteInterview
);

/**
 * @openapi
 * /api/ai-interviews/{id}/start:
 *   post:
 *     summary: Start the interview (set status STARTED and record startedAt)
 *     description: >
 *       Marks the interview as STARTED and records the startedAt timestamp the
 *       first time it is called. Re-calling does not overwrite the original
 *       start time.
 *     tags:
 *       - AI Interviews
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: AI Interview started successfully
 *       404:
 *         description: Interview not found
 */
router.post(
    "/:id/start",
    jwtChecker,
    aiInterviewController.START_INTERVIEW
);


// +++++++++++++++++++++++++++++++++++++++++

/**
 * @swagger
 * tags:
 *   - name: AI Interview Resume
 *     description: Resume selection for AI Interview
 */

/**
 * @openapi
 * /api/ai-interviews/{id}/resume:
 *   put:
 *     summary: Assign a resume to an AI Interview
 *     tags:
 *       - AI Interview Resume
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - documentId
 *             properties:
 *               documentId:
 *                 type: string
 *                 example: 7d7d75fc-0e4c-41cb-b2f6-4c7b6b2d4b41
 *     responses:
 *       200:
 *         description: Resume assigned successfully
 */
/**
 * @openapi
 * /api/ai-interviews/{id}/resume/upload:
 *   post:
 *     summary: Upload a resume file and assign it to the interview
 *     description: >
 *       Accepts a PDF or DOCX file (max 10MB), parses it into text, creates a new
 *       RESUME Document owned by the user, links it to the interview, and sets the
 *       interview status to RESUME_SELECTED.
 *     tags:
 *       - AI Interview Resume
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Resume file (PDF or DOCX, max 10MB)
 *     responses:
 *       200:
 *         description: Resume uploaded and assigned successfully
 *       400:
 *         description: Missing/invalid file (wrong type, too large, or unreadable)
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Interview not found
 */
router.post(
    "/:id/resume/upload",
    jwtChecker,
    uploadResumeFile,
    aiInterviewResumeController.uploadResume
);

router.put(
    "/:id/resume",
    jwtChecker,
    aiInterviewResumeController.assignResume
);

/**
 * @openapi
 * /api/ai-interviews/{id}/resume:
 *   get:
 *     summary: Get selected resume
 *     tags:
 *       - AI Interview Resume
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Selected resume
 */
router.get(
    "/:id/resume",
    jwtChecker,
    aiInterviewResumeController.getResume
);

/**
 * @openapi
 * /api/ai-interviews/{id}/resume:
 *   delete:
 *     summary: Remove selected resume
 *     tags:
 *       - AI Interview Resume
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Resume removed successfully
 */
router.delete(
    "/:id/resume",
    jwtChecker,
    aiInterviewResumeController.removeResume
);


// ++++++++++++++++++++++++++++++++++++++++
// ++++++++++++++++++++++++++++++++++++++++
/**
 * @swagger
 * tags:
 *   - name: AI Interview Job
 *     description: AI Interview Job Description Management APIs
 */

/**
 * @openapi
 * /api/ai-interviews/{id}/job:
 *   post:
 *     summary: Create a Job Description for an Interview
 *     tags:
 *       - AI Interview Job
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: AI Interview ID
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - jobTitle
 *               - jobDescription
 *             properties:
 *               companyName:
 *                 type: string
 *                 example: Google
 *               jobTitle:
 *                 type: string
 *                 example: Senior Software Engineer
 *               location:
 *                 type: string
 *                 example: Remote
 *               employmentType:
 *                 type: string
 *                 example: Full Time
 *               jobDescription:
 *                 type: string
 *                 example: Looking for an experienced Backend Engineer with Node.js, AWS, PostgreSQL and Microservices experience.
 *     responses:
 *       201:
 *         description: Job description created successfully.
 *       400:
 *         description: Validation error.
 *       401:
 *         description: Unauthorized.
 *       404:
 *         description: Interview not found.
 */
router.post(
    "/:id/job",
    jwtChecker,
    aiInterviewJobController.createJob
);

/**
 * @openapi
 * /api/ai-interviews/{id}/job:
 *   get:
 *     summary: Get Interview Job Description
 *     tags:
 *       - AI Interview Job
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: AI Interview ID
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Job description fetched successfully.
 *       401:
 *         description: Unauthorized.
 *       404:
 *         description: Job description not found.
 */
router.get(
    "/:id/job",
    jwtChecker,
    aiInterviewJobController.getJob
);

/**
 * @openapi
 * /api/ai-interviews/{id}/job:
 *   put:
 *     summary: Update Interview Job Description
 *     tags:
 *       - AI Interview Job
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: AI Interview ID
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               companyName:
 *                 type: string
 *                 example: Google
 *               jobTitle:
 *                 type: string
 *                 example: Senior Software Engineer
 *               location:
 *                 type: string
 *                 example: Remote
 *               employmentType:
 *                 type: string
 *                 example: Full Time
 *               jobDescription:
 *                 type: string
 *                 example: Updated job description...
 *     responses:
 *       200:
 *         description: Job description updated successfully.
 *       400:
 *         description: Validation error.
 *       401:
 *         description: Unauthorized.
 *       404:
 *         description: Job description not found.
 */
router.put(
    "/:id/job",
    jwtChecker,
    aiInterviewJobController.updateJob
);

/**
 * @openapi
 * /api/ai-interviews/{id}/job:
 *   delete:
 *     summary: Delete Interview Job Description
 *     tags:
 *       - AI Interview Job
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: AI Interview ID
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Job description deleted successfully.
 *       401:
 *         description: Unauthorized.
 *       404:
 *         description: Job description not found.
 */
router.delete(
    "/:id/job",
    jwtChecker,
    aiInterviewJobController.deleteJob
);


// ++++++++++++++++++++++++++++++++++++++
/**
 * @swagger
 * tags:
 *   - name: AI Interview Questions
 *     description: AI Interview Question Management APIs
 */

/**
 * @openapi
 * /api/ai-interviews/{id}/questions:
 *   post:
 *     summary: Create Interview Question
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - question
 *             properties:
 *               question:
 *                 type: string
 *                 example: Explain Event Loop in Node.js.
 *               expectedAnswer:
 *                 type: object
 *               order:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Question created successfully
 */
router.post(
    "/:id/questions",
    jwtChecker,
    aiInterviewQuestionController.createQuestion
);

/**
 * @openapi
 * /api/ai-interviews/{id}/questions:
 *   get:
 *     summary: Get Interview Questions
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview questions fetched successfully
 */
router.get(
    "/:id/questions",
    jwtChecker,
    aiInterviewQuestionController.getQuestions
);

/**
 * @openapi
 * /api/ai-interviews/questions/{questionId}:
 *   get:
 *     summary: Get Interview Question
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: questionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview question fetched successfully
 */
router.get(
    "/questions/:questionId",
    jwtChecker,
    aiInterviewQuestionController.getQuestionById
);

/**
 * @openapi
 * /api/ai-interviews/questions/{questionId}:
 *   put:
 *     summary: Update Interview Question
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: questionId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               question:
 *                 type: string
 *               expectedAnswer:
 *                 type: object
 *               order:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Question updated successfully
 */
router.put(
    "/questions/:questionId",
    jwtChecker,
    aiInterviewQuestionController.updateQuestion
);

/**
 * @openapi
 * /api/ai-interviews/questions/{questionId}:
 *   delete:
 *     summary: Delete Interview Question
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: questionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Question deleted successfully
 */
router.delete(
    "/questions/:questionId",
    jwtChecker,
    aiInterviewQuestionController.deleteQuestion
);

/**
 * @openapi
 * /api/ai-interviews/{id}/questions/reorder:
 *   patch:
 *     summary: Reorder Interview Questions
 *     tags:
 *       - AI Interview Questions
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - questions
 *             properties:
 *               questions:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     order:
 *                       type: integer
 *     responses:
 *       200:
 *         description: Questions reordered successfully
 */
router.patch(
    "/:id/questions/reorder",
    jwtChecker,
    aiInterviewQuestionController.reorderQuestions
);



// ++++++++++++++++++++++++++++++++++++++
/**
 * @swagger
 * tags:
 *   - name: AI Interview Answers
 *     description: AI Interview Answer Management APIs
 */

/**
 * @openapi
 * /api/ai-interviews/{id}/answers:
 *   post:
 *     summary: Create an Interview Answer
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - questionId
 *             properties:
 *               questionId:
 *                 type: string
 *                 example: 7090fda8-4728-44ef-b94b-f7b4f514ef74
 *               answer:
 *                 type: object
 *                 example:
 *                   text: Node.js Event Loop is...
 *               duration:
 *                 type: integer
 *                 example: 120
 *               score:
 *                 type: number
 *                 example: 8.5
 *     responses:
 *       201:
 *         description: Answer created successfully
 */
router.post(
    "/:id/answers",
    jwtChecker,
    aiInterviewAnswerController.createAnswer
);

/**
 * @openapi
 * /api/ai-interviews/{id}/answers:
 *   get:
 *     summary: Get Interview Answers
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Interview answers fetched successfully
 */
router.get(
    "/:id/answers",
    jwtChecker,
    aiInterviewAnswerController.getAnswers
);

/**
 * @openapi
 * /api/ai-interviews/answers/{answerId}:
 *   get:
 *     summary: Get Interview Answer
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: answerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview answer fetched successfully
 */
router.get(
    "/answers/:answerId",
    jwtChecker,
    aiInterviewAnswerController.getAnswerById
);

/**
 * @openapi
 * /api/ai-interviews/answers/{answerId}:
 *   put:
 *     summary: Update Interview Answer
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: answerId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               answer:
 *                 type: object
 *               duration:
 *                 type: integer
 *               score:
 *                 type: number
 *     responses:
 *       200:
 *         description: Interview answer updated successfully
 */
router.put(
    "/answers/:answerId",
    jwtChecker,
    aiInterviewAnswerController.updateAnswer
);

/**
 * @openapi
 * /api/ai-interviews/answers/{answerId}:
 *   delete:
 *     summary: Delete Interview Answer
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: answerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview answer deleted successfully
 */
router.delete(
    "/answers/:answerId",
    jwtChecker,
    aiInterviewAnswerController.deleteAnswer
);

/**
 * @openapi
 * /api/ai-interviews/{id}/progress:
 *   get:
 *     summary: Get Interview Progress
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Interview progress fetched successfully
 */
router.get(
    "/:id/progress",
    jwtChecker,
    aiInterviewAnswerController.getInterviewProgress
);

/**
 * @openapi
 * /api/ai-interviews/{id}/next-question:
 *   get:
 *     summary: Get the next unanswered question for the interview
 *     description: >
 *       Returns the lowest-order question that has no answer yet, so a client
 *       (e.g. the voice agent) knows what to ask next. When every question is
 *       answered, `nextQuestion` is null and `completed` is true.
 *     tags:
 *       - AI Interview Answers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Next question fetched successfully
 *       404:
 *         description: Interview not found
 */
router.get(
    "/:id/next-question",
    jwtChecker,
    aiInterviewAnswerController.getNextQuestion
);

// ++++++++++++++++++++++++++++++++++++++++
/**
 * @swagger
 * tags:
 *   - name: AI Interview Results
 *     description: AI Interview Result & Summary APIs
 */

/**
 * @openapi
 * /api/ai-interviews/{id}/result:
 *   post:
 *     summary: Create Interview Result
 *     tags:
 *       - AI Interview Results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               overallScore:
 *                 type: number
 *                 example: 87
 *               communication:
 *                 type: number
 *                 example: 85
 *               technical:
 *                 type: number
 *                 example: 91
 *               confidence:
 *                 type: number
 *                 example: 80
 *               grammar:
 *                 type: number
 *                 example: 89
 *               tone:
 *                 type: number
 *                 example: 82
 *               recommendation:
 *                 type: array
 *                 items:
 *                   type: string
 *               strengths:
 *                 type: array
 *                 items:
 *                   type: string
 *               weaknesses:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Interview result created successfully
 */
router.post(
    "/:id/result",
    jwtChecker,
    aiInterviewResultController.createResult
);

/**
 * @openapi
 * /api/ai-interviews/{id}/result:
 *   get:
 *     summary: Get Interview Result
 *     tags:
 *       - AI Interview Results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview result fetched successfully
 */
router.get(
    "/:id/result",
    jwtChecker,
    aiInterviewResultController.getResult
);

/**
 * @openapi
 * /api/ai-interviews/{id}/result:
 *   put:
 *     summary: Update Interview Result
 *     tags:
 *       - AI Interview Results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               overallScore:
 *                 type: number
 *               communication:
 *                 type: number
 *               technical:
 *                 type: number
 *               confidence:
 *                 type: number
 *               grammar:
 *                 type: number
 *               tone:
 *                 type: number
 *               recommendation:
 *                 type: array
 *                 items:
 *                   type: string
 *               strengths:
 *                 type: array
 *                 items:
 *                   type: string
 *               weaknesses:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Interview result updated successfully
 */
router.put(
    "/:id/result",
    jwtChecker,
    aiInterviewResultController.updateResult
);

/**
 * @openapi
 * /api/ai-interviews/{id}/result:
 *   delete:
 *     summary: Delete Interview Result
 *     tags:
 *       - AI Interview Results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interview result deleted successfully
 */
router.delete(
    "/:id/result",
    jwtChecker,
    aiInterviewResultController.deleteResult
);

/**
 * @openapi
 * /api/ai-interviews/{id}/summary:
 *   get:
 *     summary: Get Interview Summary
 *     description: Returns the completed interview summary including interview details, resume, job, questions, answers and final AI evaluation.
 *     tags:
 *       - AI Interview Results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Interview ID
 *     responses:
 *       200:
 *         description: Interview summary fetched successfully
 */
router.get(
    "/:id/summary",
    jwtChecker,
    aiInterviewResultController.getInterviewSummary
);


module.exports = router;