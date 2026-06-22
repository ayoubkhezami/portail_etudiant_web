"use client";

import { useState } from "react";
import { login, register } from "@/lib/auth";
import Icon from "@/components/ui/Icon";

export default function AuthPage({ onLoginSuccess }) {
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");

  function showToast(text, type = "ok") {
    setMessage(text);
    setKind(type);
    setTimeout(() => setMessage(""), 4000);
  }

  async function handleLogin(e) {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");

    try {
      showToast("Connexion...", "ok");
      await login(email, password);
      await onLoginSuccess();
    } catch (error) {
      showToast(error.message || "Erreur de connexion", "err");
    }
  }

  async function handleRegister(e) {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const payload = {
      email: formData.get("email"),
      username: formData.get("username"),
      full_name: formData.get("full_name"),
      password: formData.get("password"),
    };

    try {
      await register(payload);
      showToast("Compte créé. Connectez-vous maintenant.", "ok");
      setMode("login");
    } catch (error) {
      showToast(error.message || "Erreur d'inscription", "err");
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-shell">
        {/* Brand side */}
        <div className="auth-brand-side">
          <div>
            <div className="logo">
              <Icon name="graduation" size={26} strokeWidth={2} />
            </div>
            <h1 className="auth-headline" style={{ marginTop: "20px" }}>
              Portail Étudiant Intelligent
            </h1>
            <p className="auth-tagline">
              Vos cours, documents, calendrier et un assistant IA pédagogique,
              réunis dans une seule plateforme moderne.
            </p>
          </div>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <span className="fic">
                <Icon name="book" size={17} />
              </span>
              Gestion centralisée des cours et documents
            </div>
            <div className="auth-feature">
              <span className="fic">
                <Icon name="sparkles" size={17} />
              </span>
              Résumés, flashcards et quiz générés par IA
            </div>
            <div className="auth-feature">
              <span className="fic">
                <Icon name="calendar" size={17} />
              </span>
              Calendrier interactif des séances et examens
            </div>
          </div>
        </div>

        {/* Form side */}
        <div className="auth-form-side">
          <h2 className="h1" style={{ marginBottom: "4px" }}>
            {mode === "login" ? "Bon retour" : "Créer un compte"}
          </h2>
          <p className="muted" style={{ fontSize: "14px" }}>
            {mode === "login"
              ? "Connectez-vous pour accéder à votre espace."
              : "Quelques informations pour démarrer."}
          </p>

          <div className="seg" style={{ marginTop: "18px", width: "fit-content" }}>
            <button
              className={`toggle ${mode === "login" ? "active" : ""}`}
              type="button"
              onClick={() => setMode("login")}
            >
              Connexion
            </button>
            <button
              className={`toggle ${mode === "register" ? "active" : ""}`}
              type="button"
              onClick={() => setMode("register")}
            >
              Inscription
            </button>
          </div>

          {mode === "login" && (
            <form className="auth-form" onSubmit={handleLogin}>
              <label className="label">Email</label>
              <input
                className="input"
                name="email"
                type="email"
                required
                placeholder="student@portail.edu"
              />

              <label className="label">Mot de passe</label>
              <input
                className="input"
                name="password"
                type="password"
                required
                placeholder="••••••••"
              />

              <button
                className="btn btn-primary btn-block"
                type="submit"
                style={{ marginTop: "20px" }}
              >
                <Icon name="logout" size={16} style={{ transform: "scaleX(-1)" }} />
                Se connecter
              </button>
            </form>
          )}

          {mode === "register" && (
            <form className="auth-form" onSubmit={handleRegister}>
              <label className="label">Email</label>
              <input
                className="input"
                name="email"
                type="email"
                required
                placeholder="prenom.nom@etu.com"
              />

              <label className="label">Nom d'utilisateur</label>
              <input
                className="input"
                name="username"
                type="text"
                required
                placeholder="prenom_nom"
              />

              <label className="label">Nom complet</label>
              <input
                className="input"
                name="full_name"
                type="text"
                required
                placeholder="Prénom Nom"
              />

              <label className="label">Mot de passe</label>
              <input
                className="input"
                name="password"
                type="password"
                required
                placeholder="••••••••"
              />

              <div className="hint">Le rôle par défaut est Étudiant.</div>

              <button
                className="btn btn-primary btn-block"
                type="submit"
                style={{ marginTop: "8px" }}
              >
                <Icon name="userPlus" size={16} />
                Créer le compte
              </button>
            </form>
          )}

          {message && (
            <div className={`toast ${kind}`} style={{ marginTop: "18px", marginBottom: 0 }}>
              <Icon name={kind === "ok" ? "check" : "close"} size={15} />
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
