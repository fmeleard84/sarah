/**
 * Appel au modèle de langage local, servi par vLLM sur la machine GPU Trooper,
 * via le proxy privé llm-dev.mamifute.fr. API compatible OpenAI.
 * Aucune conversation ne quitte l'infrastructure.
 *
 * Depuis le 5 décembre 2026, c'est Qwen (Qwen4-35B-A3B) qui répond sous les
 * noms de modèle historiques (gemma-26b…) : LLM_MODEL ne change pas. Réglages
 * issus du brief de l'équipe infra :
 * - jamais de réflexion (enable_thinking), jamais de message assistant pré-rempli ;
 * - jamais de message utilisateur vide (Qwen répondrait par son raisonnement) ;
 * - JSON par response_format, et analyseur tolérant aux balises ```json ;
 * - rappel de langue et de longueur à la fin du dernier message utilisateur ;
 * - texte contenant du chinois, japonais ou coréen : une nouvelle tentative ;
 * - priority 0 pour le direct, 5 pour les traitements de fond ;
 * - chat à temperature 0.6 (0.8 avec Gemma) : à 0.8, Qwen glisse un mot anglais
 *   dans une réponse sur dix ; à 0.6, une sur vingt-cinq (banc du 6 décembre).
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  maxTokens?: number;
  temperature?: number;
  /** 0 : en direct avec une personne. 5 : traitement de fond. */
  priority?: number;
  /** Contraint la sortie à un objet JSON. */
  json?: boolean;
}

function config() {
  const base = process.env.LLM_BASE_URL;
  const bearer = process.env.LLM_BEARER;
  if (!base || !bearer) throw new Error("LLM_BASE_URL / LLM_BEARER manquants");
  return { base, bearer, model: process.env.LLM_MODEL ?? "gemma-26b" };
}

/** Caractères chinois, japonais ou coréens : signe d'une dérive de langue de Qwen. */
export const CJK = /[぀-ヿ㐀-鿿가-힯]/;

function assertMessages(messages: ChatMessage[]) {
  if (messages.some((m) => m.role === "user" && !m.content.trim())) throw new Error("LLM : message utilisateur vide");
  if (messages.at(-1)?.role !== "user") throw new Error("LLM : le dernier message doit venir de l'utilisatrice");
}

function body(messages: ChatMessage[], opts: ChatOptions, defaults: { maxTokens: number; temperature: number }, stream: boolean) {
  const { model } = config();
  return JSON.stringify({
    model,
    messages,
    stream,
    max_tokens: opts.maxTokens ?? defaults.maxTokens,
    temperature: opts.temperature ?? defaults.temperature,
    priority: opts.priority ?? 0,
    ...(opts.json ? { response_format: { type: "json_object" } } : {}),
  });
}

/** Ajoute une consigne à la fin du dernier message utilisateur (là où Qwen l'écoute le mieux). */
export function withReminder(messages: ChatMessage[], reminder: string): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== "user") return messages;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n${reminder}` }];
}

/** Réponse en flux : renvoie un itérateur de fragments de texte. */
export async function* streamChat(messages: ChatMessage[], opts: ChatOptions = {}) {
  assertMessages(messages);
  const { base, bearer } = config();
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: body(messages, opts, { maxTokens: 600, temperature: 0.8 }, true),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok || !res.body) throw new Error(`LLM ${res.status}: ${await res.text().catch(() => "")}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content;
        if (delta) yield delta as string;
      } catch {
        // ligne partielle ou keep-alive : ignorée
      }
    }
  }
}

async function completeOnce(messages: ChatMessage[], opts: ChatOptions) {
  const { base, bearer } = config();
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: body(messages, opts, { maxTokens: 400, temperature: 0.3 }, false),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text().catch(() => "")}`);
  const json = await res.json();
  return (json.choices?.[0]?.message?.content as string) ?? "";
}

/** Réponse complète (résumés, traductions). Une nouvelle tentative en cas de dérive de langue. */
export async function completeChat(messages: ChatMessage[], opts: ChatOptions = {}) {
  assertMessages(messages);
  const first = await completeOnce(messages, opts);
  if (!CJK.test(first)) return first;
  console.warn("[llm] caractères CJK, nouvelle tentative");
  const second = await completeOnce(messages, opts);
  if (CJK.test(second)) throw new Error("LLM : réponse hors langue");
  return second;
}

/** Extrait un objet JSON d'une réponse, balises ```json comprises. */
export function parseJsonObject<T = unknown>(raw: string): T {
  const text = raw.replace(/```(?:json)?/gi, "");
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T;
}

/** Nettoie la sortie du modèle : tirets cadratins, Markdown résiduel. */
export function cleanText(text: string) {
  return text
    .replace(/\s*—\s*/g, ", ")
    .replace(/\*\*?([^*]+)\*\*?/g, "$1")
    .replace(/^#+\s*/gm, "")
    .trim();
}
