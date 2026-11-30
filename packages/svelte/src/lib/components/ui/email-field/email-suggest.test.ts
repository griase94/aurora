// @vitest-environment node
import { describe, expect, it, beforeAll } from "vitest";
import { loadIanaTlds } from "./iana-tlds.js";
import {
  adjacentKeys,
  completeDomain,
  diffParts,
  fitParts,
  fitSingleEllipsis,
  blockingChipFloor,
  truncateDomainEnd,
  emailCompletion,
  isKnownMailDomain,
  keyboardDistance,
  replacementRange,
  starterAddresses,
  suggestDomain,
  transliterateLocal,
} from "./email-suggest.js";
import {
  PROVIDERS,
  PROVIDER_ENDINGS,
  REAL_MAIL_DOMAINS,
} from "./email-domains.js";
import { isIanaTld } from "./iana-tlds.js";

const fix = (d: string) => suggestDomain(d)?.domain ?? null;


// The IANA list is a lazy chunk; these tests judge endings against it.
beforeAll(() => loadIanaTlds());

describe("QWERTZ keyboard distance", () => {
  it.each([
    ["e", "w"],
    ["e", "r"],
    ["e", "s"],
    ["e", "d"],
    ["e", "3"],
    ["e", "4"],
    ["n", "m"],
    ["n", "b"],
    ["b", "g"],
    ["b", "h"],
    ["z", "t"],
    ["z", "h"],
    ["y", "a"],
    ["y", "x"],
    [",", "."],
  ])("%s touches %s (and back)", (a, b) => {
    expect(adjacentKeys(a, b)).toBe(true);
    expect(adjacentKeys(b, a)).toBe(true);
  });

  it.each([
    ["q", "e"],
    ["e", "t"],
    ["a", "d"],
    ["y", "z"],
    ["e", "f"],
    ["m", "l"],
  ])("%s does not touch %s", (a, b) => {
    expect(adjacentKeys(a, b)).toBe(false);
  });

  it("prices a neighbouring key and a swap at half an edit", () => {
    expect(keyboardDistance("gmial.con", "gmail.com")).toBe(1);
    expect(keyboardDistance("gmial.com", "gmail.com")).toBe(0.5);
    expect(keyboardDistance("wen.de", "web.de")).toBe(0.5);
    expect(keyboardDistance("wqb.de", "web.de")).toBe(1);
    expect(keyboardDistance("gmai.com", "gmail.com")).toBe(1);
    expect(keyboardDistance("abc", "abc")).toBe(0);
  });
});

describe("rule 5 — full-domain typos", () => {
  it("gmial.con → gmail.com (swap + n/m neighbours = 1.0)", () => {
    expect(suggestDomain("gmial.con")).toEqual({
      domain: "gmail.com",
      reason: "typo",
      confident: true,
    });
  });

  it.each([
    ["gmial.com", "gmail.com"],
    ["gamil.com", "gmail.com"],
    ["gmai.com", "gmail.com"],
    ["gnail.com", "gmail.com"],
    ["tonline.de", "t-online.de"],
    ["t-onlien.de", "t-online.de"],
    ["outlok.de", "outlook.de"],
    ["hotmial.de", "hotmail.de"],
    ["yahooo.de", "yahoo.de"],
    ["iclod.com", "icloud.com"],
    ["postoe.de", "posteo.de"],
    ["freent.de", "freenet.de"],
    ["gmx.dee", "gmx.de"],
  ])("%s → %s", (typed, expected) => {
    expect(fix(typed)).toBe(expected);
    expect(suggestDomain(typed)?.confident).toBe(true);
  });

  it.each([
    ["wbe.de", "web.de"],
    ["wen.de", "web.de"],
    ["gmc.de", "gmx.de"],
  ])(
    "%s → %s is asked, never held: a name of three letters may be a real domain",
    (typed, expected) => {
      expect(fix(typed)).toBe(expected);
      expect(suggestDomain(typed)?.confident).toBe(false);
    },
  );

  it("o2online.de is not t-online.de: two unrelated edits on a long name never count", () => {
    // Not via the real-domain list: the rule itself must abstain.
    expect(keyboardDistance("o2online", "t-online")).toBe(2);
    expect(suggestDomain("o3online.de")).toBeNull();
  });

  it("wqb.de stays: q is not next to e, and a short domain allows one slip only", () => {
    expect(suggestDomain("wqb.de")).toBeNull();
  });

  it("abstains on a near tie between two known domains", () => {
    // gmx.de and gmx.at are both one letter away from gmx.dt.
    expect(suggestDomain("gmx.dt")).toBeNull();
  });

  it("ignores case and trailing dots", () => {
    expect(fix("GMIAL.COM.")).toBe("gmail.com");
  });
});

