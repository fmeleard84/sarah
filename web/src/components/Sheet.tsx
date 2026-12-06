"use client";

import { useEffect } from "react";

/**
 * Feuille du bas (specs de Sarah du 19 novembre) : faux blanc, coins 14 px en
 * haut seulement, bas collé au bord, pas de contour, poignée 36 × 4. Elle monte
 * en 0,38 s, le voile apparaît en fondu ; toucher le voile la ferme.
 */
export function Sheet({ open, onClose, children, dismissible = true }: { open: boolean; onClose: () => void; children: React.ReactNode; dismissible?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismissible && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, dismissible]);

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-[rgba(44,40,37,0.32)] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={() => dismissible && onClose()}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto rounded-t-[14px] bg-canvas px-8 pb-[max(env(safe-area-inset-bottom),30px)] pt-[10px] transition-transform duration-[380ms] ease-[cubic-bezier(.22,.61,.36,1)] ${
          open ? "translate-y-0 shadow-[0_-12px_30px_-16px_rgba(30,20,10,0.4)]" : "translate-y-full"
        }`}
      >
        <div className="mx-auto mb-[22px] h-1 w-9 rounded-[2px] bg-rule" />
        {children}
      </div>
    </div>
  );
}
