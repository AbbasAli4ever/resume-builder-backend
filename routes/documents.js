const express = require('express');
const router = express.Router();
const jwtChecker = require('../middleware/jwtChecker');
const creditsChecker = require('../middleware/creditsChecker');
const documentController = require('../controllers/documentController');

/**
 * @openapi
 * /api/documents:
 *   post:
 *     summary: Create a new document for the authenticated user (consumes credits).
 *     tags:
 *       - Documents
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
 *               - sectionId
 *               - documentType
 *               - content
 *             properties:
 *               name:
 *                 type: string
 *                 example: Senior Software Engineer Resume
 *               experience:
 *                 type: integer
 *                 minimum: 0
 *                 example: 5
 *               sectionId:
 *                 type: string
 *                 format: uuid
 *                 example: 916d3ff2-b56b-4b67-a7c9-d65963c87d0f
 *               documentType:
 *                 type: string
 *                 enum:
 *                   - RESUME
 *                   - COVER_LETTER
 *                   - RESIGNATION_LETTER
 *                 example: RESUME
 *               content:
 *                 type: object
 *                 required:
 *                   - text
 *                 properties:
 *                   text:
 *                     type: string
 *                     description: Complete document content in plain text or Markdown.
 *                     example: |
 *                       TARIQ MEHMOOD
 *
 *                       Senior Software Engineer
 *
 *                       ## SUMMARY
 *                       Senior Software Engineer with 8+ years of experience building scalable web applications, AI-powered systems, and cloud-native solutions.
 *
 *                       ## EXPERIENCE
 *                       Senior Software Engineer
 *                       Hyetel X
 *                       Pakistan Air Force
 *
 *                       ## SKILLS
 *                       Node.js
 *                       Express.js
 *                       React.js
 *                       Next.js
 *                       TypeScript
 *                       PostgreSQL
 *                       MongoDB
 *                       Redis
 *                       Docker
 *                       Kubernetes
 *                       AWS
 *
 *                       ## EDUCATION
 *                       BS Computer Science
 *           example:
 *             name: Senior Software Engineer Resume
 *             experience: 5
 *             sectionId: 916d3ff2-b56b-4b67-a7c9-d65963c87d0f
 *             documentType: RESUME
 *             content:
 *               text: |
 *                 TARIQ MEHMOOD
 *
 *                 Senior Software Engineer
 *
 *                 ## SUMMARY
 *                 Senior Software Engineer with 8+ years of experience building scalable web applications, AI-powered systems, and cloud-native solutions.
 *
 *                 ## EXPERIENCE
 *                 Senior Software Engineer
 *                 Hyetel X
 *                 Pakistan Air Force
 *
 *                 ## SKILLS
 *                 Node.js
 *                 Express.js
 *                 React.js
 *                 Next.js
 *                 TypeScript
 *                 PostgreSQL
 *                 MongoDB
 *                 Redis
 *                 Docker
 *                 Kubernetes
 *                 AWS
 *
 *                 ## EDUCATION
 *                 BS Computer Science
 *     responses:
 *       201:
 *         description: Document created successfully.
 *       400:
 *         description: Validation error.
 *       401:
 *         description: Unauthorized.
 *       403:
 *         description: Insufficient credits.
 */
router.post('/', jwtChecker, creditsChecker, documentController.createDocument);

/**
 * @openapi
 * /api/documents:
 *   put:
 *     summary: Update a document by id or name for the authenticated user.
 *     tags:
 *       - Documents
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
 *                 description: Document id (preferred for identification)
 *               name:
 *                 type: string
 *                 description: Document name (used to find document if id omitted)
 *               newName:
 *                 type: string
 *                 description: New name for the document
 *               experience:
 *                 type: integer
 *               sectionId:
 *                 type: string
 *               content:
 *                 type: object
 *               documentType:
 *                 type: string
 *                 enum: [RESUME, COVER_LETTER, RESIGNATION_LETTER]
 *     responses:
 *       200:
 *         description: Document updated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.put('/', jwtChecker, documentController.updateDocument);


/**
 * @openapi
 * /api/documents/{id}/downloads:
 *   get:
 *     summary: Get the remaining downloads for a document owned by the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: Remaining downloads
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Not found
 */
router.get('/:id/downloads', jwtChecker, documentController.getDocumentDownloadsLeft);

/**
 * @openapi
 * /api/documents/{id}/ats-score:
 *   get:
 *     summary: Get the saved deterministic ATS score for a resume document.
 *     description: >
 *       Returns the persisted ResumeAnalysis for the document (atsScore, grammarScore,
 *       keywordScore, impactScore, recommendations, scoreVersion), or null if the resume
 *       has not been scored yet. Scores are computed deterministically on document
 *       create/update, so the same resume content always yields the same score.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: The saved ATS analysis (or null if not scored)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not the owner)
 *       404:
 *         description: Document not found
 */
router.get('/:id/ats-score', jwtChecker, documentController.getAtsScore);

/**
 * @openapi
 * /api/documents/{id}/download:
 *   patch:
 *     summary: Decrement the remaining downloads for a document owned by the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: Download recorded or no downloads left
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Not found
 */
router.patch('/:id/download', jwtChecker, documentController.downloadDocument);


/**
 * @openapi
 * /api/documents/{id}:
 *   get:
 *     summary: Get a single document by id for the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: Document information
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.get('/:id', jwtChecker, documentController.getDocumentById);

/**
 * @openapi
 * /api/documents/{id}:
 *   delete:
 *     summary: Delete a document by id for the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: Document deleted
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.delete('/:id', jwtChecker, documentController.deleteDocument);

/**
 * @openapi
 * /api/documents/{id}/section:
 *   put:
 *     summary: Assign a document to a section for the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - sectionId
 *             properties:
 *               sectionId:
 *                 type: string
 *                 description: Section id to assign the document to
 *     responses:
 *       200:
 *         description: Document assigned to section
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.put('/:id/section', jwtChecker, documentController.assignDocumentToSection);

/**
 * @openapi
 * /api/documents/{id}/section:
 *   delete:
 *     summary: Remove a document from its section for the authenticated user.
 *     tags:
 *       - Documents
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Document id
 *     responses:
 *       200:
 *         description: Document removed from section
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not found
 */
router.delete('/:id/section', jwtChecker, documentController.removeDocumentFromSection);

module.exports = router;
