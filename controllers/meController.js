const prisma = require('../prismaClient');
const { mapUserToProfile } = require('../utils/userMapper');

exports.getProfile = async (req, res) => {
  try {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized.' });

    let user = req.user;
    if (!user) {
      user = await prisma.user.findUnique({ where: { id: req.userId } });
    }
    if (!user) return res.status(404).json({ error: 'User not found.' });

    return res.status(200).json({ user: mapUserToProfile(user) });
  } catch (err) {
    console.error('getProfile error:', err);
    return res.status(500).json({ error: 'Unable to fetch profile.' });
  }
};
