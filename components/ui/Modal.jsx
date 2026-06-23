"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/ui/Icon";

/**
 * Accessible modal: closes on Esc + backdrop click, locks body scroll.
 *
 * <Modal open={open} onClose={fn} title="..." icon="sparkles" size="lg">
 *   ...body...
 *   <div className="modal-actions">...</div>
 * </Modal>
 */
export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  iconTone = "primary",
  size = "md",
  children,
  footer,
}) {
  useEffect(() => {
    if (!open) return undefined;

    function onKey(e) {
      if (e.key === "Escape") onClose?.();
    }

    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const sizeClass =
    size === "sm"
      ? "small-modal"
      : size === "lg"
      ? "large-modal"
      : size === "xl"
      ? "xl-modal"
      : "";

  return createPortal(
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`modal-card ${sizeClass}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div className="card-title-icon">
            {icon && (
              <span className={`ic tone-${iconTone}`}>
                <Icon name={icon} size={18} />
              </span>
            )}
            <div>
              <h2 className="h2" style={{ margin: 0 }}>
                {title}
              </h2>
              {subtitle && (
                <div className="chat-meta" style={{ marginTop: "2px" }}>
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <button className="btn btn-icon" onClick={onClose} aria-label="Fermer">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="modal-body">{children}</div>

        {footer && <div className="modal-actions">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
