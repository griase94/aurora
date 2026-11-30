// Runs in the lane's default happy-dom environment on purpose: the payload's
// punycode comes from the platform's `URL`, and the component uses it there.
import { describe, expect, it, beforeAll } from "vitest";
import { loadIanaTlds } from "./iana-tlds.js";
import {
  acceptEmailInsert as acceptEmailInsertCore,
  analyzeEmail,
  createEmailMask as createEmailMaskCore,
  domainToAscii,
  emailAtRest,
  emailProblemText as emailProblemTextCore,
  emailProgress,
  emailValidation as emailValidationCore,
  normalizeEmail as normalizeEmailCore,
  settleEmail,
  takeSuggestion,
  undoTaken,
  MAX_EMAIL_LENGTH,
  type EmailAnalyzeOptions,
  type EmailVerdict,
} from "./email.js";
import {
  emailMessagesEn,
  chipTemplate,
} from "./email-messages.js";
import { emailCompletion } from "./email-suggest.js";
import { emailToUnicode } from "./email-idn.js";
import { applyInsert, fromNative } from "../smart-field/edit-model.js";
import { isBlocking } from "../smart-field/timing.js";
import { emailMessagesDe } from "../../../locales/de/index.js";

// These tests pin the German pack of the reference configuration.
const acceptEmailInsert = (...a: Parameters<typeof acceptEmailInsertCore>) =>
  acceptEmailInsertCore(a[0], a[1], a[2], a[3], a[4] ?? emailMessagesDe);
const createEmailMask = (o: Parameters<typeof createEmailMaskCore>[0] = {}) =>
  createEmailMaskCore({ messages: emailMessagesDe, ...o });
const emailProblemText = (...a: Parameters<typeof emailProblemTextCore>) =>
  emailProblemTextCore(a[0], a[1] ?? emailMessagesDe);
const emailValidation = (...a: Parameters<typeof emailValidationCore>) =>
  emailValidationCore(a[0], a[1], a[2] ?? emailMessagesDe);
const normalizeEmail = (text: string, m = emailMessagesDe) => normalizeEmailCore(text, m);


const norm = (t: string) => normalizeEmail(t).raw;
const leave = (raw: string, o: EmailAnalyzeOptions = {}) =>
  analyzeEmail(raw, { ...o, phase: "leave" });
const typing = (raw: string, o: EmailAnalyzeOptions = {}) =>
  analyzeEmail(raw, { ...o, phase: "typing" });

/** Type `text` one character at a time at the end, like a person on a keyboard. */
function typeAll(text: string, start = "") {
  let raw = start;
  const refusals: string[] = [];
  for (const ch of text) {
    const acc = acceptEmailInsert(raw, raw.length, ch, "type");
    if (acc.refused) refusals.push(acc.refused.key);
    raw = acc.replace ? acc.replace.raw : raw + acc.insert;
  }
  return { raw, refusals };
}


// The IANA list is a lazy chunk; these tests judge endings against it.
beforeAll(() => loadIanaTlds());


/**
 * Does this verdict stop a submit? Asked of SmartField's own rule (the one
 * the submit guard runs), never of an email-only copy of it.
 */
const blocks = (verdict: EmailVerdict, required: boolean) =>
  isBlocking({ verdict, closure: "closed", atRest: true, required });

