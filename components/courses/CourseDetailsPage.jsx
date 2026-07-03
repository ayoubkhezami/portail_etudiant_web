"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import AIResultModal from "@/components/ai/AIResultModal";
import Modal from "@/components/ui/Modal";
import {
  getCourseDocuments,
  uploadDocument,
  isDocumentVisibleToStudent,
  getDocumentContentBlob,
  downloadDocumentFile,
  getDocumentComments,
  createDocumentComment,
} from "@/lib/documents";
import { getExercises } from "@/lib/exercises";
import {
  summarizeCourse,
  getKeypoints,
  generateFlashcards,
  generateQuiz,
  generateMindmap,
} from "@/lib/ai";
import { canManageCourse, isStudent } from "@/lib/permissions";
import { getCachedAI, setCachedAI, clearCourseAICache } from "@/lib/aiCache";

const AI_ACTIONS = [
  { key: "summary", label: "Résumé", icon: "summary" },
  { key: "keypoints", label: "Points clés", icon: "keypoints" },
  { key: "flashcards", label: "Flashcards", icon: "flashcards" },
  { key: "quiz", label: "Quiz", icon: "quiz" },
  { key: "mindmap", label: "Carte mentale", icon: "mindmap" },
];

const DIFFICULTY = {
  easy: { label: "Facile", tone: "badge-success" },
  medium: { label: "Moyen", tone: "badge-primary" },
  hard: { label: "Difficile", tone: "badge-muted" },
};

