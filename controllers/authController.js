const bcrypt = require('bcryptjs');
const prisma = require('../prismaClient');
const { createAccessToken, createRefreshToken, verifyAccessToken } = require('../utils/jwt');
const jwt = require('jsonwebtoken');
const { validateEmail, validatePassword } = require('../utils/validators');
const { sendVerificationCode, sendPasswordResetCode } = require('../utils/email');

function sanitizeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    is_verifyed: user.is_verifyed || false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

exports.signup = async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (typeof fullName !== 'string' || fullName.trim().length < 4) {
      return res.status(400).json({ error: 'Full name must be at least 4 characters.' });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        error:
          'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: normalizedEmail,
        password: hashedPassword,
      },
    });

    // generate 6-digit code, hash it, store in VerificationCode table, and send via email
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + 60 * 1000); // 1 minute from now

    const verificationRecord = await prisma.verificationCode.create({
      data: { email: normalizedEmail, codeHash, expiresAt, purpose: 'EMAIL_VERIFICATION' },
    });

    // best-effort: schedule deletion of this verification code after it expires
    setTimeout(async () => {
      try {
        await prisma.verificationCode.deleteMany({ where: { id: verificationRecord.id } });
      } catch (e) {
        console.error('Failed to delete expired verification code:', e);
      }
    }, 60 * 1000);

    try {
      await sendVerificationCode(normalizedEmail, code);
    } catch (err) {
      console.error('Failed to send verification email:', err.message || err);
      // do not expose internal error details to client
      return res.status(500).json({ error: 'Failed to send verification email.' });
    }

    return res.status(201).json({ message: 'Verification code sent to email.', user: sanitizeUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to complete signup.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!validateEmail(email) || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.is_verifyed) {
      return res.status(403).json({ error: 'Email not verified. Please verify your email before logging in.' });
    }

    if (!user.password) {
      return res.status(401).json({ error: 'This account uses Google Sign-In. Please continue with Google.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const accessToken = createAccessToken({ userId: user.id, email: user.email });
    const refreshToken = createRefreshToken({ userId: user.id, email: user.email });

    await prisma.user.update({ where: { id: user.id }, data: { refreshToken } });

    return res.status(200).json({ accessToken, refreshToken, user: sanitizeUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to complete login.' });
  }
};

exports.verifyCode = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!validateEmail(email) || typeof code !== 'string' || code.trim().length !== 6) {
      return res.status(400).json({ error: 'Email and 6-digit code are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const verification = await prisma.verificationCode.findFirst({
      where: { email: normalizedEmail, purpose: 'EMAIL_VERIFICATION' },
      orderBy: { createdAt: 'desc' },
    });

    if (!verification) {
      return res.status(400).json({ error: 'No verification code found for this email.' });
    }

    // check expiry
    if (verification.expiresAt && verification.expiresAt < new Date()) {
      // clean up expired code
      try {
        await prisma.verificationCode.deleteMany({ where: { id: verification.id } });
      } catch (e) {
        console.error('Failed to delete expired verification code:', e);
      }
      return res.status(400).json({ error: 'Verification code has expired.' });
    }

    const isMatch = await bcrypt.compare(code, verification.codeHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(400).json({ error: 'User not found.' });
    }

    await prisma.user.update({ where: { id: user.id }, data: { is_verifyed: true } });

    const accessToken = createAccessToken({ userId: user.id, email: user.email });
    const refreshToken = createRefreshToken({ userId: user.id, email: user.email });

    await prisma.user.update({ where: { id: user.id }, data: { refreshToken } });

    // remove any existing verification codes for this email
    await prisma.verificationCode.deleteMany({ where: { email: normalizedEmail, purpose: 'EMAIL_VERIFICATION' } });

    return res.status(200).json({ accessToken, refreshToken, user: sanitizeUser({ ...user, is_verifyed: true }) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to verify code.' });
  }
};

exports.resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (user && user.is_verifyed) {
      return res.status(400).json({ error: 'Email already verified.' });
    }

    const LOCK_PERIOD_MS = 24 * 60 * 60 * 1000;

    // Fetch or create the persistent resend counter
    let resend = await prisma.resend.findUnique({ where: { email: normalizedEmail } });

    if (resend && resend.tries >= 3) {
      const elapsed = Date.now() - new Date(resend.lastResendAt || resend.createdAt).getTime();
      if (elapsed < LOCK_PERIOD_MS) {
        const remainingMs = LOCK_PERIOD_MS - elapsed;
        const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
        return res.status(429).json({ error: `Too many resend attempts. Try again in ${hours} hour(s).` });
      }
      // lock period passed -> reset tries to 0 so user can start resending again
      try {
        await prisma.resend.update({ where: { email: normalizedEmail }, data: { tries: 0 } });
        resend.tries = 0;
      } catch (e) {
        console.error('Failed to reset resend counter:', e);
      }
    }

    // Find the most recent verification code (if any)
    let verification = await prisma.verificationCode.findFirst({
      where: { email: normalizedEmail, purpose: 'EMAIL_VERIFICATION' },
      orderBy: { createdAt: 'desc' },
    });

    // Helper: generate a 6-digit code different from the previous one
    async function generateDifferentCode(prevHash) {
      let code;
      let attempt = 0;
      let isSame = false;
      do {
        code = Math.floor(100000 + Math.random() * 900000).toString();
        if (!prevHash) {
          isSame = false;
        } else {
          try {
            isSame = await bcrypt.compare(code, prevHash);
          } catch (e) {
            isSame = false;
          }
        }
        attempt += 1;
      } while (isSame && attempt < 5);

      return code;
    }

    // Evaluate the resend counter (create or increment) BEFORE updating the ephemeral verification code
    if (resend) {
      const updateRes = await prisma.resend.updateMany({
        where: { email: normalizedEmail, tries: { lt: 3 } },
        data: { tries: { increment: 1 }, lastResendAt: new Date() },
      });

      if (!updateRes || updateRes.count === 0) {
        // concurrent update hit the limit or failed
        const latest = await prisma.resend.findUnique({ where: { email: normalizedEmail } });
        if (latest && latest.tries >= 3) {
          const elapsed = Date.now() - new Date(latest.lastResendAt || latest.createdAt).getTime();
          if (elapsed < LOCK_PERIOD_MS) {
            const remainingMs = LOCK_PERIOD_MS - elapsed;
            const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
            return res.status(429).json({ error: `Too many resend attempts. Try again in ${hours} hour(s).` });
          }
        }
        return res.status(500).json({ error: 'Unable to process resend request. Please try again.' });
      }
    } else {
      // create new persistent resend record
      try {
        await prisma.resend.create({ data: { email: normalizedEmail, tries: 1, lastResendAt: new Date() } });
      } catch (e) {
        // if creation failed because of concurrency, try to increment instead
        try {
          const updateRes = await prisma.resend.updateMany({
            where: { email: normalizedEmail, tries: { lt: 3 } },
            data: { tries: { increment: 1 }, lastResendAt: new Date() },
          });
          if (!updateRes || updateRes.count === 0) {
            const latest = await prisma.resend.findUnique({ where: { email: normalizedEmail } });
            if (latest && latest.tries >= 3) {
              const elapsed = Date.now() - new Date(latest.lastResendAt || latest.createdAt).getTime();
              if (elapsed < LOCK_PERIOD_MS) {
                const remainingMs = LOCK_PERIOD_MS - elapsed;
                const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
                return res.status(429).json({ error: `Too many resend attempts. Try again in ${hours} hour(s).` });
              }
            }
            return res.status(500).json({ error: 'Unable to process resend request. Please try again.' });
          }
        } catch (ie) {
          console.error('Failed to create/increment resend record:', ie);
          return res.status(500).json({ error: 'Unable to process resend request.' });
        }
      }
    }

    // Now create or update the ephemeral verification code with a fresh code
    const code = await generateDifferentCode(verification?.codeHash);
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + 60 * 1000);

    let createdVerificationId = null;
    if (verification && (!verification.expiresAt || verification.expiresAt > new Date())) {
      await prisma.verificationCode.update({ where: { id: verification.id }, data: { codeHash, expiresAt } });
      createdVerificationId = verification.id;
    } else {
      const created = await prisma.verificationCode.create({ data: { email: normalizedEmail, codeHash, expiresAt, purpose: 'EMAIL_VERIFICATION' } });
      createdVerificationId = created.id;
    }

    // send the email; if send fails, attempt best-effort rollback of the persistent counter
    try {
      await sendVerificationCode(normalizedEmail, code);
    } catch (err) {
      try {
        await prisma.resend.updateMany({ where: { email: normalizedEmail, tries: { gt: 0 } }, data: { tries: { decrement: 1 } } });
      } catch (e) {
        console.error('Failed to rollback resend tries after email failure:', e);
      }
      // if we created a new verification entry and email failed, try to remove it
      if (!verification) {
        try {
          await prisma.verificationCode.deleteMany({ where: { id: createdVerificationId } });
        } catch (e) {
          console.error('Failed to cleanup verification after send failure:', e);
        }
      }
      console.error('Failed to send verification email:', err.message || err);
      return res.status(500).json({ error: 'Failed to send verification email.' });
    }

    // Respond with remaining attempts info from the persistent table
    const latestResend = await prisma.resend.findUnique({ where: { email: normalizedEmail } });
    const attemptsLeft = Math.max(0, 3 - (latestResend?.tries || 0));
    return res.status(200).json({ message: 'Verification code resent.', attemptsLeft, resendCount: latestResend?.tries || 0 });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to resend verification code.' });
  }
};

exports.forgotPassword = async (req, res) => {
  // Generic response used for every outcome to avoid leaking which emails are registered.
  const genericResponse = () =>
    res.status(200).json({ message: 'If an account exists for this email, a reset code has been sent.' });

  try {
    const { email } = req.body;

    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    // Silently no-op for unknown emails and password-less (Google-only) accounts.
    if (!user || !user.password) {
      return genericResponse();
    }

    // Throttle: don't reissue if a reset code was created within the last 60 seconds.
    const recent = await prisma.verificationCode.findFirst({
      where: { email: normalizedEmail, purpose: 'PASSWORD_RESET' },
      orderBy: { createdAt: 'desc' },
    });
    if (recent && Date.now() - new Date(recent.createdAt).getTime() < 60 * 1000) {
      return genericResponse();
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await bcrypt.hash(code, 10);
    const RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
    const expiresAt = new Date(Date.now() + RESET_TTL_MS);

    const resetRecord = await prisma.verificationCode.create({
      data: { email: normalizedEmail, codeHash, expiresAt, purpose: 'PASSWORD_RESET' },
    });

    // best-effort: schedule deletion of this reset code after it expires
    setTimeout(async () => {
      try {
        await prisma.verificationCode.deleteMany({ where: { id: resetRecord.id } });
      } catch (e) {
        console.error('Failed to delete expired reset code:', e);
      }
    }, RESET_TTL_MS);

    try {
      await sendPasswordResetCode(normalizedEmail, code);
    } catch (err) {
      // remove the code we just created since the email never went out
      try {
        await prisma.verificationCode.deleteMany({ where: { id: resetRecord.id } });
      } catch (e) {
        console.error('Failed to cleanup reset code after send failure:', e);
      }
      console.error('Failed to send password reset email:', err.message || err);
      return res.status(500).json({ error: 'Failed to send password reset email.' });
    }

    return genericResponse();
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to process password reset request.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!validateEmail(email) || typeof code !== 'string' || code.trim().length !== 6) {
      return res.status(400).json({ error: 'Email and 6-digit code are required.' });
    }

    if (!validatePassword(newPassword)) {
      return res.status(400).json({
        error:
          'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const verification = await prisma.verificationCode.findFirst({
      where: { email: normalizedEmail, purpose: 'PASSWORD_RESET' },
      orderBy: { createdAt: 'desc' },
    });

    if (!verification) {
      return res.status(400).json({ error: 'No reset code found for this email.' });
    }

    if (verification.expiresAt && verification.expiresAt < new Date()) {
      try {
        await prisma.verificationCode.deleteMany({ where: { id: verification.id } });
      } catch (e) {
        console.error('Failed to delete expired reset code:', e);
      }
      return res.status(400).json({ error: 'Reset code has expired.' });
    }

    const isMatch = await bcrypt.compare(code.trim(), verification.codeHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid reset code.' });
    }

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(400).json({ error: 'User not found.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update the password and invalidate all existing sessions by clearing the refresh token.
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword, refreshToken: null },
    });

    // Invalidate the used code and any other outstanding reset codes for this email.
    await prisma.verificationCode.deleteMany({ where: { email: normalizedEmail, purpose: 'PASSWORD_RESET' } });

    return res.status(200).json({ message: 'Password reset successful. Please log in with your new password.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to reset password.' });
  }
};

exports.logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    let token = null;

    if (authHeader && typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.body && req.body.token) {
      token = req.body.token;
    }

    if (!token) {
      return res.status(400).json({ error: 'JWT token required in Authorization header or request body.' });
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      // If token is expired or invalid, try to decode payload so we can still clear refresh token
      if (err && (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError')) {
        payload = jwt.decode(token);
        if (!payload) {
          return res.status(401).json({ error: 'Invalid token.' });
        }
      } else {
        return res.status(401).json({ error: 'Invalid token.' });
      }
    }

    const userId = payload.userId || payload.user_id || payload.id;
    if (!userId) {
      return res.status(400).json({ error: 'Token does not contain user id.' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await prisma.user.update({ where: { id: userId }, data: { refreshToken: null } });

    return res.status(200).json({ message: 'Logged out successfully.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Unable to logout.' });
  }
};

exports.REFRESH_TOKEN = async (req, res) => {

  try {

    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        error: "Refresh token is required."
      });
    }

    let payload;

    try {

      payload = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET
      );

    } catch (error) {

      return res.status(401).json({
        error: "Invalid or expired refresh token."
      });

    }

    const user = await prisma.user.findUnique({
      where: {
        id: payload.userId
      }
    });

    if (!user) {
      return res.status(404).json({
        error: "User not found."
      });
    }

    if (!user.refreshToken) {
      return res.status(401).json({
        error: "User is logged out."
      });
    }

    if (user.refreshToken !== refreshToken) {
      return res.status(401).json({
        error: "Refresh token mismatch."
      });
    }

    const newAccessToken = createAccessToken({
      userId: user.id,
      email: user.email
    });

    const newRefreshToken = createRefreshToken({
      userId: user.id,
      email: user.email
    });

    await prisma.user.update({
      where: {
        id: user.id
      },
      data: {
        refreshToken: newRefreshToken
      }
    });

    return res.status(200).json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: sanitizeUser(user)
    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: "Unable to refresh access token."
    });

  }

};