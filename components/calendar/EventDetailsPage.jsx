"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { deleteEvent } from "@/lib/calendar";
import { canManageCalendar } from "@/lib/permissions";

const EVENT_TYPES = {
  lecture: { label: "Séance", color: "#4F7FE0", icon: "book" },
  assignment: { label: "Devoir", color: "#D98A24", icon: "clipboard" },
  exam: { label: "Examen", color: "#E84867", icon: "alert" },
  meeting: { label: "Réunion", color: "#17A268", icon: "users" },
};

function formatRange(start, end) {
  if (!start) return "—";
  const opts = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  const timeOpts = { hour: "2-digit", minute: "2-digit" };

  const s = new Date(start);
  const dateStr = s.toLocaleDateString("fr-FR", opts);
  const startTime = s.toLocaleTimeString("fr-FR", timeOpts);

  if (!end) return `${dateStr} · ${startTime}`;

  const e = new Date(end);
  const sameDay = s.toDateString() === e.toDateString();
  const endTime = e.toLocaleTimeString("fr-FR", timeOpts);

  return sameDay
    ? `${dateStr} · ${startTime} – ${endTime}`
    : `${dateStr} ${startTime} → ${e.toLocaleDateString("fr-FR", opts)} ${endTime}`;
}

export default function EventDetailsPage({ event, courses = [], user = null, onBack }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!event) {
    return (
      <section className="page">
        <div className="card">
          <div className="empty-state">
            <span className="ic">
              <Icon name="calendar" size={26} />
            </span>
            <h1 className="h2">Événement introuvable</h1>
            <button className="btn" onClick={onBack}>
              <Icon name="arrowLeft" size={15} /> Retour au calendrier
            </button>
          </div>
        </div>
      </section>
    );
  }

  const type = EVENT_TYPES[event.event_type] || EVENT_TYPES.lecture;
  const course = courses.find((c) => String(c.id) === String(event.course_id));
  const canManage = canManageCalendar(user);

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      await deleteEvent(event.id);
      setConfirmOpen(false);
      onBack?.();
    } catch (err) {
      setError(err?.message || "Erreur lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="page">
      <div className="page-head">
        <button className="btn btn-ghost" onClick={onBack}>
          <Icon name="arrowLeft" size={15} /> Retour au calendrier
        </button>

        {canManage && (
          <button className="btn btn-danger" onClick={() => setConfirmOpen(true)}>
            <Icon name="trash" size={15} /> Supprimer
          </button>
        )}
      </div>

      <div className="card event-hero" style={{ borderTop: `3px solid ${type.color}` }}>
        <div className="event-hero-head">
          <span
            className="event-type-chip"
            style={{ background: `${type.color}22`, color: type.color }}
          >
            <Icon name={type.icon} size={14} /> {type.label}
          </span>
        </div>

        <h1 className="h1" style={{ marginTop: "10px" }}>{event.title}</h1>

        <div className="kv" style={{ marginTop: "18px" }}>
          <div className="kv-row">
            <div className="k">
              <Icon name="clock" size={15} /> Date et heure
            </div>
            <div className="v" style={{ textTransform: "capitalize" }}>
              {formatRange(event.start, event.end)}
            </div>
          </div>

          <div className="kv-row">
            <div className="k">
              <Icon name="layers" size={15} /> Type
            </div>
            <div className="v">{type.label}</div>
          </div>

          {event.professor_name && (
            <div className="kv-row">
              <div className="k">
                <Icon name="user" size={15} /> Enseignant
              </div>
              <div className="v">{event.professor_name}</div>
            </div>
          )}

          <div className="kv-row">
            <div className="k">
              <Icon name="book" size={15} /> Cours
            </div>
            <div className="v">
              {course ? `${course.title} (${course.code})` : "Aucun cours associé"}
            </div>
          </div>
        </div>

        {event.description && (
          <>
            <div className="divider" />
            <h3 className="h3">Description</h3>
            <p className="muted" style={{ lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
              {event.description}
            </p>
          </>
        )}
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Supprimer l'événement ?"
        icon="trash"
        iconTone="danger"
        size="sm"
        footer={
          <>
            <button className="btn" onClick={() => setConfirmOpen(false)} disabled={deleting}>
              Annuler
            </button>
            <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? <span className="spinner" /> : <Icon name="trash" size={15} />}
              Supprimer
            </button>
          </>
        }
      >
        <p className="muted">
          « {event.title} » sera définitivement supprimé du calendrier.
        </p>
        {error && (
          <div className="toast err" style={{ marginTop: "12px", marginBottom: 0 }}>
            <Icon name="close" size={15} /> {error}
          </div>
        )}
      </Modal>
    </section>
  );
}