describe("rules 2 and 3 — missing dot, missing ending", () => {
  it.each([
    ["gmailcom", "gmail.com", "missingDot"],
    ["webde", "web.de", "missingDot"],
    ["gmxnet", "gmx.net", "missingDot"],
    ["t-onlinede", "t-online.de", "missingDot"],
    ["gmail", "gmail.com", "missingTld"],
    ["gmx", "gmx.de", "missingTld"],
    ["t-online", "t-online.de", "missingTld"],
    ["web", "web.de", "missingTld"],
  ])("%s → %s (%s)", (typed, expected, reason) => {
    expect(suggestDomain(typed)).toEqual({
      domain: expected,
      reason,
      confident: true,
    });
  });

  it("a bare name without a clear leader is left alone (outlook .de/.com, hotmail 3 vs 2)", () => {
    expect(suggestDomain("outlook")).toBeNull();
    expect(suggestDomain("hotmail")).toBeNull();
    expect(suggestDomain("verein")).toBeNull();
  });
});

describe("rule 4 — known provider, wrong ending (verified sets only)", () => {
  it.each([
    ["gmail.de", "gmail.com"],
    ["gmail.con", "gmail.com"],
    ["gmail.cm", "gmail.com"],
    ["gmail.co", "gmail.com"],
    ["web.ed", "web.de"],
    ["gmx.dq", "gmx.de"],
    ["gmx.dr", "gmx.de"],
    ["t-online.com", "t-online.de"],
  ])("%s → %s", (typed, expected) => {
    expect(suggestDomain(typed)).toEqual({
      domain: expected,
      reason: "wrongTld",
      confident: true,
    });
  });

  it("an ending cut short is the full ending; stacked endings fall back to the provider", () => {
    expect(suggestDomain("gmx.ne")).toMatchObject({ domain: "gmx.net", reason: "wrongTld" });
    expect(suggestDomain("gmail.co")).toMatchObject({ domain: "gmail.com" });
    expect(suggestDomain("web.de.de")).toMatchObject({ domain: "web.de", confident: true });
    expect(suggestDomain("gmail.com.de")).toMatchObject({ domain: "gmail.com" });
    expect(suggestDomain("gmx.de.com")).toMatchObject({ domain: "gmx.de" });
    expect(suggestDomain("gmail.co.uk")).toBeNull();
    expect(suggestDomain("web.dresden.de")).toBeNull();
  });

  it("gmx.dt ties between de and at → nothing", () => {
    expect(suggestDomain("gmx.dt")).toBeNull();
  });

  it("an ending the provider really hands out is never touched", () => {
    for (const d of [
      "gmx.com",
      "gmx.org",
      "gmx.co.uk",
      "posteo.org",
      "posteo.com.br",
      "gmx.tm",
    ]) {
      expect(suggestDomain(d), d).toBeNull();
    }
  });

  it("unverified provider sets never fire rule 4", () => {
    const unverified = PROVIDER_ENDINGS.filter((p) => !p.verified);
    expect(unverified.length).toBeGreaterThan(0);
    for (const p of unverified) {
      for (const tld of ["fr", "it", "es", "nl", "co.uk", "ch"]) {
        const d = `${p.base}.${tld}`;
        const s = suggestDomain(d);
        expect(
          s?.reason === "wrongTld" || s?.reason === "typo" ? s : null,
          d,
        ).toBeNull();
      }
    }
  });
});

