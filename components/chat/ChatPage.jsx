"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getChatSessions,
  createChatSession,
  getChatSessionHistory,
  deleteChatSession,
} from "@/lib/chat";
import {
  sendAIChatMessage,
  summarizeCourse,
  getKeypoints,
  generateFlashcards,
  generateQuiz,
} from "@/lib/ai";
import {
  generateMindmap,
} from "@/lib/ai";
import {
  getCourseDocuments,
  uploadDocument,
  deleteDocument,
} from "@/lib/documents";
import { isAdmin, isTeacher, isStudent } from "@/lib/permissions";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import AIResultModal from "@/components/ai/AIResultModal";

function SourcesPanel({
  courses,
  selectedCourseId,
  documents,
  selectedDocumentId,
  canManageDocuments,
  onCourseChange,
  onDocumentChange,
  onUpload,
  onDeleteDocument,
}) {
  return (
    <aside className="nlm-panel">
      <div className="card-title-icon" style={{ marginBottom: "12px" }}>
        <span className="ic">
          <Icon name="layers" size={17} />
        </span>
        <h2 className="h2" style={{ margin: 0 }}>Sources</h2>
      </div>

      <label className="label">Cours</label>
      <select
        className="input select"
        value={selectedCourseId}
        onChange={onCourseChange}
      >
        <option value="">Choisir un cours</option>

        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.title} - {course.code}
          </option>
        ))}
      </select>

      <div className="divider"></div>

      {canManageDocuments && (
        <>
          <label className="label">
            <Icon name="upload" size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
            Ajouter une source
          </label>
          <UploadZone onUpload={onUpload} disabled={!selectedCourseId} />

          <div className="divider"></div>
        </>
      )}

      <h3 className="h3">Documents du cours</h3>

      {!selectedCourseId && (
        <p className="muted">Choisis un cours pour afficher ses documents.</p>
      )}

      {selectedCourseId && documents.length === 0 && (
        <p className="muted">Aucun document pour ce cours.</p>
      )}

      <div className="listbox">
        <button
          className={`item ${selectedDocumentId === "" ? "active" : ""}`}
          onClick={() => onDocumentChange("")}
          type="button"
          style={{ textAlign: "left" }}
        >
          <div className="item-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Icon name="layers" size={15} /> Tous les documents
          </div>
          <div className="item-sub">Utiliser toutes les sources du cours</div>
        </button>

        {documents.map((doc) => (
          <div
            className={`item ${
              String(selectedDocumentId) === String(doc.id) ? "active" : ""
            }`}
            key={doc.id}
          >
            <button
              className="source-button"
              type="button"
              onClick={() => onDocumentChange(doc.id)}
            >
              <div className="item-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Icon name="file" size={15} /> {doc.original_filename}
              </div>
              <div className="item-sub">
                Type : {doc.file_type} · ID : {doc.id}
              </div>
            </button>

            {canManageDocuments && (
              <button
                className="btn btn-danger"
                style={{ marginTop: "10px" }}
                onClick={() => onDeleteDocument(doc.id)}
                type="button"
              >
                <Icon name="trash" size={14} />
                Supprimer
              </button>
            )}
          </div>
        ))}
      </div>
    </aside>
  );
}

