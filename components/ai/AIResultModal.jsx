"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";

const META = {
  summary: { title: "Résumé du cours", icon: "summary" },
  keypoints: { title: "Points clés", icon: "keypoints" },
  flashcards: { title: "Flashcards", icon: "flashcards" },
  quiz: { title: "Quiz", icon: "quiz" },
  mindmap: { title: "Carte mentale", icon: "mindmap" },
};

/* ---------- normalizers (defensive against backend shape variance) ---------- */

function asArray(data, ...keys) {
  if (Array.isArray(data)) return data;
  for (const k of keys) {
    if (Array.isArray(data?.[k])) return data[k];
  }
  return null;
}

function normalizeFlashcards(data) {
  const arr = asArray(data, "flashcards", "cards");
  if (!arr) return null;
  return arr
    .map((c) => {
      if (typeof c === "string") return { front: c, back: "" };
      return {
        front: c.question ?? c.front ?? c.term ?? c.recto ?? "",
        back: c.answer ?? c.back ?? c.definition ?? c.verso ?? "",
      };
    })
    .filter((c) => c.front);
}

function normalizeQuiz(data) {
  const arr = asArray(data, "questions", "quiz", "items");
  if (!arr) return null;
  return arr
    .map((q) => {
      const rawOptions = q.options || q.choices || q.answers || q.propositions || [];
      const options = (Array.isArray(rawOptions) ? rawOptions : []).map((o) => {
        if (o && typeof o === "object") {
          return {
            label: String(o.text ?? o.label ?? o.option ?? o.answer ?? o.value ?? ""),
            correct: Boolean(o.is_correct ?? o.correct ?? o.isCorrect ?? o.right),
          };
        }
        return { label: String(o), correct: false };
      });

      // Prefer a correctness flag on the options; else resolve a separate field.
      let correctIndex = options.findIndex((o) => o.correct);
      if (correctIndex < 0) {
        const ans =
          q.correct_answer ?? q.answer ?? q.correct ?? q.correctIndex ?? q.solution ?? null;
        correctIndex = resolveCorrectIndex(ans, options);
      }

      return {
        question: String(q.question ?? q.prompt ?? q.text ?? ""),
        options,
        correctIndex,
        explanation: String(q.explanation ?? q.rationale ?? q.explication ?? ""),
      };
    })
    .filter((q) => q.question && q.options.length);
}

// Map a backend "correct answer" (index, letter, text, or object) to an option index.
function resolveCorrectIndex(ans, options) {
  if (ans === null || ans === undefined) return -1;

  if (typeof ans === "number") return ans;

  if (typeof ans === "string") {
    const trimmed = ans.trim();
    // "A" / "B)" / "c." style letters
    const letter = trimmed.match(/^([A-Da-d])(?:[).\s]|$)/);
    if (letter) return letter[1].toUpperCase().charCodeAt(0) - 65;
    // plain numeric string
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    // match by option text
    const byText = options.findIndex(
      (o) => o.label.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (byText >= 0) return byText;
  }

  if (ans && typeof ans === "object") {
    const label = String(ans.text ?? ans.label ?? ans.answer ?? ans.value ?? "");
    const byObj = options.findIndex(
      (o) => o.label.trim().toLowerCase() === label.trim().toLowerCase()
    );
    if (byObj >= 0) return byObj;
  }

  return -1;
}

function normalizeKeypoints(data) {
  const arr = asArray(data, "keypoints", "points", "key_points");
  if (!arr) return null;
  return arr.map((p) => {
    if (typeof p === "string") return { title: p, description: "" };
    return {
      title: p.title ?? p.point ?? p.heading ?? p.text ?? "",
      description: p.description ?? p.detail ?? p.body ?? "",
    };
  });
}

function plainText(data, ...keys) {
  if (typeof data === "string") return data;
  for (const k of keys) {
    if (typeof data?.[k] === "string") return data[k];
  }
  return null;
}

/* ---------- sub views ---------- */

