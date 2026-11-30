/**
 * German pack of the email family. Quotes follow German
 * typography: „…“ outside, ‚…‘ for a quoted character or ending inside.
 * Tone: warm, du-form, no exclamation marks, no „Ups".
 */
import type { EmailMessages } from "../../components/ui/email-field/email-messages.js";

export const emailMessagesDe: EmailMessages = {
  emailRemembered: (addr) => `Deine Adresse einsetzen: ${addr}`,
  emailRememberedLead: "Deine Adresse:",
  emailStarters: (d) => `Vorschläge unter dem Feld: ${d.join(", ")}.`,
  emailUndoName: (b) => `Rückgängig: zurück zu ${b}`,
  emailNoAt: "Da fehlt das @ – etwa max@web.de.",
  emailNoTld: "Da fehlt noch die Endung – etwa .de.",
  emailNoDomain: "Nach dem @ fehlt der Anbieter.",
  emailNoLocal: "Vor dem @ fehlt noch etwas.",
  emailSpace: "Leerzeichen gehen in keiner Adresse.",
  emailSecondAt: "Eine Adresse hat nur ein @.",
  emailBadChar: (c) => `‚${c}‘ geht in einer Adresse nicht.`,
  emailCommaLocal: "Vor dem @ kein Komma – ein Punkt?",
  emailDots: "Doppelte Punkte gehen nicht.",
  emailDotStart: "Am Anfang steht kein Punkt.",
  emailDotAfterAt: "Nach dem @ kommt erst der Anbieter.",
  emailDotEdge: "Direkt vor dem @ steht kein Punkt.",
  emailHyphenEdge: "Kein Bindestrich neben @ oder Punkt.",
  emailBadDomain: "Den Anbieter können wir nicht lesen.",
  emailUmlaut: "Ohne Umlaute: [addr]?",
  emailUmlautBlocked: "Nur ohne Umlaute: [addr]",
  emailUmlautWhy: "Umlaute vor dem @ kommen nicht bei jedem Postfach an.",
  emailUmlautBlockedWhy:
    "Umlaute vor dem @ können wir leider nicht anschreiben.",
  emailAccent: "Ohne Akzente: [addr]?",
  emailAccentBlocked: "Nur ohne Akzente: [addr]",
  emailAccentWhy: "Akzente vor dem @ kommen nicht bei jedem Postfach an.",
  emailAccentBlockedWhy:
    "Akzente vor dem @ können wir leider nicht anschreiben.",
  emailNonAsciiBlocked: "Vor dem @ nur Buchstaben ohne Akzente.",
  emailUnknownTld: (tld) => `‚.${tld}‘ kennen wir nicht – stimmt’s?`,
  emailIdnTldBlocked: "Diese Endung geht hier noch nicht.",
  emailTooLong: "Mehr als 254 Zeichen gehen nicht.",
  emailLocalTooLong: "Vor dem @ gehen höchstens 64 Zeichen.",
  emailListCut: (n) => `Erste von ${n} Adressen übernommen.`,
  emailCommaFixed: "Aus dem Komma wurde ein Punkt.",
  emailSpacesJoined: "Leerzeichen entfernt – stimmt’s?",
  emailOk: "E-Mail-Adresse passt.",
  emailPlaceholder: "name@beispiel.de",
};
