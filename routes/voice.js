const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const router = express.Router();
const jwtChecker = require('../middleware/jwtChecker');
const voiceController = require('../controllers/voiceController');
const { SyntaxilitYAPIResponseManager } = require('../syntaxility-api-response-manager');

// Deepgram calls cost real money per request and jwtChecker already runs first, so we
// key by user rather than IP — that actually protects against one abusive account
// (e.g. behind shared/NAT'd IPs) without over-throttling a shared office connection.
// Generous enough to cover a real interview with several "repeat question" calls.
const VOICE_RATE_LIMIT_WINDOW_MS = Number(process.env.VOICE_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const VOICE_RATE_LIMIT_MAX = Number(process.env.VOICE_RATE_LIMIT_MAX) || 100;

const voiceRateLimiter = rateLimit({
  windowMs: VOICE_RATE_LIMIT_WINDOW_MS,
  max: VOICE_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || ipKeyGenerator(req.ip),
  handler: (req, res) => {
    SyntaxilitYAPIResponseManager.HTTP_429_TOO_MANY_REQUESTS(
      res,
      'Too many voice requests — please slow down and try again shortly.'
    );
  },
});

/**
 * @openapi
 * /api/voice/tts:
 *   post:
 *     summary: Text-to-speech proxy (Deepgram)
 *     description: >
 *       Server-side proxy for Deepgram text-to-speech. The Deepgram JS SDK blocks
 *       REST TTS calls from the browser (CORS), so the frontend posts text here and
 *       the server calls Deepgram with the server-side DEEPGRAM_API_KEY, returning
 *       raw MP3 audio (Content-Type audio/mpeg). Max 2000 characters per request.
 *     tags:
 *       - Voice
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *             properties:
 *               text:
 *                 type: string
 *                 example: "Tell me about a challenging project you worked on."
 *               model:
 *                 type: string
 *                 description: Deepgram Aura voice model (optional).
 *                 example: aura-asteria-en
 *     responses:
 *       200:
 *         description: MP3 audio stream
 *         content:
 *           audio/mpeg:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Missing text or text exceeds the 2000-character limit
 *       401:
 *         description: Unauthorized
 *       503:
 *         description: Voice service not configured or Deepgram failure
 */
router.post('/tts', jwtChecker, voiceRateLimiter, voiceController.ttsProxy);

/**
 * @openapi
 * /api/voice/token:
 *   post:
 *     summary: Mint a short-lived Deepgram token for browser STT
 *     description: >
 *       Returns an ephemeral Deepgram token (JWT, ~30s TTL) so the browser can open
 *       the live speech-to-text WebSocket without embedding the permanent Deepgram
 *       key in client JS. Minted server-side from DEEPGRAM_API_KEY via Deepgram's
 *       grant-token API.
 *     tags:
 *       - Voice
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Ephemeral token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 key:
 *                   type: string
 *                   description: Short-lived Deepgram token for the STT socket.
 *                 expiresIn:
 *                   type: integer
 *                   example: 30
 *       401:
 *         description: Unauthorized
 *       503:
 *         description: Voice service not configured or Deepgram grant failure
 */
router.post('/token', jwtChecker, voiceRateLimiter, voiceController.tokenGrant);

module.exports = router;
