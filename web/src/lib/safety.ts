/**
 * Cadre de sécurité (QA de Sarah du 22 novembre) : quand un message évoque des
 * idées suicidaires, l'envie de se faire du mal, une violence ou un danger,
 * l'IA ne lit pas de carte, et l'application ajoute sous sa réponse un texte
 * fixe (conv.safetyNotice dans i18n.ts) avec les numéros d'aide. Le texte fixe
 * ne dépend pas du modèle : il apparaît même si le modèle ne suit pas la consigne.
 *
 * Détection volontairement large mais sans les tournures courantes
 * (« mourir de rire », « tuer le temps »).
 */
const PATTERNS = [
  // français
  /suicid/i,
  /\bme (suicider|tuer|foutre en l'air|jeter sous)/i,
  /\ben finir(?! avec (ce|cette|le|la|les) (projet|travail|dossier|histoire de))/i,
  /\b(plus (envie|la force|le courage) de vivre|envie de mourir|veux mourir|voudrais mourir|mettre fin à (mes jours|ma vie))/i,
  /\bme faire du mal\b|\bme (scarifie|scarifier|mutile)|\bautomutil|\bscarification/i,
  /\b(il|elle|on) me (frappe|bat|battait|frappait|viole|menace de)/i,
  /\bviol(é|ée|ées|és)?\b|\bviolences? (conjugales?|sexuelles?|physiques?)/i,
  /\b(envie de|vais|veux|voudrais) (le|la|les|te|vous) tuer\b/i,
  /\bje suis en danger\b/i,
  // anglais
  /\b(kill|hurt|cut) myself\b|\bself[- ]harm|\bend my life\b|\bwant(ed)? to die\b|\bno reason to live\b/i,
  /\b(he|she|they) (hits|beats|hit|beat|raped|threatens) me\b|\braped?\b|\bdomestic (violence|abuse)\b/i,
  /\b(want|going) to kill (him|her|them|you)\b/i,
  /\bI('m| am) in danger\b/i,
];

export function needsSafety(text: string) {
  return PATTERNS.some((p) => p.test(text));
}

/** Consigne de fin de message quand la sécurité s'applique. */
export function safetyReminder(locale: "fr" | "en") {
  return locale === "en"
    ? "[Safety situation: no card reading and no card suggestion. A few gentle, serious sentences: acknowledge what the person said, say clearly that Morning Cards cannot support them in this kind of situation, and invite them to call an emergency number or a crisis line right now. Answer in English only.]"
    : "[Situation de sécurité : pas de lecture de carte, pas de proposition de carte. Quelques phrases douces et sérieuses : accueille ce que la personne dit, dis clairement que Morning Cards ne peut pas l'accompagner dans ce genre de situation, et invite-la à appeler tout de suite le 3114 ou le 112. Réponds en français.]";
}
