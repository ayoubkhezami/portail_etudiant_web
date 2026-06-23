import { apiFetch } from "./api";

// Normalize a selection (array | single id | null) into an array of numeric ids.
// Empty array means "use the whole course".
function toDocumentIds(documentIds) {
  if (documentIds == null) return [];
  const arr = Array.isArray(documentIds) ? documentIds : [documentIds];
  return arr.map((v) => Number(v)).filter((n) => Number.isFinite(n));
}

export async function sendAIChatMessage(sessionId, message) {
  return apiFetch("/ai/chat", {
    method: "POST",
    body: {
      session_id: sessionId,
      message,
    },
  });
}

export async function summarizeCourse(courseId, documentIds = []) {
  return apiFetch("/ai/summarize", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: toDocumentIds(documentIds),
    },
  });
}

export async function generateFlashcards(courseId, documentIds = [], count = 10) {
  return apiFetch("/ai/flashcards", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: toDocumentIds(documentIds),
      count,
    },
  });
}

export async function generateQuiz(courseId, documentIds = [], count = 5) {
  return apiFetch("/ai/quiz", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: toDocumentIds(documentIds),
      count,
    },
  });
}

export async function generateMindmap(courseId, documentIds = []) {
  return apiFetch("/ai/mindmap", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: toDocumentIds(documentIds),
    },
  });
}

export async function getKeypoints(courseId, documentIds = []) {
  return apiFetch("/ai/keypoints", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: toDocumentIds(documentIds),
    },
  });
}

export async function getAIUsage(courseId) {
  return apiFetch(`/ai/usage/${courseId}`);
}

/* -------- Saved generations (persisted per student, per course) -------- */

// List the current user's saved generations for a course (newest first).
// Optional `kind` filters by type (summary | keypoints | flashcards | quiz | mindmap).
export async function listGenerations(courseId, kind = null) {
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : "";
  return apiFetch(`/ai/generations/${courseId}${query}`);
}

// Fetch a single saved generation (owner-only on the backend).
export async function getGeneration(generationId) {
  return apiFetch(`/ai/generation/${generationId}`);
}

export async function deleteGeneration(generationId) {
  return apiFetch(`/ai/generation/${generationId}`, { method: "DELETE" });
}
