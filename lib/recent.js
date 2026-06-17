/**
 * Tracks recently-visited courses in localStorage (most-recent first).
 */

const KEY = "recent_courses";
const MAX = 8;

export function getRecentCourses() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function pushRecentCourse(course) {
  if (typeof window === "undefined" || !course?.id) return;

  const entry = {
    id: course.id,
    title: course.title,
    code: course.code,
    description: course.description,
    is_active: course.is_active,
    teacher_id: course.teacher_id,
    visited_at: Date.now(),
  };

  const existing = getRecentCourses().filter((c) => c.id !== course.id);
  const next = [entry, ...existing].slice(0, MAX);

  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
}
