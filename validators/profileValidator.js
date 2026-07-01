function validateProfileData(req, res, next) {
  const { email, phone, name, password } = req.body || {};
  const errors = [];

  if (email !== undefined && email !== null) {
    const trimmedEmail = String(email).trim();
    if (trimmedEmail !== "") {
      const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!re.test(trimmedEmail)) {
        errors.push({ field: "email", message: "Неверный формат почты" });
      }
    } else {
      errors.push({ field: "email", message: "Почта не может быть пустой" });
    }
  }

  if (phone !== undefined && phone !== null) {
    const trimmedPhone = String(phone).trim();
    if (trimmedPhone !== "") {
      const digits = trimmedPhone.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 11) {
        errors.push({
          field: "phone",
          message: "Телефон должен содержать 10-11 цифр",
        });
      }
    }
  }

  if (name !== undefined && name !== null) {
    const trimmedName = String(name).trim();
    if (trimmedName === "") {
      errors.push({ field: "name", message: "ФИО не может быть пустым" });
    } else if (trimmedName.length < 3) {
      errors.push({ field: "name", message: "ФИО слишком короткое" });
    }
  }

  if (password !== undefined && password !== null) {
    const trimmedPassword = String(password).trim();
    if (trimmedPassword !== "" && trimmedPassword.length < 6) {
      errors.push({
        field: "password",
        message: "Пароль должен быть не короче 6 символов",
      });
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Ошибка валидации данных",
      errors,
    });
  }

  next();
}

module.exports = validateProfileData;
