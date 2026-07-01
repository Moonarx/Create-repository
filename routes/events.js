const express = require("express");
const db = require("../db");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/role");

const router = express.Router();

router.get("/events", auth, function (request, response) {
  response.json(db.getEvents());
});

router.post(
  "/events",
  auth,
  requireRole("employee", "admin"),
  function (request, response) {
    const event = request.body;

    if (!event.title || !event.date || !event.time) {
      return response
        .status(400)
        .json({ message: "Нужно указать title, date и time" });
    }

    event.authorId = request.user?.login || null;
    const saved = db.saveEvents(event);

    response.status(201).json(saved);
  },
);

router.delete(
  "/events/:id",
  auth,
  requireRole("employee", "admin"),
  function (request, response) {
    const deleted = db.deleteEvent(request.params.id);

    if (!deleted) {
      return response.status(404).json({ message: "Событие не найдено" });
    }

    return response.json({ message: "Событие удалено" });
  },
);

module.exports = router;
