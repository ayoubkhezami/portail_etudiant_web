"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import Carousel from "@/components/ui/Carousel";
import { getRecentCourses } from "@/lib/recent";

export default function DashboardPage({ user, courses, onRefresh, onNavigate }) {
  const activeCourses = courses.filter((c) => c.is_active).length;
  const firstName =
    user?.full_name?.split(" ")[0] || user?.username || "étudiant";

  const [recent, setRecent] = useState([]);

  useEffect(() => {
    // Reconcile stored recents with currently-accessible courses.
    const validIds = new Set(courses.map((c) => c.id));
    setRecent(getRecentCourses().filter((c) => validIds.has(c.id)));
  }, [courses]);

  return (
    <section className="page">
      <div className="page-head">
        <div>
          <h1 className="h1">Bonjour, {firstName} 👋</h1>
          <p className="page-subtitle">
            Voici un aperçu de vos cours et de vos outils d'apprentissage.
          </p>
        </div>

        <div className="right">
          <button className="btn" onClick={onRefresh}>
            <Icon name="refresh" size={16} />
            Rafraîchir
          </button>
        </div>
      </div>

      {/* KPI stats */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Icon name="book" size={22} />
          </div>
          <div>
            <div className="stat-value">{courses.length}</div>
            <div className="stat-label">Cours accessibles</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <Icon name="check" size={22} />
          </div>
          <div>
            <div className="stat-value">{activeCourses}</div>
            <div className="stat-label">Cours actifs</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon cyan">
            <Icon name="sparkles" size={22} />
          </div>
          <div>
            <div className="stat-value">IA</div>
            <div className="stat-label">Assistant disponible</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon amber">
            <Icon name="shield" size={22} />
          </div>
          <div>
            <div className="stat-value" style={{ textTransform: "capitalize" }}>
              {user?.role || "—"}
            </div>
            <div className="stat-label">Votre rôle</div>
          </div>
        </div>
      </div>

      {/* Recently visited */}
      {recent.length > 0 && (
        <div className="card" style={{ marginBottom: "var(--s5)" }}>
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic">
                <Icon name="clock" size={18} />
              </span>
              <h2 className="h2" style={{ margin: 0 }}>Consultés récemment</h2>
            </div>
          </div>

          <Carousel>
            {recent.map((course) => (
              <article
                className="course-card recent-card"
                key={course.id}
                onClick={() => onNavigate("course", course)}
              >
                <div className="course-card-banner">
                  <Icon name="layers" size={18} />
                </div>
                <div className="course-card-body">
                  <div className="course-card-title">{course.title}</div>
                  <div className="course-meta">
                    <span className="pill">
                      <Icon name="bookmark" size={12} /> {course.code}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </Carousel>
        </div>
      )}

      <div className="grid three">
        {/* Courses */}
        <div className="card" style={{ order: 2 }}>
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic">
                <Icon name="book" size={18} />
              </span>
              <h2 className="h2">Mes cours</h2>
            </div>
            <span className="badge badge-muted">{courses.length} au total</span>
          </div>

          {courses.length === 0 ? (
            <div className="empty-state">
              <span className="ic">
                <Icon name="book" size={26} />
              </span>
              <div className="h3">Aucun cours accessible</div>
              <p className="muted">
                Vos cours apparaîtront ici une fois inscrits.
              </p>
            </div>
          ) : (
            <div className="course-grid">
              {courses.map((course) => (
                <article className="course-card" key={course.id}>
                  <div className="course-card-banner">
                    <Icon name="layers" size={20} />
                  </div>

                  <div className="course-card-body">
                    <div className="course-card-title">{course.title}</div>

                    <div className="course-meta">
                      <span className="pill">
                        <Icon name="bookmark" size={12} /> {course.code}
                      </span>
                      <span
                        className={`badge ${
                          course.is_active ? "badge-success" : "badge-muted"
                        }`}
                      >
                        {course.is_active ? "Actif" : "Inactif"}
                      </span>
                    </div>

                    <p className="course-card-desc">
                      {course.description || "Aucune description."}
                    </p>

                    <button
                      className="btn btn-primary btn-block"
                      onClick={() => onNavigate("course", course)}
                    >
                      <Icon name="arrowLeft" size={15} style={{ transform: "rotate(180deg)" }} />
                      Consulter le cours
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="card" style={{ order: 1, alignSelf: "start" }}>
          <div className="card-head">
            <div className="card-title-icon">
              <span className="ic">
                <Icon name="sparkles" size={18} />
              </span>
              <h2 className="h2">Actions rapides</h2>
            </div>
          </div>

          <div className="quick">
            <button className="quickbtn" onClick={() => onNavigate("chat")}>
              <span className="qb-ic">
                <Icon name="sparkles" size={18} />
              </span>
              Ouvrir l'assistant IA
            </button>

            <button className="quickbtn" onClick={() => onNavigate("calendar")}>
              <span className="qb-ic">
                <Icon name="calendar" size={18} />
              </span>
              Voir mon calendrier
            </button>

            <button className="quickbtn" onClick={() => onNavigate("profile")}>
              <span className="qb-ic">
                <Icon name="user" size={18} />
              </span>
              Gérer mon compte
            </button>
          </div>

          <div className="divider" />

          <div className="card-title-icon" style={{ marginBottom: "8px" }}>
            <Icon name="sparkles" size={15} style={{ color: "var(--primary-2)" }} />
            <h3 className="h3" style={{ margin: 0 }}>Astuce</h3>
          </div>
          <p className="muted" style={{ fontSize: "13px", lineHeight: 1.55 }}>
            Choisissez un cours pour consulter son contenu ou démarrez une
            session avec l'assistant IA pour générer des résumés, des
            flashcards et des quiz.
          </p>
        </div>
      </div>
    </section>
  );
}
