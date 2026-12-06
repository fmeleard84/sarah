import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/session";
import { arcanaDescription, arcanaName, cardImage, deckCards, getDeck, listArcana } from "@/lib/decks";
import { getDict } from "@/lib/texts";
import { DetailShell } from "@/components/DetailShell";
import { ReadMore } from "@/components/ReadMore";
import { ensureMyDeck } from "@/lib/mydeck";
import { CardActions } from "./CardActions";

/**
 * Page d'une carte (specs de Sarah du 18 et du 19 novembre, écran « LE MONDE ») :
 * la carte en grand, le nom de l'arcane en titre, la ligne « Nº 21 · DECK CUT »,
 * la description sur 4 lignes. Menu contextuel : [Agrandir | + | Partager].
 */
export default async function CardDetail({ params }: { params: Promise<{ slug: string; arcana: string }> }) {
  const { slug, arcana: raw } = await params;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 21) notFound();
  const { profile } = await requireAccount();
  const deck = await getDeck(slug);
  if (!deck) notFound();
  const locale = profile.locale;
  const t = await getDict(locale);
  const [cards, arcana, mine] = await Promise.all([deckCards(deck.id), listArcana(), ensureMyDeck(profile)]);
  const card = cards.find((c) => c.arcana === n);
  if (!card) notFound();
  const a = arcana[n];
  const name = arcanaName(a, locale);

  return (
    <DetailShell back={`/decks/${slug}`} backLabel={t.conv.back}>
      <div className="mx-auto max-w-[420px]">
        <img
          src={cardImage(card.image_path)}
          alt={name}
          className="mt-[10px] block aspect-[2/3] w-full rounded-[6px] border-[1.5px] border-bronze object-cover shadow-[0_1px_2px_rgba(60,40,20,0.1),0_20px_36px_-14px_rgba(60,40,20,0.35)]"
        />
        <h1 className="arcana mt-6 text-[28px] leading-8">{name}</h1>
        <p className="info-line mt-2 text-ink-2">
          Nº <span className="tabnum font-medium text-ink">{n}</span> · {t.conv.deckLine(deck.name)}
        </p>
        <ReadMore text={arcanaDescription(a, locale)} more={t.decks.readMore} less={t.decks.readLess} />
      </div>
      <CardActions
        locale={locale}
        card={{ id: card.id, image: cardImage(card.image_path), name, deck: deck.name, slug: deck.slug, arcana: n }}
        inMine={mine.some((c) => c.card_id === card.id)}
      />
    </DetailShell>
  );
}
