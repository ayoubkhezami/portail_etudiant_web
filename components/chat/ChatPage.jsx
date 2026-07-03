"use client";

import { useEffect, useMemo, useState } from "react";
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
  generateMindmap,
  listGenerations,
  getGeneration,
  deleteGeneration,
} from "@/lib/ai";
import {
  getCourseDocuments,
  uploadDocument,
  deleteDocument,
  isDocumentVisibleToStudent,
} from "@/lib/documents";
import Icon from "@/components/ui/Icon";
import UploadZone from "@/components/ui/UploadZone";
import AIResultModal from "@/components/ai/AIResultModal";
import Markdown from "@/components/ui/Markdown";
import { getCachedAI, setCachedAI, clearCourseAICache } from "@/lib/aiCache";
import { isStudent } from "@/lib/permissions";

function SourcesPanel({
  courses,
  selectedCourseId,
  documents,
  selectedDocIds,
  onCourseChange,
  onToggleAll,
  onToggleDocument,
  onUpload,
  onDeleteDocument,
}) {
  const allSelected = selectedDocIds.length === 0;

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

      <label className="label">
        <Icon name="upload" size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
        Ajouter une source
      </label>
      <UploadZone onUpload={onUpload} disabled={!selectedCourseId} />

      <div className="divider"></div>

      <div className="card-head" style={{ marginBottom: "10px" }}>
        <h3 className="h3" style={{ margin: 0 }}>Documents du cours</h3>
        {selectedCourseId && documents.length > 0 && (
          <span className="badge badge-muted">
            {allSelected ? "Tous" : `${selectedDocIds.length} / ${documents.length}`}
          </span>
        )}
      </div>

      {!selectedCourseId && (
        <p className="muted">Choisis un cours pour afficher ses documents.</p>
      )}

      {selectedCourseId && documents.length === 0 && (
        <p className="muted">Aucun document pour ce cours.</p>
      )}

      <div className="listbox">
        {selectedCourseId && documents.length > 0 && (
          <label className={`item doc-row ${allSelected ? "active" : ""}`}>
            <input
              type="checkbox"
              className="doc-check"
              checked={allSelected}
              onChange={onToggleAll}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="item-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Icon name="layers" size={15} /> Tous les documents
              </div>
              <div className="item-sub">Utiliser toutes les sources du cours</div>
            </div>
          </label>
        )}

        {documents.map((doc) => {
          // When "Tous" is active every document is implicitly included.
          const checked = allSelected || selectedDocIds.includes(String(doc.id));
          return (
            <div className={`item doc-row ${checked ? "active" : ""}`} key={doc.id}>
              <input
                type="checkbox"
                className="doc-check"
                checked={checked}
                onChange={() => onToggleDocument(doc.id)}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="item-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="file" size={15} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {doc.original_filename}
                  </span>
                </div>
                <div className="item-sub">
                  Type : {doc.file_type} · ID : {doc.id}
                </div>
              </div>

              <button
                className="btn btn-danger btn-icon"
                onClick={() => onDeleteDocument(doc.id)}
                type="button"
                aria-label="Supprimer le document"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          );
        })}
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
            {msg.role === "user" ? (
              <div className="bubble-text">{msg.content}</div>
            ) : (
              <Markdown>{msg.content}</Markdown>
            )}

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

      <form className="chat-input" onSubmit={onSend}>
      <textarea
  className="input textarea"
  placeholder="Pose une question sur le cours..."
  value={question}
  onChange={(e) => onQuestionChange(e.target.value)}
  disabled={!selectedCourse || loading}
  rows={2}
/>

       <button
  className="btn btn-primary"
  type="submit"
  disabled={!selectedCourse || loading || !question.trim()}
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

const ACTION_META = Object.fromEntries(
  STUDIO_ACTIONS.map((a) => [a.key, a])
);

function historyTimeAgo(ts) {
  if (!ts) return "";
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `il y a ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `il y a ${days} j`;
}

function historyScope(docKey) {
  if (!docKey || docKey === "all") return "Tout le cours";
  const n = docKey.split(",").filter(Boolean).length;
  return `${n} document${n > 1 ? "s" : ""}`;
}

// Map a backend generation record to the shape the history list expects.
// Defensive about field names so it survives small backend differences.
function mapGeneration(rec) {
  const id = rec.id ?? rec.generation_id;
  const type = rec.kind ?? rec.type;
  const ids = rec.document_ids ?? rec.documentIds ?? [];
  const docKey =
    Array.isArray(ids) && ids.length
      ? [...ids].map(Number).sort((a, b) => a - b).join(",")
      : "all";
  const created = rec.created_at ?? rec.createdAt ?? rec.created;
  const ts = created ? Date.parse(created) : 0;
  return { key: String(id), id, type, docKey, ts };
}

function StudioPanel({
  selectedCourseId,
  selectionCount,
  busy,
  onAction,
  history = [],
  onOpenHistory,
  onDeleteHistory,
}) {
  const scopeText =
    selectionCount === 0
      ? "de tout le cours"
      : selectionCount === 1
      ? "du document sélectionné"
      : `des ${selectionCount} documents sélectionnés`;
  return (
    <aside className="nlm-panel">
      <div className="card-title-icon" style={{ marginBottom: "10px" }}>
        <span className="ic">
          <Icon name="sparkles" size={17} />
        </span>
        <h2 className="h2" style={{ margin: 0 }}>Studio IA</h2>
      </div>

      <p className="muted" style={{ fontSize: "13px", lineHeight: 1.5 }}>
        Générez des contenus d'étude à partir {scopeText}. Le résultat s'ouvre
        dans une fenêtre dédiée.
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

      <div className="card-head" style={{ marginBottom: "8px" }}>
        <h3 className="h3" style={{ margin: 0 }}>Générations enregistrées</h3>
        {history.length > 0 && (
          <span className="badge badge-muted">{history.length}</span>
        )}
      </div>

      {history.length === 0 ? (
        <p className="muted" style={{ fontSize: "12.5px", lineHeight: 1.5 }}>
          <Icon name="info" size={13} style={{ verticalAlign: "-2px", marginRight: "5px" }} />
          Vos contenus générés s&apos;enregistrent ici pour les retrouver à tout moment.
        </p>
      ) : (
        <div className="studio-history">
          {history.map((entry) => {
            const meta = ACTION_META[entry.type] || { label: entry.type, icon: "sparkles" };
            return (
              <div
                key={entry.key}
                className={`studio-history-item shi-${entry.type}`}
                title={`${meta.label} · ${historyScope(entry.docKey)}`}
              >
                <button
                  type="button"
                  className="shi-main"
                  onClick={() => onOpenHistory(entry)}
                >
                  <span className="shi-ic">
                    <Icon name={meta.icon} size={17} />
                  </span>
                  <span className="shi-text">
                    <span className="shi-title">{meta.label}</span>
                    <span className="shi-sub">
                      {historyScope(entry.docKey)}
                      <span className="shi-dot" />
                      {historyTimeAgo(entry.ts)}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="shi-del"
                  title="Supprimer"
                  aria-label="Supprimer cette génération"
                  onClick={() => onDeleteHistory(entry)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}

export default function ChatPage({ courses = [], user = null }) {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState([]); // [] = whole course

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
    cached: false,
  });

  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("ok");
  const [loading, setLoading] = useState(false);
  const [studioHistory, setStudioHistory] = useState([]);

  async function refreshStudioHistory(courseId = selectedCourseId) {
    if (!courseId) {
      setStudioHistory([]);
      return;
    }
    try {
      const data = await listGenerations(Number(courseId));
      const list = Array.isArray(data) ? data : data?.items || [];
      setStudioHistory(list.map(mapGeneration).filter((e) => e.id != null && e.type));
    } catch {
      setStudioHistory([]); // history is non-blocking
    }
  }

  const selectedCourse = useMemo(() => {
    return courses.find(
      (course) => String(course.id) === String(selectedCourseId)
    );
  }, [courses, selectedCourseId]);

  const accessibleDocuments = useMemo(() => {
    if (!isStudent(user)) return documents;
    return documents.filter((doc) => isDocumentVisibleToStudent(doc) && doc.can_view);
  }, [documents, user]);

  // Selected documents passed to the AI API as a `document_ids` array.
  // Empty → whole course.
  const aiDocumentIds = selectedDocIds.map(Number);
  // Stable cache key for the current selection (order-independent).
  const aiCacheKey = aiDocumentIds.length
    ? [...aiDocumentIds].sort((a, b) => a - b).join(",")
    : null;

  function toggleAll() {
    // [] is the canonical "all / whole course" state.
    setSelectedDocIds([]);
  }

  function toggleDocument(id) {
    const key = String(id);
    const allIds = accessibleDocuments.map((d) => String(d.id));

    setSelectedDocIds((prev) => {
      // Empty selection means "all", so expand it before toggling one off.
      const current = prev.length === 0 ? allIds : prev;
      let next = current.includes(key)
        ? current.filter((d) => d !== key)
        : [...current, key];
      // Re-selecting everything collapses back to the canonical "all".
      if (next.length === allIds.length) next = [];
      return next;
    });
  }

  useEffect(() => {
    if (selectedDocIds.length === 0) return;

    const allowedIds = new Set(accessibleDocuments.map((doc) => String(doc.id)));
    setSelectedDocIds((prev) => {
      const next = prev.filter((id) => allowedIds.has(id));
      if (next.length === prev.length) return prev;
      return next;
    });
  }, [accessibleDocuments]);

  function showMessage(text, type = "ok") {
    setKind(type);
    setMessage(text);
  }

  async function loadDocuments(courseId) {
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
  }

  async function loadSessions(courseId = selectedCourseId) {
    try {
      const data = await getChatSessions();

      const filtered = courseId
        ? data.filter((session) => String(session.course_id) === String(courseId))
        : data;

      setSessions(filtered);
    } catch (error) {
      showMessage(error.message || "Erreur chargement sessions.", "err");
    }
  }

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
    setSelectedDocIds([]);
    setDocuments([]);
    setSessions([]);
    setMessages([]);
    setActiveSessionId(null);

    refreshStudioHistory(courseId);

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
      clearCourseAICache(Number(selectedCourseId)); // documents changed → stale AI results
      refreshStudioHistory(selectedCourseId);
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
      clearCourseAICache(Number(selectedCourseId)); // documents changed → stale AI results
      refreshStudioHistory(selectedCourseId);
      showMessage("Document supprimé.", "ok");

      setSelectedDocIds((prev) => prev.filter((d) => d !== String(documentId)));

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

    const response = await sendAIChatMessage(sessionId, text);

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

  async function runStudioAction(action, force = false) {
    if (!selectedCourseId) {
      showMessage("Choisissez un cours d'abord.", "err");
      return;
    }

    const courseId = Number(selectedCourseId);

    // Serve from cache unless a fresh run was explicitly requested.
    if (!force) {
      const hit = getCachedAI(courseId, aiCacheKey, action);
      if (hit) {
        setAiModal({
          open: true,
          type: action,
          status: "done",
          data: hit.data,
          error: "",
          cached: true,
        });
        return;
      }
    }

    // Open the modal immediately in a loading state.
    setAiModal({ open: true, type: action, status: "loading", data: null, error: "", cached: false });

    try {
      let data;

      if (action === "summary") data = await summarizeCourse(courseId, aiDocumentIds);
      else if (action === "keypoints") data = await getKeypoints(courseId, aiDocumentIds);
      else if (action === "flashcards") data = await generateFlashcards(courseId, aiDocumentIds, 10);
      else if (action === "quiz") data = await generateQuiz(courseId, aiDocumentIds, 5);
      else if (action === "mindmap") data = await generateMindmap(courseId, aiDocumentIds);

      setCachedAI(courseId, aiCacheKey, action, data);
      refreshStudioHistory(courseId);
      setAiModal((m) => ({ ...m, status: "done", data, cached: false }));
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

  async function openHistoryEntry(entry) {
    // Open immediately in loading state, then fetch the saved content.
    setAiModal({ open: true, type: entry.type, status: "loading", data: null, error: "", cached: true });
    try {
      const rec = await getGeneration(entry.id);
      const content = rec?.content ?? rec?.result ?? rec?.data ?? rec?.payload ?? rec;
      setAiModal((m) => ({ ...m, status: "done", data: content }));
    } catch (err) {
      setAiModal((m) => ({
        ...m,
        status: "error",
        error: err?.message || "Impossible de charger ce contenu enregistré.",
      }));
    }
  }

  async function deleteHistoryEntry(entry) {
    try {
      await deleteGeneration(entry.id);
      setStudioHistory((prev) => prev.filter((e) => e.id !== entry.id));
    } catch (err) {
      showMessage(err?.message || "Erreur lors de la suppression.", "err");
    }
  }

  useEffect(() => {
    if (courses.length > 0 && !selectedCourseId) {
      const firstCourse = courses[0];
      setSelectedCourseId(String(firstCourse.id));
      loadDocuments(firstCourse.id);
      loadSessions(firstCourse.id);
      refreshStudioHistory(firstCourse.id);
    }
  }, [courses]);

  return (
    <section className="page page-chat">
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
          documents={accessibleDocuments}
          selectedDocIds={selectedDocIds}
          onCourseChange={handleCourseChange}
          onToggleAll={toggleAll}
          onToggleDocument={toggleDocument}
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
        />

        <StudioPanel
          selectedCourseId={selectedCourseId}
          selectionCount={selectedDocIds.length}
          busy={aiModal.open && aiModal.status === "loading"}
          onAction={runStudioAction}
          history={studioHistory}
          onOpenHistory={openHistoryEntry}
          onDeleteHistory={deleteHistoryEntry}
        />
      </div>

      <AIResultModal
        open={aiModal.open}
        onClose={closeAiModal}
        type={aiModal.type}
        status={aiModal.status}
        data={aiModal.data}
        error={aiModal.error}
        cached={aiModal.cached}
        onRegenerate={() => runStudioAction(aiModal.type, true)}
      />
    </section>
  );
}
