const hasFetch = typeof global.fetch === 'function';

const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM;

async function sendEmail({ to, subject, html }) {
  if (!RESEND_API_KEY) throw new Error('Missing RESEND_API_KEY in environment');
  const body = {
    from: EMAIL_FROM || 'noreply@example.com',
    to,
    subject,
    html,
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

async function sendVerificationCode(to, code) {
  return sendEmail({
    to,
    subject: 'Your verification code',
    html: `<p>Your verification code is <strong>${code}</strong></p>`,
  });
}

async function sendPasswordResetCode(to, code) {
  return sendEmail({
    to,
    subject: 'Your password reset code',
    html: `<p>Your password reset code is <strong>${code}</strong>.</p>` +
      `<p>This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.</p>`,
  });
}

module.exports = { sendVerificationCode, sendPasswordResetCode };
