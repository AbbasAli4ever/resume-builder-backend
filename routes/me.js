const express = require('express');
const router = express.Router();
const jwtChecker = require('../middleware/jwtChecker');
const dashboardController = require('../controllers/dashboardController');

/**
 * @openapi
 * /api/me/dashboard:
 *   get:
 *     summary: Get dashboard grouped documents for the authenticated user.
 *     tags:
 *       - Me
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard with grouped documents
 *       401:
 *         description: Unauthorized
 */
router.get('/dashboard', jwtChecker, dashboardController.getDashboard);

module.exports = router;
