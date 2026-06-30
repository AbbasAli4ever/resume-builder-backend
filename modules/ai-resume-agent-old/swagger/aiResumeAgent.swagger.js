/**
 * @swagger
 * tags:
 *   - name: AI Resume Agent
 *     description: AI Resume Agent Management APIs
 */

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 *   schemas:
 *
 *     CreateAIResumeAgentRequest:
 *       type: object
 *       required:
 *         - title
 *       properties:
 *         title:
 *           type: string
 *           example: ATS Resume Assistant
 *         prompt:
 *           type: string
 *           example: You are an expert ATS Resume Consultant.
 *
 *     UpdateAIResumeAgentRequest:
 *       type: object
 *       properties:
 *         title:
 *           type: string
 *           example: Resume Optimization Agent
 *         prompt:
 *           type: string
 *           example: Improve ATS score and resume impact.
 *         status:
 *           type: string
 *           example: ACTIVE
 *
 *     AIResumeAgent:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         userId:
 *           type: string
 *           format: uuid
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
 *     ChatRequest:
 *       type: object
 *       required:
 *         - message
 *       properties:
 *         message:
 *           type: string
 *           example: Improve my resume ATS score.
 *
 *     ChatResponse:
 *       type: object
 *       properties:
 *         response:
 *           type: string
 *
 *     ResumeAnalysis:
 *       type: object
 *       properties:
 *         atsScore:
 *           type: integer
 *           example: 85
 *         grammarScore:
 *           type: integer
 *           example: 90
 *         keywordScore:
 *           type: integer
 *           example: 80
 *         impactScore:
 *           type: integer
 *           example: 88
 *         recommendations:
 *           type: array
 *           items:
 *             type: string
 *
 *     ResumeOptimizationResponse:
 *       type: object
 *       properties:
 *         optimized:
 *           type: string
 *
 *     SuccessResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 */

/**
 * @swagger
 * /api/ai-resume-agents:
 *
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
 *             $ref: '#/components/schemas/CreateAIResumeAgentRequest'
 *     responses:
 *       201:
 *         description: AI Resume Agent created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AIResumeAgent'
 *
 *   get:
 *     summary: Get All AI Resume Agents
 *     tags: [AI Resume Agent]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of AI Resume Agents
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AIResumeAgent'
 */

/**
 * @swagger
 * /api/ai-resume-agents/{id}:
 *
 *   get:
 *     summary: Get AI Resume Agent By ID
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
 *         description: Agent details
 *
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
 *             $ref: '#/components/schemas/UpdateAIResumeAgentRequest'
 *     responses:
 *       200:
 *         description: Agent updated successfully
 *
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
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 */

/**
 * @swagger
 * /api/ai-resume-agents/{id}/chat:
 *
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
 *         description: AI Response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ChatResponse'
 */

/**
 * @swagger
 * /api/ai-resume-agents/analysis/{documentId}:
 *
 *   post:
 *     summary: Analyze Resume
 *     description: Generate ATS analysis, grammar analysis, keyword analysis and recommendations.
 *     tags: [AI Resume Agent]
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
 *         description: Resume Analysis Generated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ResumeAnalysis'
 *
 *   get:
 *     summary: Get Resume Analysis
 *     tags: [AI Resume Agent]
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
 *         description: Resume Analysis Details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ResumeAnalysis'
 */

/**
 * @swagger
 * /api/ai-resume-agents/optimize/{documentId}:
 *
 *   post:
 *     summary: Optimize Resume
 *     description: Improve ATS score, keywords, grammar and overall resume quality.
 *     tags: [AI Resume Agent]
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
 *         description: Optimized Resume
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ResumeOptimizationResponse'
 */