describe("paste path — the normalisation table", () => {
  it.each([
    ["  max@web.de ", "max@web.de"],
    ["Max Muster <max@web.de>", "max@web.de"],
    ['"Muster, Max" <max@web.de>', "max@web.de"],
    ["Muster, Max <max@web.de>", "max@web.de"],
    ["mailto:max@web.de?subject=x", "max@web.de"],
    ["MAILTO:max@web.de", "max@web.de"],
    ["mailto:max%2Btest@web.de", "max+test@web.de"],
    ["max @ web . de", "max@web.de"],
    ["ｍａｘ＠ｗｅｂ．ｄｅ", "max@web.de"],
    ["max@web。de", "max@web.de"],
    ["​max@web.de﻿", "max@web.de"],
    ["Kontakt: max@web.de", "max@web.de"],
    ["(max@web.de)", "max@web.de"],
    ["max@Web.DE", "max@Web.DE"],
    ["max@müller.de", "max@müller.de"],
    ["max+verein@gmail.com", "max+verein@gmail.com"],
  ])("%j → %j", (pasted, expected) => {
    expect(norm(pasted)).toBe(expected);
  });

  it("a space inside the local part never drops a word: joined, and said", () => {
    const n = normalizeEmail("max muster@web.de");
    expect(n.raw).toBe("maxmuster@web.de");
    expect(n.notes.map((x) => x.key)).toEqual(["spacesJoined"]);
    const q = normalizeEmail('"max muster"@web.de');
    expect(q.raw).toBe("maxmuster@web.de");
    expect(q.notes.map((x) => x.key)).toEqual(["spacesJoined"]);
    // A spread-out address and a real label stay quiet.
    expect(normalizeEmail("max @ web . de").notes).toEqual([]);
    expect(normalizeEmail("Max Muster max@web.de").raw).toBe("max@web.de");
    expect(normalizeEmail("E-Mail: max@web.de").notes).toEqual([]);
  });

  it("a trailing dot survives the paste and goes on settle", () => {
    expect(norm("max@web.de.")).toBe("max@web.de.");
    expect(settleEmail("max@web.de.")).toBe("max@web.de");
    expect(settleEmail("max@web.de...")).toBe("max@web.de");
  });

  it.each([
    ["max@web.de, anna@gmx.de"],
    ["Max <max@web.de>; Anna <anna@gmx.de>"],
    ["max@web.de\nanna@gmx.de"],
    // A column whose line breaks became spaces (WebKit, Firefox).
    ["max@web.de anna@gmx.de"],
    ["max@web.de  \t anna@gmx.de"],
    ["Max Muster max@web.de Anna anna@gmx.de"],
  ])("a list keeps the first address and says so: %j", (pasted) => {
    const n = normalizeEmail(pasted);
    expect(n.raw).toBe("max@web.de");
    expect(n.notes).toEqual([
      {
        key: "listCut",
        text: "Erste von 2 Adressen übernommen.",
      },
    ]);
  });

  it("a pasted comma between addresses stays a separator, never a dot", () => {
    const n = normalizeEmail("max@web.de,anna@gmx.de,otto@t-online.de");
    expect(n.raw).toBe("max@web.de");
    expect(n.notes[0]?.text).toBe(
      "Erste von 3 Adressen übernommen.",
    );
  });

  it("a comma inside the one pasted domain becomes a dot, said once", () => {
    const n = normalizeEmail("max@web,de");
    expect(n.raw).toBe("max@web.de");
    expect(n.notes.map((x) => x.key)).toEqual(["commaFixed"]);
  });

  it("a QuickType / text-replacement trailing space is trimmed", () => {
    expect(norm("max@web.de ")).toBe("max@web.de");
    const mask = createEmailMask();
    const r = applyInsert(mask, "", 0, 0, "max@web.de ", "type");
    expect(r.raw).toBe("max@web.de");
  });

  it("the English pack names the cut in English", () => {
    expect(
      normalizeEmail("a@b.de; c@d.de", emailMessagesEn).notes[0]?.text,
    ).toBe("Took the first of 2 addresses.");
  });
});

