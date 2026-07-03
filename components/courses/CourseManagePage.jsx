"use client";

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import Modal from "@/components/ui/Modal";
import {
  getCourseDocuments,
  uploadDocument,
  deleteDocument,
  updateDocumentPermissions,
  getDocumentComments,
  toDateTimeLocalValue,
} from "@/lib/documents";
import { updateCourse } from "@/lib/courses";
import { getExercises, saveExercise, deleteExercise } from "@/lib/exercises";
import { clearCourseAICache } from "@/lib/aiCache";
import {
  getCourseEnrollments,
  teacherAssignStudentToCourse,
} from "@/lib/enrollments";
import { getStudents } from "@/lib/users";
import { canManageCourse, isTeacher } from "@/lib/permissions";

const EMPTY_EX = { title: "", description: "", difficulty: "medium", due_date: "" };
const EMPTY_META = { title: "", code: "", description: "", is_active: true };
const DEFAULT_PERMISSIONS = {
  can_download: true,
  can_view: true,
  can_comment: true,
  can_share: false,
  can_print: false,
  is_published: true,
  available_from: "",
  available_until: "",
  restricted_to_enrolled_students: true,
};

function buildPermissionDraft(doc) {
  return {
    can_download: doc.can_download ?? true,
    can_view: doc.can_view ?? true,
    can_comment: doc.can_comment ?? true,
    can_share: doc.can_share ?? false,
    can_print: doc.can_print ?? false,
    is_published: doc.is_published ?? true,
    available_from: toDateTimeLocalValue(doc.available_from),
    available_until: toDateTimeLocalValue(doc.available_until),
    restricted_to_enrolled_students:
      doc.restricted_to_enrolled_students ?? true,
  };
}

function buildPermissionDraftsFromDocuments(documents) {
  return documents.reduce((acc, doc) => {
    acc[doc.id] = buildPermissionDraft(doc);
    return acc;
  }, {});
}

function PermissionToggle({ label, checked, onChange, disabled = false }) {
  return (
    <label className="checkbox-row" style={{ justifyContent: "space-between", width: "100%" }}>
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
    </label>
  );
}

function DocumentPermissionsCard({
  doc,
  draft,
  onChange,
  onSave,
  saving,
  onDelete,
  onViewComments,
}) {
  if (!draft) return null;

  const disabled = saving;

  return (
    <div className="item" key={doc.id} style={{ display: "grid", gap: "12px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <div className="item-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {doc.original_filename}
          </div>
          <div className="item-sub">
            Type : {doc.file_type} · ID : {doc.id}
          </div>
        </div>
        <div className="right" style={{ alignItems: "center" }}>
          <button
            className="btn"
            onClick={() => onViewComments(doc)}
            type="button"
          >
            <Icon name="chat" size={15} />
            Voir commentaires
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onSave(doc)}
            disabled={disabled}
            type="button"
          >
            {saving ? <span className="spinner" /> : <Icon name="check" size={15} />}
            Enregistrer
          </button>
          <button
            className="btn btn-danger btn-icon"
            onClick={() => onDelete(doc.id)}
            aria-label="Supprimer"
            type="button"
            disabled={disabled}
          >
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>

      <div className="grid two" style={{ gap: "16px" }}>
        <div className="kv">
          <PermissionToggle
            label="Téléchargement autorisé"
            checked={draft.can_download}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { can_download: e.target.checked })}
          />
          <PermissionToggle
            label="Consultation autorisée"
            checked={draft.can_view}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { can_view: e.target.checked })}
          />
          <PermissionToggle
            label="Commentaires autorisés"
            checked={draft.can_comment}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { can_comment: e.target.checked })}
          />
          <PermissionToggle
            label="Partage autorisé"
            checked={draft.can_share}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { can_share: e.target.checked })}
          />
          <PermissionToggle
            label="Impression autorisée"
            checked={draft.can_print}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { can_print: e.target.checked })}
          />
        </div>

        <div className="kv">
          <PermissionToggle
            label="Publié"
            checked={draft.is_published}
            disabled={disabled}
            onChange={(e) => onChange(doc.id, { is_published: e.target.checked })}
          />

          <div>
            <label className="label">Disponible depuis</label>
            <input
              className="input"
              type="datetime-local"
              value={draft.available_from}
              onChange={(e) => onChange(doc.id, { available_from: e.target.value })}
              disabled={disabled}
            />
          </div>

          <div>
            <label className="label">Disponible jusqu&apos;au</label>
            <input
              className="input"
              type="datetime-local"
              value={draft.available_until}
              onChange={(e) => onChange(doc.id, { available_until: e.target.value })}
              disabled={disabled}
            />
          </div>

          <PermissionToggle
            label="Réservé aux étudiants inscrits"
            checked={draft.restricted_to_enrolled_students}
            disabled={disabled}
            onChange={(e) =>
              onChange(doc.id, {
                restricted_to_enrolled_students: e.target.checked,
              })
            }
          />
        </div>
      </div>
    </div>
  );
}

