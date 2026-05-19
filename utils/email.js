const hasFetch = typeof global.fetch === 'function';

const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM;

async function sendVerificationCode(to, code) {
  if (!RESEND_API_KEY) throw new Error('Missing RESEND_API_KEY in environment');
  const body = {
    from: EMAIL_FROM || 'noreply@example.com',
    to,
    subject: 'Your verification code',
    html: `<p>Your verification code is <strong>${code}</strong></p>`,
  };

  if (hasFetch) {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Resend API error: ${res.status} ${text}`);
    }

    return res.json();
  }

  // fallback to axios if fetch not available
  const axios = require('axios');
  const resp = await axios.post(RESEND_API_URL, body, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
  });

  return resp.data;
}

module.exports = { sendVerificationCode };
