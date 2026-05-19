const express = require('express');
const router = express.Router();
const jwtChecker = require('../middleware/jwtChecker');
const sectionController = require('../controllers/sectionController');

/**
 * @openapi
 * /api/sections:
 *   post:
 *     summary: Create a new section for the authenticated user.
 *     tags:
 *       - Sections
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
 *                 example: "Work Experience"
 *     responses:
 *       201:
 *         description: Section created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 section:
 *                   type: object
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized or logged out
 */
router.post('/', jwtChecker, sectionController.createSection);

/**
 * @openapi
 * /api/sections:
 *   put:
 *     summary: Update a section by id or name for the authenticated user.
 *     tags:
 *       - Sections
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id:
 *                 type: string
 *               name:
 *                 type: string
 *               newName:
 *                 type: string
 *     responses:
 *       200:
 *         description: Section updated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.put('/', jwtChecker, sectionController.updateSection);

/**
 * @openapi
 * /api/sections/{id}:
 *   delete:
 *     summary: Delete a section and all documents inside it for the authenticated user.
 *     tags:
 *       - Sections
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Section id
 *     responses:
 *       200:
 *         description: Section and documents deleted
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.delete('/:id', jwtChecker, sectionController.deleteSection);

module.exports = router;
