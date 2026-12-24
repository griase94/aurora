/**
 * IbanField in happy-dom (middle row): attributes, what the
 * line says and what is announced (and how often), adoption, the bank
 * lookup, the charge and the posted value. Caret and composition are pinned
 * in iban.test.ts through the engine and in the real-browser check.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, afterAll } from "vitest";
import { loadIbanRegistry } from "./iban.js";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => {
    spoken.push(message);
  },
}));

import Harness from "./IbanField.test.svelte";
import type { ResolveBank } from "./bank-lookup.js";
import { IBAN_DOUBT_CHARGE, SEPA_COUNTRIES, normalizeIban } from "./iban.js";
import { DEMO_IBANS, demoResolveBank } from "./demo-banks.js";
import type { VerifyPayee } from "./IbanField.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { chargeSourceOf } from "../button/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

// Svelte's crossfade in the line runs on Web Animations. happy-dom 21 ships
// real ones that take their full duration; the tests want each fade to end
// on the next task, so every file installs the same instant stand-in.
if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value() {
      const a = {
        onfinish: null as null | (() => void),
        currentTime: 0,
        finished: Promise.resolve(),
        cancel() {},
        finish() {},
        play() {},
        pause() {},
      };
      setTimeout(() => a.onfinish?.(), 0);
      return a;
    },
  });
}

const DE = "DE89370400440532013000";
const field = () => screen.getByRole("textbox") as HTMLInputElement;
const line = (c: HTMLElement) =>
  c.querySelector("[data-smart-line]") as HTMLElement;
const out = (id: string) => screen.getByTestId(id).textContent;

function typeChars(text: string) {
  const input = field();
  input.focus();
  for (const c of text) {
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: c,
        cancelable: true,
      }),
    );
    flushSync();
  }
}

function backspace() {
  field().dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      cancelable: true,
    }),
  );
  flushSync();
}

function paste(text: string) {
  const input = field();
  input.focus();
  input.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "insertFromPaste",
      data: text,
      cancelable: true,
    }),
  );
  flushSync();
}

const settle = async () => {
  await tick();
  if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
  else await new Promise((r) => setTimeout(r, 0));
  flushSync();
};

/** Runs a test body on fake setTimeout/clearTimeout; `wait(ms)` moves the clock. */
async function onFakeClock(body: (wait: (ms: number) => Promise<void>) => Promise<void>) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await body(async (ms) => {
      await vi.advanceTimersByTimeAsync(ms);
      flushSync();
    });
  } finally {
    vi.useRealTimers();
  }
}

const banks: Record<string, string> = {
  "37040044": "Commerzbank",
  "70150000": "Stadtsparkasse München",
};
const resolveBank: ResolveBank = async (cc, code) =>
  cc !== "DE"
    ? "unsupported"
    : banks[code]
      ? { name: banks[code]! }
      : "unknown";

beforeEach(() => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  spoken.length = 0;
  document.body.innerHTML = "";
});


// The registry is a lazy chunk; loaded first, every field mounts with it.
beforeAll(() => loadIbanRegistry());

