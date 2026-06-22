"use client";

import { useRef, useState } from "react";
import Icon from "@/components/ui/Icon";

/**
 * NotebookLM-style upload area: drag & drop + click, with animated
 * progress and success/error feedback.
 *
 * Props:
 *   onUpload(file): Promise   — caller performs the actual upload
 *   disabled: boolean
 *   accept: string            — input accept attribute
 *   hint: string
 */
export default function UploadZone({
  onUpload,
  disabled = false,
  accept,
  hint = "PDF, DOCX, TXT…",
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | uploading | done | error
  const [fileName, setFileName] = useState("");

  async function handleFiles(files) {
    const file = files?.[0];
    if (!file || disabled) return;

    setFileName(file.name);
    setStatus("uploading");

    try {
      await onUpload(file);
      setStatus("done");
      setTimeout(() => setStatus("idle"), 1800);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 2600);
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  const busy = status === "uploading";

  return (
    <div
      className={`upload-zone ${dragging ? "dragging" : ""} ${
        disabled ? "disabled" : ""
      } ${status}`}
      onClick={() => !disabled && !busy && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled && !busy) {
          inputRef.current?.click();
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {status === "idle" && (
        <>
          <span className="upload-ic">
            <Icon name="upload" size={22} />
          </span>
          <div className="upload-title">
            {disabled ? "Choisissez d'abord un cours" : "Glissez un fichier ici"}
          </div>
          <div className="upload-hint">
            {disabled ? "Les sources s'ajoutent par cours" : `ou cliquez pour parcourir · ${hint}`}
          </div>
        </>
      )}

      {status === "uploading" && (
        <>
          <span className="upload-ic pulse">
            <Icon name="file" size={22} />
          </span>
          <div className="upload-title">Import en cours…</div>
          <div className="upload-filename">{fileName}</div>
          <div className="upload-progress">
            <span className="upload-progress-bar" />
          </div>
        </>
      )}

      {status === "done" && (
        <>
          <span className="upload-ic success">
            <Icon name="check" size={22} />
          </span>
          <div className="upload-title">Document ajouté</div>
          <div className="upload-filename">{fileName}</div>
        </>
      )}

      {status === "error" && (
        <>
          <span className="upload-ic error">
            <Icon name="alert" size={22} />
          </span>
          <div className="upload-title">Échec de l'import</div>
          <div className="upload-hint">Réessayez dans un instant</div>
        </>
      )}
    </div>
  );
}