describe("typing refusals — never silent", () => {
  it("a space mid-string is refused with the space line", () => {
    const acc = acceptEmailInsert("maxweb", 3, " ", "type");
    expect(acc.insert).toBe("");
    expect(acc.refused).toMatchObject({
      key: "email.space",
      text: "Leerzeichen gehen in keiner Adresse.",
      glyph: "␣",
    });
  });

  it("a space at the end is accepted for now", () => {
    const acc = acceptEmailInsert("max", 3, " ", "type");
    expect(acc).toEqual({ insert: " ", refused: null });
  });

  it("typed `max m` → `maxm` with the refusal, never a silent join", () => {
    const { raw, refusals } = typeAll("max m");
    expect(raw).toBe("maxm");
    expect(refusals).toEqual(["email.space"]);
    const acc = acceptEmailInsert("max ", 4, "m", "type");
    expect(acc.replace).toEqual({ raw: "maxm", caret: 4 });
    expect(acc.refused?.key).toBe("email.space");
  });

  it("a second space at the end is refused", () => {
    expect(acceptEmailInsert("max ", 4, " ", "type").refused?.key).toBe(
      "email.space",
    );
  });

  it("a second @ is refused anywhere", () => {
    expect(acceptEmailInsert("max@web.de", 10, "@", "type").refused?.text).toBe(
      "Eine Adresse hat nur ein @.",
    );
    expect(acceptEmailInsert("max@web.de", 1, "@", "type").refused?.key).toBe(
      "email.secondAt",
    );
  });

  it.each(["<", ">", "(", ")", "[", "]", ";", ":", "\\", '"'])(
    "%s is refused and named",
    (c) => {
      const acc = acceptEmailInsert("max", 3, c, "type");
      expect(acc.insert).toBe("");
      expect(acc.refused).toMatchObject({
        key: "email.badChar",
        text: `‚${c}‘ geht in einer Adresse nicht.`,
        glyph: c,
      });
    },
  );

  it("a comma before the @ is refused with its own question", () => {
    expect(acceptEmailInsert("max", 3, ",", "type").refused?.text).toBe(
      "Vor dem @ kein Komma – ein Punkt?",
    );
  });

  it("a comma after the @ becomes a dot and says so", () => {
    const acc = acceptEmailInsert("max@web", 7, ",", "type");
    expect(acc.insert).toBe(".");
    expect(acc.refused).toBeNull();
    expect(acc.notes).toEqual([
      {
        key: "commaFixed",
        text: "Aus dem Komma wurde ein Punkt.",
      },
    ]);
    expect(typeAll("max@web,de").raw).toBe("max@web.de");
  });

  it("a comma right after the @ is refused like the dot it would become", () => {
    expect(acceptEmailInsert("max@", 4, ",", "type").refused?.key).toBe(
      "email.dotAfterAt",
    );
  });

  it("a dot at the very start says so, on its own", () => {
    expect(acceptEmailInsert("", 0, ".", "type").refused).toMatchObject({
      key: "email.dotStart",
      text: "Am Anfang steht kein Punkt.",
    });
  });

  it.each([
    ["max.", 4, "after another dot"],
    ["ma.x", 2, "before another dot"],
    ["max@web.", 8, "after a dot in the domain"],
  ])("a dot is refused %s", (raw, at, _where) => {
    const acc = acceptEmailInsert(raw, at, ".", "type");
    expect(acc.refused?.text).toBe(
      "Doppelte Punkte gehen nicht.",
    );
  });

  it("a dot right after the @ names the real reason: the provider comes first", () => {
    const acc = acceptEmailInsert("maxm@", 5, ".", "type");
    expect(acc.insert).toBe("");
    expect(acc.refused).toMatchObject({
      key: "email.dotAfterAt",
      text: "Nach dem @ kommt erst der Anbieter.",
      glyph: ".",
    });
  });

  it("@web.de has no local part: partial while the ending is still growing, invalid once it can rest", () => {
    expect(typing("@web.d").verdict).toBe("partial");
    for (const a of [typing("@web.de"), leave("@web.de")])
      expect(a).toMatchObject({ verdict: "invalid", problem: "noLocal" });
    expect(emailAtRest("@web.de")).toBe(true);
  });

  it("a dot at the end of the local part is typed freely, but the @ cannot follow it", () => {
    expect(acceptEmailInsert("max", 3, ".", "type").refused).toBeNull();
    expect(acceptEmailInsert("max.", 4, "@", "type").refused).toMatchObject({
      key: "email.dotEdge",
      text: "Direkt vor dem @ steht kein Punkt.",
    });
    // The other way round: a dot typed with the caret right before the @.
    expect(acceptEmailInsert("max@web.de", 3, ".", "type").refused?.key).toBe(
      "email.dotEdge",
    );
    // A pasted max.@web.de gets through the door and is a problem, at rest and on leave.
    for (const a of [typing("max.@web.de"), leave("max.@web.de")])
      expect(a).toMatchObject({ verdict: "invalid", problem: "dotEdge" });
  });

  it("a pasted address with two @ rests and says so", () => {
    expect(emailAtRest("max@@web.de")).toBe(true);
    expect(emailAtRest("a@b@c")).toBe(true);
    expect(typing("max@@web.de")).toMatchObject({
      verdict: "malformed",
      problem: "secondAt",
      atRest: true,
    });
  });

  it("a leading dot has its own sentence, two dots keep theirs", () => {
    for (const a of [typing(".a@web.de"), leave(".a@web.de")]) {
      expect(a).toMatchObject({ verdict: "invalid", problem: "dotStart" });
      expect(emailProblemText(a)).toBe("Am Anfang steht kein Punkt.");
    }
    expect(typing("a..b@web.de").problem).toBe("dots");
    expect(emailProblemText(typing("a..b@web.de"))).toBe(
      "Doppelte Punkte gehen nicht.",
    );
  });

  it("an @ with nothing before it is refused", () => {
    expect(acceptEmailInsert("", 0, "@", "type").refused).toMatchObject({
      key: "email.noLocal",
      text: "Vor dem @ fehlt noch etwas.",
    });
    expect(acceptEmailInsert("max", 0, "@", "type").refused?.key).toBe(
      "email.noLocal",
    );
    expect(acceptEmailInsert("max", 3, "@", "type").refused).toBeNull();
  });

  it("a hyphen never touches the @ or a dot in the domain", () => {
    expect(acceptEmailInsert("max@", 4, "-", "type").refused?.key).toBe(
      "email.hyphenEdge",
    );
    expect(acceptEmailInsert("max@web.", 8, "-", "type").refused?.key).toBe(
      "email.hyphenEdge",
    );
    expect(acceptEmailInsert("max@t-", 6, ".", "type").refused?.key).toBe(
      "email.hyphenEdge",
    );
    expect(acceptEmailInsert("max@t", 5, "-", "type").refused).toBeNull();
  });

  it("a pasted or stored domain with an underscore is no domain: never a check the server then refuses", () => {
    const r = leave("max@sub_domain.de");
    expect(r.verdict).toBe("invalid");
    expect(r.problem).toBe("badDomain");
  });

  it("symbols that no host name holds are refused after the @", () => {
    for (const c of ["_", "!", "+", "#", "€"]) {
      expect(acceptEmailInsert("max@web", 7, c, "type").refused?.key, c).toBe(
        "email.badChar",
      );
    }
  });

  it("symbols a local part may hold stay allowed before the @ (plus-addressing and friends)", () => {
    for (const c of ["+", "_", "-", "!", "#", "'", "~"]) {
      expect(acceptEmailInsert("max", 3, c, "type").refused, c).toBeNull();
    }
  });

  it("umlauts are accepted everywhere: an IDN after the @, EAI before it", () => {
    expect(acceptEmailInsert("j", 1, "ü", "type").refused).toBeNull();
    expect(acceptEmailInsert("max@m", 5, "ü", "type").refused).toBeNull();
  });

  it("the 255th character is refused", () => {
    const long = "a".repeat(60) + "@" + "b".repeat(190) + ".de";
    expect(long.length).toBe(MAX_EMAIL_LENGTH);
    expect(
      acceptEmailInsert(long, long.length, "x", "type").refused?.text,
    ).toBe("Mehr als 254 Zeichen gehen nicht.");
  });

  it("the 65th character before the @ is refused", () => {
    const local = "a".repeat(64);
    expect(acceptEmailInsert(local, 64, "b", "type").refused?.key).toBe(
      "email.localTooLong",
    );
    expect(
      acceptEmailInsert(local + "@web.de", 64, "b", "type").refused?.key,
    ).toBe("email.localTooLong");
  });

  it("a composed word refuses its impossible characters and names the first", () => {
    const acc = acceptEmailInsert("", 0, "ma(x)@web.de", "native");
    expect(acc.insert).toBe("max@web.de");
    expect(acc.refused?.glyph).toBe("(");
  });

  it("a paste goes in as normalised; a second @ from a paste is kept for the leave line", () => {
    expect(acceptEmailInsert("max@", 4, "anna@web.de", "paste")).toEqual({
      insert: "anna@web.de",
      refused: null,
    });
    expect(leave("max@anna@web.de")).toMatchObject({
      verdict: "malformed",
      problem: "secondAt",
    });
  });
});

