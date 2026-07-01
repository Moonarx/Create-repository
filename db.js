const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "db.json");

function readDb() {
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}
function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getUsers() {
  return readDb().users;
}

function updateUser(login, fieldsToUpdate) {
  const db = readDb();
  if (!Array.isArray(db.users)) return null;

  const userIndex = db.users.findIndex((u) => u.login === login);
  if (userIndex === -1) return null;

  db.users[userIndex] = Object.assign({}, db.users[userIndex], fieldsToUpdate);

  writeDb(db);
  return db.users[userIndex];
}

function getSections() {
  return readDb().sections;
}
function getStudents() {
  return readDb().students;
}
function getSchedule() {
  return readDb().schedule;
}
function getEvents() {
  return readDb().events || [];
}
function getApplications() {
  return readDb().applications || [];
}
function getUserByLogin(login) {
  const db = readDb();
  if (!Array.isArray(db.users)) return null;
  return db.users.find((user) => user.login === login);
}

function getSectionApplications(sectionId) {
  return getApplications().filter(
    (application) => Number(application.sectionId) === Number(sectionId),
  );
}

function getApplicationsCount() {
  return getApplications().filter(
    (application) => application.status === "pending",
  ).length;
}

function saveApplication(application) {
  const db = readDb();
  if (!db.applications) db.applications = [];

  const maxId = db.applications.reduce((max, item) => {
    const id = Number(item.id) || 0;
    return id > max ? id : max;
  }, 0);

  const saved = {
    ...application,
    id: maxId + 1,
    status: application.status || "pending",
    createdAt: new Date().toISOString(),
  };

  db.applications.push(saved);
  writeDb(db);
  return saved;
}

function addStudentMembership(
  studentLogin,
  sectionId,
  group = "",
  studentName = "",
) {
  const db = readDb();
  if (!Array.isArray(db.students)) db.students = [];

  const user = getUserByLogin(studentLogin);
  if (!user) {
    return null;
  }

  const membership = {
    sectionId: Number(sectionId),
    group: group || "",
  };

  const student = db.students.find(
    (item) => item.studentLogin === studentLogin,
  );

  if (student) {
    if (!Array.isArray(student.memberships)) student.memberships = [];
    const exists = student.memberships.some(
      (item) => Number(item.sectionId) === Number(sectionId),
    );
    if (!exists) {
      student.memberships.push(membership);
      student.name = user.name || student.name;
      writeDb(db);
    }
    return student;
  }

  const maxId = db.students.reduce((max, item) => {
    const id = Number(item.id) || 0;
    return id > max ? id : max;
  }, 0);

  const newStudent = {
    id: maxId + 1,
    studentLogin,
    name: user.name || studentName || "",
    memberships: [membership],
  };

  db.students.push(newStudent);
  writeDb(db);
  return newStudent;
}

function removeStudentMembership(studentLogin, sectionId) {
  const db = readDb();
  if (!Array.isArray(db.students)) return false;

  const student = db.students.find(
    (item) => item.studentLogin === studentLogin,
  );
  if (!student || !Array.isArray(student.memberships)) return false;

  const newMemberships = student.memberships.filter(
    (item) => Number(item.sectionId) !== Number(sectionId),
  );

  if (newMemberships.length === student.memberships.length) return false;

  student.memberships = newMemberships;
  writeDb(db);
  return true;
}

function updateApplicationStatus(applicationId, status) {
  const db = readDb();
  if (!Array.isArray(db.applications)) return null;

  const applicationIndex = db.applications.findIndex(
    (application) => Number(application.id) === Number(applicationId),
  );
  if (applicationIndex === -1) return null;

  const application = db.applications[applicationIndex];
  const previousStatus = application.status;
  application.status = status;
  db.applications[applicationIndex] = application;
  writeDb(db);

  if (status === "approved" && previousStatus !== "approved") {
    const section = db.sections?.find(
      (item) => Number(item.sectionId) === Number(application.sectionId),
    );
    const group = Array.isArray(section?.sectionGroups)
      ? section.sectionGroups[0] || ""
      : "";

    addStudentMembership(
      application.studentLogin,
      application.sectionId,
      group,
      `${application.lastName || ""} ${application.firstName || ""}`.trim(),
    );
  }

  if (previousStatus === "approved" && status !== "approved") {
    removeStudentMembership(application.studentLogin, application.sectionId);
  }

  return application;
}

function saveSection(section) {
  const db = readDb();
  if (!Array.isArray(db.sections)) db.sections = [];

  const maxId = db.sections.reduce((max, item) => {
    const id = Number(item.sectionId) || 0;
    return id > max ? id : max;
  }, 0);

  const saved = {
    sectionId: maxId + 1,
    sectionName: section.sectionName,
  };

  db.sections.push(saved);
  writeDb(db);
  return saved;
}

function deleteSection(sectionId) {
  const db = readDb();
  if (!Array.isArray(db.sections)) return false;

  const id = Number(sectionId);
  const newSections = db.sections.filter(
    (section) => Number(section.sectionId) !== id,
  );

  if (newSections.length === db.sections.length) {
    return false;
  }

  db.sections = newSections;
  writeDb(db);
  return true;
}

function saveEvents(event) {
  const db = readDb();
  if (!db.events) db.events = [];

  const maxId = db.events.reduce((max, item) => {
    const id = Number(item.eventId) || 0;
    return id > max ? id : max;
  }, 0);

  event.eventId = maxId + 1;
  db.events.push(event);
  writeDb(db);

  return event;
}

function deleteEvent(eventId) {
  const db = readDb();
  if (!Array.isArray(db.events)) return false;

  const id = Number(eventId);
  const newEvents = db.events.filter((event) => Number(event.eventId) !== id);

  if (newEvents.length === db.events.length) {
    return false;
  }

  db.events = newEvents;
  writeDb(db);
  return true;
}

function getGroupSchedule(sectionId, group) {
  const schedule = getSchedule();
  const section = schedule[sectionId];
  if (!section) return [];
  if (Array.isArray(section)) return section;
  return section[group] || [];
}

function saveGroupSchedule(sectionId, group, dates) {
  const db = readDb();
  if (!db.schedule) db.schedule = {};
  if (!db.schedule[sectionId] || Array.isArray(db.schedule[sectionId])) {
    db.schedule[sectionId] = {};
  }
  db.schedule[sectionId][group] = dates;
  writeDb(db);
}
function getAttendance() {
  return readDb().attendance;
}

function saveSchedule(schedule) {
  const db = readDb();
  db.schedule = schedule;
  writeDb(db);
}
function saveAttendance(attendance) {
  const db = readDb();
  db.attendance = attendance;
  writeDb(db);
}

module.exports = {
  readDb,
  writeDb,
  getUsers,
  updateUser,
  getSections,
  getStudents,
  getSchedule,
  getGroupSchedule,
  getAttendance,
  saveSchedule,
  saveGroupSchedule,
  saveAttendance,
  getEvents,
  saveEvents,
  deleteEvent,
  getSections,
  saveSection,
  deleteSection,
  getUserByLogin,
  getApplications,
  getSectionApplications,
  getApplicationsCount,
  saveApplication,
  updateApplicationStatus,
  addStudentMembership,
  removeStudentMembership,
};
