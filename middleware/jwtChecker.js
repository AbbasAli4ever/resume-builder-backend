const { verifyAccessToken } = require('../utils/jwt');
const prisma = require('../prismaClient');

async function jwtChecker(req, res, next) {
  try {
    const authHeader = req.headers.authorization || req.body.token || req.query.token;
    if (!authHeader) return res.status(401).json({ error: 'JWT token required' });

    let token = authHeader;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.split(' ')[1];
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const userId = payload.userId || payload.id;
    if (!userId) return res.status(400).json({ error: 'Token does not contain user id' });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.refreshToken) {
      return res.status(401).json({ error: 'Logged out' });
    }

    req.userId = userId;
    req.user = user;
    next();
  } catch (err) {
    console.error('JWT checker error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

module.exports = jwtChecker;
