"use client";

import { useEffect, useState } from "react";

/**
 * Toast (specs de Sarah du 19 novembre) : rectangle encre, coins 2 px, DM Sans
 * 13 px faux blanc, 92 px au-dessus du bas, jamais de pilule. Avec un lien
 * « Annuler » souligné quand l'action est réversible.
 * Déclenché de n'importe où par toast("…") ou toast("…", { label, run }).
 */
export interface ToastAction {
  label: string;
  run: () => void;
}

export function toast(message: string, action?: ToastAction) {
  window.dispatchEvent(new CustomEvent("mc-toast", { detail: { message, action } }));
}

export function Toaster() {
  const [msg, setMsg] = useState<{ message: string; action?: ToastAction } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const detail = (e as CustomEvent<{ message: string; action?: ToastAction }>).detail;
      setMsg(detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), detail.action ? 4500 : 2500);
    };
    window.addEventListener("mc-toast", on);
    return () => {
      window.removeEventListener("mc-toast", on);
      clearTimeout(timer);
    };
  }, []);
  if (!msg) return null;
  return (
    <div role="status" className="fade-up fixed inset-x-0 bottom-[92px] z-[60] flex justify-center px-6">
      <div className="flex items-baseline gap-[14px] rounded-[2px] bg-ink px-4 py-[11px] text-[13px] text-canvas">
        <span>{msg.message}</span>
        {msg.action && (
          <button
            onClick={() => {
              msg.action?.run();
              setMsg(null);
            }}
            className="border-b border-canvas pb-px"
          >
            {msg.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