describe("rule 6 — unknown provider, broken ending", () => {
  it.each([
    ["verein.con", "verein.com"],
    ["verein.dee", "verein.de"],
    ["mein-verein.nte", "mein-verein.net"],
  ])("%s → %s, not confident", (typed, expected) => {
    expect(suggestDomain(typed)).toEqual({
      domain: expected,
      reason: "tldFix",
      confident: false,
    });
  });

  it("a real ending on an unknown provider is never touched (.co, .cm, .berlin)", () => {
    expect(suggestDomain("firma.co")).toBeNull();
    expect(suggestDomain("firma.cm")).toBeNull();
    expect(suggestDomain("verein.berlin")).toBeNull();
    expect(suggestDomain("verein.bayern")).toBeNull();
  });

  it("an ending one slip away from two common ones abstains", () => {
    // "dt": de (1) and at (1) tie.
    expect(suggestDomain("verein.dt")).toBeNull();
  });
});

describe("rule 1 — no false alarms", () => {
  it("never suggests for a listed provider", () => {
    for (const p of PROVIDERS)
      expect(suggestDomain(p.domain), p.domain).toBeNull();
  });

  it("never suggests for another real mail domain (REAL_MAIL_DOMAINS)", () => {
    for (const d of REAL_MAIL_DOMAINS) expect(suggestDomain(d), d).toBeNull();
  });

  it("leaves real domains near the list alone", () => {
    const real = [
      "mac.com",
      "msn.com",
      "ymail.com",
      "email.com",
      "online.de",
      "mail.ru",
      "yandex.ru",
      "gmx.us",
      "hotmail.fr",
      "outlook.fr",
      "live.nl",
      "yahoo.co.uk",
      "bluewin.ch",
      "aon.at",
      "a1.net",
      "vodafone.de",
      "kabelmail.de",
      "fastmail.com",
      "hey.com",
      "uni-muenchen.de",
      "lmu.de",
      "tum.de",
      "verein-muenchen.de",
      "example.org",
      "posteo.net",
      "mailbox.org",
      "proton.me",
      "pm.me",
      "zoho.com",
      "icloud.com",
      "me.com",
      "web.com",
      "mail.com",
      "gmx.at",
      "gmx.ch",
      "gmx.eu",
      "hey.com",
      "cox.net",
      "sap.com",
      "gmx.li",
      "qq.com",
      "orange.fr",
      "free.fr",
      "wp.pl",
      "libero.it",
      "seznam.cz",
      "mailo.com",
      "gmc.com",
    ];
    for (const d of real) expect(suggestDomain(d), d).toBeNull();
  });
});

describe("no false alarms on real German, Austrian and Swiss mailboxes", () => {
  // A sweep over published ISP mail domains (all in REAL_MAIL_DOMAINS or the
  // provider list), plus same-name domains under other endings that are on no
  // list at all, so the rules themselves abstain, not just the allowlist.
  const isp = [
    "o2online.de", "magenta.at", "vodafonemail.de", "vodafone.de",
    "kabelmail.de", "kabelbw.de", "unitybox.de", "mnet-online.de",
    "netcologne.de", "ewetel.net", "htp-tel.de", "osnanet.de",
    "versanet.de", "online.de", "onlinehome.de", "1und1.de", "alice.de",
    "nexgo.de", "aon.at", "a1.net", "chello.at", "liwest.at", "kabsi.at",
    "utanet.at", "inode.at", "tele2.at", "bluewin.ch", "sunrise.ch",
    "hispeed.ch", "t-online.de", "freenet.de", "arcor.de", "magenta.de",
    "gmx.at", "gmx.ch", "web.de", "posteo.at", "outlook.at", "yahoo.at",
  ];

  it("never suggests for any of them", () => {
    for (const d of isp) expect(suggestDomain(d), d).toBeNull();
  });

  it("the rules abstain without the list too (same-name, other-ending mailboxes)", () => {
    const unlisted = [
      "web.ch",
      "magenta.ch",
      "freenet.ch",
      "arcor.net",
      "web.dresden.de",
      "gmail.co.uk",
      "t-online.dresden.de",
    ];
    for (const d of unlisted) expect(suggestDomain(d), d).toBeNull();
  });

  it("an exclusive provider still has its far ending repaired, a slip still counts everywhere", () => {
    expect(fix("gmail.de")).toBe("gmail.com");
    expect(fix("t-online.com")).toBe("t-online.de");
    expect(fix("web.dw")).toBe("web.de");
    expect(fix("magenta.dr")).toBe("magenta.de");
  });
});

