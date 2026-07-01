const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const auth = require("./middleware/auth");
const db = require("./db");

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.use(require("./routes/profile"));
app.use(require("./routes/schedule"));
app.use(require("./routes/certification"));
app.use(require("./routes/events"));
app.use(require("./routes/sections"));

console.log("Profile:", require("./routes/profile"));
console.log("Schedule:", require("./routes/schedule"));
console.log("Certification:", require("./routes/certification"));
console.log("Events:", require("./routes/events"));
console.log("Sections:", require("./routes/sections"));

app.get("/", function (request, response) {
  response.send("server start");
});

// ===== НОВЫЙ ЭНДПОИНТ ДЛЯ ПОЛУЧЕНИЯ db.json =====
app.get("/api/db", function (req, res) {
  try {
    const dbPath = path.join(__dirname, "db.json");
    
    // Проверяем существует ли файл
    if (!fs.existsSync(dbPath)) {
      console.error("Файл db.json не найден по пути:", dbPath);
      return res.status(404).json({ error: "Файл данных не найден" });
    }

    const data = fs.readFileSync(dbPath, "utf8");
    const jsonData = JSON.parse(data);
    
    res.setHeader("Content-Type", "application/json");
    res.json(jsonData);
  } catch (error) {
    console.error("Ошибка чтения db.json:", error);
    res.status(500).json({ 
      error: "Ошибка загрузки данных",
      details: error.message 
    });
  }
});

// ===== ЭНДПОИНТ ДЛЯ НАСТРОЕК FOOTER =====
app.get("/api/settings/footer", function (req, res) {
  try {
    // Можно вернуть статические данные или из db.json
    const footerSettings = {
      phone: "+7 (812) 123-45-67",
      email: "sport@spbgasu.ru",
      address: "г. Санкт-Петербург, ул. 2-я Красноармейская, д. 4",
      workHours: "Пн-Пт: 9:00 - 18:00",
      siteName: "ГАСУSport",
      copyright: "Все права защищены"
    };
    res.json(footerSettings);
  } catch (error) {
    console.error("Ошибка загрузки настроек footer:", error);
    res.status(500).json({ error: "Ошибка загрузки данных" });
  }
});

app.post("/login", function (request, response) {
  const { login, password } = request.body;
  const users = db.getUsers();
  const user = users.find((u) => u.login === login && u.password === password);

  if (!user) {
    return response.status(401).json({ message: "Неверный логин или пароль" });
  }

  const groups = user.groups || (user.group ? [user.group] : []);
  const group = user.group || groups[0] || null;
  const token = jwt.sign(
    {
      login: user.login,
      role: user.role,
      name: user.name,
      groups,
      group,
    },
    "SECRET_KEY",
    { expiresIn: "7d" },
  );

  return response.json({
    token,
    role: user.role,
    name: user.name,
    groups,
    group,
  });
});

app.get("/certification", auth, function (request, response) {
  response.json({ message: "certification" });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res
    .status(500)
    .json({ success: false, message: "Внутренняя ошибка сервера" });
});

app.listen(PORT, function () {
  console.log("server start: localhost:" + PORT);
});