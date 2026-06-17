/**
 * Centralized role / access-control helpers.
 * Keeps permission logic in one place so the UI can gate consistently.
 */

export const ROLES = {
  ADMIN: "admin",
  TEACHER: "teacher",
  STUDENT: "student",
};

export function isAdmin(user) {
  return user?.role === ROLES.ADMIN;
}

export function isTeacher(user) {
  return user?.role === ROLES.TEACHER;
}

export function isStudent(user) {
  return user?.role === ROLES.STUDENT;
}

/** Admins manage everything; teachers manage only their own courses. */
export function canManageCourse(user, course) {
  if (isAdmin(user)) return true;
  if (isTeacher(user) && course && course.teacher_id === user?.id) return true;
  return false;
}

/** Who can manage documents / exercises of a course. */
export function canManageContent(user, course) {
  return canManageCourse(user, course);
}

/** Students can submit work to a course they are enrolled in. */
export function canSubmitWork(user) {
  return isStudent(user);
}

/** Can create/edit/delete calendar events. */
export function canManageCalendar(user) {
  return isAdmin(user) || isTeacher(user);
}

/** Capability map for quick boolean checks: can(user, "manage:courses"). */
export function can(user, capability, ctx = {}) {
  switch (capability) {
    case "manage:courses":
      return isAdmin(user);
    case "assign:students":
      return isAdmin(user);
    case "manage:course":
      return canManageCourse(user, ctx.course);
    case "manage:content":
      return canManageContent(user, ctx.course);
    case "manage:calendar":
      return canManageCalendar(user);
    case "submit:work":
      return canSubmitWork(user);
    default:
      return false;
  }
}

const ROLE_LABELS = {
  admin: "Administrateur",
  teacher: "Enseignant",
  student: "Étudiant",
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || "Membre";
}
