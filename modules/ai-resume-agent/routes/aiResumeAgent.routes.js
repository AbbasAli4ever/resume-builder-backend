const express = require("express");

const aiResumeAgentController = require("../controllers/aiResumeAgent.controller");
const aiResumeAnalysisController = require("../controllers/aiResumeAnalysis.controller");
const aiResumeOptimizationController = require("../controllers/aiResumeOptimization.controller");
const aiResumeChatController = require("../controllers/aiResumeChat.controller");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: AI Resume Agent
 *   description: AI Resume Agent Management APIs
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateAgentRequest:
 *       type: object
 *       required:
 *         - title
 *       properties:
 *         title:
 *           type: string
 *           example: Senior Software Engineer Resume Agent
 *         prompt:
 *           type: string
 *           example: You are an ATS optimization expert.
 *
 *     UpdateAgentRequest:
 *       type: object
 *       properties:
 *         title:
 *           type: string
 *         prompt:
 *           type: string
 *         status:
 *           type: string
 *           enum: [ACTIVE, INACTIVE]
 *
 *     ChatRequest:
 *       type: object
 *       required:
 *         - message
 *       properties:
 *         message:
 *           type: string
 *           example: Improve my ATS score for a Software Engineer role.
 *
 *     AgentResponse:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         userId:
 *           type: string
 *         title:
 *           type: string
 *         prompt:
 *           type: string
 *         status:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *
 *     AnalysisResponse:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         documentId:
 *           type: string
 *         atsScore:
 *           type: integer
 *         grammarScore:
 *           type: integer
 *         keywordScore:
 *           type: integer
 *         impactScore:
 *           type: integer
 *         recommendations:
 *           type: array
 *           items:
 *             type: string
 *
 *     ChatResponse:
 *       type: object
 *       properties:
 *         response:
 *           type: string
 */

/*
|--------------------------------------------------------------------------
| Agent CRUD
|--------------------------------------------------------------------------
*/

/**
 * @swagger
 * /api/ai-resume-agents:
 *   post:
 *     summary: Create AI Resume Agent
 *     tags: [AI Resume Agent]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateAgentRequest'
 *     responses:
 *       201:
 *         description: Agent created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AgentResponse'
 */
router.post("/", aiResumeAgentController.createAgent);

/**
 * @swagger
 * /api/ai-resume-agents:
 *   get:
 *     summary: Get All AI Resume Agents
 *     tags: [AI Resume Agent]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of AI Resume Agents
 */
router.get("/", aiResumeAgentController.getAgents);

/**
 * @swagger
 * /api/ai-resume-agents/{id}:
 *   get:
 *     summary: Get AI Resume Agent By Id
 *     tags: [AI Resume Agent]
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
 *         description: Agent details retrieved successfully
 */
router.get("/:id", aiResumeAgentController.getAgentById);

/**
 * @swagger
 * /api/ai-resume-agents/{id}:
 *   put:
 *     summary: Update AI Resume Agent
 *     tags: [AI Resume Agent]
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
 *             $ref: '#/components/schemas/UpdateAgentRequest'
 *     responses:
 *       200:
 *         description: Agent updated successfully
 */
router.put("/:id", aiResumeAgentController.updateAgent);

/**
 * @swagger
 * /api/ai-resume-agents/{id}:
 *   delete:
 *     summary: Delete AI Resume Agent
 *     tags: [AI Resume Agent]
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
 *         description: Agent deleted successfully
 */
router.delete("/:id", aiResumeAgentController.deleteAgent);

/*
|--------------------------------------------------------------------------
| Chat
|--------------------------------------------------------------------------
*/

/**
 * @swagger
 * /api/ai-resume-agents/{id}/chat:
 *   post:
 *     summary: Chat With AI Resume Agent
 *     tags: [AI Resume Agent]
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
 *             $ref: '#/components/schemas/ChatRequest'
 *     responses:
 *       200:
 *         description: AI response generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ChatResponse'
 */
router.post("/:id/chat", aiResumeChatController.chat);

/*
|--------------------------------------------------------------------------
| Resume Analysis
|--------------------------------------------------------------------------
*/

/**
 * @swagger
 * /api/ai-resume-agents/analysis/{documentId}:
 *   post:
 *     summary: Analyze Resume Using AI
 *     tags: [AI Resume Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Resume analyzed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AnalysisResponse'
 */
router.post("/analysis/:documentId", aiResumeAnalysisController.analyzeResume);

/**
 * @swagger
 * /api/ai-resume-agents/analysis/{documentId}:
 *   get:
 *     summary: Get Resume Analysis
 *     tags: [AI Resume Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Resume analysis fetched successfully
 */
router.get("/analysis/:documentId", aiResumeAnalysisController.getAnalysis);

/*
|--------------------------------------------------------------------------
| Resume Optimization
|--------------------------------------------------------------------------
*/

/**
 * @swagger
 * /api/ai-resume-agents/optimize/{documentId}:
 *   post:
 *     summary: Optimize Resume Using AI
 *     tags: [AI Resume Optimization]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Resume optimized successfully
 */
router.post(
    "/optimize/:documentId",
    aiResumeOptimizationController.optimizeResume
);

module.exports = router;