function Flashcards({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = cards[index];

  function go(delta) {
    setFlipped(false);
    setIndex((i) => (i + delta + cards.length) % cards.length);
  }

  return (
    <div className="flashcard-wrap">
      <div
        className={`flashcard ${flipped ? "flipped" : ""}`}
        onClick={() => setFlipped((f) => !f)}
      >
        <div className="flashcard-inner">
          <div className="flashcard-face front">
            <span className="flashcard-tag">Question</span>
            <p>{card.front}</p>
            <span className="flashcard-hint">Cliquez pour révéler</span>
          </div>
          <div className="flashcard-face back">
            <span className="flashcard-tag">Réponse</span>
            <p>{card.back || "—"}</p>
          </div>
        </div>
      </div>

      <div className="flashcard-nav">
        <button className="btn btn-icon" onClick={() => go(-1)} aria-label="Précédent">
          <Icon name="chevronLeft" size={16} />
        </button>
        <span className="muted">
          {index + 1} / {cards.length}
        </span>
        <button className="btn btn-icon" onClick={() => go(1)} aria-label="Suivant">
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </div>
  );
}

function Quiz({ questions }) {
  const [picked, setPicked] = useState({}); // qIndex -> optionIndex

  function optionState(qi, oi, q) {
    const choice = picked[qi];
    if (choice === undefined) return "";
    if (q.correctIndex < 0) {
      // Correct answer unknown — just highlight the chosen option.
      return oi === choice ? "selected" : "dim";
    }
    if (oi === q.correctIndex) return "correct";
    if (oi === choice) return "wrong";
    return "dim";
  }

  return (
    <div className="quiz-list">
      {questions.map((q, qi) => {
        const answered = picked[qi] !== undefined;
        return (
          <div className="quiz-item" key={qi}>
            <div className="quiz-question">
              <span className="quiz-num">{qi + 1}</span>
              {q.question}
            </div>
            <div className="quiz-options">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  type="button"
                  className={`quiz-option ${optionState(qi, oi, q)}`}
                  disabled={answered}
                  onClick={() => setPicked((p) => ({ ...p, [qi]: oi }))}
                >
                  <span className="quiz-bullet">
                    {String.fromCharCode(65 + oi)}
                  </span>
                  {opt.label}
                </button>
              ))}
            </div>
            {answered && q.explanation && (
              <div className="quiz-explain">
                <Icon name="info" size={14} /> {q.explanation}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Keypoints({ points }) {
  return (
    <ul className="keypoint-list">
      {points.map((p, i) => (
        <li className="keypoint" key={i}>
          <span className="keypoint-ic">
            <Icon name="check" size={14} />
          </span>
          <div>
            <div className="keypoint-title">{p.title}</div>
            {p.description && (
              <div className="keypoint-desc">{p.description}</div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function MindmapNode({ node, root = false }) {
  const label = node.title ?? node.label ?? node.name ?? node.text ?? "";
  const children = node.children || node.nodes || node.branches || [];
  return (
    <li className={`mm-node ${root ? "root" : ""}`}>
      <span className="mm-label">{label}</span>
      {Array.isArray(children) && children.length > 0 && (
        <ul className="mm-children">
          {children.map((c, i) => (
            <MindmapNode key={i} node={typeof c === "string" ? { title: c } : c} />
          ))}
        </ul>
      )}
    </li>
  );
}

/* ---------- main ---------- */

export default function AIResultModal({ open, onClose, type, status, data, error }) {
  const meta = META[type] || { title: "Résultat IA", icon: "sparkles" };

  function renderBody() {
    if (status === "loading") {
      return (
        <div className="ai-state">
          <span className="spinner" style={{ width: 28, height: 28 }} />
          <div className="h3" style={{ margin: 0 }}>Génération en cours…</div>
          <p className="muted">L'assistant analyse vos documents.</p>
        </div>
      );
    }

    if (status === "error") {
      return (
        <div className="ai-state error">
          <span className="ai-state-ic">
            <Icon name="alert" size={26} />
          </span>
          <div className="h3" style={{ margin: 0 }}>Génération impossible</div>
          <p className="muted">
            {error || "Le service IA n'a pas répondu. Vérifiez votre connexion et réessayez."}
          </p>
        </div>
      );
    }

    // status === "done"
    if (type === "flashcards") {
      const cards = normalizeFlashcards(data);
      if (cards?.length) return <Flashcards cards={cards} />;
    }
    if (type === "quiz") {
      const questions = normalizeQuiz(data);
      if (questions?.length) return <Quiz questions={questions} />;
    }
    if (type === "keypoints") {
      const points = normalizeKeypoints(data);
      if (points?.length) return <Keypoints points={points} />;
    }
    if (type === "summary") {
      const text = plainText(data, "summary", "text", "content");
      if (text) {
        return (
          <div className="ai-prose">
            {text.split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        );
      }
    }
    if (type === "mindmap") {
      const root =
        data?.mindmap || data?.root || (data?.title ? data : null);
      if (root && (root.children || root.nodes || root.branches)) {
        return (
          <ul className="mindmap">
            <MindmapNode node={root} root />
          </ul>
        );
      }
      const text = plainText(data, "mindmap", "text", "content");
      if (text) {
        return <div className="ai-prose"><p>{text}</p></div>;
      }
    }

    // Unknown shape — show readable text if we have any, never raw JSON.
    const fallback = plainText(data, "summary", "text", "content", "message");
    if (fallback) {
      return <div className="ai-prose"><p>{fallback}</p></div>;
    }

    return (
      <div className="ai-state">
        <span className="ai-state-ic">
          <Icon name="info" size={26} />
        </span>
        <div className="h3" style={{ margin: 0 }}>Aucun contenu exploitable</div>
        <p className="muted">
          La réponse du service IA était vide ou dans un format inattendu.
        </p>
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={meta.title}
      icon={meta.icon}
      size="lg"
      footer={
        <button className="btn" onClick={onClose}>
          Fermer
        </button>
      }
    >
      {renderBody()}
    </Modal>
  );
}
