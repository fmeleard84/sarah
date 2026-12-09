import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/session";
import { arcanaAcrossDecks, arcanaDescription, arcanaName, cardImage, deckCards, getDeck, listArcana } from "@/lib/decks";
import { getDict } from "@/lib/texts";
import { DetailShell } from "@/components/DetailShell";
import { ReadMore } from "@/components/ReadMore";
import { ensureMyDeck } from "@/lib/mydeck";
import { CardActions } from "./CardActions";

/**
 * Page d'une carte (specs de Sarah du 18 et du 19 novembre, écran « LE MONDE ») :
 * la carte en grand, le nom de l'arcane en titre, la ligne « Nº 21 · DECK CUT »,
 * la description sur 4 lignes. Menu contextuel : [Agrandir | + | Partager].
 * Dessous, deux rangées à défilement horizontal : les autres cartes du deck, et
 * le même arcane dans les autres decks (gardées à la demande de Sarah, 9 décembre).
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
  const [cards, arcana, mine, across] = await Promise.all([deckCards(deck.id), listArcana(), ensureMyDeck(profile), arcanaAcrossDecks(n)]);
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

      <Row title={t.decks.otherCards}>
        {cards
          .filter((c) => c.arcana !== n)
          .map((c) => (
            <Thumb key={c.id} href={`/decks/${slug}/${c.arcana}`} image={cardImage(c.image_path, true)} caption={<><b className="tabnum">{c.arcana}</b> · {arcanaName(arcana[c.arcana], locale)}</>} />
          ))}
      </Row>
      <Row title={t.decks.otherDecks}>
        {across
          .filter((c) => c.decks.slug !== slug)
          .map((c) => (
            <Thumb key={c.id} href={`/decks/${c.decks.slug}/${n}`} image={cardImage(c.image_path, true)} caption={c.decks.name} />
          ))}
      </Row>

      <CardActions
        locale={locale}
        card={{ id: card.id, image: cardImage(card.image_path), name, deck: deck.name, slug: deck.slug, arcana: n }}
        inMine={mine.some((c) => c.card_id === card.id)}
      />
    </DetailShell>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="title text-[22px]">{title}</h2>
      <div className="no-scrollbar -mx-8 mt-4 flex gap-3 overflow-x-auto px-8 pb-2 md:-mx-[12.5%] md:px-[12.5%]">{children}</div>
    </section>
  );
}

function Thumb({ href, image, caption }: { href: string; image: string; caption: React.ReactNode }) {
  return (
    <Link href={href} className="group flex w-24 shrink-0 flex-col gap-2">
      <div className="aspect-[2/3] overflow-hidden rounded-[4px] border border-bronze bg-surface shadow-[0_10px_20px_-14px_rgba(60,40,20,0.4)] transition-transform duration-300 group-hover:-translate-y-0.5">
        <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      </div>
      <span className="meta">{caption}</span>
    </Link>
  );
}