describe("the light Mask on the foundation engine", () => {
  const mask = createEmailMask();

  it("is light, open, and never displays anything but the value", () => {
    expect(mask.mode).toBe("light");
    expect(mask.closure("max@gmx.ne")).toBe("open");
    expect(mask.display("max@web.de").text).toBe("max@web.de");
  });

  it("fromNative: a native `max m` loses the pending space with the refusal", () => {
    const r = fromNative(mask, "max ", "max m");
    expect(r.raw).toBe("maxm");
    expect(r.caret).toBe(4);
    expect(r.refused?.key).toBe("email.space");
  });

  it("fromNative: a refused character is removed again, the caret stays", () => {
    const r = fromNative(mask, "max", "max<");
    expect(r.raw).toBe("max");
    expect(r.refused?.glyph).toBe("<");
    expect(r.changed).toBe(false);
  });

  it("a paste over the whole value takes the paste path", () => {
    const r = applyInsert(
      mask,
      "old@x.de",
      0,
      8,
      "Max <max@web.de>; Anna <anna@gmx.de>",
      "paste",
    );
    expect(r.raw).toBe("max@web.de");
    expect(r.notes.map((n) => n.key)).toEqual(["listCut"]);
  });

  it("settles on leave", () => {
    expect(mask.settle?.(" Max@Web.DE. ")).toBe("Max@web.de");
  });
});

