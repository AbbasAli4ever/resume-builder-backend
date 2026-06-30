const express = require("express");

const jwtChecker = require("../../../middleware/jwtChecker");
const creditsChecker = require("../../../middleware/creditsChecker");
const upload = require("../middleware/upload.middleware");
const AIAgentController = require("../controllers/aiAgent.controller");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: AI Agent
 *   description: Rezi.ai style AI Resume Agent
 */

/**
 * @swagger
 * /api/ai-agent/chat:
 *   post:
 *     summary: Start or continue an AI conversation
 *     tags: [AI Agent]
 *     security:
 *       - bearerAuth: []
 *     consumes:
 *       - multipart/form-data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *                 example: Improve my resume for a Senior Backend Developer role.
 *               conversationId:
 *                 type: string
 *                 nullable: true
 *                 example: 8c6a7257-4e4f-4d7d-aed9-dfb89b73c5d6
 *               documentId:
 *                 type: string
 *                 nullable: true
 *                 example: 77a01d62-82d5-4af9-bfa2-cb5b8205e53c
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Resume/CV/Cover Letter/Resignation Letter
 *     responses:
 *       200:
 *         description: Streaming response started (SSE)
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Document not found
 */
router.post(
    "/chat",
    jwtChecker,
    // creditsChecker,
    upload.single("file"),
    AIAgentController.chat
);

/**
 * @swagger
 * /api/ai-agent/conversations:
 *   get:
 *     summary: Get all conversations
 *     tags: [AI Agent]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Conversation list
 */
router.get(
    "/conversations",
    jwtChecker,
    AIAgentController.getConversations
);

/**
 * @swagger
 * /api/ai-agent/conversations/{id}:
 *   get:
 *     summary: Get conversation details
 *     tags: [AI Agent]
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
 *         description: Conversation with messages
 *       404:
 *         description: Conversation not found
 */
router.get(
    "/conversations/:id",
    jwtChecker,
    AIAgentController.getConversation
);

/**
 * @swagger
 * /api/ai-agent/conversations/{id}:
 *   delete:
 *     summary: Delete conversation
 *     tags: [AI Agent]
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
 *         description: Conversation deleted
 *       404:
 *         description: Conversation not found
 */
router.delete(
    "/conversations/:id",
    jwtChecker,
    AIAgentController.deleteConversation
);

module.exports = router;

