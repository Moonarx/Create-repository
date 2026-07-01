const express = require("express");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");
const db = require("../db");

const router = express.Router();

function parseGroupParam(param) {
  const decoded = decodeURIComponent(param);
  const colonIdx = decoded.indexOf(":");
  if (colonIdx === -1) {
    return { sectionId: null, group: decoded };
  }
  return {
    sectionId: Number(decoded.slice(0, colonIdx)),
    group: decoded.slice(colonIdx + 1),
  };
}

function userHasGroupAccess(user, group) {
  if (user.role === "admin") return true;
  if (user.role === "employee") {
    return (user.groups || []).includes(group);
  }
  if (user.role === "student") {
    if (user.group === group) return true;
    return (user.groups || []).includes(group);
  }
  return false;
}

router.get("/my-groups", auth, (req, res) => {
  const sections = db.getSections() || [];
  const user = req.user;
  
  const allGroups = sections.flatMap((s) =>
    (Array.isArray(s.sectionGroups) ? s.sectionGroups : []).map((g) => ({
      key: `${s.sectionId}:${g}`,
      sectionId: s.sectionId,
      group: g,
      label: `${s.sectionName} — ${g}`,
    })),
  );

  if (user.role === "admin") {
    return res.json(allGroups);
  }

  if (user.role === "employee") {
    const allowed = new Set(user.groups || []);
    return res.json(allGroups.filter((g) => allowed.has(g.group)));
  }

  res.json([]);
});

router.get("/certification/group/:group", auth, function (request, response) {
  const { sectionId, group } = parseGroupParam(request.params.group);

  if (!userHasGroupAccess(request.user, group)) {
    return response.status(403).json({ message: "Нет доступа к этой группе" });
  }

  const students = db.getStudents();
  const attendance = db.getAttendance();

  const studentsInGroup = students
    .map((s) => {
      const membership = s.memberships.find((m) => {
        if (sectionId !== null && !Number.isNaN(sectionId)) {
          return String(m.sectionId) === String(sectionId) && m.group === group;
        }
        return m.group === group;
      });
      if (!membership) return null;
      return { student: s, sectionId: membership.sectionId };
    })
    .filter(Boolean);

  const result = studentsInGroup.map(({ student, sectionId: sid }) => {
    const sectionDates = db.getGroupSchedule(sid, group);
    const studentAttendance = (attendance[student.id] || {})[sid] || {};

    const presentCount = sectionDates.filter(
      (date) => studentAttendance[date] === "present",
    ).length;
    const percent =
      sectionDates.length > 0
        ? Math.round((presentCount / sectionDates.length) * 100)
        : 0;

    return {
      id: student.id,
      name: student.name,
      sectionId: sid,
      group,
      attendance: studentAttendance,
      presentCount,
      totalCount: sectionDates.length,
      percent,
      scheduleDates: sectionDates,
    };
  });

  response.json(result);
});

router.post(
  "/certification/students/:id/attendance",
  auth,
  requireRole("employee", "admin"),
  function (request, response) {
    const { id } = request.params;
    const { sectionId, date, status, group } = request.body;

    const students = db.getStudents();
    const student = students.find((s) => String(s.id) === String(id));
    if (!student) {
      return response.status(404).json({ message: "Студент не найден" });
    }

    if (!userHasGroupAccess(request.user, group)) {
      return response
        .status(403)
        .json({ message: "Нет доступа к этой группе" });
    }

    const membership = student.memberships.find(
      (m) => String(m.sectionId) === String(sectionId) && m.group === group,
    );
    if (!membership) {
      return response
        .status(400)
        .json({ message: "Студент не состоит в этой группе/секции" });
    }

    const attendance = db.getAttendance();

    if (!attendance[id]) attendance[id] = {};
    if (!attendance[id][sectionId]) attendance[id][sectionId] = {};

    if (status === null) {
      delete attendance[id][sectionId][date];
    } else {
      attendance[id][sectionId][date] = status;
    }

    db.saveAttendance(attendance);
    response.json({ success: true });
  },
);

module.exports = router;
