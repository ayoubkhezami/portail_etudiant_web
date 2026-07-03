"use client";

import { useEffect, useState } from "react";
import "./globals.css";

import Sidebar from "@/components/layout/Sidebar";
import Footer from "@/components/layout/Footer";
import Icon from "@/components/ui/Icon";
import AuthPage from "@/components/auth/AuthPage";
import DashboardPage from "@/components/dashboard/DashboardPage";
import CourseDetailsPage from "@/components/courses/CourseDetailsPage";
import CourseManagePage from "@/components/courses/CourseManagePage";
import EventDetailsPage from "@/components/calendar/EventDetailsPage";
import { logout as logoutApi } from "@/lib/auth";
import { getCourses } from "@/lib/courses";
import { getToken } from "@/lib/token";
import { getMe } from "@/lib/users";
import { pushRecentCourse } from "@/lib/recent";
import { roleLabel } from "@/lib/permissions";
import AdminCoursesPage from "@/components/admin/AdminCoursesPage";
import AdminAssignCoursePage from "@/components/admin/AdminAssignCoursePage";
import ChatPage from "@/components/chat/ChatPage";
import CalendarPage from "@/components/calendar/CalendarPage";

const PAGE_META = {
  dashboard: { title: "Tableau de bord", sub: "Vue d'ensemble de vos cours et activités" },
  chat: { title: "Assistant IA", sub: "Discutez et générez du contenu d'étude" },
  calendar: { title: "Calendrier", sub: "Vos séances, devoirs et examens" },
  "admin-courses": { title: "Gestion des cours", sub: "Cours, enseignants et inscriptions" },
  "admin-assign-course": { title: "Affecter un cours", sub: "Inscrire des étudiants aux cours" },
  profile: { title: "Mon compte", sub: "Informations de votre profil" },
  course: { title: "Détails du cours", sub: "Contenu et ressources du cours" },
  "course-manage": { title: "Gérer le cours", sub: "Documents, exercices et paramètres" },
  event: { title: "Détails de l'événement", sub: "Informations complètes" },
};

