const express = require("express");
const db = require("../db");
const auth = require("../middleware/auth");
const validateProfileData = require("../validators/profileValidator");

const router = express.Router();

router.get("/profile", auth, function (request, response) {
  const dbUser = db.getUsers().find((u) => u.login === request.user.login);
  return response.status(200).json({
    success: true,
    data: { user: dbUser || request.user },
  });
});

router.put(
  "/profile/:login",
  auth,
  validateProfileData,
  function (request, response) {
    const userLoginParam = request.params.login;
    const { email, phone, name, password } = request.body;

    if (
      request.user.role !== "admin" &&
      request.user.login !== userLoginParam
    ) {
      return response.status(403).json({
        success: false,
        message: "Доступ запрещен. Вы можете изменять только свой профиль.",
      });
    }

    const fieldsToUpdate = {
      ...(email && { email: email.trim() }),
      ...(phone && { phone: phone.trim() }),
      ...(name && { name: name.trim() }),
      ...(password?.trim() && { password }),
    };
    if (email !== undefined) fieldsToUpdate.email = email.trim();
    if (phone !== undefined) fieldsToUpdate.phone = phone.trim();
    if (name) fieldsToUpdate.name = name.trim();
    if (password && password.trim() !== "") fieldsToUpdate.password = password;

    const updatedUser = db.updateUser(userLoginParam, fieldsToUpdate);
    if (!updatedUser) {
      return response.status(404).json({
        success: false,
        message: "Пользователь не найден в базе данных",
      });
    }

    const { password: _, ...userWithoutPassword } = updatedUser;

    return response.status(200).json({
      success: true,
      message: "Профиль успешно обновлен",
      data: { user: userWithoutPassword },
    });
  },
);

module.exports = router;