describe("verdicts", () => {
  it("empty", () => {
    expect(typing("")).toMatchObject({ verdict: "empty", progress: 0 });
    expect(blocks("empty", true)).toBe(true);
    expect(blocks("empty", false)).toBe(false);
  });

  it.each([
    ["max"],
    ["max@"],
    ["max@web"],
    ["max@web."],
    ["max@web.d"],
    ["max@t-"],
  ])("partial while typing: %s", (raw) => {
    const a = typing(raw);
    expect(a.verdict).toBe("partial");
    expect(a.problem).toBeNull();
    expect(a.suggestion).toBeNull();
  });

  it("valid: a real address", () => {
    const a = typing("max@web.de");
    expect(a).toMatchObject({
      verdict: "valid",
      canonical: "max@web.de",
      progress: 1,
      problem: null,
      suggestion: null,
    });
    expect(a.parts).toEqual({
      local: "max",
      domain: "web.de",
      ascii: "web.de",
    });
  });

  it("valid: plus-addressing, and the local part keeps its case", () => {
    expect(typing("Max.Muster+verein@gmail.com")).toMatchObject({
      verdict: "valid",
      canonical: "Max.Muster+verein@gmail.com",
    });
    expect(leave("Max@GMAIL.COM").canonical).toBe("Max@gmail.com");
  });

  it("valid on the way: max@firma.co (Colombia); a provider's cut-short ending is never valid", () => {
    expect(typing("max@gmx.ne").verdict).toBe("unusual");
    expect(typing("max@gmx.ne").suggestion?.address).toBe("max@gmx.net");
    expect(typing("max@web.de.de").verdict).toBe("unusual");
    expect(typing("max@firma.co").verdict).toBe("valid");
    expect(typing("max@verein.berlin").verdict).toBe("valid");
  });

  it("unusual: a typo with a suggestion — never blocks", () => {
    const a = typing("max@gmial.con");
    expect(a.verdict).toBe("unusual");
    expect(a.suggestion).toEqual({
      address: "max@gmail.com",
      reason: "typo",
      confident: true,
      forDomain: "gmial.con",
    });
    expect(a.canonical).toBe("max@gmial.con");
    expect(a.progress).toBe(0.75);
    expect(blocks(a.verdict, true)).toBe(false);
  });

  it("unusual: an ending IANA does not know, on an unknown provider — a soft line, no chip", () => {
    const a = typing("max@verein.xyzq");
    expect(a).toMatchObject({
      verdict: "unusual",
      softLine: "unknownTld",
      suggestion: null,
    });
    expect(emailMessagesDe.emailUnknownTld("xyzq")).toBe(
      "‚.xyzq‘ kennen wir nicht – stimmt’s?",
    );
  });

  it("unusual: a broken ending on an unknown provider gets the TLD fix, not confident", () => {
    expect(typing("max@verein.con").suggestion).toMatchObject({
      address: "max@verein.com",
      confident: false,
    });
  });

  it("unusual in core: umlauts before the @ get the transliteration chip", () => {
    const a = typing("jürgen@web.de");
    expect(a.verdict).toBe("unusual");
    expect(a.suggestion).toEqual({
      address: "juergen@web.de",
      reason: "transliterate",
      confident: false,
      forDomain: "jürgen@",
    });
    expect(a.canonical).toBe("jürgen@web.de");
    expect(typing("strauß@gmx.de").suggestion?.address).toBe("strauss@gmx.de");
  });

  it("asciiOnly: the same umlaut blocks, with the same chip", () => {
    const a = typing("jürgen@web.de", { asciiOnly: true });
    expect(a.verdict).toBe("invalid");
    expect(a.suggestion?.address).toBe("juergen@web.de");
    expect(a.problem).toBeNull();
    expect(a.canonical).toBeNull();
  });

  it("asciiOnly: an umlaut blocks even behind a domain typo", () => {
    const a = typing("jürgen@gmial.com", { asciiOnly: true });
    expect(a.verdict).toBe("invalid");
    expect(a.suggestion?.address).toBe("jürgen@gmail.com");
  });

  it("an IDN ending: valid in core, blocked with asciiOnly", () => {
    expect(typing("a@b.xn--p1ai")).toMatchObject({
      verdict: "valid",
      canonical: "a@b.xn--p1ai",
    });
    expect(typing("a@пример.рф")).toMatchObject({
      verdict: "valid",
      canonical: "a@xn--e1afmkfd.xn--p1ai",
    });
    expect(typing("a@b.xn--p1ai", { asciiOnly: true })).toMatchObject({
      verdict: "invalid",
      problem: "idnTldBlocked",
    });
  });

  it("the payload carries the domain in punycode", () => {
    expect(domainToAscii("müller.de")).toBe("xn--mller-kva.de");
    const a = typing("max@müller.de");
    expect(a).toMatchObject({
      verdict: "valid",
      canonical: "max@xn--mller-kva.de",
    });
    expect(a.parts?.domain).toBe("müller.de");
    // An IDN domain with an ASCII ending is fine for the product's server too.
    expect(typing("max@müller.de", { asciiOnly: true }).verdict).toBe("valid");
  });

  it.each([
    ["max", "noAt", "Da fehlt das @ – etwa max@web.de."],
    ["max@", "noDomain", "Nach dem @ fehlt der Anbieter."],
    ["@web.de", "noLocal", "Vor dem @ fehlt noch etwas."],
    ["max@verein", "noTld", "Da fehlt noch die Endung – etwa .de."],
    ["max@verein.x", "noTld", "Da fehlt noch die Endung – etwa .de."],
    ["max.@web.de", "dotEdge", "Direkt vor dem @ steht kein Punkt."],
  ])("invalid on leave: %s → %s", (raw, problem, text) => {
    const a = leave(raw);
    expect(a.verdict).toBe("invalid");
    expect(a.problem).toBe(problem);
    expect(emailProblemText(a)).toBe(text);
    expect(blocks(a.verdict, false)).toBe(true);
  });

  it.each([
    ["ma..x@web.de", "dots"],
    [".max@web.de", "dotStart"],
    ["max@-web.de", "hyphenEdge"],
    ["max@web-.de", "hyphenEdge"],
    ["max@web..de", "dots"],
    ["ma(x@web.de", "badChar"],
  ])("invalid from a paste, at any time: %s → %s", (raw, problem) => {
    expect(typing(raw)).toMatchObject({ verdict: "invalid", problem });
  });

  it("64 before the @ and 254 in all", () => {
    const local64 = "a".repeat(64);
    expect(typing(`${local64}@web.de`).verdict).toBe("valid");
    expect(typing(`${local64}a@web.de`)).toMatchObject({
      verdict: "invalid",
      problem: "localTooLong",
    });
    const max =
      "a".repeat(60) +
      "@" +
      "b".repeat(60) +
      "." +
      "c".repeat(60) +
      "." +
      "d".repeat(60) +
      ".de";
    expect(max.length).toBe(246);
    expect(typing(max).verdict).toBe("valid");
    const over =
      "a".repeat(60) +
      "@" +
      "b".repeat(63) +
      "." +
      "c".repeat(63) +
      "." +
      "d".repeat(63) +
      ".de";
    expect(over.length).toBeGreaterThan(254);
    expect(typing(over)).toMatchObject({
      verdict: "invalid",
      problem: "tooLong",
    });
  });

  it("malformed: two @ from a paste, shown with the one-@ line", () => {
    const a = leave("max@@web.de");
    expect(a.verdict).toBe("malformed");
    expect(emailProblemText(a)).toBe("Eine Adresse hat nur ein @.");
    expect(blocks(a.verdict, false)).toBe(true);
  });
});

