/**
 * Caches AI generation results in localStorage so re-opening a result
 * (summary / keypoints / flashcards / quiz / mindmap) doesn't re-hit the API.
 *
 * Keyed by course + document + type. Invalidate a course's cache whenever its
 * documents change (upload/delete) so cached results never go stale silently.
 */

const KEY = "ai_result_cache";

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

function cacheKey(courseId, documentId, type) {
  return `${courseId}:${documentId ?? "all"}:${type}`;
}

/** Returns { data, ts } or null. */
export function getCachedAI(courseId, documentId, type) {
  const all = readAll();
  return all[cacheKey(courseId, documentId, type)] || null;
}

export function setCachedAI(courseId, documentId, type, data) {
  const all = readAll();
  all[cacheKey(courseId, documentId, type)] = { data, ts: Date.now() };
  writeAll(all);
}

/**
 * List every cached generation for a course, most-recent first.
 * Returns [{ key, type, docKey, data, ts }].
 * `docKey` is "all" (whole course) or a comma-joined list of document ids.
 */
export function listCachedAI(courseId) {
  const all = readAll();
  const prefix = `${courseId}:`;
  const entries = [];

  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(prefix)) continue;
    const rest = k.slice(prefix.length); // "<docKey>:<type>"
    const idx = rest.lastIndexOf(":");
    if (idx < 0) continue;
    entries.push({
      key: k,
      docKey: rest.slice(0, idx),
      type: rest.slice(idx + 1),
      data: v?.data,
      ts: v?.ts || 0,
    });
  }

  entries.sort((a, b) => b.ts - a.ts);
  return entries;
}

/** Drop every cached result for a course (call when its documents change). */
export function clearCourseAICache(courseId) {
  const all = readAll();
  const prefix = `${courseId}:`;
  let changed = false;

  for (const k of Object.keys(all)) {
    if (k.startsWith(prefix)) {
      delete all[k];
      changed = true;
    }
  }

  if (changed) writeAll(all);
}
