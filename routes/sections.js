const express = require("express");
const db = require("../db");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");

const router = express.Router();

function parseFullName(fullName) {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/);
  return {
    lastName: parts[0] || "",
    firstName: parts[1] || "",
    patronymic: parts.slice(2).join(" ") || "",
  };
}

router.get("/sections", auth, function (request, response) {
  response.json(db.getSections());
});

router.get(
  "/marking-types",
  auth,
  requireRole("admin", "employee"),
  (req, res) => {
    const types = [
      { id: "sections", label: "Секции", icon: "🏋️" },
      { id: "halls", label: "Залы ГАСУ", icon: "🏛️" },
      { id: "external", label: "Сторонние организации", icon: "🏢" },
    ];
    res.json(types);
  },
);

router.post(
  "/sections",
  auth,
  requireRole("admin"),
  function (request, response) {
    const sectionName = String(request.body?.sectionName || "").trim();

    if (!sectionName) {
      return response
        .status(400)
        .json({ message: "Нужно указать название секции" });
    }

    const created = db.saveSection({
      sectionName,
    });

    return response.status(201).json(created);
  },
);

router.post(
  "/sections/:id/register",
  auth,
  requireRole("student"),
  function (request, response) {
    const sectionId = request.params.id;
    const body = request.body || {};

    const section = db
      .getSections()
      .find((item) => Number(item.sectionId) === Number(sectionId));

    if (!section) {
      return response.status(404).json({ message: "Секция не найдена" });
    }

    const studentLogin =
      request.user?.login || request.user?.studentID || body.studentId;

    if (!studentLogin) {
      return response
        .status(400)
        .json({ message: "Не удалось определить студента" });
    }

    const user = db.getUserByLogin(studentLogin);
    if (!user) {
      return response
        .status(400)
        .json({ message: "Пользователь не найден в системе" });
    }

    const { lastName, firstName, patronymic } = parseFullName(
      request.user?.name || user.name || "",
    );

    const existing = db
      .getApplications()
      .find(
        (app) =>
          Number(app.sectionId) === Number(sectionId) &&
          app.studentLogin === studentLogin,
      );

    if (existing && existing.status === "pending") {
      return response
        .status(409)
        .json({ message: "Заявка на эту секцию уже отправлена" });
    }

    if (existing && existing.status === "approved") {
      return response
        .status(409)
        .json({ message: "Студент уже зачислен в эту секцию" });
    }

    const application = db.saveApplication({
      sectionId: Number(sectionId),
      sectionName: section.sectionName,
      studentLogin,
      lastName,
      firstName,
      patronymic,
      faculty: body.faculty || "",
      course: body.course || "",
      direction: body.direction || "",
      experience: body.experience || "",
      height: body.height || "",
      weight: body.weight || "",
      achievements: body.achievements || "",
      motivation: body.motivation || "",
      status: "pending",
    });

    return response.status(201).json(application);
  },
);
router.get(
  "/sections/:id/applications",
  auth,
  requireRole("admin", "employee"),
  function (request, response) {
    response.json(db.getSectionApplications(request.params.id));
  },
);

router.put(
  "/sections/applications/:id/status",
  auth,
  requireRole("admin", "employee"),
  function (request, response) {
    const status = request.body.status;
    if (!["pending", "approved", "rejected"].includes(status)) {
      return response.status(400).json({ message: "Неверный статус" });
    }

    const updated = db.updateApplicationStatus(request.params.id, status);
    if (!updated) {
      return response.status(404).json({ message: "Заявка не найдена" });
    }

    return response.json(updated);
  },
);

router.get(
  "/sections/applications/count",
  auth,
  requireRole("admin", "employee"),
  function (request, response) {
    response.json({ count: db.getApplicationsCount() });
  },
);

router.delete(
  "/sections/:id",
  auth,
  requireRole("admin"),
  function (request, response) {
    const deleted = db.deleteSection(request.params.id);

    if (!deleted) {
      return response.status(404).json({ message: "Секция не найдена" });
    }

    return response.json({ message: "Секция удалена" });
  },
);

router.get("/applications", auth, function (request, response) {
  const user = request.user;
  if (!user) {
    return response.status(401).json({ message: "Неавторизован" });
  }

  const apps = db.getApplications();
  if (user.role === "student") {
    const studentLogin = user.login || user.studentID;
    return response.json(
      apps.filter((app) => app.studentLogin === studentLogin),
    );
  }

  if (!["admin", "employee", "teacher"].includes(user.role)) {
    return response.status(403).json({ message: "Доступ запрещён" });
  }

  response.json(apps);
});

module.exports = router;
