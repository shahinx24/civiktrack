"use client";

import "@/styles/components/modal.css";
import React, { useEffect } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: "md" | "lg";
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = "md",
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ct-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className={`ct-modal ct-modal--${size}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ct-modal__header">
          <div>
            <h2 id="modal-title" className="ct-modal__title">
              {title}
            </h2>
            {subtitle && <p className="ct-modal__subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="ct-modal__close"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
