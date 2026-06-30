const express = require("express");

const jwtChecker = require('../../../middleware/jwtChecker');
const creditsChecker = require('../../../middleware/creditsChecker');

const aiResumeAgentController = require("../controllers/aiResumeAgent.controller");
const aiResumeAnalysisController = require("../controllers/aiResumeAnalysis.controller");
const aiResumeOptimizationController = require("../controllers/aiResumeOptimization.controller");
const aiResumeChatController = require("../controllers/aiResumeChat.controller");
const aiResumeStreamController = require("../controllers/aiResumeStream.controller");
const upload = require("../middleware/upload.middleware");

const router = express.Router();

// AI Resume Agent
/**
 * @swagger
 * tags:
 *   - name: AI Resume Agent
 *     description: AI Resume Agent Management APIs
 */

// AI Resume Chat
/**
 * @swagger
 * tags:
 *   - name: AI Resume Chat
 *     description: AI Resume Chat APIs
 */

// Resume Generation
/**
 * @swagger
 * tags:
 *   - name: Resume Generation
 *     description: Resume Generation APIs
 */

// Resume Analysis
/**
 * @swagger
 * tags:
 *   - name: Resume Analysis
 *     description: Stream Resume Analysis APIs
 */


/**
 * @openapi
 * /api/ai-resume-agents:
 *   post:
 *     summary: Create a new AI Resume Agent
 *     tags:
 *       - AI Resume Agent
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 example: Resume Improvement Agent
 *               prompt:
 *                 type: string
 *                 example: You are a professional ATS resume optimization expert.
 *     responses:
 *       201:
 *         description: AI Resume Agent created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post("/", jwtChecker, aiResumeAgentController.createAgent);

/**
 * @openapi
 * /api/ai-resume-agents:
 *   get:
 *     summary: Get all AI Resume Agents for authenticated user
 *     tags:
 *       - AI Resume Agent
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of AI Resume Agents
 *       401:
 *         description: Unauthorized
 */
router.get("/", jwtChecker, aiResumeAgentController.getAgents);

/**
 * @openapi
 * /api/ai-resume-agents/{id}:
 *   get:
 *     summary: Get AI Resume Agent details
 *     tags:
 *       - AI Resume Agent
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI Resume Agent ID
 *     responses:
 *       200:
 *         description: AI Resume Agent details
 *       404:
 *         description: Agent not found
 */
router.get("/:id", jwtChecker, aiResumeAgentController.getAgentById);

/**
 * @openapi
 * /api/ai-resume-agents/{id}:
 *   put:
 *     summary: Update AI Resume Agent
 *     tags:
 *       - AI Resume Agent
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
 *               title:
 *                 type: string
 *               prompt:
 *                 type: string
 *               status:
 *                 type: string
 *                 example: ACTIVE
 *     responses:
 *       200:
 *         description: AI Resume Agent updated
 *       404:
 *         description: Agent not found
 */
router.put("/:id", jwtChecker, creditsChecker, aiResumeAgentController.updateAgent);

/**
 * @openapi
 * /api/ai-resume-agents/{id}:
 *   delete:
 *     summary: Delete AI Resume Agent
 *     tags:
 *       - AI Resume Agent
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
 *         description: AI Resume Agent deleted
 *       404:
 *         description: Agent not found
 */
router.delete("/:id", jwtChecker, aiResumeAgentController.deleteAgent);

/**
 * @openapi
 * /api/ai-resume-agents/{id}/chat:
 *   post:
 *     summary: Chat with AI Resume Agent
 *     tags:
 *       - AI Resume Chat
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Agent ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: Improve my resume for a Senior Software Engineer role.
 *     responses:
 *       200:
 *         description: AI response generated successfully
 *       400:
 *         description: Invalid request
 */
router.post("/:id/chat", jwtChecker, aiResumeChatController.chat);