describe("product domains", () => {
  const domains = [{ domain: "example.org", tlds: ["org"] }];

  it("are known: never a typo themselves", () => {
    expect(suggestDomain("example.org", { domains })).toBeNull();
    expect(isKnownMailDomain("example.org", domains)).toBe(true);
  });

  it("catch their own typos and their wrong endings", () => {
    expect(suggestDomain("exmaple.org", { domains })?.domain).toBe(
      "example.org",
    );
    expect(suggestDomain("example.com", { domains })).toEqual({
      domain: "example.org",
      reason: "wrongTld",
      confident: true,
    });
  });

  it("outrank every provider in the ghost", () => {
    expect(completeDomain("w")).toBe("web.de");
    expect(
      completeDomain("w", { domains: [{ domain: "wiesenverein.de" }] }),
    ).toBe("wiesenverein.de");
  });
});

describe("rule 7 — transliteration of the local part only", () => {
  it.each([
    ["jürgen", "juergen"],
    ["strauß", "strauss"],
    ["Jürgen.Müller", "Juergen.Mueller"],
    ["Ärger", "Aerger"],
    ["rené", "rene"],
  ])("%s → %s", (local, expected) => {
    expect(transliterateLocal(local)).toBe(expected);
  });

  it("offers nothing for ASCII or for scripts without an ASCII spelling", () => {
    expect(transliterateLocal("max")).toBeNull();
    expect(transliterateLocal("иван")).toBeNull();
  });
});

describe("ghost ranking (real weights)", () => {
  it.each([
    ["g", null],
    ["gm", null],
    ["gma", "gmail.com"],
    ["gmx", "gmx.de"],
    ["t", "t-online.de"],
    ["w", "web.de"],
    ["o", "outlook."],
    ["h", "hotmail."],
  ])("@%s → %s", (typed, expected) => {
    expect(completeDomain(typed)).toBe(expected);
  });

  it("never draws a one-letter or lone-dot ghost", () => {
    expect(completeDomain("gmail.co")).toBeNull(); // "m"
    expect(completeDomain("outlook")).toBeNull(); // "."
    expect(completeDomain("gmail.co", { minTail: 1 })).toBe("gmail.com");
  });

  it("nothing for an exact or unknown domain", () => {
    expect(completeDomain("web.de")).toBeNull();
    expect(completeDomain("verein")).toBeNull();
    expect(completeDomain("")).toBeNull();
  });
});

