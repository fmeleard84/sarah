import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { MY_DECK_SIZE, effectivePlan } from "@/lib/plans";
import type { Profile } from "@/lib/session";

export interface MyDeckCard {
  arcana: number;
  card_id: string;
  card: { image_path: string; decks: { slug: string; name: string } };
}

/** Les cartes choisies, une par arcane, dans l'ordre des arcanes. */
export async function getMyDeck(userId: string, fresh = false): Promise<MyDeckCard[]> {
  let query = createServiceClient()
    .from("my_deck_cards")
    .select("arcana, card_id, card:cards(image_path, decks(slug, name))")
    .eq("user_id", userId)
    .order("arcana");
  // Next mémorise les GET identiques pendant un rendu : après un ajout, une
  // adresse différente force une vraie relecture (sinon « 0/22 » à la première visite).
  if (fresh) query = query.limit(MY_DECK_SIZE);
  const { data } = await query;
  return (data ?? []) as unknown as MyDeckCard[];
}

/** Pourquoi ce profil ne peut pas tirer avec son deck, ou null s'il le peut. */
export async function myDeckBlock(profile: Profile) {
  if (!effectivePlan(profile).customDeck) return "plan" as const;
  const { count } = await createServiceClient().from("my_deck_cards").select("arcana", { count: "exact", head: true }).eq("user_id", profile.id);
  return (count ?? 0) < MY_DECK_SIZE ? ("incomplete" as const) : null;
}

/** Tire-t-on vraiment avec My Deck ? Une offre perdue ramène au deck principal. */
export async function drawsWithMyDeck(profile: Profile) {
  return profile.use_my_deck && (await myDeckBlock(profile)) === null;
}

/**
 * Chaque arcane a toujours une version (specs de Sarah du 19 novembre) : les
 * places vides sont remplies avec le deck de tirage, sinon le premier deck publié.
 * Mon deck n'a donc plus de « Retirer », et se tire dès qu'il est créé.
 */
export async function ensureMyDeck(profile: Profile): Promise<MyDeckCard[]> {
  const mine = await getMyDeck(profile.id);
  if (mine.length >= MY_DECK_SIZE) return mine;
  const db = createServiceClient();
  let deckId = profile.main_deck_id;
  if (!deckId) {
    const { data } = await db.from("decks").select("id").eq("is_published", true).order("sort").limit(1).maybeSingle();
    deckId = data?.id ?? null;
  }
  if (!deckId) return mine;
  const have = new Set(mine.map((c) => c.arcana));
  const { data: cards } = await db.from("cards").select("id, arcana").eq("deck_id", deckId);
  const rows = (cards ?? []).filter((c) => !have.has(c.arcana)).map((c) => ({ user_id: profile.id, arcana: c.arcana, card_id: c.id }));
  if (rows.length) await db.from("my_deck_cards").upsert(rows, { onConflict: "user_id,arcana", ignoreDuplicates: true });
  return getMyDeck(profile.id, true);
}
