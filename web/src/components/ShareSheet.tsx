"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { Sheet } from "@/components/Sheet";
import { toast } from "@/components/Toast";

const noSubscribe = () => () => {};

/**
 * Feuille de partage d'une carte ou d'un deck. L'image partagée ou téléchargée
 * porte le filigrane (specs de Sarah du 15 novembre) : le logo « MORNING ·
 * CARDS » seul, bronze à 85 %, texture de tampon, centré en bas à 14 px du bord.
 */
export function ShareSheet({
  locale,
  open,
  onClose,
  image,
  fileName,
  text,
}: {
  locale: Locale;
  open: boolean;
  onClose: () => void;
  /** Image à partager ; sans image (Mon deck), on ne partage que le lien. */
  image: string | null;
  fileName: string;
  text: string;
}) {
  const t = useDict(locale).share;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Lu dans le navigateur seulement : le rendu serveur ne connaît ni l'adresse ni navigator.share.
  const url = useSyncExternalStore(noSubscribe, () => `${window.location.origin}/?utm_source=share&utm_medium=app`, () => "");
  const hasNative = useSyncExternalStore(noSubscribe, () => "share" in navigator, () => false);

  useEffect(() => {
    if (!open || !image || file) return;
    let cancelled = false;
    stamp(image)
      .then((blob) => {
        if (cancelled) return;
        setFile(new File([blob], `${fileName}.jpg`, { type: "image/jpeg" }));
        setPreview(URL.createObjectURL(blob));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, image, file, fileName]);

  const canShareFile = typeof navigator !== "undefined" && file && navigator.canShare?.({ files: [file] });

  async function nativeShare() {
    try {
      if (canShareFile) await navigator.share({ files: [file!], text: `${text} ${url}` });
      else await navigator.share({ text, url });
      onClose();
    } catch {
      /* partage annulé */
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(url).catch(() => {});
    toast(t.copied);
    onClose();
  }

  function download() {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview;
    a.download = `${fileName}.jpg`;
    a.click();
    toast(t.downloaded);
    onClose();
  }

  const row = "hair-b flex h-[52px] w-full items-center text-left text-[15px]";

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="text-[11px] uppercase tracking-[0.16em] text-ink-2">{t.title}</h2>
      {image && (
        <div className="mx-auto mt-5 aspect-[2/3] w-[132px] overflow-hidden rounded-[4px] border border-bronze bg-surface">
          {preview && <img src={preview} alt="" className="h-full w-full object-cover" />}
        </div>
      )}
      <div className="mt-5">
        {hasNative && (
          <button onClick={nativeShare} className={row}>
            {t.native}
          </button>
        )}
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" onClick={onClose} className={row}>
          WhatsApp
        </a>
        <button onClick={copy} className={row}>
          {t.copy}
        </button>
        {image && (
          <button onClick={download} disabled={!preview} className={`${row} disabled:opacity-40`}>
            {t.download}
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** Pose le tampon sur l'image : bronze, 85 %, grain d'encre et léger tremblé. */
async function stamp(src: string): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);

  const k = w / 390;
  const size = Math.round(15 * k);
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-cormorant").trim() || "Georgia";
  await document.fonts.load(`500 ${size}px ${family}`).catch(() => {});

  // Le tampon est dessiné à part, griffé, puis posé.
  const ink = document.createElement("canvas");
  ink.width = w;
  ink.height = Math.round(size * 2.4);
  const s = ink.getContext("2d")!;
  s.font = `500 ${size}px ${family}`;
  s.textAlign = "center";
  s.textBaseline = "middle";
  s.fillStyle = "#957E45";
  const label = "MORNING · CARDS";
  const spaced = label.split("").join(String.fromCharCode(8202));
  const y = ink.height / 2;
  s.globalAlpha = 0.85;
  s.fillText(spaced, w / 2, y);
  s.globalAlpha = 0.25;
  s.fillText(spaced, w / 2 + 0.6 * k, y + 0.4 * k);
  // Grain : de petites réserves où l'encre n'a pas pris.
  s.globalCompositeOperation = "destination-out";
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    s.globalAlpha = 0.3 + rand() * 0.6;
    s.beginPath();
    s.arc(w / 2 + (rand() - 0.5) * size * 12, y + (rand() - 0.5) * size, rand() * 0.9 * k + 0.2, 0, Math.PI * 2);
    s.fill();
  }
  ctx.drawImage(ink, 0, h - ink.height - Math.round(14 * k) + Math.round(size * 0.7));

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.92));
}
