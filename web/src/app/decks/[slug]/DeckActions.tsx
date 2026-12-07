"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { toast } from "@/components/Toast";
import { PlansSheet } from "@/components/PlansSheet";
import { ShareSheet } from "@/components/ShareSheet";
import { ContextMenu, PillToggle, Popup, RoundButton } from "@/components/ContextMenu";
import { CheckIcon, HeartIcon, ShareIcon } from "@/components/icons";

/**
 * Le lien « Tirer une carte avec CUT. » et le menu contextuel de la page d'un deck.
 * - Favori : le cœur passe du contour noir au rouge plein ; le rond ne s'inverse pas.
 * - Tirer avec ce deck : la pilule passe au faux blanc, toast « Tu tires désormais avec CUT. ».
 * - Le lien de tirage ouvre une popup et tire avec ce deck pour cette fois
 *   seulement : seule la pilule change le deck de tirage.
 */
export function DeckActions({
  locale,
  deck,
  active,
  favorite,
  locked,
  cover,
}: {
  locale: Locale;
  deck: { id: string; slug: string; name: string };
  active: boolean;
  favorite: boolean;
  locked: boolean;
  cover: string | null;
}) {
  const t = useDict(locale);
  const router = useRouter();
  const [isActive, setActive] = useState(active);
  const [fav, setFav] = useState(favorite);
  const [ask, setAsk] = useState(false);
  const [share, setShare] = useState(false);
  const [plans, setPlans] = useState(false);
  const name = deck.name.toUpperCase();

  async function useDeck() {
    if (isActive) return toast(t.decks.alreadyActive);
    if (locked) return setPlans(true);
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mainDeck: deck.slug }) });
    if (res.status === 402) return setPlans(true);
    if (!res.ok) return toast(t.conv.errorBody);
    setActive(true);
    toast(t.decks.toastActive(name));
    router.refresh();
  }

  async function toggleFavorite() {
    setFav(!fav);
    const res = await fetch("/api/deck-favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deckId: deck.id, favorite: !fav }) });
    if (!res.ok) setFav(fav);
  }

  return (
    <>
      <div className="mt-4">
        <button onClick={() => (locked ? setPlans(true) : setAsk(true))} className="link-action">
          <span>{t.decks.drawLink(name)}</span>
        </button>
        {locked && <p className="mt-2 text-[13px] text-ink-2">{t.decks.locked}</p>}
      </div>

      <ContextMenu>
        <RoundButton label={t.decks.favorite} pressed={fav} onClick={toggleFavorite}>
          <span className={fav ? "text-heart" : ""}>
            <HeartIcon filled={fav} />
          </span>
        </RoundButton>
        <PillToggle label={t.decks.drawWith} on={isActive} onClick={useDeck}>
          <CheckIcon />
        </PillToggle>
        <RoundButton label={t.decks.share} onClick={() => setShare(true)}>
          <ShareIcon />
        </RoundButton>
      </ContextMenu>

      <Popup
        open={ask}
        kicker={t.decks.askKicker(name)}
        question={t.decks.ask(name)}
        confirm={t.decks.drawCard}
        later={t.decks.later}
        onConfirm={() => router.push(`/tirage?deck=${deck.slug}`)}
        onClose={() => setAsk(false)}
      />
      <ShareSheet locale={locale} open={share} onClose={() => setShare(false)} image={cover} fileName={`morning-cards-${deck.slug}`} text={t.share.deck(deck.name)} />
      <PlansSheet locale={locale} open={plans} onClose={() => setPlans(false)} />
    </>
  );
}
