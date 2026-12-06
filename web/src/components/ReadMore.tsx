"use client";

import { useEffect, useRef, useState } from "react";

/** Description sur 4 lignes, puis « Lire plus » (DM Sans 14 / 22, gris de paragraphe). */
export function ReadMore({ text, more, less }: { text: string; more: string; less: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) setLong(el.scrollHeight > el.clientHeight + 2);
  }, [text]);
  if (!text) return null;
  return (
    <>
      <p ref={ref} className={`mt-[18px] whitespace-pre-line text-[14px] leading-[22px] text-ink-2 ${open ? "" : "clamp-4"}`}>
        {text}
      </p>
      {(long || open) && (
        <button onClick={() => setOpen(!open)} className="link-read mt-2">
          {open ? less : more}
        </button>
      )}
    </>
  );
}
