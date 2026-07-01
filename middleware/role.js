function requireRole(...roles) {
  return function (request, response, next) {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ message: "Недостаточно прав" });
    }
    next();
  };
}
module.exports = requireRole;
