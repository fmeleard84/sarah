/**
 * Appel au modèle de langage local, servi par vLLM sur la machine GPU Trooper,
 * via le proxy privé llm-dev.mamifute.fr. API compatible OpenAI.
 * Aucune conversation ne quitte l'infrastructure.
 *
 * Depuis le 5 décembre 2026, c'est Qwen (Qwen4-35B-A3B) qui répond sous les
 * noms de modèle historiques (gemma-26b…) : LLM_MODEL ne change pas. Réglages
 * issus du brief transversal de l'infra (7 décembre) :
 * - jamais de réflexion (enable_thinking), de message pré-rempli ni de seed ;
 * - repli sur LLM_FALLBACK_MODEL si le modèle est introuvable (404) ou en panne (5xx) ;
 * - JSON par json_schema strict, analyseur tolérant aux balises ```json ;
 * - rappel de langue et de longueur à la fin du dernier message utilisateur ;
 * - texte libre en français : contrôle par dictionnaire, relecture à température 0
 *   des seules phrases suspectes, filtre mot à mot (lib/frcheck.ts). Le « n = 2 »
 *   du 7 décembre est abandonné (ligne directrice de l'infra, même jour) ;
 * - jamais de presence_penalty ni de frequency_penalty (aggravent le mélange de langues) ;
 * - finish_reason « length » traité comme un échec de la réponse ;
 * - jamais de message utilisateur vide ; chinois, japonais ou coréen : nouvelle tentative ;
 * - priority 0 pour le direct, 5 pour les traitements de fond ;
 * - texte libre à temperature 0.6 au plus.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface JsonSchema {
  name: string;
  schema: Record<string, unknown>;
}

export interface ChatOptions {
  maxTokens?: number;
  temperature?: number;
  /** 0 : en direct avec une personne. 5 : traitement de fond. */
  priority?: number;
  /** Contraint la sortie à ce schéma JSON (strict). */
  schema?: JsonSchema;
  /** Nombre de réponses générées ensemble. */
  n?: number;
}

export interface Choice {
  text: string;
  finish: string | null;
}

function config() {
  const base = process.env.LLM_BASE_URL;
  const bearer = process.env.LLM_BEARER;
  if (!base || !bearer) throw new Error("LLM_BASE_URL / LLM_BEARER manquants");
  return {
    base,
    bearer,
    model: process.env.LLM_MODEL ?? "gemma-26b",
    fallback: process.env.LLM_FALLBACK_MODEL ?? "mistral-small3.2:24b",
  };
}

/** Caractères chinois, japonais ou coréens : signe d'une dérive de langue de Qwen. */
export const CJK = /[぀-ヿ㐀-鿿가-힯]/;

function assertMessages(messages: ChatMessage[]) {
  if (messages.some((m) => m.role === "user" && !m.content.trim())) throw new Error("LLM : message utilisateur vide");
  if (messages.at(-1)?.role !== "user") throw new Error("LLM : le dernier message doit venir de l'utilisatrice");
}

/** Ajoute une consigne à la fin du dernier message utilisateur (là où Qwen l'écoute le mieux). */
export function withReminder(messages: ChatMessage[], reminder: string): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== "user") return messages;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n${reminder}` }];
}

async function post(model: string, messages: ChatMessage[], opts: ChatOptions & { stream?: boolean }, timeout: number) {
  const { base, bearer } = config();
  return fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      n: opts.n ?? 1,
      stream: opts.stream ?? false,
      max_tokens: opts.maxTokens ?? 400,
      temperature: opts.temperature ?? 0.3,
      priority: opts.priority ?? 0,
      ...(opts.schema ? { response_format: { type: "json_schema", json_schema: { name: opts.schema.name, schema: opts.schema.schema, strict: true } } } : {}),
    }),
    signal: AbortSignal.timeout(timeout),
  });
}

/** Les n réponses d'un appel, avec repli de modèle sur 404 et 5xx. */
export async function completeChoices(messages: ChatMessage[], opts: ChatOptions = {}, timeout = 60_000): Promise<Choice[]> {
  assertMessages(messages);
  const { model, fallback } = config();
  let res = await post(model, messages, opts, timeout);
  if ((res.status === 404 || res.status >= 500) && fallback && fallback !== model) {
    console.warn(`[llm] ${model} : ${res.status}, repli sur ${fallback}`);
    res = await post(fallback, messages, opts, timeout);
  }
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text().catch(() => "")}`);
  const json = await res.json();
  const choices = ((json.choices ?? []) as { message?: { content?: string }; finish_reason?: string }[]).map((c) => ({
    text: c.message?.content ?? "",
    finish: c.finish_reason ?? null,
  }));
  for (const c of choices) if (c.finish === "length") console.warn("[llm] réponse coupée (finish_reason length)");
  return choices;
}

/** Réponse en flux : fragments de texte, puis la raison de fin (finish_reason). */
export async function* streamChat(messages: ChatMessage[], opts: ChatOptions = {}): AsyncGenerator<string, string | null> {
  assertMessages(messages);
  const { model, fallback } = config();
  const streamOpts = { ...opts, n: 1, stream: true };
  let res = await post(model, messages, streamOpts, 120_000);
  if ((res.status === 404 || res.status >= 500) && fallback && fallback !== model) {
    console.warn(`[llm] ${model} : ${res.status}, repli sur ${fallback}`);
    res = await post(fallback, messages, streamOpts, 120_000);
  }
  if (!res.ok || !res.body) throw new Error(`LLM ${res.status}: ${await res.text().catch(() => "")}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finish: string | null = null;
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
      if (data === "[DONE]") break;
      try {
        const choice = JSON.parse(data).choices?.[0];
        if (choice?.delta?.content) yield choice.delta.content as string;
        if (choice?.finish_reason) finish = choice.finish_reason;
      } catch {
        // ligne partielle ou keep-alive : ignorée
      }
    }
  }
  if (finish === "length") console.warn("[llm] réponse coupée (finish_reason length)");
  return finish;
}

/** Une réponse complète. Nouvelle tentative si coupée ou hors langue (CJK). */
export async function completeChat(messages: ChatMessage[], opts: ChatOptions = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const [c] = await completeChoices(messages, { ...opts, n: 1 });
    if (c && c.finish !== "length" && !CJK.test(c.text)) return c.text;
  }
  throw new Error("LLM : réponse coupée ou hors langue");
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
