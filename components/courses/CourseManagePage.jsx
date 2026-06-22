"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import Modal from "@/components/ui/Modal";
import {
  getCourseDocuments,
  uploadDocument,
  deleteDocument,
} from "@/lib/documents";
import { updateCourse } from "@/lib/courses";
import { getExercises, saveExercise, deleteExercise } from "@/lib/exercises";
import { canManageCourse } from "@/lib/permissions";

const EMPTY_EX = { title: "", description: "", difficulty: "medium", due_date: "" };

export default function CourseManagePage({ course, user, onBack, onSaved }) {
  const [meta, setMeta] = useState({
    title: "",
    code: "",
    description: "",
    is_active: true,
  });
  const [documents, setDocuments] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [toast, setToast] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);

  const [exModalOpen, setExModalOpen] = useState(false);
  const [exForm, setExForm] = useState(EMPTY_EX);

  const canManage = canManageCourse(user, course);

  useEffect(() => {
    if (!course?.id) return;
    setMeta({
      title: course.title || "",
      code: course.code || "",
      description: course.description || "",
      is_active: course.is_active ?? true,
    });
    loadDocuments();
    getExercises(course.id).then(setExercises);
  }, [course?.id]);

  function showToast(text, kind = "ok") {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 3500);
  }

  async function loadDocuments() {
    try {
      setDocuments(await getCourseDocuments(course.id));
    } catch {
      setDocuments([]);
    }
  }

  async function handleSaveMeta(e) {
    e.preventDefault();
    setSavingMeta(true);
    try {
      await updateCourse(course.id, {
        title: meta.title,
        code: meta.code,
        description: meta.description,
        is_active: meta.is_active,
      });
      showToast("Cours mis à jour.", "ok");
      onSaved?.();
    } catch (err) {
      showToast(err?.message || "Erreur de mise à jour.", "err");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleUpload(file) {
    try {
      await uploadDocument(course.id, file);
      showToast(`« ${file.name} » importé.`, "ok");
      await loadDocuments();
    } catch (err) {
      showToast(err?.message || "Échec de l'import.", "err");
      throw err;
    }
  }

  async function handleDeleteDoc(id) {
    if (!confirm("Supprimer ce document ?")) return;
    try {
      await deleteDocument(id);
      showToast("Document supprimé.", "ok");
      await loadDocuments();
    } catch (err) {
      showToast(err?.message || "Erreur de suppression.", "err");
    }
  }

  function openExercise(ex = null) {
    setExForm(ex ? { ...ex } : EMPTY_EX);
    setExModalOpen(true);
  }

  async function handleSaveExercise(e) {
    e.preventDefault();
    if (!exForm.title.trim()) return;
    const list = await saveExercise(course.id, exForm);
    setExercises(list);
    setExModalOpen(false);
    showToast("Exercice enregistré.", "ok");
  }

  async function handleDeleteExercise(id) {
    const list = await deleteExercise(course.id, id);
    setExercises(list);
    showToast("Exercice supprimé.", "ok");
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

  if (!canManage) {
    return (
      <section className="page">
        <div className="card">
          <div className="access-denied">
            <span className="ic"><Icon name="lock" size={28} /></span>
            <h1 className="h2" style={{ margin: 0 }}>Accès restreint</h1>
            <p className="muted">
              Vous n'avez pas les droits pour gérer ce cours. Seuls
              l'enseignant responsable et les administrateurs y ont accès.
            </p>
            <button className="btn" onClick={onBack}>
              <Icon name="arrowLeft" size={15} /> Retour au cours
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
          <h1 className="h1">Gérer : {course.title}</h1>
          <p className="page-subtitle">Documents, exercices et paramètres du cours.</p>
        </div>
        <button className="btn btn-ghost" onClick={onBack}>
          <Icon name="arrowLeft" size={15} /> Retour au cours
        </button>
      </div>

      {toast && (
        <div className={`toast ${toast.kind}`}>
          <Icon name={toast.kind === "ok" ? "check" : "close"} size={15} />
          {toast.text}
        </div>
      )}

      <div className="grid two">
        {/* Settings */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic"><Icon name="settings" size={18} /></span>
              <h2 className="h2" style={{ margin: 0 }}>Paramètres</h2>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSaveMeta}>
            <label className="label">Titre</label>
            <input
              className="input"
              value={meta.title}
              onChange={(e) => setMeta({ ...meta, title: e.target.value })}
              required
            />

            <label className="label">Code</label>
            <input
              className="input"
              value={meta.code}
              onChange={(e) => setMeta({ ...meta, code: e.target.value })}
            />

            <label className="label">Description</label>
            <textarea
              className="input textarea"
              value={meta.description}
              onChange={(e) => setMeta({ ...meta, description: e.target.value })}
              rows={4}
            />

            <label className="checkbox-row" style={{ marginTop: "14px" }}>
              <input
                type="checkbox"
                checked={meta.is_active}
                onChange={(e) => setMeta({ ...meta, is_active: e.target.checked })}
              />
              <span>Cours actif</span>
            </label>

            <button className="btn btn-primary" type="submit" disabled={savingMeta} style={{ marginTop: "16px" }}>
              {savingMeta ? <span className="spinner" /> : <Icon name="check" size={15} />}
              Enregistrer
            </button>
          </form>
        </div>

        {/* Documents */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic"><Icon name="file" size={18} /></span>
              <h2 className="h2" style={{ margin: 0 }}>Documents</h2>
            </div>
            <span className="badge badge-muted">{documents.length}</span>
          </div>

          <UploadZone onUpload={handleUpload} hint="PDF, DOCX, TXT…" />

          <div className="listbox" style={{ marginTop: "16px" }}>
            {documents.length === 0 && (
              <p className="muted">Aucun document. Importez-en un ci-dessus.</p>
            )}
            {documents.map((doc) => (
              <div className="item" key={doc.id} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span className="doc-ic"><Icon name="file" size={16} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="item-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {doc.original_filename}
                  </div>
                  <div className="item-sub">Type : {doc.file_type}</div>
                </div>
                <button className="btn btn-danger btn-icon" onClick={() => handleDeleteDoc(doc.id)} aria-label="Supprimer">
                  <Icon name="trash" size={15} />
                </button>
              </div>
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
          <button className="btn btn-primary" onClick={() => openExercise()}>
            <Icon name="plus" size={15} /> Nouvel exercice
          </button>
        </div>

        {exercises.length === 0 ? (
          <p className="muted">Aucun exercice. Créez-en un pour vos étudiants.</p>
        ) : (
          <div className="listbox">
            {exercises.map((ex) => (
              <div className="item" key={ex.id} style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="item-title">{ex.title}</div>
                  {ex.description && (
                    <p className="muted" style={{ marginTop: "6px", fontSize: "13px" }}>{ex.description}</p>
                  )}
                  {ex.due_date && <div className="item-sub" style={{ marginTop: "6px" }}>À rendre le {ex.due_date}</div>}
                </div>
                <div className="right">
                  <button className="btn btn-icon" onClick={() => openExercise(ex)} aria-label="Modifier">
                    <Icon name="edit" size={15} />
                  </button>
                  <button className="btn btn-danger btn-icon" onClick={() => handleDeleteExercise(ex.id)} aria-label="Supprimer">
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="hint" style={{ marginTop: "14px" }}>
          <Icon name="info" size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
          Les exercices sont enregistrés localement en attendant l'API dédiée.
        </p>
      </div>

      <Modal
        open={exModalOpen}
        onClose={() => setExModalOpen(false)}
        title={exForm.id ? "Modifier l'exercice" : "Nouvel exercice"}
        icon="clipboard"
        footer={
          <>
            <button className="btn" onClick={() => setExModalOpen(false)}>Annuler</button>
            <button className="btn btn-primary" type="submit" form="ex-form">
              <Icon name="check" size={15} /> Enregistrer
            </button>
          </>
        }
      >
        <form id="ex-form" className="form-stack" onSubmit={handleSaveExercise}>
          <label className="label">Titre</label>
          <input
            className="input"
            value={exForm.title}
            onChange={(e) => setExForm({ ...exForm, title: e.target.value })}
            placeholder="Ex : TP n°3 — Algorithmes de tri"
            required
          />

          <label className="label">Consigne</label>
          <textarea
            className="input textarea"
            value={exForm.description}
            onChange={(e) => setExForm({ ...exForm, description: e.target.value })}
            rows={4}
          />

          <label className="label">Difficulté</label>
          <select
            className="input select"
            value={exForm.difficulty}
            onChange={(e) => setExForm({ ...exForm, difficulty: e.target.value })}
          >
            <option value="easy">Facile</option>
            <option value="medium">Moyen</option>
            <option value="hard">Difficile</option>
          </select>

          <label className="label">Date de rendu</label>
          <input
            className="input"
            type="date"
            value={exForm.due_date}
            onChange={(e) => setExForm({ ...exForm, due_date: e.target.value })}
          />
        </form>
      </Modal>
    </section>
  );
}