function metaReducer(state, action) {
  switch (action.type) {
    case "reset":
      return action.payload;
    case "patch":
      return { ...state, ...action.payload };
    default:
      return state;
  }
}

export default function CourseManagePage({ course, user, onBack, onSaved }) {
  const [meta, dispatchMeta] = useReducer(metaReducer, EMPTY_META);
  const [documents, setDocuments] = useState([]);
  const [permissionDrafts, setPermissionDrafts] = useState({});
  const [savingPermissionsId, setSavingPermissionsId] = useState(null);
  const [commentsModalOpen, setCommentsModalOpen] = useState(false);
  const [commentsModalDoc, setCommentsModalDoc] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState("");
  const [comments, setComments] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [toast, setToast] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [assigningStudentId, setAssigningStudentId] = useState(null);

  const [exModalOpen, setExModalOpen] = useState(false);
  const [exForm, setExForm] = useState(EMPTY_EX);

  const canManage = canManageCourse(user, course);
  const canAssignStudents =
    isTeacher(user) && course && course.teacher_id === user?.id;

  const enrolledStudentIds = useMemo(
    () => enrollments.map((enrollment) => Number(enrollment.student_id)),
    [enrollments]
  );

  const availableStudents = useMemo(() => {
    return students.filter(
      (student) => !enrolledStudentIds.includes(Number(student.id))
    );
  }, [students, enrolledStudentIds]);

  const loadDocuments = useCallback(async function loadDocuments() {
    try {
      const nextDocuments = await getCourseDocuments(course.id);
      setDocuments(nextDocuments);
      setPermissionDrafts(buildPermissionDraftsFromDocuments(nextDocuments));
    } catch {
      setDocuments([]);
      setPermissionDrafts({});
    }
  }, [course?.id]);

  const loadAssignmentData = useCallback(async function loadAssignmentData() {
    try {
      setLoadingAssignments(true);
      const [studentsData, enrollmentsData] = await Promise.all([
        getStudents(),
        getCourseEnrollments(course.id),
      ]);
      setStudents(studentsData);
      setEnrollments(enrollmentsData);
    } catch (err) {
      showToast(
        err?.message || "Erreur lors du chargement des étudiants.",
        "err"
      );
    } finally {
      setLoadingAssignments(false);
    }
  }, [course?.id]);

  useEffect(() => {
    if (!course?.id) return;

    let cancelled = false;

    dispatchMeta({
      type: "reset",
      payload: {
        title: course.title || "",
        code: course.code || "",
        description: course.description || "",
        is_active: course.is_active ?? true,
      },
    });

    queueMicrotask(async () => {
      try {
        const [documentsData, exercisesData] = await Promise.all([
          getCourseDocuments(course.id).catch(() => []),
          getExercises(course.id).catch(() => []),
        ]);

        if (cancelled) return;

        setDocuments(documentsData);
        setPermissionDrafts(buildPermissionDraftsFromDocuments(documentsData));
        setExercises(exercisesData);

        if (canAssignStudents) {
          await loadAssignmentData();
        } else {
          setStudents([]);
          setEnrollments([]);
        }
      } catch {
        if (cancelled) return;
        setDocuments([]);
        setPermissionDrafts({});
        setExercises([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    course?.id,
    course?.title,
    course?.code,
    course?.description,
    course?.is_active,
    canAssignStudents,
    loadAssignmentData,
    loadDocuments,
  ]);

  function showToast(text, kind = "ok") {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 3500);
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
      clearCourseAICache(course.id); // documents changed → stale AI results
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
      clearCourseAICache(course.id); // documents changed → stale AI results
      showToast("Document supprimé.", "ok");
      await loadDocuments();
    } catch (err) {
      showToast(err?.message || "Erreur de suppression.", "err");
    }
  }

  function handlePermissionDraftChange(docId, patch) {
    setPermissionDrafts((prev) => ({
      ...prev,
      [docId]: {
        ...DEFAULT_PERMISSIONS,
        ...(prev[docId] || {}),
        ...patch,
      },
    }));
  }

  async function handleSavePermissions(doc) {
    const draft = permissionDrafts[doc.id] || buildPermissionDraft(doc);

    try {
      setSavingPermissionsId(doc.id);
      const response = await updateDocumentPermissions(doc.id, draft);
      const updated = response?.document;

      if (updated) {
        setDocuments((prev) =>
          prev.map((item) => (Number(item.id) === Number(doc.id) ? updated : item))
        );
      }

      clearCourseAICache(course.id); // permissions changed → cached AI sources may be stale
      showToast("Permissions du document mises à jour.", "ok");
    } catch (err) {
      showToast(err?.message || "Erreur lors de la mise à jour des permissions.", "err");
    } finally {
      setSavingPermissionsId(null);
    }
  }

  async function handleViewComments(doc) {
    setCommentsModalDoc(doc);
    setCommentsModalOpen(true);
    setCommentsLoading(true);
    setCommentsError("");
    setComments([]);

    try {
      const data = await getDocumentComments(doc.id);
      setComments(data);
    } catch (err) {
      setCommentsError(err?.message || "Impossible de charger les commentaires.");
    } finally {
      setCommentsLoading(false);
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

  async function handleAssignStudent(student) {
    const ok = confirm(
      `Affecter le cours "${course.title}" à ${student.full_name} ?`
    );
    if (!ok) return;

    try {
      setAssigningStudentId(student.id);
      const response = await teacherAssignStudentToCourse(student.id, course.id);
      showToast(
        response?.message || "Étudiant affecté au cours avec succès.",
        "ok"
      );
      await loadAssignmentData();
    } catch (err) {
      showToast(err?.message || "Erreur lors de l'affectation.", "err");
    } finally {
      setAssigningStudentId(null);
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

  if (!canManage) {
    return (
      <section className="page">
        <div className="card">
          <div className="access-denied">
            <span className="ic"><Icon name="lock" size={28} /></span>
            <h1 className="h2" style={{ margin: 0 }}>Accès restreint</h1>
            <p className="muted">
              Vous n&apos;avez pas les droits pour gérer ce cours. Seuls
              l&apos;enseignant responsable et les administrateurs y ont accès.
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
              onChange={(e) =>
                dispatchMeta({ type: "patch", payload: { title: e.target.value } })
              }
              required
            />

            <label className="label">Code</label>
            <input
              className="input"
              value={meta.code}
              onChange={(e) =>
                dispatchMeta({ type: "patch", payload: { code: e.target.value } })
              }
            />

            <label className="label">Description</label>
            <textarea
              className="input textarea"
              value={meta.description}
              onChange={(e) =>
                dispatchMeta({
                  type: "patch",
                  payload: { description: e.target.value },
                })
              }
              rows={4}
            />

            <label className="checkbox-row" style={{ marginTop: "14px" }}>
              <input
                type="checkbox"
                checked={meta.is_active}
                onChange={(e) =>
                  dispatchMeta({
                    type: "patch",
                    payload: { is_active: e.target.checked },
                  })
                }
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
              <DocumentPermissionsCard
                key={doc.id}
                doc={doc}
                draft={permissionDrafts[doc.id]}
                onChange={handlePermissionDraftChange}
                onSave={handleSavePermissions}
                saving={savingPermissionsId === doc.id}
                onDelete={handleDeleteDoc}
                onViewComments={handleViewComments}
              />
            ))}
          </div>
        </div>
      </div>

      {canAssignStudents && (
        <div className="card" style={{ marginTop: "var(--s5)" }}>
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic"><Icon name="userPlus" size={18} /></span>
              <h2 className="h2" style={{ margin: 0 }}>Affecter des étudiants</h2>
            </div>
            <button className="btn btn-ghost" onClick={loadAssignmentData} disabled={loadingAssignments}>
              {loadingAssignments ? <span className="spinner" /> : <Icon name="refresh" size={15} />}
              Rafraîchir
            </button>
          </div>

          <p className="muted" style={{ marginTop: 0 }}>
            Inscrivez de nouveaux étudiants à votre cours sans passer par l&apos;espace administrateur.
          </p>

          <div className="grid two" style={{ marginTop: "14px" }}>
            <div>
              <div className="card" style={{ padding: 0, border: "none", boxShadow: "none", background: "transparent" }}>
                <div className="card-head">
                  <div className="card-title-icon">
                    <span className="ic"><Icon name="users" size={18} /></span>
                    <h3 className="h3" style={{ margin: 0 }}>Étudiants disponibles</h3>
                  </div>
                  <span className="badge badge-muted">{availableStudents.length}</span>
                </div>

                {loadingAssignments ? (
                  <div className="loading-row">
                    <span className="spinner" /> Chargement...
                  </div>
                ) : availableStudents.length === 0 ? (
                  <p className="muted">Tous les étudiants disponibles sont déjà inscrits.</p>
                ) : (
                  <div className="listbox">
                    {availableStudents.map((student) => (
                      <div className="item" key={student.id}>
                        <div className="item-title">{student.full_name}</div>
                        <div className="item-sub">
                          Email: {student.email} · ID: {student.id}
                        </div>
                        <button
                          className="btn btn-primary"
                          style={{ marginTop: "10px" }}
                          onClick={() => handleAssignStudent(student)}
                          disabled={assigningStudentId === student.id}
                        >
                          {assigningStudentId === student.id ? (
                            <span className="spinner" />
                          ) : (
                            <Icon name="plus" size={15} />
                          )}
                          Affecter au cours
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="card" style={{ padding: 0, border: "none", boxShadow: "none", background: "transparent" }}>
                <div className="card-head">
                  <div className="card-title-icon">
                    <span className="ic"><Icon name="graduation" size={18} /></span>
                    <h3 className="h3" style={{ margin: 0 }}>Étudiants déjà inscrits</h3>
                  </div>
                  <span className="badge badge-muted">{enrollments.length}</span>
                </div>

                {loadingAssignments ? (
                  <div className="loading-row">
                    <span className="spinner" /> Chargement...
                  </div>
                ) : enrollments.length === 0 ? (
                  <p className="muted">Aucun étudiant n&apos;est encore inscrit à ce cours.</p>
                ) : (
                  <div className="listbox">
                    {enrollments.map((enrollment) => {
                      const student = students.find(
                        (item) => Number(item.id) === Number(enrollment.student_id)
                      );

                      return (
                        <div className="item" key={enrollment.id}>
                          <div className="item-title">
                            {student?.full_name || `Étudiant #${enrollment.student_id}`}
                          </div>
                          <div className="item-sub">
                            {student?.email ? `${student.email} · ` : ""}
                            Status: {enrollment.status}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
          Les exercices sont enregistrés localement en attendant l&apos;API dédiée.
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

      <Modal
        open={commentsModalOpen}
        onClose={() => setCommentsModalOpen(false)}
        title={commentsModalDoc ? `Commentaires - ${commentsModalDoc.original_filename}` : "Commentaires"}
        subtitle={commentsModalDoc ? `Type : ${commentsModalDoc.file_type}` : undefined}
        icon="chat"
        size="xl"
        footer={
          <button className="btn btn-ghost" onClick={() => setCommentsModalOpen(false)} type="button">
            Fermer
          </button>
        }
      >
        {commentsLoading ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="spinner" />
            <p className="muted">Chargement des commentaires...</p>
          </div>
        ) : commentsError ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="ic"><Icon name="alert" size={24} /></span>
            <p className="muted">{commentsError}</p>
          </div>
        ) : comments.length === 0 ? (
          <div className="empty-state" style={{ padding: "var(--s5)" }}>
            <span className="ic"><Icon name="chat" size={24} /></span>
            <p className="muted">Aucun commentaire pour ce document.</p>
          </div>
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
      </Modal>
    </section>
  );
}
