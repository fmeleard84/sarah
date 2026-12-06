import { requireAccount } from "@/lib/session";
import { arcanaName, cardImage, listArcana, listDecks } from "@/lib/decks";
import { drawsWithMyDeck, ensureMyDeck } from "@/lib/mydeck";
import { createServiceClient } from "@/lib/supabase/admin";
import { effectivePlan } from "@/lib/plans";
import { getDict } from "@/lib/texts";
import { DetailShell } from "@/components/DetailShell";
import { MyDeckView, type Version } from "./MyDeckView";

/** Mon deck : une version de chaque arcane, piochée dans tous les decks (22 cartes, toujours complet). */
export default async function MyDeck() {
  const { profile } = await requireAccount();
  const locale = profile.locale;
  const t = await getDict(locale);
  const [mine, arcana, decks] = await Promise.all([ensureMyDeck(profile), listArcana(), listDecks()]);
  const active = await drawsWithMyDeck(profile);
  const { data: cards } = await createServiceClient()
    .from("cards")
    .select("id, arcana, image_path, deck_id")
    .in("deck_id", decks.map((d) => d.id));

  const names = new Map(decks.map((d) => [d.id, d]));
  const versions: Version[] = (cards ?? [])
    .map((c) => ({ id: c.id, arcana: c.arcana, image: cardImage(c.image_path, true), deck: names.get(c.deck_id)!.name, sort: names.get(c.deck_id)!.sort }))
    .sort((a, b) => a.sort - b.sort);

  return (
    <DetailShell back="/decks" backLabel={t.conv.back}>
      <MyDeckView
        locale={locale}
        arcana={arcana.map((a) => ({ number: a.number, name: arcanaName(a, locale) }))}
        versions={versions}
        initial={Object.fromEntries(mine.map((c) => [c.arcana, c.card_id]))}
        active={active}
        canDraw={effectivePlan(profile).customDeck}
      />
    </DetailShell>
  );
}
