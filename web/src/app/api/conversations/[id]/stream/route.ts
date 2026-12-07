import { NextResponse } from "next/server";
import { getLocale, getSession } from "@/lib/session";
import { buildContext, getConversation } from "@/lib/conversation";
import { ANONYMOUS_USER_MESSAGES, effectivePlan } from "@/lib/plans";
import { cleanText, completeChat, parseJsonObject, streamChat, withReminder, type ChatMessage } from "@/lib/llm";
import { contextWords, newStats, repairStream, repairText } from "@/lib/frcheck";
import { DRAW_CARD_TOKEN, SUMMARY_INSTRUCTION, SUMMARY_REMINDER, SUMMARY_SCHEMA, revealInstruction, turnReminder } from "@/lib/prompt";
import { createServiceClient } from "@/lib/supabase/admin";
import { needsSafety, safetyReminder } from "@/lib/safety";
import { getDict } from "@/lib/texts";

export const dynamic = "force-dynamic";

const HISTORY_FOR_MODEL = 60;

/**
 * Fait parler l'IA, en flux de texte brut.
 *
 * Deux usages :
 * - { reveal: position } : texte d'accueil d'une carte qui vient d'être révélée ;
 * - { message } : réponse à un message de l'utilisatrice.
 *
 * La réponse est enregistrée à la fin du flux. Le jeton [[DRAW_CARD]] est
 * conservé en base (le client s'en sert pour proposer une carte) mais retiré
 * de l'historique envoyé au modèle.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { user, profile, isAnonymous } = await getSession();
  if (!user || !profile) return NextResponse.json({ error: "no_session" }, { status: 401 });

  const conv = await getConversation(id, user.id);
  if (!conv) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const locale = profile.locale ?? (await getLocale());
  const plan = effectivePlan(profile);
  const { system, cards, promptCards, messages } = await buildContext(profile, id, plan, locale);
  const db = createServiceClient();

  // Historique pour le modèle : chaque texte d'accueil est précédé de la
  // consigne de révélation qui l'a produit.
  const history: ChatMessage[] = [];
  for (const m of messages) {
    if (m.kind === "reveal" && m.card_position !== null) {
      const c = promptCards[m.card_position];
      if (c) history.push({ role: "user", content: revealInstruction(c, m.card_position === 0, locale) });
    }
    history.push({ role: m.role, content: m.content.replace(DRAW_CARD_TOKEN, "").trim() });
  }

  let kind: "text" | "reveal" = "text";
  let safety = false;
  let cardPosition: number | null = null;

  if (typeof body.reveal === "number") {
    const c = promptCards[body.reveal];
    if (!c) return NextResponse.json({ error: "no_card" }, { status: 400 });
    if (messages.some((m) => m.kind === "reveal" && m.card_position === body.reveal)) {
      return NextResponse.json({ error: "already_revealed" }, { status: 409 });
    }
    // Les cartes d'un tirage multiple sont accueillies dans l'ordre.
    const revealed = new Set(messages.filter((m) => m.kind === "reveal").map((m) => m.card_position));
    if (cards.some((k) => k.position < body.reveal && !revealed.has(k.position))) {
      return NextResponse.json({ error: "out_of_order" }, { status: 409 });
    }
    kind = "reveal";
    cardPosition = body.reveal;
    history.push({ role: "user", content: revealInstruction(c, body.reveal === 0, locale) });
  } else {
    const text = String(body.message ?? "").trim().slice(0, 2000);
    if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });

    const userCount = messages.filter((m) => m.role === "user").length;
    if (isAnonymous && userCount >= ANONYMOUS_USER_MESSAGES) {
      return NextResponse.json({ reason: "signup_required" }, { status: 402 });
    }

    safety = needsSafety(text);
    await db.from("messages").insert({ conversation_id: id, role: "user", content: text });
    history.push({ role: "user", content: text });
  }

  // Pas de limite de messages, mais le modèle ne reçoit que la fin d'un long échange.
  const recent = history.slice(-HISTORY_FOR_MODEL);

  const encoder = new TextEncoder();
  let clientGone = false;
  const stream = new ReadableStream({
    async start(controller) {
      // Si la personne quitte l'écran, on finit quand même : la réponse l'attendra au retour.
      const push = (text: string) => {
        if (clientGone) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          clientGone = true;
        }
      };
      const close = () => {
        if (!clientGone) controller.close();
      };

      // Flux du modèle, relu phrase par phrase quand une phrase est suspecte
      // (mots anglais ou déformés, lib/frcheck.ts), envoyé au fil de l'eau.
      const messagesForModel = withReminder([{ role: "system", content: system }, ...recent], safety ? safetyReminder(locale) : turnReminder(locale, kind === "reveal"));
      const stats = newStats();
      let full = "";
      try {
        const source = streamChat(messagesForModel, { priority: 0, temperature: 0.6, maxTokens: 600 });
        const sentences = locale === "fr" ? repairStream(source, contextWords(messagesForModel), DRAW_CARD_TOKEN, stats) : source;
        for await (const piece of sentences) {
          full += piece;
          push(piece);
        }
        // Cadre de sécurité : texte fixe sous la réponse, quoi qu'ait écrit le modèle.
        if (safety) {
          full = full.replace(DRAW_CARD_TOKEN, "").trimEnd();
          const notice = `\n\n${(await getDict(locale)).conv.safetyNotice}`;
          full += notice;
          push(notice);
          console.info("[stream] sécurité", { id });
        }
      } catch (e) {
        console.error("[stream]", e);
        push("\n[[ERROR]]");
        close();
        return;
      }

      const content = cleanText(full);
      if (content) {
        await db.from("messages").insert({ conversation_id: id, role: "assistant", kind, card_position: cardPosition, content });
        await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", id);
      }
      close();

      // Contrôles de forme (ligne directrice Qwen, points 3.B et 3.E) : journalisés.
      const body = content.replace(DRAW_CARD_TOKEN, "");
      const questions = (body.match(/\?/g) ?? []).length;
      const words = body.split(/\s+/).filter(Boolean).length;
      if (questions > 1 || words > 240 || stats.reread) {
        console.info("[stream] contrôle", { id, questions, words, relues: stats.reread, corrigees: stats.accepted.length, refusees: stats.refused.length });
      }

      // Mémoire et titre du journal, hors du flux.
      const userCount = history.filter((m) => m.role === "user" && !m.content.startsWith("[")).length;
      if (kind === "text" && (userCount === 1 || userCount % 3 === 0)) {
        summarize(id, [...history, { role: "assistant", content }], locale).catch((e) => console.error("[summary]", e));
      }
    },
    cancel() {
      clientGone = true;
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

async function summarize(conversationId: string, history: ChatMessage[], locale: "fr" | "en") {
  const transcript = history
    .filter((m) => !m.content.startsWith("["))
    .map((m) => `${m.role === "user" ? "Personne" : "Morning Cards"} : ${m.content}`)
    .join("\n");
  if (!transcript.trim()) return;
  const raw = await completeChat(
    [
      { role: "system", content: SUMMARY_INSTRUCTION },
      { role: "user", content: `${transcript.slice(-12000)}\n\n${SUMMARY_REMINDER}` },
    ],
    { schema: SUMMARY_SCHEMA, priority: 5, maxTokens: 500 },
  );
  const summary = parseJsonObject<Record<string, unknown>>(raw);
  // Textes du résumé (titre du journal, mémoire) : même contrôle du français, en tâche de fond.
  if (locale === "fr") {
    const context = contextWords(history);
    const fix = (v: unknown): Promise<unknown> =>
      typeof v === "string" ? repairText(v, context, 5) : Array.isArray(v) ? Promise.all(v.map(fix)) : Promise.resolve(v);
    for (const k of ["title", "key_insight", "preoccupations", "open_questions"]) summary[k] = await fix(summary[k]);
  }
  await createServiceClient()
    .from("conversations")
    .update({ summary, title: typeof summary.title === "string" ? cleanText(summary.title).slice(0, 80) : null })
    .eq("id", conversationId);
}
