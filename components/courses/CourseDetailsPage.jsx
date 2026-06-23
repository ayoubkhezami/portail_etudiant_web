"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import AIResultModal from "@/components/ai/AIResultModal";
import { getCourseDocuments, uploadDocument } from "@/lib/documents";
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

export default function CourseDetailsPage({ course, user, onBack, onNavigate }) {
  const [documents, setDocuments] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [toast, setToast] = useState(null);
  const [aiModal, setAiModal] = useState({
    open: false,
    type: null,
    status: "loading",
    data: null,
    error: "",
    cached: false,
  });

  const canManage = canManageCourse(user, course);

  useEffect(() => {
    if (!course?.id) return;
    loadDocuments();
    getExercises(course.id).then(setExercises);
  }, [course?.id]);

  async function loadDocuments() {
    try {
      const data = await getCourseDocuments(course.id);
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
      await loadDocuments();
    } catch (err) {
      setToast({ kind: "err", text: err?.message || "Échec du dépôt." });
      throw err;
    }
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
            <span className="badge badge-muted">{documents.length}</span>
          </div>

          {documents.length === 0 ? (
            <div className="empty-state" style={{ padding: "var(--s5)" }}>
              <span className="ic"><Icon name="file" size={24} /></span>
              <p className="muted">Aucun document disponible pour ce cours.</p>
            </div>
          ) : (
            <div className="listbox">
              {documents.map((doc) => (
                <div className="item" key={doc.id} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span className="doc-ic"><Icon name="file" size={16} /></span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="item-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {doc.original_filename}
                    </div>
                    <div className="item-sub">Type : {doc.file_type}</div>
                  </div>
                </div>
              ))}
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
            Générez du contenu d'étude à partir de ce cours. Le résultat s'ouvre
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
    </section>
  );
}
