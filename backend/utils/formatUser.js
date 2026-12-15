const formatUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive !== false,
    mustChangePassword: Boolean(user.mustChangePassword),
    createdAt: user.createdAt
});

module.exports = { formatUser };