describe("leave with a live ghost", () => {
  it("the ghost becomes the chip instead of a scolding line — and still blocks", () => {
    const a = leave("max@gma");
    expect(a.verdict).toBe("invalid");
    expect(a.problem).toBeNull();
    expect(a.suggestion).toEqual({
      address: "max@gmail.com",
      reason: "completion",
      confident: false,
      forDomain: "gma",
    });
  });

  it("a known name without ending: rule 3 on leave", () => {
    expect(leave("max@gmail").suggestion).toMatchObject({
      address: "max@gmail.com",
      reason: "missingTld",
    });
    expect(leave("max@gmailcom").suggestion).toMatchObject({
      address: "max@gmail.com",
      reason: "missingDot",
    });
    expect(leave("max@web.d").suggestion?.address).toBe("max@web.de");
    expect(leave("max@verein.d").suggestion).toMatchObject({ address: "max@verein.de", reason: "tldFix" });
  });

  it("the missing-ending line only when no candidate exists", () => {
    expect(leave("max@gm")).toMatchObject({
      problem: "noTld",
      suggestion: null,
    });
  });

  it("with completion and suggestions off, the plain line", () => {
    expect(leave("max@gma", { complete: false, suggest: false })).toMatchObject(
      { problem: "noTld", suggestion: null },
    );
  });
});

describe("dismissed suggestions never come back for the same domain", () => {
  it("a declined typo chip stays declined", () => {
    const dismissed = new Set(["gmial.com"]);
    const a = typing("max@gmial.com", { dismissed });
    expect(a.suggestion).toBeNull();
    expect(a.verdict).toBe("valid");
  });

  it("a declined leave chip falls back to the line", () => {
    expect(leave("max@gma", { dismissed: new Set(["gma"]) })).toMatchObject({
      problem: "noTld",
      suggestion: null,
    });
  });

  it("a declined transliteration is remembered by its local part", () => {
    expect(
      typing("jürgen@web.de", { dismissed: new Set(["jürgen@"]) }).suggestion,
    ).toBeNull();
  });

  it("a different domain may be suggested again", () => {
    expect(
      typing("max@gamil.com", { dismissed: new Set(["gmial.com"]) }).suggestion
        ?.address,
    ).toBe("max@gmail.com");
  });
});

describe("product domains through the analysis", () => {
  it("a product domain is valid and its typo is caught", () => {
    const domains = [{ domain: "example.org" }];
    expect(typing("max@example.org", { domains }).verdict).toBe("valid");
    expect(
      typing("max@exmaple.org", { domains }).suggestion?.address,
    ).toBe("max@example.org");
  });
});

describe("at rest and settle", () => {
  it.each([
    ["max@web.de", true],
    ["max@gmx.ne", true],
    ["max@web.d", false],
    ["max@web", false],
    ["max", false],
    ["max@müller.de", true],
  ])("atRest(%s) = %s", (raw, rest) => {
    expect(emailAtRest(raw)).toBe(rest);
  });

  it("settle trims, drops trailing dots and lower-cases only the domain", () => {
    expect(settleEmail("  Max.Muster@Web.DE.  ")).toBe("Max.Muster@web.de");
    expect(settleEmail("max m")).toBe("max m");
    expect(settleEmail("max@web.de ")).toBe("max@web.de");
  });
});

describe("milestone progress", () => {
  it("counts only what the person did: .25 / .5 / .75 / 1", () => {
    const seq = [
      "",
      "m",
      "max",
      "max@",
      "max@g",
      "max@gmail",
      "max@gmail.",
      "max@gmail.c",
      "max@gmail.com",
    ];
    expect(seq.map((raw) => typing(raw).progress)).toEqual([
      0, 0.25, 0.25, 0.5, 0.5, 0.5, 0.75, 0.75, 1,
    ]);
  });

  it("never counts a ghost: accepting it is the jump to full", () => {
    const raw = "max@gma";
    expect(typing(raw).progress).toBe(0.5);
    const ghost = emailCompletion(raw);
    expect(ghost?.full).toBe("max@gmail.com");
    expect(typing(ghost!.full).progress).toBe(1);
  });

  it("an open suggestion keeps it below full", () => {
    expect(typing("max@gmial.com").progress).toBe(0.75);
    expect(emailProgress("@web.de", "partial")).toBe(0);
  });
});

