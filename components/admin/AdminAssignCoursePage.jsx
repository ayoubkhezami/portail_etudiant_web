"use client";

import { useEffect, useMemo, useState } from "react";
import { getUsers } from "@/lib/users";
import { getCourses } from "@/lib/courses";
import {
  getCourseEnrollments,
  assignStudentToCourse,
} from "@/lib/enrollments";
import Icon from "@/components/ui/Icon";
import { isAdmin } from "@/lib/permissions";

export default function AdminAssignCoursePage({ onNavigate, user }) {
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [courseEnrollments, setCourseEnrollments] = useState([]);

  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");
  const [loading, setLoading] = useState(false);

  const students = useMemo(() => {
    return users.filter((user) => user.role === "student");
  }, [users]);

  const selectedCourse = useMemo(() => {
    return courses.find(
      (course) => String(course.id) === String(selectedCourseId)
    );
  }, [courses, selectedCourseId]);

  const enrolledStudentIds = useMemo(() => {
    return courseEnrollments.map((enrollment) =>
      Number(enrollment.student_id)
    );
  }, [courseEnrollments]);

  const availableStudents = useMemo(() => {
    return students.filter(
      (student) => !enrolledStudentIds.includes(Number(student.id))
    );
  }, [students, enrolledStudentIds]);

  function showMessage(text, type = "ok") {
    setKind(type);
    setMessage(text);
  }

  async function loadInitialData() {
    try {
      setLoading(true);
      setMessage("");

      const [usersData, coursesData] = await Promise.all([
        getUsers(),
        getCourses(),
      ]);

      setUsers(usersData);
      setCourses(coursesData);
    } catch (error) {
      showMessage(
        error.message || "Erreur chargement des données.",
        "err"
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadCourseEnrollments(courseId) {
    if (!courseId) {
      setCourseEnrollments([]);
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const data = await getCourseEnrollments(courseId);
      setCourseEnrollments(data);
    } catch (error) {
      showMessage(
        error.message || "Erreur chargement des inscriptions.",
        "err"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCourseChange(e) {
    const courseId = e.target.value;

    setSelectedCourseId(courseId);
    await loadCourseEnrollments(courseId);
  }

  async function handleAssignStudent(student) {
    if (!selectedCourseId) {
      showMessage("Choisis d'abord un cours.", "err");
      return;
    }

    const ok = confirm(
      `Affecter le cours "${selectedCourse?.title}" à ${student.full_name} ?`
    );

    if (!ok) return;

    try {
      await assignStudentToCourse(student.id, Number(selectedCourseId));

      showMessage("Cours affecté à l'étudiant avec succès.", "ok");

      await loadCourseEnrollments(selectedCourseId);
    } catch (error) {
      showMessage(
        error.message || "Erreur lors de l'affectation.",
        "err"
      );
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  if (!isAdmin(user)) {
    return (
      <section className="page">
        <div className="card">
          <div className="access-denied">
            <span className="ic"><Icon name="lock" size={28} /></span>
            <h1 className="h2" style={{ margin: 0 }}>Accès réservé aux administrateurs</h1>
            <p className="muted">
              L'affectation des cours aux étudiants est réservée aux
              administrateurs.
            </p>
            <button className="btn" onClick={() => onNavigate("dashboard")}>
              <Icon name="arrowLeft" size={15} /> Retour au tableau de bord
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-head">
        <p className="page-subtitle" style={{ margin: 0 }}>
          Inscrivez des étudiants aux cours disponibles.
        </p>

        <div className="right">
          <button className="btn" onClick={loadInitialData}>
            <Icon name="refresh" size={16} />
            Rafraîchir
          </button>

          <button className="btn btn-ghost" onClick={() => onNavigate("dashboard")}>
            <Icon name="arrowLeft" size={15} />
            Retour
          </button>
        </div>
      </div>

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
        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic">
                <Icon name="book" size={18} />
              </span>
              <h2 className="h2" style={{ margin: 0 }}>Choisir un cours</h2>
            </div>
          </div>

          <label className="label">Cours</label>
          <select
            className="input select"
            value={selectedCourseId}
            onChange={handleCourseChange}
          >
            <option value="">Choisir un cours</option>

            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title} - {course.code}
              </option>
            ))}
          </select>

          {selectedCourse && (
            <div className="item" style={{ marginTop: "14px" }}>
              <div className="item-title">{selectedCourse.title}</div>

              <div className="item-sub">
                Code: <b>{selectedCourse.code}</b> · Teacher ID:{" "}
                {selectedCourse.teacher_id || "Aucun teacher"}
              </div>

              <p className="muted" style={{ marginTop: "10px" }}>
                {selectedCourse.description}
              </p>

              <div className="divider"></div>

              <p className="muted">
                Étudiants déjà inscrits : {courseEnrollments.length}
              </p>
              <p className="muted">
                Étudiants disponibles : {availableStudents.length}
              </p>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic">
                <Icon name="userPlus" size={18} />
              </span>
              <h2 className="h2" style={{ margin: 0 }}>Étudiants disponibles</h2>
            </div>
            {selectedCourseId && (
              <span className="badge badge-muted">{availableStudents.length}</span>
            )}
          </div>

          {!selectedCourseId && (
            <p className="muted">
              Choisissez un cours pour afficher les étudiants non inscrits.
            </p>
          )}

          {selectedCourseId && availableStudents.length === 0 && (
            <p className="muted">
              Tous les étudiants sont déjà inscrits à ce cours.
            </p>
          )}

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
                >
                  <Icon name="plus" size={15} />
                  Affecter ce cours
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
