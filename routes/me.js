const express = require('express');
const router = express.Router();
const jwtChecker = require('../middleware/jwtChecker');
const dashboardController = require('../controllers/dashboardController');
const meController = require('../controllers/meController');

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

/**
 * @openapi
 * /api/me/profile:
 *   get:
 *     summary: Get the authenticated user's profile information.
 *     tags:
 *       - Me
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The authenticated user's profile
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.get('/profile', jwtChecker, meController.getProfile);

module.exports = router;
