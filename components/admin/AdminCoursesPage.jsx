"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createTeacher, getUsers } from "@/lib/users";
import {
  assignTeacherToCourse,
  createCourse,
  getCourses,
  unassignTeacherFromCourse,
} from "@/lib/courses";
import { getCourseEnrollments, unenroll } from "@/lib/enrollments";
import Icon from "@/components/ui/Icon";
import { isAdmin } from "@/lib/permissions";

function AccessDenied({ onNavigate }) {
  return (
    <section className="page">
      <div className="card">
        <div className="access-denied">
          <span className="ic"><Icon name="lock" size={28} /></span>
          <h1 className="h2" style={{ margin: 0 }}>Accès réservé aux administrateurs</h1>
          <p className="muted">
            Cette section permet de gérer les enseignants, les cours et les
            inscriptions. Elle n&apos;est accessible qu&apos;aux administrateurs.
          </p>
          <button className="btn" onClick={() => onNavigate("dashboard")}>
            <Icon name="arrowLeft" size={15} /> Retour au tableau de bord
          </button>
        </div>
      </div>
    </section>
  );
}

function AdminPageHeader({ onRefresh, onNavigate }) {
  return (
    <div className="page-head">
      <p className="page-subtitle" style={{ margin: 0 }}>
        Créez des enseignants et des cours, puis gérez les affectations.
      </p>

      <div className="right">
        <button className="btn" onClick={onRefresh}>
          <Icon name="refresh" size={16} />
          Rafraîchir
        </button>

        <button className="btn btn-ghost" onClick={() => onNavigate("dashboard")}>
          <Icon name="arrowLeft" size={15} />
          Retour
        </button>
      </div>
    </div>
  );
}

function TeacherCreationCard({ onCreate }) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title-icon">
          <span className="ic">
            <Icon name="userPlus" size={18} />
          </span>
          <h2 className="h2" style={{ margin: 0 }}>Créer un teacher</h2>
        </div>
      </div>

      <form className="auth-form" onSubmit={onCreate}>
        <label className="label">Email</label>
        <input className="input" name="email" type="email" required placeholder="prof.marie@portail.edu" />

        <label className="label">Nom d&apos;utilisateur</label>
        <input className="input" name="username" type="text" required placeholder="prof_marie" />

        <label className="label">Nom complet</label>
        <input className="input" name="full_name" type="text" required placeholder="Prof. Marie Dupont" />

        <label className="label">Mot de passe</label>
        <input className="input" name="password" type="password" required placeholder="••••••••" />

        <button className="btn btn-primary btn-block" type="submit" style={{ marginTop: "10px" }}>
          <Icon name="check" size={16} />
          Créer le teacher
        </button>
      </form>
    </div>
  );
}

function CourseCreationCard({ teachers, onCreate }) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title-icon">
          <span className="ic">
            <Icon name="book" size={18} />
          </span>
          <h2 className="h2" style={{ margin: 0 }}>Créer un cours</h2>
        </div>
      </div>

      <form className="auth-form" onSubmit={onCreate}>
        <label className="label">Titre</label>
        <input className="input" name="title" type="text" required placeholder="Introduction à l&apos;IA" />

        <label className="label">Code</label>
        <input className="input" name="code" type="text" required placeholder="IA-101" />

        <label className="label">Description</label>
        <textarea
          className="input"
          name="description"
          rows={4}
          placeholder="Description du cours"
        />

        <label className="label">Teacher assigné au moment de la création</label>
        <select className="input select" name="teacher_id" defaultValue="">
          <option value="">Aucun teacher</option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.full_name} - {teacher.email}
            </option>
          ))}
        </select>

        <button className="btn btn-primary btn-block" type="submit" style={{ marginTop: "10px" }}>
          <Icon name="plus" size={16} />
          Créer le cours
        </button>
      </form>
    </div>
  );
}

