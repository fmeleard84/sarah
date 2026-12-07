import "server-only";
import { CJK, completeChoices, type ChatMessage } from "@/lib/llm";

/**
 * Français libre de Qwen : mots anglais, déformés, sans accents (« voit le monde
 * differently », « existedait », « indecision »), dans 6 à 13 % des réponses,
 * quel que soit le réglage. Ligne directrice de l'infra du 7 décembre, point 3.A :
 * 1. repérer : chaque phrase passe le dictionnaire français (Hunspell, dictionary-fr) ;
 * 2. relire seulement les phrases suspectes, une par une, à température 0 ;
 * 3. filtrer mot à mot : une modification n'est gardée que si le mot d'origine
 *    était suspect, si seuls les accents changent, ou si elle ne touche que des
 *    petits mots d'accord. Partout ailleurs, l'original reste.
 * En direct, phrase par phrase pendant le flux.
 *
 * Le dictionnaire pèse environ 300 Mo et 4 s au chargement : chargé en
 * arrière-plan au premier import ; tant qu'il n'est pas prêt, rien n'est relu.
 */

type Speller = { correct: (w: string) => boolean };
let speller: Speller | null = null;
const loading = (async () => {
  try {
    const [{ default: nspell }, { default: dict }] = await Promise.all([import("nspell"), import("dictionary-fr")]);
    speller = nspell(Buffer.from(dict.aff), Buffer.from(dict.dic)) as Speller;
  } catch (e) {
    console.error("[frcheck] dictionnaire indisponible", e);
  }
})();

/** Attend le dictionnaire (tests, scripts). */
export const frcheckReady = () => loading;

/** Termes autorisés : usage courant chez Morning Cards, absents du dictionnaire. */
const ALLOWED = new Set(
  "insight insights feedback weekend week-end ok okay burn-out burnout mindset coaching coach freelance startup start-up podcast job jobs deck decks tarot arcane arcanes créativement".split(" "),
);
/** Remplacements imposés, donnés à la relecture. */
const REPLACEMENTS = "« reading » → « tirage », « deck » reste « deck »";

/** Élisions et pronoms accrochés par un trait d'union, que Hunspell ne connaît pas seuls. */
const PARTS = new Set(
  "qu l d j m t s n c jusqu lorsqu puisqu quoiqu presqu moi toi le la les lui leur nous vous en y je tu il elle on ils elles ce là ci même".split(" "),
);
/** Petits mots d'accord : la relecture peut les changer librement. */
const SMALL = new Set("un une le la les l' ce cet cette ces du de des d' mon ma mes ton ta tes son sa ses au aux à".split(" "));

