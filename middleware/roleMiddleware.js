/**
 * Restricts route access to users whose role is included in the allowed list.
 * Must always be mounted after authMiddleware.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: you do not have permission to perform this action',
    });
  }
  return next();
};

module.exports = { authorize };
