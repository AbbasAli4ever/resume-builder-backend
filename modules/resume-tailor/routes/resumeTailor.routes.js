const express = require("express");

const jwtChecker = require("../../../middleware/jwtChecker");
const creditsChecker = require("../../../middleware/creditsChecker");
const { validateCreateResumeTarget } = require("../validations/resumeTailor.validation");
const resumeTailorController = require("../controllers/resumeTailor.controller");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Resume Tailor
 *     description: Tailor an existing resume to a specific job using AI
 */

/**
 * @openapi
 * /api/resume-targets:
 *   post:
 *     summary: Tailor an existing resume to a job
 *     description: >
 *       Takes one of the user's existing resumes (by documentId) and a job's
 *       details (title, company, description), then uses AI to curate a new,
 *       job-specific version of that resume. The original resume is left
 *       unchanged; a new tailored resume Document is created and returned along
 *       with a summary of the changes. Consumes one credit / free trial.
 *     tags:
 *       - Resume Tailor
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - documentId
 *               - jobTitle
 *               - jobDescription
 *             properties:
 *               documentId:
 *                 type: string
 *                 format: uuid
 *                 description: ID of an existing RESUME document owned by the user
 *                 example: 7d7d75fc-0e4c-41cb-b2f6-4c7b6b2d4b41
 *               jobTitle:
 *                 type: string
 *                 example: Backend Engineer
 *               companyName:
 *                 type: string
 *                 example: Acme
 *               jobDescription:
 *                 type: string
 *                 example: We are looking for a backend engineer experienced in Node.js, PostgreSQL, and AWS...
 *               resumeName:
 *                 type: string
 *                 description: Optional custom name for the tailored resume copy
 *                 example: Backend Engineer - Acme
 *     responses:
 *       201:
 *         description: Resume tailored successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: integer
 *                   example: 201
 *                 code:
 *                   type: string
 *                   example: HTTP_201_CREATED
 *                 message:
 *                   type: string
 *                   example: Resume tailored successfully.
 *                 data:
 *                   type: object
 *                   properties:
 *                     metadata:
 *                       type: object
 *                       properties:
 *                         document:
 *                           type: object
 *                           description: The newly created tailored resume Document
 *                         resumeTarget:
 *                           type: object
 *                           description: The ResumeTarget record linking base resume + job
 *                         tailoring:
 *                           type: object
 *                           properties:
 *                             changesSummary:
 *                               type: array
 *                               items:
 *                                 type: string
 *                             matchedKeywords:
 *                               type: array
 *                               items:
 *                                 type: string
 *                             missingKeywords:
 *                               type: array
 *                               items:
 *                                 type: string
 *       400:
 *         description: Validation error, non-resume document, or empty resume content
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Insufficient credits, or resume does not belong to the user
 *       404:
 *         description: Resume not found
 *       503:
 *         description: Resume tailoring temporarily unavailable
 */
router.post(
    "/",
    jwtChecker,
    creditsChecker,
    validateCreateResumeTarget,
    resumeTailorController.createResumeTarget
);

module.exports = router;
