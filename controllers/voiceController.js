const {
  SyntaxilitYAPIResponseManager,
} = require('../syntaxility-api-response-manager');

// Deepgram enforces a 2000-character limit per TTS request.
const MAX_TTS_CHARS = 2000;
const DEFAULT_TTS_MODEL = 'aura-asteria-en';

// Short TTL for the ephemeral STT token — just long enough to open the socket.
const STT_TOKEN_TTL_SECONDS = 30;

/**
 * POST /api/voice/tts
 * Proxies Deepgram text-to-speech server-side (Deepgram blocks REST TTS from the
 * browser via CORS). Takes { text, model? } + a user JWT, calls Deepgram with the
 * server-side DEEPGRAM_API_KEY, and streams the resulting MP3 back to the client.
 *
 * Success: 200, Content-Type: audio/mpeg, body = raw MP3 bytes.
 * Errors use the standard JSON envelope.
 */
exports.ttsProxy = async (req, res) => {
  try {
    const { text, model = DEFAULT_TTS_MODEL } = req.body || {};

    if (!text || typeof text !== 'string' || !text.trim()) {
      return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
        res,
        'text is required.'
      );
    }

    if (text.length > MAX_TTS_CHARS) {
      return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
        res,
        `text exceeds the ${MAX_TTS_CHARS}-character limit.`
      );
    }

    if (!process.env.DEEPGRAM_API_KEY) {
      console.error('voice/tts: DEEPGRAM_API_KEY is not set.');
      return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
        res,
        'Voice service is not configured.'
      );
    }

    const dgRes = await fetch(
      `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: text.trim() }),
      }
    );

    if (!dgRes.ok) {
      const detail = await dgRes.text().catch(() => '');
      console.error('voice/tts: Deepgram failure', dgRes.status, detail);
      return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
        res,
        'Text-to-speech provider failed.'
      );
    }

    const audio = Buffer.from(await dgRes.arrayBuffer());

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audio.length);
    return res.status(200).send(audio);
  } catch (err) {
    console.error('voice/tts error:', err);
    return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
      res,
      'Text-to-speech request failed.'
    );
  }
};

/**
 * POST /api/voice/token
 * Mints a short-lived Deepgram token (JWT) so the browser can open the live STT
 * WebSocket without holding the permanent key. Uses the server-side
 * DEEPGRAM_API_KEY via Deepgram's grant-token API.
 *
 * Success: 200, top-level JSON { key, expiresIn } (per the frontend's request).
 */
exports.tokenGrant = async (req, res) => {
  try {
    if (!process.env.DEEPGRAM_API_KEY) {
      console.error('voice/token: DEEPGRAM_API_KEY is not set.');
      return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
        res,
        'Voice service is not configured.'
      );
    }

    const dgRes = await fetch('https://api.deepgram.com/v1/auth/grant', {
      method: 'POST',
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl_seconds: STT_TOKEN_TTL_SECONDS }),
    });

    if (!dgRes.ok) {
      const detail = await dgRes.text().catch(() => '');
      console.error('voice/token: Deepgram grant failed', dgRes.status, detail);
      return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
        res,
        'Voice token unavailable.'
      );
    }

    const data = await dgRes.json();

    // Deepgram returns { access_token, expires_in }. Never expose the permanent key.
    return res.status(200).json({
      key: data.access_token,
      expiresIn: data.expires_in ?? STT_TOKEN_TTL_SECONDS,
    });
  } catch (err) {
    console.error('voice/token error:', err);
    return SyntaxilitYAPIResponseManager.HTTP_503_SERVICE_UNAVAILABLE(
      res,
      'Voice token unavailable.'
    );
  }
};
