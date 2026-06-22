"use client";

import Icon from "@/components/ui/Icon";
import { isAdmin as checkAdmin, roleLabel } from "@/lib/permissions";

const MAIN_LINKS = [
  { key: "dashboard", label: "Tableau de bord", icon: "dashboard" },
  { key: "chat", label: "Assistant IA", icon: "sparkles" },
  { key: "calendar", label: "Calendrier", icon: "calendar" },
];

const ADMIN_LINKS = [
  { key: "admin-courses", label: "Gestion des cours", icon: "book" },
  { key: "admin-assign-course", label: "Affecter un cours", icon: "userPlus" },
];

function initials(user) {
  const source = user?.full_name || user?.username || user?.email || "?";
  return source
    .split(/[\s.@_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function Sidebar({
  currentPage,
  isAuthenticated,
  onNavigate,
  onLogout,
  user,
  collapsed,
  onToggleCollapse,
}) {
  const isAdmin = isAuthenticated && checkAdmin(user);

  function NavItem({ link }) {
    return (
      <button
        className={`navlink ${currentPage === link.key ? "active" : ""}`}
        onClick={() => onNavigate(link.key)}
        data-label={link.label}
        title={link.label}
      >
        <Icon name={link.icon} size={19} />
        <span className="nav-text">{link.label}</span>
      </button>
    );
  }

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-brand">
        <div className="logo">
          <Icon name="graduation" size={22} strokeWidth={2} />
        </div>
        <div className="brand-text">
          <div className="brand-title">Portail Étudiant</div>
          <div className="brand-sub">Intelligent · IA</div>
        </div>
        <button
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Déplier le menu" : "Replier le menu"}
          title={collapsed ? "Déplier" : "Replier"}
        >
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={16} />
        </button>
      </div>

      <div className="nav-section-label">Navigation</div>
      <nav className="nav">
        {MAIN_LINKS.map((link) => (
          <NavItem key={link.key} link={link} />
        ))}
      </nav>

      {isAdmin && (
        <>
          <div className="nav-section-label">Administration</div>
          <nav className="nav">
            {ADMIN_LINKS.map((link) => (
              <NavItem key={link.key} link={link} />
            ))}
          </nav>
        </>
      )}

      <div className="sidebar-spacer" />

      <div className="sidebar-footer">
        <button
          className={`navlink ${currentPage === "profile" ? "active" : ""}`}
          onClick={() => onNavigate("profile")}
          data-label="Mon compte"
          title="Mon compte"
        >
          <Icon name="user" size={19} />
          <span className="nav-text">Mon compte</span>
        </button>

        {isAuthenticated && (
          <>
            <div className="user-card" title={user?.full_name || user?.username}>
              <div className="avatar">{initials(user)}</div>
              <div className="user-meta">
                <div className="user-name">
                  {user?.full_name || user?.username || "Utilisateur"}
                </div>
                <div className="user-role">{roleLabel(user?.role)}</div>
              </div>
            </div>

            <button
              className="navlink navlink-danger"
              onClick={onLogout}
              data-label="Déconnexion"
              title="Déconnexion"
            >
              <Icon name="logout" size={19} />
              <span className="nav-text">Déconnexion</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