describe("emailCompletion — the ghost for the whole value", () => {
  it("completes the provider after the @ and keeps the typed casing", () => {
    expect(emailCompletion("Max@gma")).toEqual({
      tail: "il.com",
      full: "Max@gmail.com",
      source: "provider",
    });
    expect(emailCompletion("max@GMA")).toEqual({
      tail: "il.com",
      full: "max@GMAil.com",
      source: "provider",
    });
  });

  it("nothing before the @, after a bare @, or with two @", () => {
    expect(emailCompletion("max")).toBeNull();
    expect(emailCompletion("max@")).toBeNull();
    expect(emailCompletion("a@b@gma")).toBeNull();
    expect(emailCompletion("max m@gma")).toBeNull();
  });

  it("the person's own remembered address ranks above every provider", () => {
    const remembered = ["max.muster@web.de"];
    expect(emailCompletion("", { remembered })).toEqual({
      tail: "max.muster@web.de",
      full: "max.muster@web.de",
      source: "remembered",
    });
    expect(emailCompletion("max", { remembered })?.full).toBe(
      "max.muster@web.de",
    );
    expect(emailCompletion("max.muster@w", { remembered })?.source).toBe(
      "remembered",
    );
    // Not a prefix of the remembered one: back to providers.
    expect(emailCompletion("anna@gma", { remembered })?.source).toBe(
      "provider",
    );
    expect(emailCompletion("max.muster@web.de", { remembered })).toBeNull();
  });
});

describe("starter chips after a bare @ (touch)", () => {
  it("gmail.com · web.de · gmx.de as whole addresses", () => {
    expect(starterAddresses("max@")).toEqual([
      "max@gmail.com",
      "max@web.de",
      "max@gmx.de",
    ]);
  });

  it("product domains first, three in all", () => {
    expect(starterAddresses("max@", [{ domain: "example.org" }])).toEqual([
      "max@example.org",
      "max@gmail.com",
      "max@web.de",
    ]);
  });

  it("only right after a bare @", () => {
    expect(starterAddresses("max")).toEqual([]);
    expect(starterAddresses("@")).toEqual([]);
    expect(starterAddresses("max@g")).toEqual([]);
  });
});

describe("marking the changed characters", () => {
  it("marks only the swap: max@g[ai]l.com", () => {
    expect(diffParts("max@gmial.com", "max@gmail.com")).toEqual([
      { text: "max@gm", changed: false },
      { text: "ai", changed: true },
      { text: "l.com", changed: false },
    ]);
  });

  it("marks the swap and the neighbouring key for gmial.con", () => {
    expect(diffParts("max@gmial.con", "max@gmail.com")).toEqual([
      { text: "max@gm", changed: false },
      { text: "ai", changed: true },
      { text: "l.co", changed: false },
      { text: "m", changed: true },
    ]);
  });

  it("an inserted character is marked; a removed one is a zero-width part", () => {
    expect(diffParts("max@tonline.de", "max@t-online.de")).toEqual([
      { text: "max@t", changed: false },
      { text: "-", changed: true },
      { text: "online.de", changed: false },
    ]);
    const removed = diffParts("max@yahooo.de", "max@yahoo.de");
    expect(removed.map((p) => p.text).join("")).toBe("max@yahoo.de");
    expect(removed.some((p) => p.removed === "o" && p.text === "")).toBe(true);
  });

  it("marks a doubled letter's removal after its run", () => {
    expect(diffParts("max@gmx.dee", "max@gmx.de")).toEqual([
      { text: "max@gmx.de", changed: false },
      { text: "", changed: true, removed: "e" },
    ]);
    expect(diffParts("julia@gmaill.com", "julia@gmail.com")).toEqual([
      { text: "julia@gmail", changed: false },
      { text: "", changed: true, removed: "l" },
      { text: ".com", changed: false },
    ]);
  });

  it("replacementRange touches only the differing middle", () => {
    expect(replacementRange("max@gmial.com", "max@gmail.com")).toEqual({
      start: 6,
      end: 8,
      text: "ai",
    });
    expect(replacementRange("max@gma", "max@gmail.com")).toEqual({
      start: 7,
      end: 7,
      text: "il.com",
    });
    expect(replacementRange("jürgen@web.de", "juergen@web.de")).toEqual({
      start: 1,
      end: 2,
      text: "ue",
    });
  });
});