function CourseManagementPanel({
  assignableUsers,
  teachers,
  selectedTeacherFilterId,
  selectedCourseId,
  selectedCourseTeacherId,
  selectedCourse,
  filteredCourses,
  onTeacherFilterChange,
  onCourseChange,
  onCourseTeacherChange,
  onAssignTeacher,
  onUnassignTeacher,
}) {
  const assignedTeacher = selectedCourse
    ? assignableUsers.find((teacher) => teacher.id === selectedCourse.teacher_id)
    : null;

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title-icon">
          <span className="ic">
            <Icon name="settings" size={18} />
          </span>
          <h2 className="h2" style={{ margin: 0 }}>Gérer un cours</h2>
        </div>
      </div>

      <label className="label">Filtrer par teacher</label>
      <select
        className="input select"
        value={selectedTeacherFilterId}
        onChange={onTeacherFilterChange}
      >
        <option value="">Tous les cours</option>
        {teachers.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.full_name} - {teacher.email}
          </option>
        ))}
      </select>

      <label className="label" style={{ marginTop: "12px" }}>Cours</label>
      <select
        className="input select"
        value={selectedCourseId}
        onChange={onCourseChange}
      >
        <option value="">Choisir un cours</option>
        {filteredCourses.map((course) => {
          const teacher = assignableUsers.find((item) => item.id === course.teacher_id);
          return (
            <option key={course.id} value={course.id}>
              {course.title} - {course.code}
              {teacher ? ` · ${teacher.full_name}` : " · Aucun teacher"}
            </option>
          );
        })}
      </select>

      {!selectedCourse && (
        <p className="muted" style={{ marginTop: "12px" }}>
          Choisis un cours pour voir et modifier son teacher.
        </p>
      )}

      {selectedCourse && (
        <div className="item" style={{ marginTop: "14px" }}>
          <div className="item-title">{selectedCourse.title}</div>
          <div className="item-sub">
            Code: <b>{selectedCourse.code}</b> · Teacher actuel:{" "}
            {assignedTeacher ? assignedTeacher.full_name : "Aucun teacher"}
          </div>

          <p className="muted" style={{ marginTop: "10px" }}>
            {selectedCourse.description || "Aucune description."}
          </p>

          <div className="divider"></div>

          <label className="label">Utilisateur à affecter</label>
          <select
            className="input select"
            value={selectedCourseTeacherId}
            onChange={onCourseTeacherChange}
          >
            <option value="">Choisir un utilisateur</option>
            {assignableUsers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.full_name} - {teacher.email} ({teacher.role})
              </option>
            ))}
          </select>

          <div className="row" style={{ marginTop: "12px", gap: "10px" }}>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!selectedCourseTeacherId}
              onClick={onAssignTeacher}
            >
              <Icon name="check" size={14} />
              Affecter / promouvoir
            </button>

            <button
              className="btn btn-danger"
              type="button"
              disabled={!selectedCourse.teacher_id}
              onClick={onUnassignTeacher}
            >
              <Icon name="close" size={14} />
              Retirer le teacher
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StudentEnrollmentsPanel({
  selectedCourseId,
  enrollments,
  getStudentName,
  onUnenroll,
}) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title-icon">
          <span className="ic">
            <Icon name="users" size={18} />
          </span>
          <h2 className="h2" style={{ margin: 0 }}>Étudiants inscrits</h2>
        </div>
        {selectedCourseId && (
          <span className="badge badge-muted">{enrollments.length}</span>
        )}
      </div>

      {!selectedCourseId && (
        <p className="muted">Choisissez un cours pour voir ses étudiants.</p>
      )}

      {selectedCourseId && enrollments.length === 0 && (
        <p className="muted">Aucun étudiant inscrit à ce cours.</p>
      )}

      <div className="listbox">
        {enrollments.map((enrollment) => (
          <div className="item" key={enrollment.id}>
            <div className="item-title">
              {getStudentName(enrollment.student_id)}
            </div>

            <div className="item-sub">
              Enrollment ID: <b>{enrollment.id}</b> · Course ID:{" "}
              {enrollment.course_id} · Status: {enrollment.status}
            </div>

            <button
              className="btn btn-danger"
              style={{ marginTop: "10px" }}
              onClick={() => onUnenroll(enrollment)}
            >
              <Icon name="trash" size={14} />
              Désinscrire cet étudiant
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeacherListCard({ teachers }) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title-icon">
          <span className="ic">
            <Icon name="users" size={18} />
          </span>
          <h2 className="h2" style={{ margin: 0 }}>Teachers existants</h2>
        </div>
        <span className="badge badge-muted">{teachers.length}</span>
      </div>

      <div className="listbox">
        {teachers.map((teacher) => (
          <div className="item" key={teacher.id}>
            <div className="item-title">{teacher.full_name}</div>
            <div className="item-sub">
              {teacher.email} · @{teacher.username}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminCoursesPage({ onNavigate, user }) {
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedCourseTeacherId, setSelectedCourseTeacherId] = useState("");
  const [enrollments, setEnrollments] = useState([]);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");
  const [loading, setLoading] = useState(false);
  const selectedCourseIdRef = useRef("");

  const teachers = useMemo(() => users.filter((item) => item.role === "teacher"), [users]);
  const assignableUsers = useMemo(
    () => users.filter((item) => item.role !== "admin"),
    [users],
  );
  const students = useMemo(() => users.filter((item) => item.role === "student"), [users]);

  const filteredCourses = useMemo(() => {
    if (!selectedTeacherId) return courses;
    return courses.filter(
      (course) => String(course.teacher_id) === String(selectedTeacherId),
    );
  }, [courses, selectedTeacherId]);

  const selectedCourse = useMemo(() => {
    return courses.find((course) => String(course.id) === String(selectedCourseId));
  }, [courses, selectedCourseId]);

  const showMessage = useCallback((text, type = "ok") => {
    setKind(type);
    setMessage(text);
  }, []);

  function getStudentName(studentId) {
    const student = students.find((item) => item.id === studentId);
    if (!student) {
      return `Student ID: ${studentId}`;
    }
    return `${student.full_name} (${student.email})`;
  }

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const [usersData, coursesData] = await Promise.all([
        getUsers(),
        getCourses(),
      ]);

      setUsers(usersData);
      setCourses(coursesData);

      if (selectedCourseIdRef.current) {
        const currentCourse = coursesData.find(
          (course) => String(course.id) === String(selectedCourseIdRef.current),
        );
        setSelectedCourseTeacherId(
          currentCourse?.teacher_id ? String(currentCourse.teacher_id) : "",
        );
      } else {
        setSelectedCourseTeacherId("");
      }
    } catch (error) {
      showMessage(error.message || "Erreur chargement des données admin.", "err");
    } finally {
      setLoading(false);
    }
  }, [showMessage]);

  async function loadEnrollments(courseId) {
    if (!courseId) {
      setEnrollments([]);
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const data = await getCourseEnrollments(courseId);
      setEnrollments(data);
    } catch (error) {
      showMessage(error.message || "Erreur chargement des inscriptions.", "err");
    } finally {
      setLoading(false);
    }
  }

  function handleTeacherFilterChange(e) {
    const teacherId = e.target.value;
    setSelectedTeacherId(teacherId);
    setSelectedCourseId("");
    setSelectedCourseTeacherId("");
    setEnrollments([]);
    selectedCourseIdRef.current = "";
  }

  async function handleCourseChange(e) {
    const courseId = e.target.value;
    selectedCourseIdRef.current = courseId;
    setSelectedCourseId(courseId);
    const course = courses.find((item) => String(item.id) === String(courseId));
    setSelectedCourseTeacherId(course?.teacher_id ? String(course.teacher_id) : "");
    await loadEnrollments(courseId);
  }

  async function handleCreateTeacher(e) {
    e.preventDefault();

    const form = e.currentTarget;
    const formData = new FormData(form);
    const payload = {
      email: formData.get("email"),
      username: formData.get("username"),
      full_name: formData.get("full_name"),
      password: formData.get("password"),
    };

    try {
      setLoading(true);
      await createTeacher(payload);
      showMessage("Teacher créé avec succès.", "ok");
      form.reset();
      await loadInitialData();
    } catch (error) {
      showMessage(error.message || "Erreur lors de la création du teacher.", "err");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCourse(e) {
    e.preventDefault();

    const form = e.currentTarget;
    const formData = new FormData(form);
    const teacherId = formData.get("teacher_id");
    const payload = {
      title: formData.get("title"),
      code: formData.get("code"),
      description: formData.get("description") || null,
    };

    if (teacherId) {
      payload.teacher_id = Number(teacherId);
    }

    try {
      setLoading(true);
      await createCourse(payload);
      showMessage("Cours créé avec succès.", "ok");
      form.reset();
      await loadInitialData();
    } catch (error) {
      showMessage(error.message || "Erreur lors de la création du cours.", "err");
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignTeacher() {
    if (!selectedCourseId || !selectedCourseTeacherId) {
      showMessage("Choisis un cours et un utilisateur.", "err");
      return;
    }

    const selectedTeacher = assignableUsers.find(
      (teacher) => String(teacher.id) === String(selectedCourseTeacherId),
    );
    const selectedCourse = courses.find(
      (course) => String(course.id) === String(selectedCourseId),
    );

    const ok = confirm(
      `Affecter ${selectedTeacher?.full_name || "cet utilisateur"} au cours "${selectedCourse?.title || ""}" ?`,
    );

    if (!ok) return;

    try {
      setLoading(true);
      await assignTeacherToCourse(Number(selectedCourseId), Number(selectedCourseTeacherId));
      showMessage("Utilisateur affecté au cours avec succès. S'il n'était pas teacher, il a été promu.", "ok");
      await loadInitialData();
    } catch (error) {
      showMessage(error.message || "Erreur lors de l'affectation de l'utilisateur.", "err");
    } finally {
      setLoading(false);
    }
  }

  async function handleUnassignTeacher() {
    const course = courses.find((item) => String(item.id) === String(selectedCourseId));

    if (!course) {
      showMessage("Choisis un cours.", "err");
      return;
    }

    const ok = confirm(
      `Retirer le teacher du cours "${course.title}" ? Le cours restera disponible.`,
    );

    if (!ok) return;

    try {
      setLoading(true);
      await unassignTeacherFromCourse(course.id);
      showMessage("Teacher retiré du cours avec succès.", "ok");
      setSelectedCourseTeacherId("");
      await loadInitialData();
    } catch (error) {
      showMessage(error.message || "Erreur lors du retrait du teacher.", "err");
    } finally {
      setLoading(false);
    }
  }

  async function handleUnenroll(enrollment) {
    const ok = confirm(
      `Supprimer l'inscription de l'étudiant ${enrollment.student_id} au cours ${enrollment.course_id} ?`,
    );

    if (!ok) return;

    try {
      await unenroll(enrollment.id);
      showMessage("Étudiant désinscrit du cours avec succès.", "ok");
      await loadEnrollments(selectedCourseId);
    } catch (error) {
      showMessage(error.message || "Erreur lors de la désinscription.", "err");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInitialData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadInitialData]);

  useEffect(() => {
    selectedCourseIdRef.current = selectedCourseId;
  }, [selectedCourseId]);

  if (!isAdmin(user)) {
    return <AccessDenied onNavigate={onNavigate} />;
  }

  return (
    <section className="page">
      <AdminPageHeader onRefresh={loadInitialData} onNavigate={onNavigate} />

      {message && (
        <div className={`toast ${kind}`}>
          <Icon name={kind === "ok" ? "check" : "close"} size={15} />
          {message}
        </div>
      )}

      {loading && (
        <div className="loading-row">
          <span className="spinner" /> Chargement...
        </div>
      )}

      <div className="grid two">
        <div className="stack" style={{ display: "grid", gap: "16px" }}>
          <TeacherCreationCard onCreate={handleCreateTeacher} />
          <CourseCreationCard teachers={teachers} onCreate={handleCreateCourse} />
          <TeacherListCard teachers={teachers} />
        </div>

        <div className="stack" style={{ display: "grid", gap: "16px" }}>
          <CourseManagementPanel
            assignableUsers={assignableUsers}
            teachers={teachers}
            selectedTeacherFilterId={selectedTeacherId}
            selectedCourseId={selectedCourseId}
            selectedCourseTeacherId={selectedCourseTeacherId}
            selectedCourse={selectedCourse}
            filteredCourses={filteredCourses}
            onTeacherFilterChange={handleTeacherFilterChange}
            onCourseChange={handleCourseChange}
            onCourseTeacherChange={(e) => setSelectedCourseTeacherId(e.target.value)}
            onAssignTeacher={handleAssignTeacher}
            onUnassignTeacher={handleUnassignTeacher}
          />

          <StudentEnrollmentsPanel
            selectedCourseId={selectedCourseId}
            enrollments={enrollments}
            getStudentName={getStudentName}
            onUnenroll={handleUnenroll}
          />
        </div>
      </div>
    </section>
  );
}
