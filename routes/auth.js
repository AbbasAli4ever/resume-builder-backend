const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const passport = require('../config/passport');
const prisma = require('../prismaClient');
const { createAccessToken, createRefreshToken } = require('../utils/jwt');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

/**
 * @openapi
 * components:
 *   schemas:
 *     SignupRequest:
 *       type: object
 *       required:
 *         - fullName
 *         - email
 *         - password
 *       properties:
 *         fullName:
 *           type: string
 *           example: John Doe
 *         email:
 *           type: string
 *           format: email
 *           example: john@example.com
 *         password:
 *           type: string
 *           format: password
 *           example: StrongPassword1!
 *     LoginRequest:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           example: john@example.com
 *         password:
 *           type: string
 *           format: password
 *           example: StrongPassword1!
 *     AuthResponse:
 *       type: object
 *       properties:
 *         accessToken:
 *           type: string
 *         refreshToken:
 *           type: string
 *         user:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *             fullName:
 *               type: string
 *             email:
 *               type: string
 *               format: email
 *     SignupResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *         user:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *             fullName:
 *               type: string
 *             email:
 *               type: string
 *               format: email
 */

/**
 * @openapi
 * /api/auth/signup:
 *   post:
 *     summary: Create a new user and send a 6-digit verification code to email.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SignupRequest'
 *     responses:
 *       201:
 *         description: User created successfully.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SignupResponse'
 *       400:
 *         description: Validation failed.
 */
router.post('/signup', authController.signup);

/**
 * @openapi
 * /api/auth/verify-code:
 *   post:
 *     summary: Verify a 6-digit code for an email and return JWT tokens.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - code
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *               code:
 *                 type: string
 *                 example: '123456'
 *     responses:
 *       200:
 *         description: Verification successful; tokens returned.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid code or request.
 */
router.post('/verify-code', authController.verifyCode);

/**
 * @openapi
 * /api/auth/resend-otp:
 *   post:
 *     summary: Resend a 6-digit verification code to an email (max 3 attempts, 24h lockout on 4th).
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *     responses:
 *       200:
 *         description: Verification code resent.
 *       400:
 *         description: Validation failed or code expired.
 *       429:
 *         description: Too many resend attempts; locked for 24 hours.
 */
router.post('/resend-otp', authController.resendOtp);

/**
 * @openapi
 * /api/auth/forgot-password:
 *   post:
 *     summary: Request a password reset code. Always returns a generic success message (no email enumeration).
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *     responses:
 *       200:
 *         description: If an account exists, a reset code has been sent.
 *       400:
 *         description: Invalid email address.
 *       500:
 *         description: Failed to send password reset email.
 */
router.post('/forgot-password', authController.forgotPassword);

/**
 * @openapi
 * /api/auth/reset-password:
 *   post:
 *     summary: Reset the password using the emailed 6-digit code. Invalidates all existing sessions.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - code
 *               - newPassword
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *               code:
 *                 type: string
 *                 example: '123456'
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: NewStrongPassword1!
 *     responses:
 *       200:
 *         description: Password reset successful.
 *       400:
 *         description: Invalid, expired, or missing reset code, or weak password.
 */
router.post('/reset-password', authController.resetPassword);

/**
 * @openapi
 * /api/auth/google:
 *   get:
 *     summary: Begin Google OAuth sign-in (redirects to Google's consent screen).
 *     tags:
 *       - Auth
 *     responses:
 *       302:
 *         description: Redirect to Google for authentication.
 */
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

/**
 * @openapi
 * /api/auth/google/callback:
 *   get:
 *     summary: Google OAuth callback. Issues app JWT tokens and redirects to the frontend.
 *     tags:
 *       - Auth
 *     responses:
 *       302:
 *         description: Redirect to ${FRONTEND_URL}/auth/callback with accessToken and refreshToken query params.
 */
router.get(
  '/google/callback',
  passport.authenticate('google', {
    session: false,
    failureRedirect: `${FRONTEND_URL}/login?error=google`,
  }),
  async (req, res) => {
    try {
      const user = req.user;
      const accessToken = createAccessToken({ userId: user.id, email: user.email });
      const refreshToken = createRefreshToken({ userId: user.id, email: user.email });

      await prisma.user.update({ where: { id: user.id }, data: { refreshToken } });

      const redirectUrl = `${FRONTEND_URL}/auth/callback?accessToken=${encodeURIComponent(
        accessToken
      )}&refreshToken=${encodeURIComponent(refreshToken)}`;
      return res.redirect(redirectUrl);
    } catch (error) {
      console.error('Google callback error:', error);
      return res.redirect(`${FRONTEND_URL}/login?error=google`);
    }
  }
);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Authenticate a user and return JWT tokens.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation failed.
 *       401:
 *         description: Invalid credentials.
 */
router.post('/login', authController.login);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Logout a user and clear their refresh token.
 *     tags:
 *       - Auth
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       description: |
 *         Optionally provide the JWT token in the request body as a JSON
 *         object, for example: {"token":"<jwt>"}. Alternatively, send
 *         the token in the Authorization header as `Bearer <token>`.
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logout successful; refresh token cleared.
 *       400:
 *         description: Missing token or invalid request.
 *       401:
 *         description: Invalid token.
 */
router.post('/logout', authController.logout);

/**
 * @openapi
 * /api/auth/refresh-token:
 *   post:
 *     summary: Refresh Access Token
 *     description: Generates a new access token and refresh token using a valid refresh token.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     responses:
 *       200:
 *         description: Tokens refreshed successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   type: object
 *       400:
 *         description: Refresh token is required.
 *       401:
 *         description: Invalid, expired or mismatched refresh token.
 *       404:
 *         description: User not found.
 *       500:
 *         description: Internal server error.
 */
router.post(
    "/refresh-token",
    authController.REFRESH_TOKEN
);

module.exports = router;
