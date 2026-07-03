import { apiFetch } from "./api";
import { getToken } from "./token";

function pad(value) {
  return String(value).padStart(2, "0");
}

export function toDateTimeLocalValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-") + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toApiDateTimeValue(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export async function getCourseDocuments(courseId) {
  return apiFetch(`/documents/course/${courseId}`);
}

export async function getDocumentById(documentId) {
  return apiFetch(`/documents/${documentId}`);
}

export async function getDocumentComments(documentId) {
  return apiFetch(`/documents/${documentId}/comments`);
}

export async function uploadDocument(courseId, file) {
  const formData = new FormData();
  formData.append("file", file);

  return apiFetch(`/documents/course/${courseId}`, {
    method: "POST",
    body: formData,
  });
}

export async function deleteDocument(documentId) {
  return apiFetch(`/documents/${documentId}`, {
    method: "DELETE",
  });
}

async function fetchDocumentBlob(path) {
  const headers = new Headers({ Accept: "application/octet-stream" });
  const token = getToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`http://127.0.0.1:8000${path}`, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data?.detail || detail;
    } catch {
      // ignore parse failures and use status text
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }

  return res.blob();
}

export async function getDocumentContentBlob(documentId, mode = "view") {
  return fetchDocumentBlob(`/documents/${documentId}/content?mode=${encodeURIComponent(mode)}`);
}

export async function downloadDocumentFile(documentId) {
  const blob = await fetchDocumentBlob(`/documents/${documentId}/download`);
  return blob;
}

export async function updateDocumentPermissions(documentId, payload) {
  return apiFetch(`/documents/${documentId}/permissions`, {
    method: "PATCH",
    body: {
      ...payload,
      available_from: toApiDateTimeValue(payload.available_from),
      available_until: toApiDateTimeValue(payload.available_until),
    },
  });
}

export async function createDocumentComment(documentId, content) {
  return apiFetch(`/documents/${documentId}/comments`, {
    method: "POST",
    body: { content },
  });
}

export function isDocumentVisibleToStudent(document, { isEnrolled = true } = {}) {
  if (!document) return false;
  if (!document.is_published) return false;

  const now = new Date();
  const availableFrom = document.available_from ? new Date(document.available_from) : null;
  const availableUntil = document.available_until ? new Date(document.available_until) : null;

  if (availableFrom && !Number.isNaN(availableFrom.getTime()) && now < availableFrom) {
    return false;
  }

  if (availableUntil && !Number.isNaN(availableUntil.getTime()) && now > availableUntil) {
    return false;
  }

  if (document.restricted_to_enrolled_students && !isEnrolled) {
    return false;
  }

  return true;
}