describe("IANA list", () => {
  it("knows real endings, IDN endings in xn-- form, and not the typos", () => {
    for (const t of [
      "de",
      "com",
      "co",
      "cm",
      "ne",
      "berlin",
      "bayern",
      "xn--p1ai",
      "DE",
    ])
      expect(isIanaTld(t), t).toBe(true);
    for (const t of ["con", "dee", "ed", "cmo", "d", ""])
      expect(isIanaTld(t), t).toBe(false);
  });
});

describe("fitParts — a long address keeps its question visible", () => {
  const typed = "julia.berger-schmidt@gmial.com";
  const fixed = "julia.berger-schmidt@gmail.com";
  const text = (ps: { text: string }[]) => ps.map((p) => p.text).join("");

  it("fits: untouched", () => {
    const parts = diffParts(typed, fixed);
    expect(fitParts(parts, 40, fixed.indexOf("@"))).toEqual(parts);
  });

  it("too long: one middle ellipsis in the local part, the changed domain characters stay", () => {
    const parts = fitParts(diffParts(typed, fixed), 24, fixed.indexOf("@"));
    expect(text(parts)).toHaveLength(24);
    expect(text(parts)).toMatch(/^jul.*….*@gmail\.com$/);
    expect(parts.filter((p) => p.changed).map((p) => p.text)).toEqual(["ai"]);
  });

  it("narrowest rows: best effort down to three characters and the ellipsis before the @", () => {
    const parts = fitParts(
      diffParts("julia.berger-mustermann@gmial.con", "julia.berger-mustermann@gmail.com"),
      15,
      "julia.berger-mustermann".length,
    );
    expect(text(parts)).toBe("jul…n@gmail.com");
    expect(text(parts)).toHaveLength(15);
    expect(parts.filter((p) => p.changed).map((p) => p.text).join("")).toContain("ai");
  });

  it("an umlaut name with little unchanged text gives up several runs, never a change or the domain", () => {
    const from = "jürgen.müller-lüdenscheidt@web.de";
    const to = "juergen.mueller-luedenscheidt@web.de";
    const parts = diffParts(from, to);
    const fit = fitParts(parts, 26, to.indexOf("@"));
    expect(text(fit).length).toBeLessThanOrEqual(26);
    expect(fit.filter((p) => p.changed)).toEqual(parts.filter((p) => p.changed));
    expect(text(fit).endsWith("@web.de")).toBe(true);
  });

  it("never shortens a changed local part (transliteration) or the domain", () => {
    const parts = diffParts("jürgen-müllerschön@web.de", "juergen-muellerschoen@web.de");
    const fit = fitParts(parts, 10, 21);
    expect(fit.filter((p) => p.changed)).toEqual(parts.filter((p) => p.changed));
    expect(text(fit).endsWith("@web.de")).toBe(true);
  });
});

describe("fitSingleEllipsis: the blocking chip elides ONCE", () => {
  const text = (p: { text: string }[]) => p.map((x) => x.text).join("");
  const addr = "juergen.mueller-luedenscheidt@web.de";
  const parts = diffParts("jürgen.müller-lüdenscheidt@web.de", addr);
  const at = addr.indexOf("@");

  it("returns the parts unchanged when they fit", () => {
    expect(fitSingleEllipsis(parts, addr.length, at)).toEqual(parts);
  });

  it("fits the budget, keeps the domain and the first characters", () => {
    for (const max of [30, 26, 22, 18, 16]) {
      const out = text(fitSingleEllipsis(parts, max, at));
      expect(out.length).toBeLessThanOrEqual(max);
      expect(out.endsWith("@web.de")).toBe(true);
      expect(out.startsWith("jue")).toBe(true);
    }
  });

  it("keeps every changed letter while the row has room for them, with a second „…“ if it must", () => {
    const changed = (ps: { text: string; changed: boolean }[]) =>
      ps.filter((x) => x.changed).map((x) => x.text).join("");
    for (const max of [30, 26]) expect(changed(fitSingleEllipsis(parts, max, at))).toBe("ueueue");
  });

  it("drops the domain's leftmost labels before it hides a changed letter", () => {
    const long = "maximiliane.mueller-luedenscheidt@verein-fuer-bayerische-volkstanzkultur.example.org";
    const p = diffParts("maximiliane.müller-lüdenscheidt@verein-fuer-bayerische-volkstanzkultur.example.org", long);
    const out = fitSingleEllipsis(p, 45, long.indexOf("@"));
    expect(text(out)).toBe("maximiliane.mue…er-luedenscheidt@…example.org");
    expect(out.filter((x) => x.changed).map((x) => x.text)).toEqual(["ue", "ue"]);
  });

  it("never goes below the first 3 characters plus the domain", () => {
    const out = text(fitSingleEllipsis(parts, 4, at));
    expect(out.startsWith("jue…")).toBe(true);
    expect(out.endsWith("@web.de")).toBe(true);
  });
});

