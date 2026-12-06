"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Le paquet en éventail (maquette « Pile 18 » de Sarah, 26 novembre, d'après le
 * call du 18 : on choisit sa carte au lieu de la recevoir). Les 22 dos se
 * chevauchent en arc ; on fait glisser, la carte du centre ressort, devant ses
 * voisines, et on en touche une.
 *
 * Défilement natif (élan au doigt sur mobile), glisser à la souris sur ordinateur.
 * Le choix reste symbolique : l'arcane est tiré au sort côté serveur.
 */
const COUNT = 22;
/** Petit désordre fixe, différent pour chaque carte (repris de la maquette). */
const JY = [2, -3, 1, 4, -2, 3, -1, -4, 2, 0, 3, -2, 1, -3, 4, -1, 2, -4, 3, 1, -2, 2];
const JR = [0.8, -1.1, 0.4, -0.6, 1.2, -0.9, 0.5, 1.0, -1.3, 0.3, -0.7, 0.9, -0.4, 1.1, -0.8, 0.6, -1.2, 0.7, -0.5, 1.3, -1.0, 0.2];
const JX = [1, -2, 2, 0, -1, 2, -2, 1, 0, -1, 2, -2, 1, 2, -1, 0, -2, 1, 2, -1, 1, -2];

export function CardFan({
  width = 180,
  onPick,
  disabled = false,
  label,
  cardLabel,
}: {
  /** Largeur d'une carte ; la hauteur suit le ratio 2:3 des dos. */
  width?: number;
  onPick: (index: number) => void;
  disabled?: boolean;
  label: string;
  cardLabel: (n: number) => string;
}) {
  const W = width;
  const H = Math.round((W * 271) / 180);
  /** Pas entre deux cartes : 55 px pour des cartes de 180 px, comme la maquette. */
  const step = Math.round((W * 55) / 180);
  const scale = W / 180;
  const box = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(Math.floor(COUNT / 2));
  const [pad, setPad] = useState(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const moved = useRef(false);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setPad(Math.max(0, (el.clientWidth - W) / 2));
  }, [W]);

  // Au départ, le paquet est centré sur sa carte du milieu.
  useEffect(() => {
    measure();
    const el = box.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  function onScroll() {
    const el = box.current;
    if (!el) return;
    setFocus(Math.max(0, Math.min(COUNT - 1, Math.round(el.scrollLeft / step))));
  }

  // Souris : glisser pour faire défiler (le doigt, lui, défile nativement).
  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || !box.current) return;
    drag.current = { x: e.clientX, left: box.current.scrollLeft, moved: false };
    moved.current = false;
    const move = (ev: PointerEvent) => {
      if (!drag.current || !box.current) return;
      const dx = ev.clientX - drag.current.x;
      if (Math.abs(dx) > 5) moved.current = true;
      box.current.scrollLeft = drag.current.left - dx;
    };
    const up = () => {
      drag.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function onWheel(e: React.WheelEvent) {
    if (!box.current || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    box.current.scrollLeft += e.deltaY;
  }

  return (
    <div
      ref={box}
      role="listbox"
      aria-label={label}
      onScroll={onScroll}
      onPointerDown={onPointerDown}
      onWheel={onWheel}
      className="no-scrollbar relative w-full cursor-grab touch-pan-x overflow-x-auto overflow-y-hidden overscroll-x-contain active:cursor-grabbing"
      style={{ scrollSnapType: "x proximity", height: H + Math.round(125 * scale) }}
    >
      <div className="flex" style={{ padding: `${Math.round(40 * scale)}px ${pad}px 0`, width: "max-content" }}>
        {Array.from({ length: COUNT }, (_, i) => {
          const u = (i - (COUNT - 1) / 2) / ((COUNT - 1) / 2);
          const f = i === focus;
          const dy = (u * u * 38 + JY[i] * 0.35) * scale + (f ? -26 * scale : 0);
          const rot = u * 12 + JR[i] * 0.35;
          return (
            <div
              key={i}
              className="relative flex-none"
              style={{
                width: W,
                height: H,
                marginLeft: i === 0 ? 0 : -(W - step),
                zIndex: f ? 100 : i + 1,
                transform: `translate(${(JX[i] * 0.35).toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)${f ? " scale(1.04)" : ""}`,
                transformOrigin: "50% 100%",
                // En perdant le centre, la carte reste devant ses voisines le temps de redescendre.
                transition: f ? "transform .3s cubic-bezier(.22,.61,.36,1), z-index 0s" : "transform .3s cubic-bezier(.22,.61,.36,1), z-index .32s linear",
                scrollSnapAlign: "center",
              }}
            >
              <button
                type="button"
                role="option"
                aria-selected={f}
                aria-label={cardLabel(i + 1)}
                disabled={disabled}
                onClick={() => {
                  if (moved.current) return void (moved.current = false);
                  onPick(i);
                }}
                className="mc-slot block h-full w-full overflow-hidden rounded-[5px] border-[1.5px] border-bronze bg-surface disabled:cursor-default"
                style={{
                  boxShadow: f
                    ? "0 2px 4px rgba(60,40,20,0.12), 0 26px 40px -16px rgba(60,40,20,0.5)"
                    : "-6px 0 12px -8px rgba(60,40,20,0.35), 0 10px 18px -12px rgba(60,40,20,0.4)",
                }}
              >
                <img src="/brand/card-back.webp" alt="" draggable={false} className="pointer-events-none h-full w-full object-cover" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
