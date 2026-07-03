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
} from "@/lib/documents";
import { updateCourse } from "@/lib/courses";
import { getExercises, saveExercise, deleteExercise } from "@/lib/exercises";
import {
  getCourseEnrollments,
  teacherAssignStudentToCourse,
} from "@/lib/enrollments";
import { getStudents } from "@/lib/users";
import { canManageCourse, isTeacher } from "@/lib/permissions";

const EMPTY_EX = { title: "", description: "", difficulty: "medium", due_date: "" };
const EMPTY_META = { title: "", code: "", description: "", is_active: true };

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
  const [exercises, setExercises] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [toast, setToast] = useState(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [assigningStudentId, setAssigningStudentId] = useState(null);
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [permissionDraft, setPermissionDraft] = useState(null);
  const [savingPermissions, setSavingPermissions] = useState(false);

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

  function toDatetimeLocal(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
  }

  function fromDatetimeLocal(value) {
    return value ? new Date(value).toISOString() : null;
  }

  function openPermissionsModal(doc) {
    setSelectedDocument(doc);
    setPermissionDraft({
      can_download: doc.can_download ?? true,
      can_view: doc.can_view ?? true,
      can_comment: doc.can_comment ?? true,
      can_share: doc.can_share ?? false,
      can_print: doc.can_print ?? false,
      is_published: doc.is_published ?? true,
      available_from: toDatetimeLocal(doc.available_from),
      available_until: toDatetimeLocal(doc.available_until),
      restricted_to_enrolled_students:
        doc.restricted_to_enrolled_students ?? true,
    });
    setPermissionModalOpen(true);
  }

  function closePermissionsModal() {
    setPermissionModalOpen(false);
    setSelectedDocument(null);
    setPermissionDraft(null);
  }

  function updatePermissionDraft(field, value) {
    setPermissionDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
  }

  async function handleSavePermissions(e) {
    e.preventDefault();
    if (!selectedDocument || !permissionDraft) return;

    setSavingPermissions(true);
    try {
      const response = await updateDocumentPermissions(selectedDocument.id, {
        can_download: permissionDraft.can_download,
        can_view: permissionDraft.can_view,
        can_comment: permissionDraft.can_comment,
        can_share: permissionDraft.can_share,
        can_print: permissionDraft.can_print,
        is_published: permissionDraft.is_published,
        available_from: fromDatetimeLocal(permissionDraft.available_from),
        available_until: fromDatetimeLocal(permissionDraft.available_until),
        restricted_to_enrolled_students:
          permissionDraft.restricted_to_enrolled_students,
      });

      showToast(response?.message || "Permissions mises à jour.", "ok");
      closePermissionsModal();
      await loadDocuments();
    } catch (err) {
      showToast(err?.message || "Erreur de mise à jour des permissions.", "err");
    } finally {
      setSavingPermissions(false);
    }
  }

  const loadDocuments = useCallback(async function loadDocuments() {
    try {
      setDocuments(await getCourseDocuments(course.id));
    } catch {
      setDocuments([]);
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
              <div className="item" key={doc.id}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span className="doc-ic"><Icon name="file" size={16} /></span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      className="item-title"
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {doc.original_filename}
                    </div>
                    <div className="item-sub">Type : {doc.file_type}</div>
                    <div className="course-meta" style={{ marginTop: "8px", flexWrap: "wrap" }}>
                      <span className={`badge ${doc.is_published ? "badge-success" : "badge-muted"}`}>
                        {doc.is_published ? "Publié" : "Masqué"}
                      </span>
                      <span className={`badge ${doc.can_view ? "badge-primary" : "badge-muted"}`}>
                        {doc.can_view ? "Consultable" : "Verrouillé"}
                      </span>
                      <span className={`badge ${doc.restricted_to_enrolled_students ? "badge-muted" : "badge-primary"}`}>
                        {doc.restricted_to_enrolled_students ? "Réservé aux inscrits" : "Ouvert aux connectés"}
                      </span>
                    </div>
                    {(doc.available_from || doc.available_until) && (
                      <div className="item-sub" style={{ marginTop: "6px" }}>
                        Disponible
                        {doc.available_from ? ` à partir du ${new Date(doc.available_from).toLocaleString("fr-FR")}` : ""}
                        {doc.available_until ? ` jusqu'au ${new Date(doc.available_until).toLocaleString("fr-FR")}` : ""}
                      </div>
                    )}
                  </div>
                </div>

                <div className="right" style={{ marginTop: "12px" }}>
                  <button
                    className="btn btn-ghost"
                    onClick={() => openPermissionsModal(doc)}
                    type="button"
                  >
                    <Icon name="settings" size={15} />
                    Permissions
                  </button>
                  <button
                    className="btn btn-danger btn-icon"
                    onClick={() => handleDeleteDoc(doc.id)}
                    aria-label="Supprimer"
                    type="button"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={permissionModalOpen}
        onClose={closePermissionsModal}
        title="Permissions du document"
        subtitle={selectedDocument?.original_filename}
        icon="settings"
        size="lg"
        footer={
          <>
            <button className="btn btn-ghost" onClick={closePermissionsModal} type="button">
              Annuler
            </button>
            <button
              className="btn btn-primary"
              form="document-permissions-form"
              disabled={savingPermissions || !selectedDocument}
              type="submit"
            >
              {savingPermissions ? <span className="spinner" /> : <Icon name="check" size={15} />}
              Enregistrer
            </button>
          </>
        }
      >
        {permissionDraft && (
          <form id="document-permissions-form" className="form-stack" onSubmit={handleSavePermissions}>
            <div className="grid two">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.can_download}
                  onChange={(e) => updatePermissionDraft("can_download", e.target.checked)}
                />
                <span>Peut être téléchargé</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.can_view}
                  onChange={(e) => updatePermissionDraft("can_view", e.target.checked)}
                />
                <span>Peut être consulté</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.can_comment}
                  onChange={(e) => updatePermissionDraft("can_comment", e.target.checked)}
                />
                <span>Peut être commenté</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.can_share}
                  onChange={(e) => updatePermissionDraft("can_share", e.target.checked)}
                />
                <span>Peut être partagé</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.can_print}
                  onChange={(e) => updatePermissionDraft("can_print", e.target.checked)}
                />
                <span>Peut être imprimé</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.is_published}
                  onChange={(e) => updatePermissionDraft("is_published", e.target.checked)}
                />
                <span>Publié aux étudiants</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permissionDraft.restricted_to_enrolled_students}
                  onChange={(e) =>
                    updatePermissionDraft(
                      "restricted_to_enrolled_students",
                      e.target.checked
                    )
                  }
                />
                <span>Réservé aux étudiants inscrits</span>
              </label>
            </div>

            <label className="label">Disponible à partir de</label>
            <input
              className="input"
              type="datetime-local"
              value={permissionDraft.available_from}
              onChange={(e) => updatePermissionDraft("available_from", e.target.value)}
            />

            <label className="label">Disponible jusqu&apos;au</label>
            <input
              className="input"
              type="datetime-local"
              value={permissionDraft.available_until}
              onChange={(e) => updatePermissionDraft("available_until", e.target.value)}
            />
          </form>
        )}
      </Modal>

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
    </section>
  );
}