describe("IbanField", () => {
  it("wires the input: name, attributes, the group's hint", () => {
    const { container } = render(Harness);
    const input = field();
    expect(input.name).toBe("iban");
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("autocapitalize")).toBe("characters");
    // The number pad is the default: the number pad while a DE body is all digits.
    expect(input.getAttribute("inputmode")).toBe("numeric");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBe("iban-hint");
    expect(line(container).textContent).toContain(
      "Für die Erstattung deiner Auslage.",
    );
  });

  it("idle: the structural ghost is the dotted places after the assumed DE, the value is empty", async () => {
    const { container } = render(Harness);
    expect(field().value).toBe("");
    await tick();
    flushSync();
    expect(
      container
        .querySelector<HTMLElement>(".smart-shell")
        ?.style.getPropertyValue("--iban-lead"),
    ).toBe('"DE"');
    expect(
      container.querySelector("[data-slot=smart-ghost]")?.textContent,
    ).toBe("·· ···· ···· ···· ···· ··");
  });

  it("a first digit adopts DE: said once in the line, progress counts only the digit", () => {
    const { container } = render(Harness);
    typeChars("8");
    expect(field().value).toBe("DE8");
    expect(line(container).textContent).toContain(
      "DE ergänzt – IBAN mit 22 Stellen.",
    );
    // One utterance for adoption and country, not two.
    expect(spoken.filter((t) => t.includes("22 Stellen"))).toEqual([
      "DE ergänzt – IBAN mit 22 Stellen.",
    ]);
    expect(Number(out("progress"))).toBeCloseTo(1 / 20);
    expect(
      container.querySelector("[data-slot=smart-ghost]")?.textContent,
    ).toBe("· ···· ···· ···· ···· ··");
  });

  it("deleting the only typed digit goes back to rest: nothing posted, the ghost is back", () => {
    const { container } = render(Harness);
    typeChars("8");
    backspace();
    expect(field().value).toBe("");
    expect(out("value")).toBe("");
    expect(
      container.querySelector("[data-slot=smart-ghost]")?.textContent,
    ).toBe("·· ···· ···· ···· ···· ··");
  });

  it("the countdown is in the line while typing and never announced per keystroke", () => {
    const { container } = render(Harness);
    typeChars("DE893704");
    expect(line(container).textContent).toContain(
      "Deutschland: noch 14 Stellen.",
    );
    // Only the country, once.
    expect(spoken.filter((t) => t.startsWith("Deutschland"))).toEqual([
      "Deutschland: IBAN mit 22 Stellen.",
    ]);
    expect(spoken.some((t) => t.includes("noch"))).toBe(false);
  });

  it("the bank recognises itself: the name in the line, announced once", () =>
    onFakeClock(async (wait) => {
      const { container } = render(Harness, { props: { resolveBank } });
      typeChars("8937040044");
      await wait(10);
      expect(line(container).textContent).toContain(
        "Commerzbank – noch 10 Stellen.",
      );
      typeChars("05");
      await wait(10);
      // Inside the 2 s announce window after the country, the bank waits its turn.
      await wait(2100);
      expect(spoken.filter((t) => t === "Commerzbank erkannt.")).toHaveLength(1);
    }));

  it("valid: check, the bank as the confirmation, the bound value is the raw IBAN", async () => {
    const { container } = render(Harness, { props: { resolveBank } });
    typeChars(DE.slice(2));
    await settle();
    expect(out("verdict")).toBe("valid");
    expect(out("value")).toBe(DE);
    expect(out("bank")).toBe("Commerzbank");
    expect(out("charge")).toBe("1");
    expect(field().value).toBe("DE89 3704 0044 0532 0130 00");
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("check");
    expect(line(container).textContent).toContain("Commerzbank");
  });

  it("complete but wrong: charge 0 (drain), no glyph while typing, the sentence and the alert only after leaving", async () => {
    const { container } = render(Harness);
    typeChars("89370400440532013001");
    expect(out("verdict")).toBe("invalid");
    expect(out("charge")).toBe("0");
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("none");
    expect(line(container).textContent).not.toContain("vertauscht");
    screen.getByTestId("elsewhere").focus();
    await settle();
    // Never the „?" of a question: once left, the wrong value is invalid, and
    // an invalid field draws the alert inside it.
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("alert");
    expect(line(container).textContent).toContain(
      "Stimmt so nicht",
    );
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("one past the end with a failing checksum says a character is doubled", () => {
    const { container } = render(Harness);
    typeChars("893704004405320130010");
    expect(line(container).textContent).toContain("Eine zu viel");
    expect(out("value")).toBe("DE89370400440532013001");
  });

  it("refusal by position: a letter in the German body pops and names the rule", () => {
    const { container } = render(Harness);
    typeChars("8937a");
    expect(out("value")).toBe("DE8937");
    expect(line(container).textContent).toContain(
      "Bei DE-IBANs kommen hier nur Ziffern.",
    );
    expect(container.querySelector("[data-slot=smart-pop]")?.textContent).toBe(
      "a",
    );
  });

  it("a messy paste lands as the IBAN", () => {
    render(Harness);
    paste("IBAN: de89-3704-0044-0532-0130-00");
    expect(out("value")).toBe(DE);
    expect(out("verdict")).toBe("valid");
  });

  it("a country outside the policy is said at once, and blocks", () => {
    const { container } = render(Harness, {
      props: { countries: SEPA_COUNTRIES },
    });
    typeChars("TR");
    expect(out("verdict")).toBe("invalid");
    expect(line(container).textContent).toContain(
      "TR-IBANs gehen hier leider nicht.",
    );
  });

  it("prefill: DE stands in the field, counts as empty, retyping restarts it", () => {
    render(Harness, { props: { countryMode: "prefill" } });
    expect(field().value).toBe("DE");
    expect(out("verdict")).toBe("empty");
    expect(Number(out("progress"))).toBe(0);
    typeChars("DE89");
    expect(out("value")).toBe("DE89");
  });

  it("numeric keypad: numeric while the BBAN is all digits, the ABC key switches", () => {
    const { container } = render(Harness);
    expect(field().getAttribute("inputmode")).toBe("numeric");
    // the key is the keyboard's, so it shows only in the focused field
    expect(container.querySelector("[data-slot=iban-keyboard]")).toBe(null);
    field().focus();
    flushSync();
    const key = container.querySelector(
      "[data-slot=iban-keyboard]",
    ) as HTMLButtonElement;
    expect(key.getAttribute("aria-label")).toBe("ABC – Buchstaben-Tastatur");
    key.click();
    flushSync();
    expect(field().getAttribute("inputmode")).toBe("text");
  });

  it("a stale bank answer is dropped when the code changes", async () => {
    const signals: AbortSignal[] = [];
    const slow: ResolveBank = (_cc, _code, signal) => {
      signals.push(signal);
      return new Promise(() => {});
    };
    render(Harness, { props: { resolveBank: slow } });
    typeChars("8937040044");
    backspace();
    expect(signals).toHaveLength(1);
    expect(signals[0]!.aborted).toBe(true);
  });

  it("text keyboard: numericKeypad=false keeps inputmode text and draws no key", () => {
    const { container } = render(Harness, { props: { numericKeypad: false } });
    expect(field().getAttribute("inputmode")).toBe("text");
    expect(container.querySelector("[data-slot=iban-keyboard]")).toBe(null);
  });

  it("the keyboard follows the structure: after ABC and a digits-only country, back to the number pad", () => {
    const { container } = render(Harness);
    const key = () =>
      container.querySelector("[data-slot=iban-keyboard]") as HTMLButtonElement;
    field().focus();
    flushSync();
    key().click();
    flushSync();
    expect(field().getAttribute("inputmode")).toBe("text");
    expect(key().getAttribute("aria-label")).toBe("123 – Ziffernblock");
    typeChars("A");
    expect(field().getAttribute("inputmode")).toBe("text");
    typeChars("T");
    expect(field().getAttribute("inputmode")).toBe("numeric");
    expect(key().getAttribute("aria-label")).toBe("ABC – Buchstaben-Tastatur");
  });

  it("a country whose account part has letters opens the text keyboard and drops the key", () => {
    const { container } = render(Harness);
    paste("GB29");
    expect(field().getAttribute("inputmode")).toBe("text");
    expect(container.querySelector("[data-slot=iban-keyboard]")).toBe(null);
  });

  it("the country outside the policy shows at once, invalid, so red, and aria-invalid says so while it shows", () => {
    const { container } = render(Harness, {
      props: { countries: SEPA_COUNTRIES },
    });
    typeChars("TR");
    const shell = container.querySelector("[data-slot=smart-shell]")!;
    expect(shell.getAttribute("data-tone")).toBe("critical");
    // A blocking problem on screen is invalid for AT too.
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(spoken).toContain(
      "TR-IBANs gehen hier leider nicht.",
    );
  });

  it("unknown bank code with a failing checksum: the line names the code and groups 2-3 are underlined", async () => {
    const { container } = render(Harness, {
      props: { resolveBank: demoResolveBank(0) },
    });
    paste(DEMO_IBANS.swappedBankCode);
    await settle();
    await new Promise((r) => setTimeout(r, 5));
    flushSync();
    expect(out("verdict")).toBe("invalid");
    // Not before the problem shows.
    expect(container.querySelector("[data-slot=smart-mark]")).toBe(null);
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(line(container).textContent).toContain(
      "BLZ unbekannt",
    );
    const mark = container.querySelector("[data-slot=smart-mark]");
    expect(mark?.textContent).toBe("3740 0044");
    expect(mark?.getAttribute("data-tone")).toBe("warn");
  });

  it("a known bank code with a failing checksum gets the sentence but no underline", async () => {
    const { container } = render(Harness, {
      props: { resolveBank: demoResolveBank(0) },
    });
    paste(DEMO_IBANS.wrongDigit);
    await settle();
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(line(container).textContent).toContain("Stimmt so nicht");
    expect(container.querySelector("[data-slot=smart-mark]")).toBe(null);
  });

  it("`seededCheck` off: a stored IBAN the form puts back after an edit is not confirmed", async () => {
    const { container } = render(Harness, {
      props: { resolveBank, initial: DEMO_IBANS.sparkasse, seededCheck: false },
    });
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    const confirms = () => line(container).textContent?.includes("Commerzbank");
    await settle();
    await settle();
    field().focus();
    field().select();
    paste(DEMO_IBANS.commerzbank);
    await settle();
    await settle();
    expect(status()).toBe("check");
    expect(confirms()).toBe(true);
    screen.getByTestId("elsewhere").focus();
    screen.getByTestId("restore").click();
    await settle();
    await settle();
    expect(out("value")).toBe(DEMO_IBANS.sparkasse);
    expect(status()).toBe("none");
    // The hint is back: the field says neither „Passt." nor a bank of its own accord.
    expect(line(container).textContent).toContain("Für die Erstattung deiner Auslage.");
  });

  it("`seededCheck` off: a stored IBAN at an unknown bank is not asked about until it is edited", async () => {
    const { container } = render(Harness, {
      props: { resolveBank, initial: DEMO_IBANS.unknownBank, seededCheck: false },
    });
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    await settle();
    await settle();
    expect(out("verdict")).toBe("unusual");
    // The hint keeps its row; only the bank's sentence waits.
    expect(line(container).textContent).toContain("Für die Erstattung deiner Auslage.");
    expect(line(container).textContent).not.toContain("Bank noch unbekannt");
    expect(status()).toBe("none");
    expect(chargeSourceOf("iban")?.value).toBe(1);
    // Nor an old countdown while the person passes through.
    field().focus();
    await settle();
    expect(line(container).textContent).not.toContain("Bank noch unbekannt");
    expect(spoken).toEqual([]);
    field().select();
    paste(DE);
    await settle();
    field().select();
    paste(DEMO_IBANS.unknownBank);
    await settle();
    expect(out("value")).toBe(DEMO_IBANS.unknownBank);
    screen.getByTestId("elsewhere").focus();
    await settle();
    await settle();
    expect(status()).toBe("q");
    expect(line(container).textContent).toContain("Bank noch unbekannt");
  });

  it("unusual: the checksum passes but the bank is unknown, never blocks", async () => {
    render(Harness, { props: { resolveBank: demoResolveBank(0) } });
    paste(DEMO_IBANS.unknownBank);
    await settle();
    await new Promise((r) => setTimeout(r, 5));
    flushSync();
    expect(out("verdict")).toBe("unusual");
    expect(out("charge")).toBe(String(IBAN_DOUBT_CHARGE));
    expect(out("value")).toBe(DEMO_IBANS.unknownBank);
  });

  it("extra char under leave-only timing: the checksum sentence follows the refusal line by itself", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { container } = render(Harness, {
        props: { timing: { problemAtRest: false } },
      });
      typeChars("893704004405320130010");
      expect(line(container).textContent).toContain("Eine zu viel");
      vi.advanceTimersByTime(3100);
      flushSync();
      expect(line(container).textContent).toContain(
        "Stimmt so nicht",
      );
      expect(field().getAttribute("aria-invalid")).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("prefill: pasting a full IBAN over the prefilled DE replaces it, never DEDE", () => {
    render(Harness, { props: { countryMode: "prefill" } });
    paste("DE89 3704 0044 0532 0130 00");
    expect(out("value")).toBe("DE89370400440532013000");
  });

  it("Verification of Payee (reserved): asked once when valid with a name; a doubt is a question, never a success", () =>
    onFakeClock(async (wait) => {
    const calls: string[] = [];
    const verifyPayee: VerifyPayee = async (iban, name) => {
      calls.push(`${iban}|${name}`);
      return { result: "close", suggestedName: "Marlene Haberl" };
    };
    const { container } = render(Harness, {
      props: { verifyPayee, holderName: "Marlene Haber" },
    });
    paste(DEMO_IBANS.commerzbank);
    await settle();
    expect(calls).toEqual([`${DEMO_IBANS.commerzbank}|Marlene Haber`]);
    // Never blocks: the value stays valid and posted; only its tone changes,
    // and the action fills without its completion moment.
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe(String(IBAN_DOUBT_CHARGE));
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(line(container).textContent).toContain(
      "Laut Bank: „Marlene Haberl“ – meintest du das?",
    );
    expect(line(container).getAttribute("data-tone")).toBe("nudge");
    // The quiet ? instead of the green check.
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("q");
    // Spoken too, once the announce window after „Passt." has passed.
    await wait(2100);
    expect(spoken).toContain(
      "Laut Bank: „Marlene Haberl“ – meintest du das?",
    );
  }));

  it("Verification of Payee: a match confirms the valid IBAN", async () => {
    const verifyPayee: VerifyPayee = async () => ({ result: "match" });
    const { container } = render(Harness, {
      props: { verifyPayee, holderName: "Marlene Haberl" },
    });
    paste(DEMO_IBANS.commerzbank);
    await settle();
    expect(out("verdict")).toBe("valid");
    expect(line(container).textContent).toContain(
      "Name und Konto passen zusammen.",
    );
    expect(line(container).getAttribute("data-tone")).toBe("success");
  });

  // happy-dom fires no `formdata` event, so `new FormData(form)` here reads
  // the display text; the exact payload (the raw IBAN) is proven in real
  // Chromium and WebKit by a browser spec.
  it("submits when valid and when unusual; the guard keeps a wrong one back", async () => {
    const form = () => field().form!;
    render(Harness, { props: { resolveBank: demoResolveBank(0) } });
    paste(DEMO_IBANS.sparkasse);
    await settle();
    form().requestSubmit();
    await settle();
    expect(normalizeIban(out("posted") ?? "")).toBe(DEMO_IBANS.sparkasse);
    cleanup();

    render(Harness, { props: { resolveBank: demoResolveBank(0) } });
    paste(DEMO_IBANS.unknownBank);
    await settle();
    await new Promise((r) => setTimeout(r, 5));
    flushSync();
    expect(out("verdict")).toBe("unusual");
    form().requestSubmit();
    await settle();
    expect(normalizeIban(out("posted") ?? "")).toBe(DEMO_IBANS.unknownBank);
    cleanup();

    const { container } = render(Harness);
    paste(DEMO_IBANS.wrongDigit);
    screen.getByTestId("elsewhere").focus();
    form().requestSubmit();
    await settle();
    expect(out("posted")).toBe("");
    expect(document.activeElement).toBe(field());
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(line(container).textContent).toContain("Stimmt so nicht");
  });

  it("a look-alike paste is read as digits: unusual with „gelesen.“ until an edit, then valid again", async () => {
    const { container } = render(Harness);
    typeChars("8937");
    paste("DE89 37O4 0044 O532 0l30 00");
    expect(field().value).toBe("DE89 3704 0044 0532 0130 00");
    expect(out("value")).toBe(DE);
    expect(out("verdict")).toBe("unusual");
    expect(line(container).textContent).toContain(
      "3 Stellen als Ziffern gelesen.",
    );
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).not.toBe("check");
    // The value is usable: it is not a refusal and not invalid.
    expect(out("charge")).toBe(String(IBAN_DOUBT_CHARGE));
    // An edit clears the reading.
    backspace();
    typeChars("0");
    await settle();
    expect(out("verdict")).toBe("valid");
  });

  it("a refused paste after a look-alike read keeps the question and its marks", async () => {
    // The bank answer re-reads the verdict later: that must not drop the question.
    const { container } = render(Harness, { props: { resolveBank: demoResolveBank(0) } });
    paste("DE89 37O4 0044 O532 0l30 00");
    expect(out("verdict")).toBe("unusual");
    field().setSelectionRange(0, field().value.length);
    paste("Kto 0532013000 BLZ 37040044");
    await settle();
    await new Promise((r) => setTimeout(r, 30));
    await settle();
    flushSync();
    expect(field().value).toBe("DE89 3704 0044 0532 0130 00");
    expect(out("verdict")).toBe("unusual");
    expect(
      container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s"),
    ).not.toBe("check");
  });

  it("an old Kontonummer + BLZ paste leaves the field as it was and says where the IBAN is", () => {
    const { container } = render(Harness);
    paste("Kto 0532013000 BLZ 37040044");
    expect(field().value).toBe("");
    expect(line(container).textContent).toContain(
      "Kontonummer + BLZ?",
    );
  });

  it("a resolver passed later (a lazily loaded bank file) takes over and asks for the code already typed", async () => {
    const { container, rerender } = render(Harness);
    typeChars("2070150000");
    await settle();
    expect(line(container).textContent).toContain("Deutschland: noch 10 Stellen.");
    await rerender({ resolveBank: demoResolveBank(0) });
    await settle();
    await new Promise((r) => setTimeout(r, 5));
    flushSync();
    expect(line(container).textContent).toContain(
      "Stadtsparkasse München – noch 10 Stellen.",
    );
  });

  it("the ABC key steps aside once the body has digits, and comes back on an empty field", () => {
    const { container } = render(Harness);
    const key = () => container.querySelector("[data-slot=iban-keyboard]");
    field().focus();
    flushSync();
    expect(key()).not.toBe(null);
    typeChars("8");
    expect(key()).toBe(null);
    backspace();
    expect(key()).not.toBe(null);
  });

  it("a paste that lands a whole IBAN is told by its verdict, not by the country's length", async () => {
    render(Harness);
    paste(DEMO_IBANS.gls);
    await settle();
    expect(spoken.some((t) => t.includes("IBAN mit 22 Stellen"))).toBe(false);
  });

  it("valid is spoken as the IBAN being right, with its bank, exactly once; the line shows the bank", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { container } = render(Harness, {
        props: { resolveBank: demoResolveBank(0) },
      });
      typeChars(DE.slice(2));
      await vi.advanceTimersByTimeAsync(10);
      flushSync();
      await vi.advanceTimersByTimeAsync(10000);
      flushSync();
      expect(out("verdict")).toBe("valid");
      expect(line(container).textContent).toContain("Commerzbank");
      expect(spoken.filter((t) => t === "IBAN passt, Commerzbank.")).toHaveLength(1);
      expect(spoken).not.toContain("Commerzbank");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Verification of Payee no-match: a warning line and the quiet ?, still never blocking", async () => {
    const verifyPayee: VerifyPayee = async () => ({ result: "no-match" });
    const { container } = render(Harness, {
      props: { verifyPayee, holderName: "Marlene Haber" },
    });
    paste(DEMO_IBANS.commerzbank);
    await settle();
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(out("verdict")).toBe("valid");
    // The action works but does not celebrate next to the warning.
    expect(out("charge")).toBe(String(IBAN_DOUBT_CHARGE));
    expect(screen.getByTestId("go").getAttribute("data-charge")).toBe(
      "charging",
    );
    expect(line(container).textContent).toContain(
      "Laut Bank passt der Name nicht – stimmt beides?",
    );
    expect(line(container).getAttribute("data-tone")).toBe("warn");
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("q");
  });

  it("a refused paste over a selected IBAN keeps it, selection and all", () => {
    const { container } = render(Harness);
    paste(DEMO_IBANS.commerzbank);
    const input = field();
    input.setSelectionRange(0, input.value.length);
    paste("DE89 37X4 0044 X532 0130 00");
    expect(out("value")).toBe(DEMO_IBANS.commerzbank);
    expect(input.value).toBe("DE89 3704 0044 0532 0130 00");
    expect(line(container).textContent).toContain(
      "In Gruppe 2 steht ‚X‘ statt einer Ziffer",
    );
  });

  it("a paste that lands valid before the bank answers is said ONCE, with the bank, when it arrives", () =>
    onFakeClock(async (wait) => {
      render(Harness, { props: { resolveBank: demoResolveBank(150) } });
      paste(DEMO_IBANS.commerzbank);
      await wait(3000);
      expect(spoken).toEqual(["IBAN passt, Commerzbank."]);
    }));

  it("a paste whose country the bank data does not cover is said once, without a bank", () =>
    onFakeClock(async (wait) => {
      render(Harness, { props: { resolveBank: demoResolveBank(150) } });
      paste(DEMO_IBANS.austria);
      await wait(3000);
      expect(spoken.filter((t) => t.startsWith("IBAN passt"))).toEqual([
        "IBAN passt.",
      ]);
    }));

  it("a complete wrong IBAN drains: the charge is 0, never full (typing and paste)", () => {
    render(Harness);
    typeChars(DEMO_IBANS.wrongDigit.slice(2));
    flushSync();
    expect(out("verdict")).toBe("invalid");
    expect(out("charge")).toBe("0");
    cleanup();
    render(Harness);
    paste(DEMO_IBANS.wrongDigit);
    expect(out("verdict")).toBe("invalid");
    expect(out("charge")).toBe("0");
  });

  it("the line never says „Passt.\" before the bank lookup settles, nor beside an unknown bank", () =>
    onFakeClock(async (wait) => {
      const { container } = render(Harness, {
        props: { resolveBank: demoResolveBank(400) },
      });
      typeChars(DEMO_IBANS.unknownBank.slice(2));
      const seen: string[] = [];
      for (let i = 0; i < 12; i++) {
        seen.push(line(container).textContent ?? "");
        await wait(100);
      }
      expect(seen.some((t) => t.includes("Passt."))).toBe(false);
      await wait(3000);
      expect(out("verdict")).toBe("unusual");
      expect(line(container).textContent).toContain("Bank noch unbekannt");
      expect(line(container).textContent).not.toContain("Passt.");
    }));

  it("a pasted place is named: the group, not just the letter", () => {
    const { container } = render(Harness);
    paste("DE89 3704 0044 X532 0130 00");
    expect(line(container).textContent).toContain("In Gruppe 4 steht ‚X‘");
  });

  it("a country outside the policy is never announced with its length (no invitation to type on)", () => {
    render(Harness, { props: { countries: SEPA_COUNTRIES } });
    typeChars("TR33");
    expect(spoken.some((t) => t.includes("IBAN mit 26 Stellen"))).toBe(false);
    expect(
      spoken.filter((t) => t === "TR-IBANs gehen hier leider nicht."),
    ).toHaveLength(1);
  });

  it("a paper-format paste with a stray letter in a group keeps the field as it was and names the letter", () => {
    const { container } = render(Harness);
    paste("DE89 3704 0044 X532 0130 00");
    expect(field().value).toBe("");
    expect(line(container).textContent).toContain(
      "In Gruppe 4 steht ‚X‘ statt einer Ziffer – bitte prüfen.",
    );
  });

  it("prefill: with the DE deleted, the ghost is back and a first digit adopts DE again", () => {
    const { container } = render(Harness, { props: { countryMode: "prefill" } });
    backspace();
    backspace();
    expect(field().value).toBe("");
    expect(
      container.querySelector("[data-slot=smart-ghost]")?.textContent,
    ).toBe("·· ···· ···· ···· ···· ··");
    typeChars("8");
    expect(field().value).toBe("DE8");
    expect(Number(out("progress"))).toBeCloseTo(1 / 20);
  });

  it("prefill: focusing the untouched prefilled DE says nothing about Germany", () => {
    render(Harness, { props: { countryMode: "prefill" } });
    field().focus();
    typeChars("8");
    expect(spoken.some((t) => t.startsWith("Deutschland"))).toBe(false);
  });

  const history = (t: "historyUndo" | "historyRedo") => {
    field().dispatchEvent(
      new InputEvent("beforeinput", { inputType: t, cancelable: true }),
    );
    flushSync();
  };

  it("a country the person typed survives a look-alike letter: DE + O is refused with the 0 offered", () => {
    const { container } = render(Harness);
    typeChars("DEO");
    expect(field().value).toBe("DE");
    expect(line(container).textContent).toContain(
      "Prüfziffern sind Ziffern – das ‚O‘ ist keine 0.",
    );
    typeChars("02");
    expect(field().value).toBe("DE02");
  });

  it("prefill: a letter over the untouched DE still starts another country", () => {
    render(Harness, { props: { countryMode: "prefill" } });
    typeChars("AT61");
    expect(field().value).toBe("AT61");
  });

  it("undo and redo keep the adopted DE supplied: the same value has the same progress", () => {
    render(Harness);
    typeChars("893704");
    const before = Number(out("progress"));
    expect(before).toBeCloseTo(6 / 20);
    history("historyUndo");
    history("historyRedo");
    expect(field().value).toBe("DE89 3704");
    expect(Number(out("progress"))).toBeCloseTo(6 / 20);
  });

  it("a stored IBAN without its country code keeps its digits and says what is missing, with the registry already in", async () => {
    // The registry is loaded before this mount (beforeAll): the strict mask
    // refuses a digit start, and the field used to run the stored value
    // through it and show nothing, so a save dropped the IBAN.
    const { container } = render(Harness, {
      props: { initial: "89370400440532013000" },
    });
    await settle();
    expect(field().value.replace(/\s/g, "")).toBe("89370400440532013000");
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(line(container).textContent).toMatch(/Länderkürzel/);
  });

  // The stored digits above say „Am Anfang fehlt das Länderkürzel, z. B.
  // DE."; following that advice has to work. The head rule overtyped the
  // first digit instead („D937 …"), and „DE" typed at once was refused.
  it("a country code typed in front of stored digits is inserted, key by key or at once", async () => {
    for (const keys of [["D", "E"], ["DE"]]) {
      const { unmount } = render(Harness, {
        props: { initial: "89370400440532013000" },
      });
      await settle();
      const input = field();
      input.focus();
      for (const k of keys) {
        const at = input.value.replace(/\s/g, "").match(/^[A-Z]*/)![0].length;
        input.setSelectionRange(at, at);
        input.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: k,
            cancelable: true,
          }),
        );
        flushSync();
      }
      await settle();
      expect(field().value.replace(/\s/g, "")).toBe(DE);
      expect(out("verdict")).toBe("valid");
      unmount();
    }
  });

  it("a letter in front of stored digits that starts no country is refused, and the digits stay", async () => {
    const { container } = render(Harness, {
      props: { initial: "89370400440532013000" },
    });
    await settle();
    const input = field();
    input.focus();
    input.setSelectionRange(0, 0);
    typeChars("W");
    await settle();
    expect(field().value.replace(/\s/g, "")).toBe("89370400440532013000");
    expect(line(container).textContent).toMatch(/‚W‘/);
  });

  it("a single letter left behind gets a sentence that names the country code, not a generic one", async () => {
    const { container } = render(Harness);
    typeChars("A");
    screen.getByTestId("elsewhere").focus();
    await settle();
    expect(line(container).textContent).toContain(
      "Zwei Buchstaben, z. B. DE.",
    );
  });
});
