/**
 * German pack of the smart-field family: the foundation's own strings
 * (confirmations, suggestion chips, refusals) and how German folds two
 * refusals into one sentence.
 */
import {
  foldRefusalsIn,
  refusedMoreIn,
  REFUSED_MORE_FORM,
  type RefusalGrammar,
  type SmartFieldMessages,
} from "../../components/ui/smart-field/messages.js";

/** The count phrase after a refusal: „3 Zeichen weggelassen". */
export const charactersLeftOutDe = (n: number): string =>
  `${n} Zeichen weggelassen`;

/**
 * German quoting (‚a‘) and agreement (passt/passen) for `foldRefusalsIn`.
 * The blockers keep their English forms, so English quoted inside German
 * copy folds as it did before.
 */
export const refusalGrammarDe: RefusalGrammar = {
  quote: /‚([^‘]+)‘/,
  list: /((?:‚[^‘]+‘(?:, | und ))*‚[^‘]+‘)/,
  verbs: [
    ["passt", "passen"],
    ["gehört", "gehören"],
    ["geht", "gehen"],
    ["ist", "sind"],
    ["kommt", "kommen"],
  ],
  blockBefore: /(?:^|\s)(?:das|der|die|den|dem|ein|eine|einen|the|an?)\s$/i,
  blockAfter:
    /^ (?:is|isn['’]t|ist)(?: not)? (?:an?|kein|keine|ein|eine)[ \u00a0]/i,
  and: "und",
};

export const smartFieldMessagesDe: SmartFieldMessages = {
  lang: "de",
  ok: "Passt.",
  checking: "Wird geprüft …",
  required: "Das brauchen wir noch.",
  requiredCheck: "Setz hier noch das Häkchen.",
  bidiRemoved: "Unsichtbare Steuerzeichen haben wir weggelassen.",
  didYouMean: "Meintest du",
  didYouMeanAfter: "?",
  acceptCorrection: (v) => `Ändern in ${v}`,
  acceptCompletion: (v) => `${v} übernehmen`,
  dismiss: "Nein, passt so",
  accepted: "Übernommen",
  undo: "Rückgängig",
  confirmYes: "Ja, passt so",
  acceptStarter: (v) => `Vorschlag übernehmen: ${v}`,
  undoName: "Rückgängig: Übernahme zurücknehmen",
  suggestionBelow: (label) => `Vorschlag unter dem Feld ${label}`,
  starters: "Vorschläge",
  ghostKey: "→",
  submitAnyway: "Trotzdem senden",
  notYet: "So passt das noch nicht.",
  taken: (v) => `Übernommen: ${v}.`,
  takenUndo: (v) => `Übernommen: ${v} – Rückgängig unter dem Feld.`,
  refusedMore: refusedMoreIn(REFUSED_MORE_FORM, charactersLeftOutDe),
  sendAgain: "Nochmal senden schickt deine Eingabe.",
  foldRefusals: (a, b) => foldRefusalsIn(refusalGrammarDe, a, b),
};

/** @deprecated Use `smartFieldMessagesDe`. */
export const smartMessagesDe = smartFieldMessagesDe;
