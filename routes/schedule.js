const express = require("express");
const multer = require("multer");
const xlsx = require("xlsx");
const fs = require("fs");
const path = require("path");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");
const db = require("../db");

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, "../uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({ dest: UPLOAD_DIR });

function parseDateCell(cell) {
  if (cell === null || cell === undefined || cell === "") return null;

  if (typeof cell === "number") {
    const parsed = xlsx.SSF.parse_date_code(cell);
    return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
  }

  const str = String(cell).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const parts = str.split(".");
  if (parts.length === 3) {
    const [d, m, y] = parts;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return null;
}

function extractDatesFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".txt") {
    return fs
      .readFileSync(filePath, "utf-8")
      .split(/\r?\n/)
      .map((line) => parseDateCell(line.trim()))
      .filter(Boolean);
  }

  const workbook = xlsx.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: null });

  const rowDates = (rows[0] || [])
    .map((cell) => parseDateCell(cell))
    .filter(Boolean);

  if (rowDates.length > 0) return rowDates;

  return rows
    .map((row) => parseDateCell(row?.[0]))
    .filter(Boolean);
}

function userCanEditGroup(user, sectionId, group) {
  const section = db.getSections().find((s) => String(s.id) === String(sectionId));
  if (!section || !section.groups.includes(group)) return false;
  if (user.role === "admin") return true;
  return user.role === "employee" && (user.groups || []).includes(group);
}

router.post(
  "/schedule/:sectionId/group/:group/upload",
  auth,
  requireRole("employee", "admin"),
  upload.single("file"),
  function (req, res) {
    try {
      const { sectionId } = req.params;
      const group = decodeURIComponent(req.params.group);

      if (!req.file) {
        return res.status(400).json({ message: "Файл не загружен" });
      }

      if (!userCanEditGroup(req.user, sectionId, group)) {
        fs.unlinkSync(req.file.path);
        return res.status(403).json({ message: "Нет доступа к этой группе" });
      }

      const dates = [...new Set(extractDatesFromFile(req.file.path))].sort();

      if (dates.length === 0) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "В файле нет дат" });
      }

      db.saveGroupSchedule(sectionId, group, dates);
      fs.unlinkSync(req.file.path);

      return res.json({ success: true, dates });
    } catch (err) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      console.error(err);
      return res.status(500).json({ message: "Ошибка загрузки расписания" });
    }
  },
);

router.get("/schedule/:sectionId/group/:group", auth, function (req, res) {
  const group = decodeURIComponent(req.params.group);
  res.json(db.getGroupSchedule(req.params.sectionId, group));
});

module.exports = router;