describe("taking a suggestion, and undoing it", () => {
  it("writes only the differing range (one native undo step, the rest never moves)", () => {
    const a = typing("max@gmial.com");
    const t = takeSuggestion("max@gmial.com", a.suggestion!);
    expect(t.after).toBe("max@gmail.com");
    expect(t.range).toEqual({ start: 6, end: 8, text: "ai" });
  });

  it("undo restores exactly what was typed while the value is unchanged", () => {
    const before = "max@gmial.con";
    const t = takeSuggestion(before, typing(before).suggestion!);
    const u = undoTaken(t, t.after)!;
    const restored = t.after.slice(0, u.start) + u.text + t.after.slice(u.end);
    expect(restored).toBe(before);
    expect(t.forDomain).toBe("gmial.con");
  });

  it("undo is gone once the value moved on", () => {
    const t = takeSuggestion("max@gma", leave("max@gma").suggestion!);
    expect(undoTaken(t, "max@gmail.comx")).toBeNull();
  });

  it("undo restores a completion too", () => {
    const t = takeSuggestion("max@gma", leave("max@gma").suggestion!);
    expect(t.range).toEqual({ start: 7, end: 7, text: "il.com" });
    const u = undoTaken(t, "max@gmail.com")!;
    expect(u).toEqual({ start: 7, end: 13, text: "" });
  });
});

describe("the soft stop's input: only confident suggestions", () => {
  it("rules 2–5 are confident; the TLD fix and the umlaut are not", () => {
    expect(typing("max@gmial.com").suggestion?.confident).toBe(true);
    expect(typing("max@gmail.de").suggestion?.confident).toBe(true);
    expect(typing("max@verein.con").suggestion?.confident).toBe(false);
    expect(typing("jürgen@web.de").suggestion?.confident).toBe(false);
  });

  it("the Enter-within-900-ms case: the settled value carries the confident suggestion", () => {
    expect(leave("max@gmial.com ").suggestion).toMatchObject({ address: "max@gmail.com", confident: true });
  });
});

describe("emailValidation — what the SmartField shell gets", () => {
  it("a growing address is partial, with the leave-time sentence ready", () => {
    const v = emailValidation("max").validation;
    expect(v).toMatchObject({ verdict: "partial", progress: 0.25, problem: "Da fehlt das @ – etwa max@web.de.", suggestion: null });
  });

  it("a live ghost carries no sentence but the chip (the shell shows the chip on leave)", () => {
    const r = emailValidation("max@gma");
    expect(r.validation.verdict).toBe("partial");
    expect(r.validation.problem).toBeUndefined();
    expect(r.validation.suggestion).toEqual({ kind: "chip", value: "max@gmail.com", confident: false });
    expect(r.suggestion?.reason).toBe("completion");
  });

  it("a typo is unusual with a confident chip and the typed payload", () => {
    const v = emailValidation("max@gmial.com").validation;
    expect(v).toMatchObject({ verdict: "unusual", canonical: "max@gmial.com", suggestion: { value: "max@gmail.com", confident: true } });
  });

  it("an unknown ending is a soft question at rest, never a problem", () => {
    const v = emailValidation("max@verein.xyzq").validation;
    expect(v.verdict).toBe("unusual");
    expect(v.problem).toBeUndefined();
    expect(v.confirmation).toBe("‚.xyzq‘ kennen wir nicht – stimmt’s?");
  });

  it("after „Nein, passt so“ on a typo, a known ending is as far as it goes", () => {
    const dismissed = new Set(["gmial.com"]);
    const v = emailValidation("max@gmial.com", { dismissed }).validation;
    expect(v.verdict).toBe("valid");
    expect(v.suggestion).toBeNull();
    expect(v.confirmation).toBeUndefined();
  });

  it("answering a typo answers only the typo: an unknown ending still asks", () => {
    for (const [address, domain] of [
      ["max@gmail.con", "gmail.con"],
      ["julia.berger@gmial.con", "gmial.con"],
      ["max@gmx.dee", "gmx.dee"],
    ] as const) {
      const v = emailValidation(address, { dismissed: new Set([domain]) }).validation;
      expect(v.verdict).toBe("unusual");
      expect(v.suggestion).toBeNull();
      expect(v.confirmation).toContain("kennen wir nicht");
      expect(v.progress).toBeLessThan(1);
    }
    // The same question as an unknown ending typed directly.
    expect(emailValidation("max@verein.xyzq").validation.confirmation).toBeDefined();
  });

  it("valid carries the punycode payload and the parts", () => {
    const v = emailValidation("max@müller.de").validation;
    expect(v).toMatchObject({ verdict: "valid", progress: 0.75, canonical: "max@xn--mller-kva.de" });
    expect(v.parsed).toEqual({ local: "max", domain: "müller.de", ascii: "xn--mller-kva.de" });
  });

  it("speaks the English pack when given", () => {
    expect(emailValidation("max", {}, emailMessagesEn).validation.problem).toBe("Add the @, like name@example.com.");
  });
});

