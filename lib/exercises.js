/**
 * Local exercises store (localStorage), keyed by course.
 *
 * NOTE: the backend has no /exercises route yet, so exercises are persisted
 * client-side. Swap these functions for apiFetch calls once the API exists —
 * the calling components already treat them as async.
 */

const KEY = "course_exercises";

function readAll() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

function writeAll(data) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
}

export async function getExercises(courseId) {
  const all = readAll();
  return all[courseId] || [];
}

export async function saveExercise(courseId, exercise) {
  const all = readAll();
  const list = all[courseId] || [];

  if (exercise.id) {
    const idx = list.findIndex((e) => e.id === exercise.id);
    if (idx >= 0) list[idx] = exercise;
  } else {
    list.push({ ...exercise, id: `ex_${list.length + 1}_${courseId}` });
  }

  all[courseId] = list;
  writeAll(all);
  return list;
}

export async function deleteExercise(courseId, exerciseId) {
  const all = readAll();
  all[courseId] = (all[courseId] || []).filter((e) => e.id !== exerciseId);
  writeAll(all);
  return all[courseId];
}
