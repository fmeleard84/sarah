"use client";

import { useEffect } from "react";

/**
 * Menu contextuel des pages deck, carte et Mon deck (specs de Sarah du 19 novembre).
 * En bas, centré, 20 px du bord, 3 éléments espacés de 10 px. Les ronds lancent
 * une action et ne changent jamais d'état (sauf le cœur, qui change de couleur).
 * Au centre, la pilule noire est le seul bouton à bascule : actif = faux blanc,
 * picto noir.
 */
export function ContextMenu({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-[10px] pb-[max(env(safe-area-inset-bottom),20px)]">{children}</div>
  );
}

export function RoundButton({ label, onClick, children, pressed }: { label: string; onClick?: () => void; children: React.ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="flex h-14 w-14 items-center justify-center rounded-full border-[0.5px] border-ring bg-canvas text-ink shadow-[0_8px_20px_-10px_rgba(60,40,20,0.35)] active:scale-[0.97]"
    >
      {children}
    </button>
  );
}

export function PillToggle({ label, on, onClick, children }: { label: string; on: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-14 w-24 items-center justify-center rounded-full border-[0.5px] border-ink shadow-[0_10px_24px_-12px_rgba(30,20,10,0.45)] transition-colors duration-300 active:scale-[0.97] ${
        on ? "bg-canvas text-ink" : "bg-ink text-canvas"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Popup (specs du 19 novembre) : faux blanc, coins 4 px, centrée, 24 px de marge,
 * voile. Surtitre 10 px, question en Cormorant italique 24 / 29, bouton bleu, « Plus tard ».
 */
export function Popup({
  open,
  kicker,
  question,
  confirm,
  later,
  onConfirm,
  onClose,
  busy,
}: {
  open: boolean;
  kicker: string;
  question: string;
  confirm: string;
  later: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center px-6">
      <div className="fade-up absolute inset-0 bg-[rgba(44,40,37,0.32)]" style={{ animationDuration: ".3s" }} onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="mc-popup-q" className="relative w-full max-w-[400px] rounded-[4px] bg-canvas px-[26px] pb-[22px] pt-7 text-center shadow-[0_24px_50px_-20px_rgba(30,20,10,0.45)]">
        <p className="text-[10px] uppercase tracking-[0.16em] text-ink-4">{kicker}</p>
        <p id="mc-popup-q" className="mt-3 font-serif text-[24px] italic leading-[29px]">
          {question}
        </p>
        <button onClick={onConfirm} disabled={busy} className="btn-primary mt-[22px] w-full">
          {confirm}
        </button>
        <button onClick={onClose} className="mt-2 h-11 w-full text-[14px] text-ink-2">
          {later}
        </button>
      </div>
    </div>
  );
}