export default function HomePage() {
  const [page, setPage] = useState("auth");
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [selectedChatDocumentId, setSelectedChatDocumentId] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const token = getToken();

    if (typeof window !== "undefined") {
      setCollapsed(localStorage.getItem("sidebar_collapsed") === "1");
    }

    if (!token) {
      setPage("auth");
      return;
    }

    loadInitialData();
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("sidebar_collapsed", next ? "1" : "0");
      }
      return next;
    });
  }

  async function loadInitialData() {
    try {
      const currentUser = await getMe();
      setUser(currentUser);
      setIsAuthenticated(true);

      const courseList = await getCourses();
      setCourses(courseList);

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const courseId = params.get("course");
        const documentId = params.get("document");
        const targetPage = params.get("mode") === "chat" ? "chat" : params.get("page");
        if (courseId) {
          const targetCourse = courseList.find(
            (course) => String(course.id) === String(courseId)
          );
          if (targetCourse) {
            setSelectedCourse(targetCourse);
            setSelectedChatDocumentId(documentId ? String(documentId) : "");
            if (targetPage === "chat" || documentId) {
              setPage("chat");
            } else {
              setPage("course");
            }
            return;
          }
        }
      }

      setPage("dashboard");
    } catch (error) {
      logoutApi();
      setUser(null);
      setCourses([]);
      setIsAuthenticated(false);
      setPage("auth");
    }
  }

  async function refreshCourses() {
    const courseList = await getCourses();
    setCourses(courseList);
  }

  function handleNavigate(nextPage, payload = null) {
    if (!isAuthenticated && nextPage !== "auth") {
      setPage("auth");
      return;
    }

    if (nextPage === "course" || nextPage === "course-manage") {
      if (payload) {
        const course = payload.course || payload;
        setSelectedCourse(course);
        setSelectedChatDocumentId("");
        pushRecentCourse(course);
      }
    }

    if (nextPage === "chat" && payload) {
      setSelectedCourse(payload.course || payload);
      setSelectedChatDocumentId(payload.documentId ? String(payload.documentId) : "");
    }

    if (nextPage === "event") {
      setSelectedEvent(payload);
    }

    setPage(nextPage);

    if (nextPage === "dashboard") {
      refreshCourses();
    }
  }

  function handleLogout() {
    logoutApi();
    setUser(null);
    setCourses([]);
    setIsAuthenticated(false);
    setPage("auth");
  }

  // Unauthenticated → full-screen auth experience, no sidebar.
  if (!isAuthenticated && page === "auth") {
    return <AuthPage onLoginSuccess={loadInitialData} />;
  }

  const meta = PAGE_META[page] || { title: "", sub: "" };

  return (
    <div className="app-shell">
      <Sidebar
        currentPage={page}
        isAuthenticated={isAuthenticated}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        user={user}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      <div className="app-main">
        <header className="topbar">
          <div>
            <div className="topbar-title">{meta.title}</div>
            <div className="topbar-sub">{meta.sub}</div>
          </div>

          {isAuthenticated && user && (
            <span className="badge badge-primary topbar-role">
              <Icon name="shield" size={12} /> {roleLabel(user.role)}
            </span>
          )}
        </header>

        <main className="content">
          <div className="content-inner">
          {page === "dashboard" && (
            <DashboardPage
              user={user}
              courses={courses}
              onRefresh={refreshCourses}
              onNavigate={handleNavigate}
            />
          )}

          {page === "calendar" && (
            <CalendarPage
              courses={courses}
              user={user}
              onOpenEvent={(ev) => handleNavigate("event", ev)}
            />
          )}

          {page === "admin-courses" && (
            <AdminCoursesPage onNavigate={handleNavigate} user={user} />
          )}

          {page === "chat" && (
            <ChatPage
              courses={courses}
              user={user}
              initialDocumentId={selectedChatDocumentId}
            />
          )}

          {page === "admin-assign-course" && (
            <AdminAssignCoursePage onNavigate={handleNavigate} user={user} />
          )}

          {page === "profile" && (
            <section className="page">
              <div className="grid two">
                <div className="card">
                  <div className="card-head">
                    <div className="card-title-icon">
                      <span className="ic">
                        <Icon name="user" size={18} />
                      </span>
                      <h2 className="h2">Informations du compte</h2>
                    </div>
                  </div>

                  {user ? (
                    <div className="kv">
                      <div className="kv-row">
                        <div className="k">
                          <Icon name="user" size={15} /> Nom complet
                        </div>
                        <div className="v">{user.full_name || "—"}</div>
                      </div>

                      <div className="kv-row">
                        <div className="k">
                          <Icon name="mail" size={15} /> Email
                        </div>
                        <div className="v">{user.email}</div>
                      </div>

                      <div className="kv-row">
                        <div className="k">
                          <Icon name="bookmark" size={15} /> Nom d'utilisateur
                        </div>
                        <div className="v">{user.username}</div>
                      </div>

                      <div className="kv-row">
                        <div className="k">
                          <Icon name="shield" size={15} /> Rôle
                        </div>
                        <div className="v">
                          <span className="badge badge-primary">
                            {roleLabel(user.role)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="muted">Aucun utilisateur chargé.</p>
                  )}
                </div>

                <div className="card">
                  <div className="card-head">
                    <div className="card-title-icon">
                      <span className="ic">
                        <Icon name="layers" size={18} />
                      </span>
                      <h2 className="h2">Activité</h2>
                    </div>
                  </div>

                  <div className="stat-grid" style={{ marginBottom: 0 }}>
                    <div className="stat-card">
                      <div className="stat-icon">
                        <Icon name="book" size={22} />
                      </div>
                      <div>
                        <div className="stat-value">{courses.length}</div>
                        <div className="stat-label">Cours accessibles</div>
                      </div>
                    </div>
                  </div>

                  <p className="muted" style={{ marginTop: "16px" }}>
                    Accédez à vos cours, au calendrier et à l'assistant IA depuis
                    le menu latéral.
                  </p>
                </div>
              </div>
            </section>
          )}

          {page === "course" && (
            <CourseDetailsPage
              course={selectedCourse}
              user={user}
              onBack={() => handleNavigate("dashboard")}
              onNavigate={handleNavigate}
            />
          )}

          {page === "course-manage" && (
            <CourseManagePage
              course={selectedCourse}
              user={user}
              onBack={() => handleNavigate("course", selectedCourse)}
              onSaved={refreshCourses}
            />
          )}

          {page === "event" && (
            <EventDetailsPage
              event={selectedEvent}
              courses={courses}
              user={user}
              onBack={() => handleNavigate("calendar")}
            />
          )}
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}