/**
 * @openapi
 * /api/ai-resume-agents/analysis/{documentId}:
 *   post:
 *     summary: Analyze Resume using AI
 *     tags:
 *       - Resume Analysis
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume analyzed successfully
 *       404:
 *         description: Document not found
 */
router.post(
    "/analysis/:documentId",
    jwtChecker,
    aiResumeAnalysisController.analyzeResume
);

/**
 * @openapi
 * /api/ai-resume-agents/analysis/{documentId}:
 *   get:
 *     summary: Get latest Resume Analysis
 *     tags:
 *       - Resume Analysis
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume analysis retrieved
 *       404:
 *         description: Analysis not found
 */
router.get(
    "/analysis/:documentId",
    jwtChecker,
    aiResumeAnalysisController.getAnalysis
);

/**
 * @openapi
 * /api/ai-resume-agents/optimize/{documentId}:
 *   post:
 *     summary: Optimize Resume using AI
 *     tags:
 *       - Resume Optimization
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume optimized successfully
 *       404:
 *         description: Document not found
 */
router.post(
    "/optimize/:documentId",
    jwtChecker,
    aiResumeOptimizationController.optimizeResume
);


/*
|--------------------------------------------------------------------------
| Streaming APIs
|--------------------------------------------------------------------------
*/
/**
 * @openapi
 * /api/ai-resume-agents/{id}/chat/stream:
 *   post:
 *     summary: Stream chat with AI Resume Agent
 *     tags:
 *       - AI Resume Chat
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Agent ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: Improve my resume for a Senior Software Engineer role.
 *     responses:
 *       200:
 *         description: AI response generated successfully
 *       400:
 *         description: Invalid request
 *       404:
 *         description: Agent not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/:id/chat/stream",
    jwtChecker,
    aiResumeStreamController.streamChat
);

/**
 * @openapi
 * /api/ai-resume-agents/analysis/{documentId}/stream:
 *   post:
 *     summary: Stream Resume Analysis
 *     tags:
 *       - Resume Analysis
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume analyzed successfully
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/analysis/:documentId/stream",
    jwtChecker,
    aiResumeStreamController.streamAnalysis
);

/**
 * @openapi
 * /api/ai-resume-agents/optimize/{documentId}/stream:
 *   post:
 *     summary: Stream Resume Optimization
 *     tags:
 *       - Resume Optimization
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume optimized successfully
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/optimize/:documentId/stream",
    jwtChecker,
    aiResumeStreamController.streamOptimization
);

/**
 * @openapi
 * /api/ai-resume-agents/generate/stream:
 *   post:
 *     summary: Stream Resume Generation
 *     tags:
 *       - Resume Generation
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Resume generated successfully
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/generate/stream",
    jwtChecker,
    aiResumeStreamController.streamGeneration
);

/**
 * @openapi
 * /api/ai-resume-agents/generate/with-file/stream:
 *   post:
 *     summary: Stream Resume Generation with File
 *     tags:
 *       - Resume Generation
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               prompt:
 *                 type: string
 *                 example: Generate ATS optimized resume
 *               documentType:
 *                 type: string
 *                 enum:
 *                   - RESUME
 *                   - COVER_LETTER
 *               targetJobTitle:
 *                 type: string
 *               companyName:
 *                 type: string
 *               jobDescription:
 *                 type: string
 *               existingDocumentId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Resume generated successfully
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/generate/with-file/stream",
    jwtChecker,
    upload.single("file"),
    aiResumeStreamController.streamFileGeneration
);

/**
 * @openapi
 * /api/ai-resume-agents/target-resume/{documentId}/stream:
 *   post:
 *     summary: Stream Target Resume
 *     tags:
 *       - Resume Generation
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Resume Document ID
 *     responses:
 *       200:
 *         description: Resume generated successfully
 *       404:
 *         description: Document not found
 *       500:
 *         description: Internal server error
 *       503:
 *         description: Service unavailable
 */
router.post(
    "/target-resume/:documentId/stream",
    jwtChecker,
    aiResumeStreamController.streamTargetResume
);

module.exports = router;