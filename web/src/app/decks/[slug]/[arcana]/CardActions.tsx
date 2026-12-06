"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { toast } from "@/components/Toast";
import { ShareSheet } from "@/components/ShareSheet";
import { ContextMenu, PillToggle, RoundButton } from "@/components/ContextMenu";
import { CardTickIcon, ExpandIcon, PlusIcon, ShareIcon } from "@/components/icons";

/**
 * Menu contextuel de la page d'une carte : [Agrandir | + | Partager].
 * + met cette version dans Mon deck (elle remplace la version actuelle de cet
 * arcane) ; la pilule devient une carte cochée sur blanc, toast avec « Annuler ».
 * Pas de − : chaque arcane garde toujours une version.
 */
export function CardActions({
  locale,
  card,
  inMine,
}: {
  locale: Locale;
  card: { id: string; image: string; name: string; deck: string; slug: string; arcana: number };
  inMine: boolean;
}) {
  const t = useDict(locale);
  const router = useRouter();
  const [mine, setMine] = useState(inMine);
  const [zoom, setZoom] = useState(false);
  const [share, setShare] = useState(false);

  async function put(cardId: string) {
    const res = await fetch("/api/my-deck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId }) });
    return res.ok ? ((await res.json()) as { previous: string | null }) : null;
  }

  async function add() {
    if (mine) return toast(t.decks.alreadyIn);
    const done = await put(card.id);
    if (!done) return toast(t.conv.errorBody);
    setMine(true);
    const previous = done.previous;
    toast(
      t.decks.toastVersion(card.deck.toUpperCase()),
      previous && previous !== card.id
        ? {
            label: t.decks.undo,
            run: async () => {
              if (await put(previous)) {
                setMine(false);
                router.refresh();
              }
            },
          }
        : undefined,
    );
    router.refresh();
  }

  return (
    <>
      <ContextMenu>
        <RoundButton label={t.decks.expand} onClick={() => setZoom(true)}>
          <ExpandIcon />
        </RoundButton>
        <PillToggle label={mine ? t.decks.inMine : t.decks.addToMine} on={mine} onClick={add}>
          {mine ? <CardTickIcon /> : <PlusIcon />}
        </PillToggle>
        <RoundButton label={t.decks.share} onClick={() => setShare(true)}>
          <ShareIcon />
        </RoundButton>
      </ContextMenu>

      {zoom && (
        <button className="fade-up fixed inset-0 z-50 flex items-center justify-center bg-canvas/95 p-6" style={{ animationDuration: ".3s" }} onClick={() => setZoom(false)} aria-label={t.conv.back}>
          <img src={card.image} alt={card.name} className="max-h-full max-w-full rounded-[6px] border-[1.5px] border-bronze object-contain" />
        </button>
      )}
      <ShareSheet
        locale={locale}
        open={share}
        onClose={() => setShare(false)}
        image={card.image}
        fileName={`morning-cards-${card.slug}-${card.arcana}`}
        text={t.share.card(card.name, card.deck)}
      />
    </>
  );
}
