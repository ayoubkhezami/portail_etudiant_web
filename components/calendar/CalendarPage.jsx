"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import frLocale from "@fullcalendar/core/locales/fr";

import { getEvents, createEvent } from "@/lib/calendar";
import { getUsers } from "@/lib/users";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { canManageCalendar } from "@/lib/permissions";

const EVENT_TYPES = {
  lecture: { label: "Séance", className: "lecture", color: "#4F7FE0" },
  assignment: { label: "Devoir", className: "assignment", color: "#D98A24" },
  exam: { label: "Examen", className: "exam", color: "#E84867" },
  meeting: { label: "Réunion", className: "meeting", color: "#17A268" },
};

const VIEW_OPTIONS = [
  { key: "listWeek", label: "Planning", icon: "listView" },
  { key: "dayGridMonth", label: "Mois", icon: "gridView" },
  { key: "timeGridWeek", label: "Semaine", icon: "columns" },
  { key: "timeGridDay", label: "Jour", icon: "square" },
];

function extractProfessorName(description = "") {
  const match = description?.match(/^Professeur:\s*(.+)$/m);
  return match ? match[1] : "";
}

function cleanDescription(description = "") {
  return description?.replace(/^Professeur:\s*.+$/m, "")?.trim();
}

function buildDescription(teacherName, description) {
  const parts = [];
  if (teacherName?.trim()) parts.push(`Professeur: ${teacherName.trim()}`);
  if (description?.trim()) parts.push(description.trim());
  return parts.length > 0 ? parts.join("\n\n") : null;
}

