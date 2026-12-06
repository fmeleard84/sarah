"use client";

import Link from "next/link";
import { useState } from "react";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { CheckIcon, HeartIcon } from "@/components/icons";

export interface LibraryDeck {
  id: string;
  slug: string;
  name: string;
  cover: string;
  active: boolean;
  favorite: boolean;
}

/** Onglets TOUS / FAVORIS et grille des decks, avec le cœur des favoris. */
export function LibraryGrid({ locale, decks: initial }: { locale: Locale; decks: LibraryDeck[] }) {
  const t = useDict(locale).decks;
  const [tab, setTab] = useState<"all" | "favorites">("all");
  const [decks, setDecks] = useState(initial);
  const shown = tab === "all" ? decks : decks.filter((d) => d.favorite);

  async function toggle(d: LibraryDeck) {
    setDecks((list) => list.map((x) => (x.id === d.id ? { ...x, favorite: !x.favorite } : x)));
    const res = await fetch("/api/deck-favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deckId: d.id, favorite: !d.favorite }) });
    if (!res.ok) setDecks((list) => list.map((x) => (x.id === d.id ? { ...x, favorite: d.favorite } : x)));
  }

  return (
    <>
      <div className="mt-6 flex gap-5 border-b border-rule" role="tablist" aria-label={t.title}>
        {(["all", "favorites"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`label -mb-px h-10 whitespace-nowrap ${tab === k ? "border-b-[1.5px] border-slate text-ink" : "text-ink-2"}`}
          >
            {t[k]}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 max-w-[36ch] text-[14px] leading-[22px] text-ink-2">{t.noFavorites}</p>
      ) : (
        <ul className="-mx-[4vw] mt-6 grid grid-cols-2 gap-x-3 gap-y-[22px] md:mx-0 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-col gap-0.5">
              <Link href={`/decks/${d.slug}`} aria-label={d.name} className="group block">
                <div className="aspect-[2/3] overflow-hidden rounded-[4px] border border-bronze bg-surface shadow-[0_10px_20px_-14px_rgba(60,40,20,0.4)] transition-transform duration-300 group-hover:-translate-y-0.5 group-active:scale-[0.98]">
                  <img src={d.cover} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                </div>
              </Link>
              <div className="flex items-center justify-between gap-1.5">
                <Link href={`/decks/${d.slug}`} className="flex min-w-0 items-center gap-1.5 text-[11px] uppercase leading-[14px] tracking-[0.16em]">
                  {d.active && <CheckIcon size={13} className="flex-none" />}
                  <span className="truncate">{d.name}</span>
                </Link>
                <button
                  onClick={() => toggle(d)}
                  aria-label={t.addFavorite(d.name)}
                  aria-pressed={d.favorite}
                  className={`-mr-[13px] flex h-11 w-11 flex-none items-center justify-center ${d.favorite ? "text-heart" : "text-ink-4"}`}
                >
                  <HeartIcon size={18} filled={d.favorite} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
