function mapUserToProfile(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    provider: user.provider,
    is_verifyed: user.is_verifyed,
    subscriptions: user.subscriptions,
    freeTrials: user.freeTrials,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

module.exports = { mapUserToProfile };