export default function CalendarPage({ courses = [], user = null, onOpenEvent }) {
  const calendarRef = useRef(null);

  const [events, setEvents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [view, setView] = useState("dayGridMonth");

  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");
  const [loading, setLoading] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);

  const canManage = canManageCalendar(user);
  const [form, setForm] = useState({
    title: "",
    description: "",
    event_type: "lecture",
    start_datetime: "",
    end_datetime: "",
    course_id: "",
  });

  const calendarEvents = useMemo(() => {
    return events.map((event) => {
      const professorName =
        event.professor_name || extractProfessorName(event.description || "");
      const color = EVENT_TYPES[event.event_type]?.color || EVENT_TYPES.lecture.color;

      return {
        id: String(event.id),
        title: event.title,
        start: event.start_datetime,
        end: event.end_datetime || undefined,
        backgroundColor: color,
        borderColor: color,
        extendedProps: {
          description: cleanDescription(event.description || ""),
          professor_name: professorName,
          event_type: event.event_type,
          teacher_id: event.teacher_id,
          course_id: event.course_id,
          user_id: event.user_id,
        },
      };
    });
  }, [events]);

  const selectedCourse = useMemo(() => {
    if (!form.course_id) return null;
    return courses.find((course) => String(course.id) === String(form.course_id)) || null;
  }, [courses, form.course_id]);

  const selectedCourseTeacher = useMemo(() => {
    if (!selectedCourse) return null;
    return teachers.find((teacher) => String(teacher.id) === String(selectedCourse.teacher_id)) || null;
  }, [selectedCourse, teachers]);

  function showMessage(text, type = "ok") {
    setKind(type);
    setMessage(text);
  }

  function resetForm() {
    setForm({
      title: "",
      description: "",
      event_type: "lecture",
      start_datetime: "",
      end_datetime: "",
      course_id: "",
    });
  }

  function openCreateModal(initialDate = null) {
    if (!canManage) {
      showMessage("Seuls les enseignants et administrateurs peuvent créer des événements.", "err");
      return;
    }
    if (initialDate) {
      setForm((prev) => ({
        ...prev,
        start_datetime: `${initialDate}T09:00`,
        end_datetime: `${initialDate}T10:00`,
      }));
    }
    setShowCreateModal(true);
  }

  function closeCreateModal() {
    setShowCreateModal(false);
    resetForm();
  }

  function changeView(key) {
    setView(key);
    calendarRef.current?.getApi().changeView(key);
  }

  const loadEvents = useCallback(async function loadEvents() {
    try {
      setLoading(true);
      setMessage("");
      const data = await getEvents();
      setEvents(data);
    } catch (error) {
      showMessage(error.message || "Erreur chargement calendrier.", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTeachers = useCallback(async function loadTeachers() {
    try {
      const data = await getUsers();
      setTeachers(data.filter((u) => u.role === "teacher"));
    } catch {
      /* non-blocking: teacher list is optional */
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadEvents();
      if (canManage) {
        await loadTeachers();
      }
    }

    void init();
  }, [canManage, loadEvents, loadTeachers]);

  async function handleCreateEvent(e) {
    e.preventDefault();

    if (!form.title || !form.start_datetime) {
      showMessage("Titre et date de début obligatoires.", "err");
      return;
    }

    const selectedCourseId = form.course_id ? Number(form.course_id) : null;

    try {
      const payload = {
        title: form.title,
        description: buildDescription(selectedCourseTeacher?.full_name || "", form.description),
        event_type: form.event_type,
        start_datetime: new Date(form.start_datetime).toISOString(),
        end_datetime: form.end_datetime
          ? new Date(form.end_datetime).toISOString()
          : null,
        teacher_id: selectedCourse?.teacher_id || null,
        course_id: selectedCourseId,
      };

      await createEvent(payload);
      showMessage("Événement créé avec succès.", "ok");
      closeCreateModal();
      await loadEvents();
    } catch (error) {
      showMessage(error.message || "Erreur création événement.", "err");
    }
  }

  function handleEventClick(info) {
    info.jsEvent.preventDefault();
    onOpenEvent?.({
      id: info.event.id,
      title: info.event.title,
      start: info.event.startStr,
      end: info.event.endStr,
      professor_name: info.event.extendedProps.professor_name,
      event_type: info.event.extendedProps.event_type,
      description: info.event.extendedProps.description,
      teacher_id: info.event.extendedProps.teacher_id,
      course_id: info.event.extendedProps.course_id,
      user_id: info.event.extendedProps.user_id,
    });
  }

  return (
    <section className="page">
      <div className="page-head">
        <div className="cal-views">
          {VIEW_OPTIONS.map((v) => (
            <button
              key={v.key}
              className={`cal-view-btn ${view === v.key ? "active" : ""}`}
              onClick={() => changeView(v.key)}
              type="button"
            >
              <Icon name={v.icon} size={15} />
              <span>{v.label}</span>
            </button>
          ))}
        </div>

        <div className="right">
          <button className="btn" onClick={loadEvents}>
            <Icon name="refresh" size={16} />
            Rafraîchir
          </button>

          {canManage && (
            <button className="btn btn-primary" onClick={() => openCreateModal()}>
              <Icon name="plus" size={16} />
              Nouvel événement
            </button>
          )}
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

      <div className="card calendar-card">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          locale={frLocale}
          height="auto"
          nowIndicator
          eventDisplay="block"
          events={calendarEvents}
          dateClick={(info) => openCreateModal(info.dateStr)}
          eventClick={handleEventClick}
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "",
          }}
          buttonText={{ today: "Aujourd'hui" }}
          slotMinTime="07:00:00"
          slotMaxTime="21:00:00"
          allDaySlot={false}
        />

        <div className="cal-legend">
          {Object.values(EVENT_TYPES).map((t) => (
            <span className="legend-item" key={t.className}>
              <span className={`legend-swatch ${t.className}`} />
              {t.label}
            </span>
          ))}
          <span className="legend-item" style={{ marginLeft: "auto", color: "var(--muted-2)" }}>
            <Icon name="info" size={13} />
            {canManage ? "Cliquez sur une date pour créer" : "Cliquez sur un événement pour les détails"}
          </span>
        </div>
      </div>

      <Modal
        open={showCreateModal}
        onClose={closeCreateModal}
        title="Créer un événement"
        icon="calendar"
      >
        <form className="form-stack" onSubmit={handleCreateEvent}>
          <label className="label">Titre</label>
          <input
            className="input"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Examen, devoir, séance..."
            required
          />

          <label className="label">Cours (optionnel)</label>
          <select
            className="input select"
            value={form.course_id}
            onChange={(e) => setForm({ ...form, course_id: e.target.value })}
          >
            <option value="">
              Aucun cours associé
            </option>
            {courses.map((course) => {
              const courseTeacher =
                teachers.find((teacher) => String(teacher.id) === String(course.teacher_id)) || null;

              return (
                <option key={course.id} value={course.id}>
                  {course.title} - {course.code}
                  {courseTeacher ? ` - ${courseTeacher.full_name}` : ""}
                </option>
              );
            })}
          </select>

          {selectedCourse && (
            <div className="item">
              <div className="item-title">{selectedCourse.title}</div>
              <div className="item-sub">
                Teacher: {selectedCourseTeacher ? selectedCourseTeacher.full_name : "Aucun teacher"}
              </div>
            </div>
          )}

          <label className="label">Type</label>
          <select
            className="input select"
            value={form.event_type}
            onChange={(e) => setForm({ ...form, event_type: e.target.value })}
          >
            <option value="lecture">Séance</option>
            <option value="assignment">Devoir</option>
            <option value="exam">Examen</option>
            <option value="meeting">Réunion</option>
          </select>

          <label className="label">Début</label>
          <input
            className="input"
            type="datetime-local"
            value={form.start_datetime}
            onChange={(e) => setForm({ ...form, start_datetime: e.target.value })}
            required
          />

          <label className="label">Fin</label>
          <input
            className="input"
            type="datetime-local"
            value={form.end_datetime}
            onChange={(e) => setForm({ ...form, end_datetime: e.target.value })}
          />

          <label className="label">Description</label>
          <textarea
            className="input textarea"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Détails de l'événement..."
          />

          <div className="modal-actions">
            <button className="btn" type="button" onClick={closeCreateModal}>
              Annuler
            </button>
            <button className="btn btn-primary" type="submit">
              <Icon name="check" size={15} />
              Créer l&apos;événement
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
