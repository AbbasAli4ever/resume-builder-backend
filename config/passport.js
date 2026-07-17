const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const prisma = require('../prismaClient');

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = process.env;

// Only register the strategy when Google credentials are configured.
// Google Sign-In is an optional feature; without these vars the /api/auth/google
// routes will simply fail at request time rather than crashing the server on boot.
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL || 'http://localhost:4000/api/auth/google/callback',
        scope: ['profile', 'email'],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails && profile.emails[0] && profile.emails[0].value
            ? profile.emails[0].value.toLowerCase().trim()
            : null;
          const fullName = profile.displayName || (email ? email.split('@')[0] : 'Google User');
          const avatarUrl = profile.photos && profile.photos[0] ? profile.photos[0].value : null;

          if (!email) {
            return done(null, false, { message: 'Google account has no email address.' });
          }

          // 1) Existing user already linked to this Google account.
          let user = await prisma.user.findUnique({ where: { googleId } });
          if (user) {
            return done(null, user);
          }

          // 2) An account with this email exists (local signup) — link Google to it.
          user = await prisma.user.findUnique({ where: { email } });
          if (user) {
            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                googleId,
                provider: 'google',
                is_verifyed: true,
                avatarUrl: user.avatarUrl || avatarUrl,
              },
            });
            return done(null, user);
          }

          // 3) Brand new user — create a password-less Google account.
          user = await prisma.user.create({
            data: {
              fullName,
              email,
              googleId,
              provider: 'google',
              is_verifyed: true,
              password: null,
              avatarUrl,
            },
          });

          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );
} else {
  console.warn('Google OAuth not configured: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are missing.');
}

module.exports = passport;
