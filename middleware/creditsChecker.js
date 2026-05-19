const prisma = require('../prismaClient');

async function creditsChecker(req, res, next) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // If user has free trials remaining, consume one and allow
    if (typeof user.freeTrials === 'number' && user.freeTrials > 0) {
      await prisma.user.update({ where: { id: userId }, data: { freeTrials: { decrement: 1 } } });
      req.creditSource = { type: 'freeTrials' };
      return next();
    }

    // No free trials; if subscriptions flag is false, deny
    if (!user.subscriptions) {
      return res.status(403).json({ error: 'Insufficient credits' });
    }

    // Find an active subscription with remaining tries
    const now = new Date();
    const subscription = await prisma.subscription.findFirst({
      where: {
        userId,
        noOfTries: { gt: 0 },
        expiryDate: { gte: now },
      },
      orderBy: { startDate: 'desc' },
    });

    if (!subscription) {
      return res.status(403).json({ error: 'Insufficient credits' });
    }

    // Consume one try from the subscription
    await prisma.subscription.update({ where: { id: subscription.id }, data: { noOfTries: { decrement: 1 } } });
    req.creditSource = { type: 'subscription', subscriptionId: subscription.id };
    return next();
  } catch (err) {
    console.error('creditsChecker error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

module.exports = creditsChecker;
