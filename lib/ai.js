import { apiFetch } from "./api";

function normalizeDocumentIds(documentSelection = null) {
  if (Array.isArray(documentSelection)) {
    return documentSelection.length > 0 ? documentSelection : null;
  }
  return documentSelection ? [documentSelection] : null;
}

export async function sendAIChatMessage(sessionId, message, documentIds = null) {
  return apiFetch("/ai/chat", {
    method: "POST",
    body: {
      session_id: sessionId,
      message,
      document_ids: documentIds,
    },
  });
}

export async function summarizeCourse(courseId, documentSelection = null) {
  return apiFetch("/ai/summarize", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: normalizeDocumentIds(documentSelection),
    },
  });
}

export async function generateFlashcards(courseId, documentSelection = null, count = 10) {
  return apiFetch("/ai/flashcards", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: normalizeDocumentIds(documentSelection),
      count,
    },
  });
}

export async function generateQuiz(courseId, documentSelection = null, count = 5) {
  return apiFetch("/ai/quiz", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: normalizeDocumentIds(documentSelection),
      count,
    },
  });
}

export async function generateMindmap(courseId, documentSelection = null) {
  return apiFetch("/ai/mindmap", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: normalizeDocumentIds(documentSelection),
    },
  });
}

export async function getKeypoints(courseId, documentSelection = null) {
  return apiFetch("/ai/keypoints", {
    method: "POST",
    body: {
      course_id: courseId,
      document_ids: normalizeDocumentIds(documentSelection),
    },
  });
}

export async function getAIUsage(courseId) {
  return apiFetch(`/ai/usage/${courseId}`);
}
