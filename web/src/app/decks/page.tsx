import Link from "next/link";
import { requireAccount } from "@/lib/session";
import { cardImage, deckCards, favoriteDeckIds, listDecks } from "@/lib/decks";
import { ensureMyDeck } from "@/lib/mydeck";
import { MY_DECK_SIZE } from "@/lib/plans";
import { getDict } from "@/lib/texts";
import { AppShell } from "@/components/AppShell";
import { LibraryGrid } from "./LibraryGrid";

/**
 * Bibliothèque « decks. » (specs de Sarah du 19 novembre) : compteur à gauche,
 * « MON DECK · 22/22 » à droite en ardoise, onglets TOUS / FAVORIS comme le
 * journal, grille de 2 colonnes, le nom discret sous l'image, un cœur pour le
 * favori. Pas de menu contextuel : le menu principal reste.
 */
export default async function Library() {
  const { profile } = await requireAccount();
  const t = await getDict(profile.locale);
  const [decks, mine, favorites] = await Promise.all([listDecks(), ensureMyDeck(profile), favoriteDeckIds(profile.id)]);

  const items = await Promise.all(
    decks.map(async (d) => {
      const cards = await deckCards(d.id);
      const cover = cards.find((c) => c.arcana === d.cover_arcana) ?? cards[0];
      return {
        id: d.id,
        slug: d.slug,
        name: d.name,
        cover: cardImage(cover.image_path),
        active: !profile.use_my_deck && d.id === profile.main_deck_id,
        favorite: favorites.has(d.id),
      };
    }),
  );

  return (
    <AppShell locale={profile.locale} firstName={profile.first_name}>
      <header className="pt-5">
        <h1 className="page-title">{t.decks.title}</h1>
        <div className="mt-[10px] flex items-baseline justify-between gap-4">
          <p className="tabnum text-[13px] text-ink-2">{t.decks.count(decks.length)}</p>
          <Link href="/decks/mon-deck" className="tabnum text-[11px] uppercase tracking-[0.16em] text-slate">
            {t.decks.myDeckLink(mine.length, MY_DECK_SIZE)}
          </Link>
        </div>
      </header>
      <LibraryGrid locale={profile.locale} decks={items} />
    </AppShell>
  );
}
