const jwt = require("jsonwebtoken");

function auth(request, response, next) {
  const authHeader = request.headers.authorization;

  if (!authHeader) {
    return response.status(401).json({
      message: "Нет токена",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    request.user = jwt.verify(token, "SECRET_KEY");
    next();
  } catch {
    return response.status(401).json({
      message: "Неверный токен",
    });
  }
}

module.exports = auth;
