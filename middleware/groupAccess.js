function requireGroupAccess(request, response, next) {
  const { group } = request.params.group ? request.params : request.body;

  if (request.user.role === "admin") {
    return next();
  }

  if (request.user.role === "employee" && request.user.groups.includes(group)) {
    return next();
  }

  return response.status(403).json({ message: "Нет доступа к этой группе" });
}

module.exports = requireGroupAccess;
