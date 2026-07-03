import { apiFetch } from "./api";
import { getToken } from "./token";

export async function getCourseDocuments(courseId) {
  return apiFetch(`/documents/course/${courseId}`);
}

export async function getDocumentById(documentId) {
  return apiFetch(`/documents/${documentId}`);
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

export async function updateDocumentPermissions(documentId, payload) {
  return apiFetch(`/documents/${documentId}/permissions`, {
    method: "PATCH",
    body: payload,
  });
}

export async function downloadDocument(documentId, filename = null) {
  const headers = new Headers({ Accept: "application/octet-stream" });
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`http://127.0.0.1:8000/documents/${documentId}/download`, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    const text = await res.text();
    let detail = text || res.statusText;
    try {
      const parsed = text ? JSON.parse(text) : null;
      detail = parsed?.detail || parsed || detail;
    } catch {
      // keep text fallback
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }

  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename || "document";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export async function openDocumentPreview(documentId) {
  const headers = new Headers({ Accept: "application/octet-stream" });
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`http://127.0.0.1:8000/documents/${documentId}/download`, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    const text = await res.text();
    let detail = text || res.statusText;
    try {
      const parsed = text ? JSON.parse(text) : null;
      detail = parsed?.detail || parsed || detail;
    } catch {
      // keep text fallback
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }

  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const tab = window.open(objectUrl, "_blank", "noopener,noreferrer");
  if (!tab) {
    window.URL.revokeObjectURL(objectUrl);
    throw new Error("Impossible d'ouvrir l'aperçu du document.");
  }
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);
}