function ResourcePreviewModal({
  open,
  document,
  blobUrl,
  loading,
  error,
  comments,
  commentsLoading,
  commentsError,
  commentDraft,
  commentSubmitting,
  showComments,
  onClose,
  onPrint,
  onCommentDraftChange,
  onCommentSubmit,
}) {
  const canPrint = Boolean(document?.can_print);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={document ? document.original_filename : "Aperçu de ressource"}
      subtitle={document ? `Type : ${document.file_type}` : undefined}
      icon="eye"
      size="xl"
      footer={
        <>
          <button className="btn btn-ghost no-print" onClick={onClose} type="button">
            Fermer
          </button>
          {canPrint && (
            <button className="btn btn-primary no-print" onClick={onPrint} type="button">
              <Icon name="printer" size={15} />
              Imprimer
            </button>
          )}
        </>
      }
    >
      <div className="resource-print-scope">
        {loading ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="spinner" />
            <p className="muted">Chargement de l&apos;aperçu...</p>
          </div>
        ) : error ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="ic"><Icon name="alert" size={24} /></span>
            <p className="muted">{error}</p>
          </div>
        ) : (document?.file_type === "pdf" || document?.file_type === "txt") && blobUrl ? (
          <iframe
            className="resource-preview-frame"
            title={document.original_filename}
            src={blobUrl}
          />
        ) : (
          <div className="resource-preview-text">
            {document?.extracted_text?.trim() || "Aucun contenu textuel de previsualisation n'est disponible."}
          </div>
        )}

        {showComments && (
          <div className="resource-comments no-print">
            <div className="resource-comments-head">
              <h3 className="h3" style={{ margin: 0 }}>Commentaires</h3>
              <span className="badge badge-muted">{comments.length}</span>
            </div>

            {commentsLoading ? (
              <div className="empty-state" style={{ padding: "var(--s4)" }}>
                <span className="spinner" />
                <p className="muted">Chargement des commentaires...</p>
              </div>
            ) : commentsError ? (
              <div className="empty-state" style={{ padding: "var(--s4)" }}>
                <span className="ic"><Icon name="alert" size={20} /></span>
                <p className="muted">{commentsError}</p>
              </div>
            ) : comments.length === 0 ? (
              <p className="muted" style={{ marginTop: 0 }}>
                Aucun commentaire pour le moment.
              </p>
            ) : (
              <div className="comment-list">
                {comments.map((comment) => (
                  <article className="comment-item" key={comment.id}>
                    <div className="comment-item-head">
                      <strong>{comment.author?.full_name || "Utilisateur"}</strong>
                      <span className="comment-date">
                        {comment.created_at ? new Date(comment.created_at).toLocaleString() : ""}
                      </span>
                    </div>
                    <p className="comment-content">{comment.content}</p>
                  </article>
                ))}
              </div>
            )}

            <form className="comment-form" onSubmit={onCommentSubmit}>
              <label className="label" htmlFor="document-comment">
                Ajouter un commentaire
              </label>
              <textarea
                id="document-comment"
                className="input textarea"
                placeholder="Ecrire un commentaire..."
                value={commentDraft}
                onChange={(e) => onCommentDraftChange(e.target.value)}
                rows={4}
              />
              <div className="resource-comment-actions">
                <button className="btn btn-primary" type="submit" disabled={commentSubmitting}>
                  <Icon name="send" size={15} />
                  {commentSubmitting ? "Publication..." : "Publier"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function CourseDetailsPage({ course, user, onBack, onNavigate }) {
  const [documents, setDocuments] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [toast, setToast] = useState(null);
  const [previewState, setPreviewState] = useState({
    open: false,
    document: null,
    blobUrl: "",
    loading: false,
    error: "",
    comments: [],
    commentsLoading: false,
    commentsError: "",
    commentDraft: "",
    commentSubmitting: false,
  });
  const [aiModal, setAiModal] = useState({
    open: false,
    type: null,
    status: "loading",
    data: null,
    error: "",
    cached: false,
  });

  const canManage = canManageCourse(user, course);
  const visibleDocuments = useMemo(() => {
    if (!isStudent(user)) return documents;
    return documents.filter((doc) => isDocumentVisibleToStudent(doc));
  }, [documents, user]);

  useEffect(() => {
    return () => {
      if (previewState.blobUrl) {
        URL.revokeObjectURL(previewState.blobUrl);
      }
    };
  }, [previewState.blobUrl]);

  useEffect(() => {
    if (!course?.id) return;
    loadDocuments(course.id);
    getExercises(course.id).then(setExercises);
  }, [course?.id]);

  async function loadDocuments(courseId) {
    try {
      const data = await getCourseDocuments(courseId);
      setDocuments(data);
    } catch {
      setDocuments([]);
    }
  }

  async function handleStudentUpload(file) {
    try {
      await uploadDocument(course.id, file);
      clearCourseAICache(course.id); // documents changed → stale AI results
      setToast({ kind: "ok", text: `« ${file.name} » déposé avec succès.` });
      await loadDocuments(course.id);
    } catch (err) {
      setToast({ kind: "err", text: err?.message || "Échec du dépôt." });
      throw err;
    }
  }

  function closePreview() {
    if (previewState.blobUrl) {
      URL.revokeObjectURL(previewState.blobUrl);
    }

    setPreviewState({
      open: false,
      document: null,
      blobUrl: "",
      loading: false,
      error: "",
      comments: [],
      commentsLoading: false,
      commentsError: "",
      commentDraft: "",
      commentSubmitting: false,
    });
  }

  async function openPreview(document, mode = "view") {
    if (!document) return;

    if (previewState.blobUrl) {
      URL.revokeObjectURL(previewState.blobUrl);
    }

    setPreviewState({
      open: true,
      document,
      blobUrl: "",
      loading: document.file_type === "pdf" || document.file_type === "txt" || mode === "print",
      error: "",
      comments: [],
      commentsLoading: Boolean(document.can_comment),
      commentsError: "",
      commentDraft: "",
      commentSubmitting: false,
    });

    if (document.can_comment) {
      try {
        const comments = await getDocumentComments(document.id);
        setPreviewState((prev) => ({
          ...prev,
          comments,
          commentsLoading: false,
          commentsError: "",
        }));
      } catch (err) {
        setPreviewState((prev) => ({
          ...prev,
          commentsLoading: false,
          commentsError: err?.message || "Impossible de charger les commentaires.",
        }));
      }
    }

    if (!["pdf", "txt"].includes(document.file_type) && mode !== "print") return;

    try {
      const blob = await getDocumentContentBlob(document.id, mode);
      const blobUrl = URL.createObjectURL(blob);
      setPreviewState({
        open: true,
        document,
        blobUrl,
        loading: false,
        error: "",
      });
    } catch (err) {
      setPreviewState((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || "Impossible de charger l'aperçu.",
      }));
    }
  }

  async function handleCommentSubmit(event) {
    event.preventDefault();
    const currentDocument = previewState.document;
    const content = previewState.commentDraft.trim();

    if (!currentDocument || !currentDocument.can_comment) return;
    if (!content) {
      setPreviewState((prev) => ({
        ...prev,
        commentsError: "Le commentaire ne peut pas être vide.",
      }));
      return;
    }

    setPreviewState((prev) => ({
      ...prev,
      commentSubmitting: true,
      commentsError: "",
    }));

    try {
      const created = await createDocumentComment(currentDocument.id, content);
      setPreviewState((prev) => ({
        ...prev,
        comments: [...prev.comments, created],
        commentDraft: "",
        commentSubmitting: false,
        commentsError: "",
      }));
    } catch (err) {
      setPreviewState((prev) => ({
        ...prev,
        commentSubmitting: false,
        commentsError: err?.message || "Impossible de publier le commentaire.",
      }));
    }
  }

  async function handleDownload(resource) {
    try {
      const blob = await downloadDocumentFile(resource.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = resource.original_filename || "document";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setToast({ kind: "err", text: err?.message || "Téléchargement impossible." });
    }
  }

  function handlePrintPreview() {
    window.print();
  }

  async function runAI(type, force = false) {
    // Serve from cache unless a fresh run was explicitly requested.
    if (!force) {
      const hit = getCachedAI(course.id, null, type);
      if (hit) {
        setAiModal({ open: true, type, status: "done", data: hit.data, error: "", cached: true });
        return;
      }
    }

    setAiModal({ open: true, type, status: "loading", data: null, error: "", cached: false });
    try {
      let data;
      if (type === "summary") data = await summarizeCourse(course.id, null);
      else if (type === "keypoints") data = await getKeypoints(course.id, null);
      else if (type === "flashcards") data = await generateFlashcards(course.id, null, 10);
      else if (type === "quiz") data = await generateQuiz(course.id, null, 5);
      else if (type === "mindmap") data = await generateMindmap(course.id, null);
      setCachedAI(course.id, null, type, data);
      setAiModal((m) => ({ ...m, status: "done", data, cached: false }));
    } catch (err) {
      setAiModal((m) => ({
        ...m,
        status: "error",
        error: err?.message || "Le service IA est indisponible.",
      }));
    }
  }

  if (!course) {
    return (
      <section className="page">
        <div className="card">
          <div className="empty-state">
            <span className="ic"><Icon name="book" size={26} /></span>
            <h1 className="h2">Cours introuvable</h1>
            <button className="btn" onClick={onBack}>
              <Icon name="arrowLeft" size={15} /> Retour
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-head">
        <div>
          <h1 className="h1">{course.title}</h1>
          <div className="course-meta" style={{ marginTop: "8px" }}>
            <span className="pill"><Icon name="bookmark" size={12} /> {course.code}</span>
            <span className={`badge ${course.is_active ? "badge-success" : "badge-muted"}`}>
              {course.is_active ? "Actif" : "Inactif"}
            </span>
          </div>
        </div>

        <div className="right">
          <button className="btn btn-ghost" onClick={onBack}>
            <Icon name="arrowLeft" size={15} /> Retour
          </button>
          {canManage && (
            <button className="btn" onClick={() => onNavigate("course-manage", course)}>
              <Icon name="settings" size={15} /> Gérer le cours
            </button>
          )}
          <button className="btn btn-primary" onClick={() => onNavigate("chat", course)}>
            <Icon name="sparkles" size={15} /> Assistant IA
          </button>
        </div>
      </div>

      {toast && (
        <div className={`toast ${toast.kind}`}>
          <Icon name={toast.kind === "ok" ? "check" : "close"} size={15} />
          {toast.text}
        </div>
      )}

      <div className="grid two">
        {/* Documents */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic"><Icon name="file" size={18} /></span>
            <h2 className="h2" style={{ margin: 0 }}>Documents du cours</h2>
          </div>
            <span className="badge badge-muted">{visibleDocuments.length}</span>
          </div>

          {visibleDocuments.length === 0 ? (
            <div className="empty-state" style={{ padding: "var(--s5)" }}>
              <span className="ic"><Icon name="file" size={24} /></span>
              <p className="muted">Aucun document disponible pour ce cours.</p>
            </div>
          ) : (
            <div className="listbox">
              {visibleDocuments.map((doc) =>
                isStudent(user) ? (
                  <div className="item resource-card" key={doc.id}>
                    <div className="resource-card-head">
                      <div style={{ minWidth: 0 }}>
                        <div className="item-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {doc.original_filename}
                        </div>
                        <div className="item-sub">
                          Type : {doc.file_type}
                          {doc.can_print ? " · Impression autorisée" : ""}
                        </div>
                      </div>
                    </div>

                    <div className="resource-actions">
                      {doc.can_view && (
                        <button className="btn" onClick={() => openPreview(doc, "view")} type="button">
                          <Icon name="eye" size={15} />
                          Ouvrir
                        </button>
                      )}
                      {doc.can_download && (
                        <button className="btn" onClick={() => handleDownload(doc)} type="button">
                          <Icon name="download" size={15} />
                          Télécharger
                        </button>
                      )}
                      {doc.can_print && (
                        <button className="btn btn-primary" onClick={() => openPreview(doc, "print")} type="button">
                          <Icon name="printer" size={15} />
                          Imprimer
                        </button>
                      )}
                      {doc.can_comment && (
                        <button className="btn" onClick={() => openPreview(doc, "comment")} type="button">
                          <Icon name="chat" size={15} />
                          Commenter
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="item" key={doc.id} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span className="doc-ic"><Icon name="file" size={16} /></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="item-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {doc.original_filename}
                      </div>
                      <div className="item-sub">Type : {doc.file_type}</div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {course.description && (
            <>
              <div className="divider" />
              <h3 className="h3">À propos</h3>
              <p className="muted" style={{ lineHeight: 1.6 }}>{course.description}</p>
            </>
          )}
        </div>

        {/* AI tools */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic"><Icon name="sparkles" size={18} /></span>
              <h2 className="h2" style={{ margin: 0 }}>Outils IA</h2>
            </div>
          </div>

          <p className="muted" style={{ fontSize: "13px", lineHeight: 1.5 }}>
            Générez du contenu d&apos;étude à partir de ce cours. Le résultat s&apos;ouvre
            dans une fenêtre dédiée.
          </p>

          <div className="quick" style={{ marginTop: "14px" }}>
            {AI_ACTIONS.map((a) => (
              <button
                key={a.key}
                className="quickbtn"
                onClick={() => runAI(a.key)}
                disabled={aiModal.open && aiModal.status === "loading"}
              >
                <span className="qb-ic"><Icon name={a.icon} size={17} /></span>
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Exercises */}
      <div className="card" style={{ marginTop: "var(--s5)" }}>
        <div className="card-head">
          <div className="card-title-icon">
            <span className="ic"><Icon name="clipboard" size={18} /></span>
            <h2 className="h2" style={{ margin: 0 }}>Exercices</h2>
          </div>
          {canManage && (
            <button className="btn btn-ghost" onClick={() => onNavigate("course-manage", course)}>
              <Icon name="plus" size={14} /> Ajouter
            </button>
          )}
        </div>

        {exercises.length === 0 ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="ic"><Icon name="clipboard" size={24} /></span>
            <p className="muted">Aucun exercice publié pour le moment.</p>
          </div>
        ) : (
          <div className="listbox">
            {exercises.map((ex) => {
              const diff = DIFFICULTY[ex.difficulty] || DIFFICULTY.medium;
              return (
                <div className="item" key={ex.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
                    <div className="item-title">{ex.title}</div>
                    <span className={`badge ${diff.tone}`}>{diff.label}</span>
                  </div>
                  {ex.description && (
                    <p className="muted" style={{ marginTop: "8px", fontSize: "13px", lineHeight: 1.5 }}>
                      {ex.description}
                    </p>
                  )}
                  {ex.due_date && (
                    <div className="item-sub" style={{ marginTop: "8px" }}>
                      <Icon name="clock" size={12} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
                      À rendre le {ex.due_date}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Student deposit area */}
      {isStudent(user) && (
        <div className="card" style={{ marginTop: "var(--s5)" }}>
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic tone-cyan"><Icon name="upload" size={18} /></span>
              <h2 className="h2" style={{ margin: 0 }}>Espace de dépôt</h2>
            </div>
          </div>
          <p className="muted" style={{ fontSize: "13px", marginBottom: "14px" }}>
            Déposez ici vos travaux pour ce cours.
          </p>
          <UploadZone onUpload={handleStudentUpload} hint="PDF, DOCX, images…" />
        </div>
      )}

      <AIResultModal
        open={aiModal.open}
        onClose={() => setAiModal((m) => ({ ...m, open: false }))}
        type={aiModal.type}
        status={aiModal.status}
        data={aiModal.data}
        error={aiModal.error}
        cached={aiModal.cached}
        onRegenerate={() => runAI(aiModal.type, true)}
      />

      <ResourcePreviewModal
        open={previewState.open}
        document={previewState.document}
        blobUrl={previewState.blobUrl}
        loading={previewState.loading}
        error={previewState.error}
        comments={previewState.comments}
        commentsLoading={previewState.commentsLoading}
        commentsError={previewState.commentsError}
        commentDraft={previewState.commentDraft}
        commentSubmitting={previewState.commentSubmitting}
        showComments={Boolean(previewState.document?.can_comment)}
        onClose={closePreview}
        onPrint={handlePrintPreview}
        onCommentDraftChange={(value) =>
          setPreviewState((prev) => ({
            ...prev,
            commentDraft: value,
            commentsError: "",
          }))
        }
        onCommentSubmit={handleCommentSubmit}
      />
    </section>
  );
}