function ChatCenter({
  selectedCourse,
  sessions,
  activeSessionId,
  messages,
  question,
  loading,
  onCreateSession,
  onSelectSession,
  onDeleteSession,
  onQuestionChange,
  onSend,
  canAskQuestions,
}) {
  return (
    <main className="nlm-chat">
      <div className="chat-head">
        <div>
          <div className="chat-title">
            {selectedCourse ? selectedCourse.title : "Chat IA"}
          </div>
          <div className="chat-meta">
            {selectedCourse
              ? `Cours: ${selectedCourse.code}`
              : "Choisis un cours pour commencer"}
          </div>
        </div>

        <button
          className="btn btn-primary"
          onClick={onCreateSession}
          disabled={!selectedCourse}
          type="button"
        >
          <Icon name="plus" size={15} />
          Nouvelle session
        </button>
      </div>

      <div className="nlm-sessions">
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            className={`session-chip ${
              activeSessionId === session.id ? "active" : ""
            }`}
            onClick={() => onSelectSession(session.id)}
          >
            {session.title || `Session ${session.id}`}
          </button>
        ))}

        {activeSessionId && (
          <button
            className="session-chip danger"
            type="button"
            onClick={() => onDeleteSession(activeSessionId)}
          >
            <Icon name="trash" size={13} />
            Supprimer
          </button>
        )}
      </div>

      <div className="chat-messages nlm-messages">
        {messages.length === 0 && (
          <div className="empty-chat">
            <span className="ic">
              <Icon name="sparkles" size={26} />
            </span>
            <h2 className="h2">Posez une question sur vos documents</h2>
            <p className="muted">
              Exemple : « Résume ce cours », « Quels sont les points
              importants ? », « Prépare-moi un quiz ».
            </p>
          </div>
        )}

        {messages.map((msg, index) => (
          <div
            key={index}
            className={`bubble ${msg.role === "user" ? "user" : "assistant"}`}
          >
            <div>{msg.content}</div>

            {msg.sources && (
              <div className="sources">
                Sources :{" "}
                {Array.isArray(msg.sources)
                  ? msg.sources.join(", ")
                  : msg.sources}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="bubble assistant">
            <div className="sk-line"></div>
            <div className="sk-line short"></div>
          </div>
        )}
      </div>

      {!canAskQuestions && (
        <p className="muted" style={{ marginTop: "10px" }}>
          Aucun document commentable n&apos;est disponible pour ce cours.
        </p>
      )}

      <form className="chat-input" onSubmit={onSend}>
      <textarea
  className="input textarea"
  placeholder="Pose une question sur le cours..."
  value={question}
  onChange={(e) => onQuestionChange(e.target.value)}
  disabled={!selectedCourse || loading || !canAskQuestions}
  rows={2}
/>

       <button
  className="btn btn-primary"
  type="submit"
  disabled={!selectedCourse || loading || !question.trim() || !canAskQuestions}
>
  <Icon name="send" size={16} />
  Envoyer
</button>
      </form>
    </main>
  );
}

const STUDIO_ACTIONS = [
  { key: "summary", label: "Résumé", icon: "summary" },
  { key: "keypoints", label: "Points clés", icon: "keypoints" },
  { key: "flashcards", label: "Flashcards", icon: "flashcards" },
  { key: "quiz", label: "Quiz", icon: "quiz" },
  { key: "mindmap", label: "Carte mentale", icon: "mindmap" },
];

function StudioPanel({ selectedCourseId, selectedDocumentId, busy, onAction }) {
  return (
    <aside className="nlm-panel">
      <div className="card-title-icon" style={{ marginBottom: "10px" }}>
        <span className="ic">
          <Icon name="sparkles" size={17} />
        </span>
        <h2 className="h2" style={{ margin: 0 }}>Studio IA</h2>
      </div>

      <p className="muted" style={{ fontSize: "13px", lineHeight: 1.5 }}>
        Générez des contenus d&apos;étude à partir{" "}
        {selectedDocumentId ? "du document sélectionné" : "de tout le cours"}.
        Le résultat s&apos;ouvre dans une fenêtre dédiée.
      </p>

      <div className="quick" style={{ marginTop: "14px" }}>
        {STUDIO_ACTIONS.map((action) => (
          <button
            key={action.key}
            className="quickbtn"
            onClick={() => onAction(action.key)}
            disabled={!selectedCourseId || busy}
            type="button"
          >
            <span className="qb-ic">
              <Icon name={action.icon} size={17} />
            </span>
            {action.label}
          </button>
        ))}
      </div>

      <div className="divider"></div>

      <p className="muted" style={{ fontSize: "12.5px", lineHeight: 1.5 }}>
        <Icon name="info" size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
        Sélectionnez une source à gauche pour cibler un document précis.
      </p>
    </aside>
  );
}

export default function ChatPage({ courses = [], user = null, initialDocumentId = "" }) {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState("");

  const [documents, setDocuments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [question, setQuestion] = useState("");
  const [aiModal, setAiModal] = useState({
    open: false,
    type: null,
    status: "loading",
    data: null,
    error: "",
  });

  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");
  const [loading, setLoading] = useState(false);

  const selectedCourse = useMemo(() => {
    return courses.find(
      (course) => String(course.id) === String(selectedCourseId)
    );
  }, [courses, selectedCourseId]);
  const canManageDocuments =
    isAdmin(user) || (isTeacher(user) && selectedCourse?.teacher_id === user?.id);

  const visibleDocuments = useMemo(() => {
    if (!isStudent(user)) return documents;
    return documents.filter((doc) => doc.can_comment !== false);
  }, [documents, user]);

  const canAskQuestions = !isStudent(user) || visibleDocuments.length > 0;

  const aiDocumentId = selectedDocumentId ? Number(selectedDocumentId) : null;
  const activeDocumentIds = useMemo(() => {
    if (aiDocumentId) {
      return [aiDocumentId];
    }
    return visibleDocuments.map((doc) => Number(doc.id)).filter(Boolean);
  }, [aiDocumentId, visibleDocuments]);

  function showMessage(text, type = "ok") {
    setKind(type);
    setMessage(text);
  }

  const loadDocuments = useCallback(async (courseId) => {
    if (!courseId) {
      setDocuments([]);
      return;
    }

    try {
      const data = await getCourseDocuments(courseId);
      setDocuments(data);
    } catch (error) {
      showMessage(error.message || "Erreur chargement documents.", "err");
    }
  }, []);

  useEffect(() => {
    if (!initialDocumentId || !selectedCourseId) return;
    const exists = visibleDocuments.some(
      (doc) => String(doc.id) === String(initialDocumentId)
    );
    if (exists) {
      setSelectedDocumentId(String(initialDocumentId));
    }
  }, [initialDocumentId, selectedCourseId, visibleDocuments]);

  const loadSessions = useCallback(async (courseId) => {
    try {
      const data = await getChatSessions();

      const filtered = courseId
        ? data.filter((session) => String(session.course_id) === String(courseId))
        : data;

      setSessions(filtered);
    } catch (error) {
      showMessage(error.message || "Erreur chargement sessions.", "err");
    }
  }, []);

  async function loadSessionHistory(sessionId) {
    if (!sessionId) return;

    try {
      const data = await getChatSessionHistory(sessionId);
      setMessages(data.messages || []);
      setActiveSessionId(sessionId);
    } catch (error) {
      showMessage(error.message || "Erreur chargement historique.", "err");
    }
  }

  async function handleCourseChange(e) {
    const courseId = e.target.value;

    setSelectedCourseId(courseId);
    setSelectedDocumentId("");
    setDocuments([]);
    setSessions([]);
    setMessages([]);
    setActiveSessionId(null);

    if (courseId) {
      await loadDocuments(courseId);
      await loadSessions(courseId);
    }
  }

  // Receives a File from UploadZone; rethrows so the zone can show its error state.
  async function handleUploadFile(file) {
    if (!file || !selectedCourseId) return;

    try {
      await uploadDocument(Number(selectedCourseId), file);
      showMessage(`« ${file.name} » ajouté avec succès.`, "ok");
      await loadDocuments(selectedCourseId);
    } catch (error) {
      showMessage(error.message || "Erreur lors de l'import du document.", "err");
      throw error;
    }
  }

  async function handleDeleteDocument(documentId) {
    const ok = confirm("Supprimer ce document ?");

    if (!ok) return;

    try {
      await deleteDocument(documentId);
      showMessage("Document supprimé.", "ok");

      if (String(selectedDocumentId) === String(documentId)) {
        setSelectedDocumentId("");
      }

      await loadDocuments(selectedCourseId);
    } catch (error) {
      showMessage(error.message || "Erreur suppression document.", "err");
    }
  }

  async function handleCreateSession() {
    if (!selectedCourseId) {
      showMessage("Choisis un cours d'abord.", "err");
      return;
    }

    try {
      const session = await createChatSession(
        Number(selectedCourseId),
        `Chat - ${selectedCourse?.code || selectedCourseId}`
      );

      await loadSessions(selectedCourseId);
      await loadSessionHistory(session.id);
    } catch (error) {
      showMessage(error.message || "Erreur création session.", "err");
    }
  }

  async function handleDeleteSession(sessionId) {
    const ok = confirm("Supprimer cette session de chat ?");

    if (!ok) return;

    try {
      await deleteChatSession(sessionId);
      setActiveSessionId(null);
      setMessages([]);
      await loadSessions(selectedCourseId);
    } catch (error) {
      showMessage(error.message || "Erreur suppression session.", "err");
    }
  }

async function handleSend(e) {
  e.preventDefault();

  const text = question.trim();

  if (!text) return;

  if (!selectedCourseId) {
    showMessage("Choisis un cours d'abord.", "err");
    return;
  }

  try {
    setLoading(true);
    setQuestion("");

    let sessionId = activeSessionId;

    if (!sessionId) {
      const session = await createChatSession(
        Number(selectedCourseId),
        `Chat - ${selectedCourse?.code || selectedCourseId}`
      );

      sessionId = session.id;
      setActiveSessionId(session.id);
      await loadSessions(selectedCourseId);
    }

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: text,
      },
    ]);

    const response = await sendAIChatMessage(
      sessionId,
      text,
      activeDocumentIds.length > 0 ? activeDocumentIds : null
    );

    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: response.message,
        sources: response.sources || [],
      },
    ]);
  } catch (error) {
    showMessage(error.message || "Erreur chat IA.", "err");
  } finally {
    setLoading(false);
  }
}

  async function runStudioAction(action) {
    if (!selectedCourseId) {
      showMessage("Choisissez un cours d'abord.", "err");
      return;
    }

    // Open the modal immediately in a loading state.
    setAiModal({ open: true, type: action, status: "loading", data: null, error: "" });

    const courseId = Number(selectedCourseId);

    try {
      let data;

      if (action === "summary") data = await summarizeCourse(courseId, activeDocumentIds);
      else if (action === "keypoints") data = await getKeypoints(courseId, activeDocumentIds);
      else if (action === "flashcards") data = await generateFlashcards(courseId, activeDocumentIds, 10);
      else if (action === "quiz") data = await generateQuiz(courseId, activeDocumentIds, 5);
      else if (action === "mindmap") data = await generateMindmap(courseId, activeDocumentIds);

      setAiModal((m) => ({ ...m, status: "done", data }));
    } catch (error) {
      // No fake JSON: surface a real error state in the modal.
      setAiModal((m) => ({
        ...m,
        status: "error",
        error: error?.message || "Le service IA est indisponible.",
      }));
    }
  }

  function closeAiModal() {
    setAiModal((m) => ({ ...m, open: false }));
  }

  useEffect(() => {
    if (courses.length > 0 && !selectedCourseId) {
      const firstCourse = courses[0];
      setSelectedCourseId(String(firstCourse.id));
      loadDocuments(firstCourse.id);
      loadSessions(firstCourse.id);
    }
  }, [courses, loadDocuments, loadSessions, selectedCourseId]);

  return (
    <section className="page">
      {message && (
        <div className={`toast ${kind}`}>
          <Icon name={kind === "ok" ? "check" : "close"} size={15} />
          {message}
        </div>
      )}

      <div className="notebook-layout">
        <SourcesPanel
          courses={courses}
          selectedCourseId={selectedCourseId}
          documents={visibleDocuments}
          selectedDocumentId={selectedDocumentId}
          canManageDocuments={canManageDocuments}
          onCourseChange={handleCourseChange}
          onDocumentChange={(id) => setSelectedDocumentId(String(id))}
          onUpload={handleUploadFile}
          onDeleteDocument={handleDeleteDocument}
        />

        <ChatCenter
          selectedCourse={selectedCourse}
          sessions={sessions}
          activeSessionId={activeSessionId}
          messages={messages}
          question={question}
          loading={loading}
          onCreateSession={handleCreateSession}
          onSelectSession={loadSessionHistory}
          onDeleteSession={handleDeleteSession}
          onQuestionChange={setQuestion}
          onSend={handleSend}
          canAskQuestions={canAskQuestions}
        />

        <StudioPanel
          selectedCourseId={selectedCourseId}
          selectedDocumentId={selectedDocumentId}
          busy={aiModal.open && aiModal.status === "loading"}
          onAction={runStudioAction}
        />
      </div>

      <AIResultModal
        open={aiModal.open}
        onClose={closeAiModal}
        type={aiModal.type}
        status={aiModal.status}
        data={aiModal.data}
        error={aiModal.error}
      />
    </section>
  );
}
