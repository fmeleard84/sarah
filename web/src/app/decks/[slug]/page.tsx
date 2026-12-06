import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/session";
import { cardImage, deckCards, deckDescription, favoriteDeckIds, getDeck, listArcana, arcanaName } from "@/lib/decks";
import { getDict } from "@/lib/texts";
import { effectivePlan } from "@/lib/plans";
import { DetailShell } from "@/components/DetailShell";
import { ReadMore } from "@/components/ReadMore";
import { CardCaption } from "@/components/CardCaption";
import { DeckActions } from "./DeckActions";

/**
 * Page d'un deck (specs de Sarah du 18 et du 19 novembre, écran « Deck · B ») :
 * le nom en DM Sans capitales espacées, les mots-clés, l'inspiration, la
 * description sur 4 lignes, « Tirer une carte avec CUT. », puis la grille.
 * Menu contextuel : [Favori | Tirer avec ce deck | Partager].
 */
export default async function DeckDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { profile } = await requireAccount();
  const deck = await getDeck(slug);
  if (!deck) notFound();
  const locale = profile.locale;
  const t = await getDict(locale);
  const [cards, arcana, favorites] = await Promise.all([deckCards(deck.id), listArcana(), favoriteDeckIds(profile.id)]);
  const names = new Map(arcana.map((a) => [a.number, a]));
  const locked = !deck.is_open && !effectivePlan(profile).allDecks;
  const cover = cards.find((c) => c.arcana === deck.cover_arcana) ?? cards[0];

  return (
    <DetailShell back="/decks" backLabel={t.conv.back}>
      <header>
        <h1 className="deck-name mt-[14px] text-[24px] leading-[30px]">{deck.name}</h1>
        {deck.styles.length + deck.moods.length > 0 && (
          <p className="info-line mt-2 text-ink-4">{[...deck.styles, ...deck.moods].join(" · ")}</p>
        )}
        {deck.artist && <p className="mt-3 font-serif text-[18px] italic leading-6 text-ink-2">{t.decks.inspired(deck.artist)}</p>}
        <ReadMore text={deckDescription(deck, locale)} more={t.decks.readMore} less={t.decks.readLess} />
      </header>

      <DeckActions
        locale={locale}
        deck={{ id: deck.id, slug: deck.slug, name: deck.name }}
        active={!profile.use_my_deck && deck.id === profile.main_deck_id}
        favorite={favorites.has(deck.id)}
        locked={locked}
        cover={cover ? cardImage(cover.image_path) : null}
      />

      <ul className="mt-[30px] grid grid-cols-2 gap-x-4 gap-y-[22px] md:grid-cols-4 lg:grid-cols-6">
        {cards.map((c) => {
          const a = names.get(c.arcana)!;
          return (
            <li key={c.id}>
              <Link href={`/decks/${deck.slug}/${c.arcana}`} className="group flex flex-col gap-[10px]">
                <div className="aspect-[2/3] overflow-hidden rounded-[4px] border border-bronze bg-surface shadow-[0_10px_20px_-14px_rgba(60,40,20,0.4)] transition-transform duration-300 group-hover:-translate-y-0.5">
                  <img src={cardImage(c.image_path, true)} alt="" className="h-full w-full object-cover" loading="lazy" />
                </div>
                <CardCaption number={c.arcana} name={arcanaName(a, locale)} />
              </Link>
            </li>
          );
        })}
      </ul>
    </DetailShell>
  );
}
