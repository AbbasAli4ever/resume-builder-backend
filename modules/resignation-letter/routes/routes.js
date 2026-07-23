const express = require("express");

const jwtChecker = require("../../../middleware/jwtChecker");
const creditsChecker = require("../../../middleware/creditsChecker");
const { validateCreateResignationLetter } = require("../validations/resignationLetter.validation");
const resignationLetterController = require("../controllers/resignationLetterController");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Resignation Letters
 *     description: Create resignation letter documents
 */

/**
 * @openapi
 * /api/resignation-letters:
 *   post:
 *     summary: Create a new resignation letter for the authenticated user (consumes credits).
 *     tags:
 *       - Resignation Letters
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 description: Name the user gives the resignation letter when creating it.
 *                 example: Two Weeks Notice - Acme Corp
 *               content:
 *                 type: object
 *                 description: Optional initial content for the resignation letter.
 *               sectionId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional section to file the resignation letter under.
 *           example:
 *             name: Two Weeks Notice - Acme Corp
 *     responses:
 *       201:
 *         description: Resignation letter created successfully.
 *       400:
 *         description: Validation error.
 *       401:
 *         description: Unauthorized.
 *       403:
 *         description: Insufficient credits.
 */
router.post(
    "/",
    jwtChecker,
    creditsChecker,
    validateCreateResignationLetter,
    resignationLetterController.createResignationLetter
);

module.exports = router;
