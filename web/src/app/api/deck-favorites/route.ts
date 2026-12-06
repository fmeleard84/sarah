import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createServiceClient } from "@/lib/supabase/admin";

/** Met un deck en favori, ou l'en retire (cœur de la page d'un deck et de la bibliothèque). */
export async function POST(req: Request) {
  const { user, isAnonymous } = await getSession();
  if (!user || isAnonymous) return NextResponse.json({ error: "account_required" }, { status: 401 });
  const { deckId, favorite } = await req.json().catch(() => ({}));
  if (typeof deckId !== "string" || typeof favorite !== "boolean") return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const db = createServiceClient();
  const { error } = favorite
    ? await db.from("deck_favorites").upsert({ user_id: user.id, deck_id: deckId }, { onConflict: "user_id,deck_id" })
    : await db.from("deck_favorites").delete().eq("user_id", user.id).eq("deck_id", deckId);
  if (error) return NextResponse.json({ error: "db" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