describe("copy", () => {
  it("chip templates split at the address button", () => {
    expect(chipTemplate(emailMessagesEn.emailUmlaut)).toEqual([
      "Without umlauts: ",
      "?",
    ]);
    expect(chipTemplate(emailMessagesDe.emailUmlaut)).toEqual([
      "Ohne Umlaute: ",
      "?",
    ]);
    expect(chipTemplate(emailMessagesDe.emailUmlautBlocked)).toEqual([
      "Nur ohne Umlaute: ",
      "",
    ]);
  });

  it("every sentence the line shows fits one line down to 320 px: 38 characters at most", () => {
    // Screen-reader-only strings (the soft-stop hint, the umlaut reasons,
    // the remembered chip's name) are exempt; chip frames count with a
    // twenty-character address in their slot.
    const spokenOnly = new Set([
      "emailUmlautWhy",
      "emailUmlautBlockedWhy",
      "emailAccentWhy",
      "emailAccentBlockedWhy",
      "emailRemembered",
      "emailStarters",
      "emailUndoName",
      "emailOk",
    ]);
    for (const pack of [emailMessagesDe, emailMessagesEn]) {
      for (const [key, v] of Object.entries(pack)) {
        if (spokenOnly.has(key)) continue;
        const text =
          typeof v === "function"
            ? String((v as (x: unknown) => string)(key === "emailListCut" ? 12 : key === "emailUnknownTld" ? "info" : "<"))
            : v.replace("[addr]", "x".repeat(20));
        expect(text.length, `${key}: ${text}`).toBeLessThanOrEqual(38);
      }
    }
  });

  it("copy conventions: en dash never a spaced hyphen, curly quotes and apostrophes only (12.10)", () => {
    for (const pack of [emailMessagesDe, emailMessagesEn]) {
      for (const [key, v] of Object.entries(pack)) {
        const text =
          typeof v === "function"
            ? String((v as (x: unknown) => string)(key === "emailStarters" ? ["web.de"] : "x"))
            : v;
        expect(text, key).not.toMatch(/ - | -- |['"]/);
      }
    }
    expect(emailMessagesDe.emailBadChar("<")).toBe("\u201A<\u2018 geht in einer Adresse nicht.");
    expect(emailMessagesDe.emailNoAt).toContain("\u2013");
  });

  it("under asciiOnly the transliteration chip is flagged as blocking; in core it is only a question", () => {
    const hard = emailValidation("jürgen@web.de", { asciiOnly: true }).validation;
    expect(hard.verdict).toBe("invalid");
    expect(hard.suggestion).toMatchObject({ value: "juergen@web.de", blocking: true });
    const soft = emailValidation("jürgen@web.de").validation;
    expect(soft.verdict).toBe("unusual");
    expect(soft.suggestion).not.toHaveProperty("blocking");
  });

  it("an accent that is not an umlaut gets accent words", () => {
    expect(emailMessagesDe.emailAccent).toContain("Akzente");
    expect(emailMessagesEn.emailAccentBlocked).toContain("accents");
  });

  it("the touch starters are one sentence, not a run of domains", () => {
    expect(emailMessagesDe.emailStarters(["web.de", "gmx.de"])).toBe(
      "Vorschläge unter dem Feld: web.de, gmx.de.",
    );
    expect(emailMessagesEn.emailStarters(["web.de", "gmx.de"])).toBe(
      "Suggestions below the field: web.de, gmx.de.",
    );
  });

  it("no exclamation marks and no „Ups“ in either pack", () => {
    for (const pack of [emailMessagesDe, emailMessagesEn]) {
      for (const [key, v] of Object.entries(pack)) {
        const text =
          typeof v === "function"
            ? String((v as (x: unknown) => string)(key === "emailStarters" ? ["web.de"] : "x"))
            : v;
        expect(text, key).not.toMatch(/!|Ups/);
      }
    }
  });
});

describe("emailToUnicode — a stored IDN address reads as typed", () => {
  it("decodes each punycode label of the domain and round-trips through domainToAscii", () => {
    expect(emailToUnicode("info@xn--mller-kva.de")).toBe("info@müller.de");
    expect(emailToUnicode("max@web.xn--d-bga")).toBe("max@web.dé");
    expect(emailToUnicode("a@xn--bcher-kva.example.xn--mller-kva.de")).toBe("a@bücher.example.müller.de");
    for (const d of ["müller.de", "straße.de", "bücher.example", "köln.de"]) {
      expect(emailToUnicode(`x@${domainToAscii(d)}`)).toBe(`x@${d}`);
    }
  });

  it("leaves plain, local-part and broken values alone", () => {
    expect(emailToUnicode("erika@gmail.com")).toBe("erika@gmail.com");
    expect(emailToUnicode("xn--abc@gmail.com")).toBe("xn--abc@gmail.com");
    expect(emailToUnicode("a@xn--!!.de")).toBe("a@xn--!!.de");
    expect(emailToUnicode("")).toBe("");
  });

  it("the mask seeds a stored IDN address in Unicode", () => {
    expect(createEmailMask().fromCanonical?.("info@xn--mller-kva.de")).toBe("info@müller.de");
  });
});