const WORD = /\p{L}[\p{L}'’-]*\p{L}|\p{L}/gu;
const PUNCT = /^[^\p{L}\p{N}]$/u;
const norm = (s: string) => s.replace(/’/g, "'").toLowerCase();
const deaccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Mots du contexte (consigne, historique) : prénoms, noms de decks, mots de la personne. */
export function contextWords(messages: ChatMessage[]) {
  return new Set(messages.flatMap((m) => norm(m.content).match(WORD) ?? []).flatMap((w) => [w, ...w.split(/['-]/)]));
}

function known(token: string, context: Set<string>, sentenceStart: boolean) {
  const w = token.replace(/’/g, "'");
  const lower = w.toLowerCase();
  if (!speller) return true;
  if (/^\p{Lu}{2,6}$/u.test(w)) return true; // sigles
  if (!sentenceStart && /^\p{Lu}/u.test(w)) return true; // noms propres
  if (context.has(lower) || ALLOWED.has(lower)) return true;
  if (speller.correct(w) || speller.correct(lower)) return true;
  const parts = lower.split(/['-]/).filter(Boolean);
  return parts.length > 1 && parts.every((p) => PARTS.has(p) || context.has(p) || speller!.correct(p));
}

/** Mots suspects d'une phrase (hors liens, nombres, citations « … » et "…"). */
export function suspectWords(sentence: string, context: Set<string>) {
  const text = sentence.replace(/https?:\/\/\S+/g, " ").replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, " ");
  const out: string[] = [];
  for (const m of text.matchAll(WORD)) {
    const before = text.slice(0, m.index).trim();
    const start = before === "" || /[.!?…:]$/.test(before);
    if (!known(m[0], context, start)) out.push(m[0]);
  }
  return out;
}

// ─── Découpage ────────────────────────────────────────────────────────────

/** Coupe en phrases, séparateurs compris (le texte se reconstitue à l'identique). */
export function splitSentences(text: string) {
  return text.match(/[^.!?…\n]*(?:[.!?…]+["»”)]*|\n)\s*|[^.!?…\n]+\s*$/g)?.filter(Boolean) ?? [text];
}

/** Jetons d'une phrase avec leur espacement : mots (élisions séparées), ponctuation. */
function tokens(s: string) {
  const list: { t: string; sep: string }[] = [];
  for (const m of s.matchAll(/(\p{L}+['’]|[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*|[^\s\p{L}\p{N}])(\s*)/gu)) list.push({ t: m[1], sep: m[2] });
  return { lead: s.match(/^\s*/)?.[0] ?? "", list };
}

/** Blocs de différences entre deux suites de jetons (plus longue sous-suite commune). */
function diff(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hunks: { a: [number, number]; b: [number, number] }[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    const si = i, sj = j;
    while ((i < n || j < m) && !(i < n && j < m && a[i] === b[j])) {
      if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) j++;
      else i++;
    }
    hunks.push({ a: [si, i], b: [sj, j] });
  }
  return hunks;
}

export interface FilterStats {
  reread: number;
  accepted: { from: string; to: string }[];
  refused: { from: string; to: string }[];
}

export const newStats = (): FilterStats => ({ reread: 0, accepted: [], refused: [] });

/** Étape 3 : garde de la relecture les seules modifications autorisées. */
export function wordFilter(original: string, revised: string, suspects: string[], stats?: FilterStats) {
  const o = tokens(original), r = tokens(revised);
  const suspect = new Set(suspects.map(norm));
  const isSuspect = (t: string) => suspect.has(norm(t)) || [...suspect].some((s) => s.split(/['-]/).includes(norm(t).replace(/'$/, "")));
  const small = (t: string) => SMALL.has(norm(t));
  let out = o.lead;
  let k = 0;
  for (const h of diff(o.list.map((x) => x.t), r.list.map((x) => x.t))) {
    for (; k < h.a[0]; k++) out += o.list[k].t + o.list[k].sep;
    const from = o.list.slice(h.a[0], h.a[1]);
    const to = r.list.slice(h.b[0], h.b[1]);
    const fromT = from.map((x) => x.t), toT = to.map((x) => x.t);
    const ok =
      // le mot d'origine était suspect (avec, au plus, ses petits mots et sa ponctuation)
      (fromT.some(isSuspect) && fromT.every((t) => isSuspect(t) || small(t) || PUNCT.test(t))) ||
      // seuls les accents changent
      (fromT.length > 0 && fromT.length === toT.length && fromT.every((t, i) => deaccent(t) === deaccent(toT[i]))) ||
      // seuls des petits mots d'accord
      [...fromT, ...toT].every(small);
    const label = { from: fromT.join(" "), to: toT.join(" ") };
    if (ok) {
      const sep = from.at(-1)?.sep ?? to.at(-1)?.sep ?? "";
      out += to.map((x, i) => x.t + (i === to.length - 1 ? sep : x.sep)).join("");
      stats?.accepted.push(label);
    } else {
      out += from.map((x) => x.t + x.sep).join("");
      stats?.refused.push(label);
    }
    k = h.a[1];
  }
  for (; k < o.list.length; k++) out += o.list[k].t + o.list[k].sep;
  // Première lettre comme dans l'original.
  const oi = original.search(/\p{L}/u), ri = out.search(/\p{L}/u);
  if (oi >= 0 && ri >= 0) {
    const c = original[oi] === original[oi].toUpperCase() ? out[ri].toUpperCase() : out[ri].toLowerCase();
    out = out.slice(0, ri) + c + out.slice(ri + 1);
  }
  return out;
}

// ─── Relecture ────────────────────────────────────────────────────────────

const REREAD = `Recopie cette phrase à l'identique, en corrigeant UNIQUEMENT les mots qui ne sont pas du français correct (mots anglais, déformés, inexistants, collés, sans accents) et les fautes d'accord. Ne change rien d'autre. Remplacements imposés : ${REPLACEMENTS}. Réponds par la phrase seule.`;

/** Étapes 2 et 3 pour une phrase. Garde l'original si la relecture échoue. */
export async function repairSentence(sentence: string, context: Set<string>, stats?: FilterStats, priority = 0) {
  const fixed = await repairOnce(sentence, context, stats, priority);
  // Dernier recours : jamais de chinois, japonais ou coréen affiché.
  return CJK.test(fixed) ? fixed.replace(new RegExp(CJK.source, "g"), "") : fixed;
}

async function repairOnce(sentence: string, context: Set<string>, stats?: FilterStats, priority = 0) {
  const body = sentence.trim();
  if (!body) return sentence;
  const suspects = suspectWords(body, context);
  if (!suspects.length) return sentence;
  if (stats) stats.reread++;
  try {
    const [c] = await completeChoices(
      [{ role: "user", content: `${REREAD}\n\nPhrase :\n${body}` }],
      { n: 1, temperature: 0, priority, maxTokens: Math.ceil(body.length / 2) + 40 },
      10_000,
    );
    const revised = (c?.text ?? "").trim().replace(/^["«]\s*|\s*["»]$/g, "");
    if (!revised || c.finish === "length" || CJK.test(revised) || revised.length > body.length * 1.5 + 20) return sentence;
    const leading = sentence.slice(0, sentence.length - sentence.trimStart().length);
    const trailing = sentence.slice(sentence.trimEnd().length);
    return leading + wordFilter(body, revised, suspects, stats) + trailing;
  } catch (e) {
    console.warn("[frcheck] relecture impossible", e);
    return sentence;
  }
}

/** Texte entier (résumés, traductions) : phrases suspectes relues en parallèle. */
export async function repairText(text: string, context: Set<string>, priority = 5, stats = newStats()) {
  const fixed = await Promise.all(splitSentences(text).map((s) => repairSentence(s, context, stats, priority)));
  return fixed.join("");
}

/**
 * En direct : reçoit le flux du modèle, rend les phrases au fil de l'eau,
 * chacune relue si elle est suspecte. La relecture tourne pendant que le modèle
 * continue d'écrire ; l'ordre des phrases est gardé. Le jeton `ignore`
 * ([[DRAW_CARD]]) n'est jamais envoyé à la relecture.
 */
export async function* repairStream(source: AsyncIterable<string>, context: Set<string>, ignore?: string, stats = newStats()) {
  let buffer = "";
  const queue: { done: boolean; value: string; promise: Promise<string> }[] = [];
  const enqueue = (s: string) => {
    const promise =
      ignore && s.includes(ignore)
        ? repairSentence(s.split(ignore)[0], context, stats).then((a) => a + ignore + s.split(ignore).slice(1).join(ignore))
        : repairSentence(s, context, stats);
    const item = { done: false, value: "", promise };
    promise.then((v) => {
      item.done = true;
      item.value = v;
    });
    queue.push(item);
  };
  for await (const delta of source) {
    buffer += delta;
    // Une phrase est complète quand sa ponctuation finale est suivie d'un espace.
    let m;
    while ((m = buffer.match(/^[^.!?…\n]*(?:[.!?…]+["»”)]*\s+|\n\s*)/))) {
      buffer = buffer.slice(m[0].length);
      enqueue(m[0]);
    }
    // Laisse aux phrases propres le temps d'être marquées prêtes.
    await Promise.resolve();
    while (queue[0]?.done) yield queue.shift()!.value;
  }
  if (buffer) enqueue(buffer);
  while (queue.length) yield await queue.shift()!.promise;
}