describe("fitSingleEllipsis: long domains elide their leftmost labels", () => {
  const text = (p: { text: string }[]) => p.map((x) => x.text).join("");
  const addr = "juergen.mueller@student.uni-tuebingen.de";
  const parts = diffParts("jürgen.müller@student.uni-tuebingen.de", addr);
  const at = addr.indexOf("@");

  it("elides the local part first and leaves the domain whole while that keeps the changes", () => {
    const out = text(fitSingleEllipsis(parts, 38, at));
    expect(out.endsWith("@student.uni-tuebingen.de")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(38);
  });

  it("then drops the domain's leftmost labels behind one leading ellipsis, the changes kept", () => {
    const out = text(fitSingleEllipsis(parts, 28, at));
    expect(out).toBe("jue…ueller@…uni-tuebingen.de");
    expect(out.length).toBeLessThanOrEqual(28);
  });

  it("cuts only as many labels as needed", () => {
    const a = "jue.x@a.b.c.d.example.de";
    const out = text(fitSingleEllipsis(diffParts(a, a), 18, 5));
    expect(out.endsWith("example.de")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(18);
  });

  it("always keeps the last two labels, even when they alone do not fit", () => {
    const out = text(fitSingleEllipsis(parts, 5, at));
    expect(out).toBe("jue…r@…uni-tuebingen.de");
  });

  it("never puts the ellipsis beside a literal dot when a cut between letters fits", () => {
    const ps = diffParts("maximilian.huber@gmial.com", "maximilian.huber@gmail.com");
    for (const max of [18, 20, 22, 24]) {
      for (const fit of [fitSingleEllipsis, fitParts]) {
        const out = text(fit(ps, max, 16));
        expect(out, `${fit.name} ${max}`).not.toMatch(/\.…|…\./);
      }
    }
  });

  it("leaves a two-label domain alone", () => {
    const short = diffParts("jürgen.müller@web.de", "juergen.mueller@web.de");
    expect(text(fitSingleEllipsis(short, 5, 15))).toBe("jue…r@web.de");
  });

  it("blockingChipFloor matches the narrowest form", () => {
    expect(blockingChipFloor(addr)).toBe("jue…r@…uni-tuebingen.de".length);
    expect(blockingChipFloor("jue.x@web.de")).toBe("jue…r@web.de".length);
  });
});

describe("fitSingleEllipsis: last resort when the last two labels exceed the row", () => {
  const text = (p: { text: string }[]) => p.map((x) => x.text).join("");
  const addr = "bjoern.schaefer@stud.hochschule-weihenstephan-triesdorf.de";
  const parts = diffParts("björn.schäfer@stud.hochschule-weihenstephan-triesdorf.de", addr);

  it("ends the domain in one deliberate ellipsis that fits the budget", () => {
    const out = text(truncateDomainEnd(fitSingleEllipsis(parts, 36, addr.indexOf("@")), 36));
    expect(out.length).toBeLessThanOrEqual(36);
    expect(out.endsWith("…")).toBe(true);
    expect(out).toContain("@…hochschule");
  });
});
