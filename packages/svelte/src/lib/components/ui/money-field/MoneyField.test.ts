/**
 * MoneyField in happy-dom (middle row): attributes, the
 * hairline €, what the line says and what is announced (and how often),
 * settle with „Rechenweg zeigen", the `1,234` question, the posted cents and
 * the bindable value. Caret and undo are pinned in money-mask.test.ts
 * through the engine and in the real-browser check.
 */
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => {
    spoken.push(message);
  },
}));

import Harness from "./MoneyField.test.svelte";
import { HAIRLINE } from "../../../engines/money/format.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { smartSubmitGuard } from "../smart-field/index.js";
import { moneyConfig } from "./money-expr.js";
import { parseMoneyText } from "./money-paste.js";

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

const EUR = `${HAIRLINE}€`;
const field = () => screen.getByRole("textbox") as HTMLInputElement;
const line = (c: HTMLElement) =>
  c.querySelector("[data-smart-line]") as HTMLElement;
const out = (id: string) => screen.getByTestId(id).textContent;
const ghost = (c: HTMLElement) =>
  c.querySelector("[data-slot=smart-ghost]")?.textContent;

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

// A sentence that goes fades first: ask for its absence with `vi.waitFor`.
const settle = async () => {
  await tick();
  await new Promise((r) => setTimeout(r, 5));
  flushSync();
};

async function leave() {
  screen.getByTestId("elsewhere").focus();
  await settle();
}

beforeEach(() => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  spoken.length = 0;
  document.body.innerHTML = "";
});

describe("attributes", () => {
  it("decimal pad, transaction-amount, and the currency named for the reader", () => {
    const { container } = render(Harness);
    const input = field();
    expect(input.getAttribute("inputmode")).toBe("decimal");
    expect(input.getAttribute("autocomplete")).toBe("transaction-amount");
    expect(input.getAttribute("aria-describedby")).toBe(
      "betrag-hint betrag-currency",
    );
    // The currency's name is read with the description and is never an
    // orphan in the reading order (`hidden` still counts for describedby).
    const name = container.querySelector("#betrag-currency") as HTMLElement;
    expect(name.textContent).toBe("Betrag in Euro.");
    expect(name.hidden).toBe(true);
    // The visible symbol is decoration.
    expect(
      container
        .querySelector("[data-slot=money-currency-edge]")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
  });
});

describe("the € at the hairline", () => {
  it("hugs the example while empty and the value while typing: HAIRLINE + €", () => {
    const { container } = render(Harness);
    expect(ghost(container)).toBe(`0,00${EUR}`);
    typeChars("12,5");
    expect(ghost(container)).toBe(EUR);
  });

  it("edge placement draws no overlay symbol but the trailing one", () => {
    const { container } = render(Harness, {
      props: { currencyPlace: "edge" },
    });
    expect(ghost(container)).toBeUndefined();
    expect(field().getAttribute("placeholder")).toBe("0,00");
    expect(
      container
        .querySelector("[data-slot=money-field]")
        ?.getAttribute("data-currency"),
    ).toBe("edge");
  });
});

describe("the symbol of the hero", () => {
  const drawn = (props: Record<string, unknown>) => {
    const { container } = render(Harness, { props: { size: "hero", ...props } });
    const root = container.querySelector<HTMLElement>("[data-slot=money-field]")!;
    return [root.dataset["currency"], root.style.getPropertyValue("--money-symbol")];
  };
  it("stands where the locale writes it, as in the default size", () => {
    expect(drawn({ locale: "de-DE" })).toEqual(["edge", ""]);
    expect(drawn({ locale: "en-GB" })).toEqual(["lead", '"€"']);
  });
  it('currencyPlace="edge" keeps it at the trailing edge', () => {
    expect(drawn({ locale: "en-GB", currencyPlace: "edge" })).toEqual(["edge", ""]);
  });
});

describe("the sum", () => {
  it("shows the live sum while typing and never announces it", () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20");
    expect(line(container).textContent).toContain(`= 15,70${EUR}`);
    expect(field().value).toBe("12,50 + 3,20");
    expect(spoken.join("|")).not.toContain("15,70");
  });

  it("settles on leave: the result in the field, the working in the line, one announcement", async () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20+8,90");
    await leave();
    expect(field().value).toBe("24,60");
    expect(out("value")).toBe("2460");
    expect(out("expression")).toBe("12,50 + 3,20 + 8,90");
    const l = line(container).textContent ?? "";
    expect(l).toContain("Aus 12,50 + 3,20 + 8,90 gerechnet");
    expect(l).toContain("Rechenweg zeigen");
    expect(
      spoken.filter((t) => t.includes("aus 3 Beträgen gerechnet")),
    ).toEqual([`24,60${EUR}, aus 3 Beträgen gerechnet.`]);
  });

  it("leaving again without an edit keeps the working", async () => {
    const { container } = render(Harness);
    typeChars("2+3");
    await leave();
    field().focus();
    await leave();
    expect(line(container).textContent).toContain("Aus 2 + 3 gerechnet");
  });

  it("„Rechenweg zeigen“ restores the expression with the caret at the end", async () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20+8,90");
    await leave();
    const show = container.querySelector(
      "[data-slot=money-show]",
    ) as HTMLButtonElement;
    await fireEvent.click(show);
    flushSync();
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    expect(document.activeElement).toBe(field());
    expect(field().selectionStart).toBe(field().value.length);
    // The line fades the old content out; wait for it to go.
    await vi.waitFor(() =>
      expect(container.querySelector("[data-slot=money-working]")).toBe(null),
    );
  });

  it("says when it rounded (10 : 3 = 3,33)", async () => {
    const { container } = render(Harness);
    typeChars("10:3");
    await leave();
    expect(field().value).toBe("3,33");
    // One sentence, so the line keeps one row at 390.
    expect(line(container).textContent).toContain("Gerundet – aus 10 : 3");
  });

  it("an amount has no check: the status stays empty when valid", async () => {
    const { container } = render(Harness);
    typeChars("12,50");
    await new Promise((r) => setTimeout(r, 1000));
    flushSync();
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("none");
    expect(spoken).not.toContain("Passt.");
  });
});

describe("refusals", () => {
  it("a third decimal is refused with its reason, said, never dropped silently", () => {
    const { container } = render(Harness);
    typeChars("12,345");
    expect(field().value).toBe("12,34");
    expect(line(container).textContent).toContain(
      "Nur zwei Nachkommastellen – Cent ist Cent.",
    );
    expect(spoken).toContain("Nur zwei Nachkommastellen – Cent ist Cent.");
    expect(container.querySelector("[data-slot=smart-pop]")?.textContent).toBe(
      "5",
    );
  });

  it("a division by zero shows on leave and blocks the submit", async () => {
    const { container } = render(Harness);
    typeChars("5/0");
    await leave();
    expect(line(container).textContent).toContain(
      "Durch null teilen klappt leider nicht.",
    );
    expect(field().getAttribute("aria-invalid")).toBe("true");
    await fireEvent.click(screen.getByTestId("go"));
    expect(out("posted")).toBe("");
  });
});

describe("paste", () => {
  it("a column becomes a sum and the line says so", () => {
    const { container } = render(Harness);
    paste("12,50\n3,20\n8,90");
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    // The note holds until the next edit, so it carries the total itself.
    expect(line(container).textContent).toMatch(/3 Beträge eingefügt – zusammen 24,60[\s\u2060]*€\./u);
  });

  it("a paste note outlives the pause and the check", async () => {
    const { container } = render(Harness);
    paste("-12,50");
    expect(line(container).textContent).toContain("Minus weggelassen");
    await new Promise((r) => setTimeout(r, 2500));
    flushSync();
    expect(line(container).textContent).toContain("Minus weggelassen");
    // The next edit is what ends it.
    typeChars("5");
    await settle();
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("Minus weggelassen"));
  });

  it("1,234 asks with two chips and never guesses; a chip answers", async () => {
    const { container } = render(Harness);
    paste("1,234");
    expect(out("verdict")).toBe("partial");
    const chips = [
      ...container.querySelectorAll<HTMLButtonElement>(
        "[data-slot=money-ask] [data-smart-chip]",
      ),
    ];
    expect(chips.map((c) => c.textContent?.trim())).toEqual([
      `1.234,00${EUR}`,
      `1,23${EUR}`,
    ]);
    expect(chips[0]!.getAttribute("aria-label")).toBe(
      `Ändern in 1.234,00${EUR}`,
    );
    await fireEvent.click(chips[0]!);
    await settle();
    expect(out("value")).toBe("123400");
    // The line fades the old content out; wait for it to go.
    await vi.waitFor(() =>
      expect(container.querySelector("[data-slot=money-ask]")).toBe(null),
    );
  });
});

describe("forms and the bindable value", () => {
  it("posts integer cents under the name, and settles a half expression first", async () => {
    render(Harness);
    typeChars("12+3+");
    await fireEvent.click(screen.getByTestId("go"));
    await settle();
    expect(out("posted")).toBe("1500");
    expect(field().value).toBe("15,00");
  });

  it("two channels: cents is null until the amount is valid, text is what was typed", () => {
    render(Harness);
    typeChars("12,");
    expect(out("value")).toBe("");
    expect(out("text")).toBe("12,");
    typeChars("5");
    expect(out("value")).toBe("1250");
    expect(out("text")).toBe("12,5");
  });

  it("a cents seed shows as an amount; a parent's new cents re-seed", async () => {
    render(Harness, { props: { initialCents: 2460 } });
    await settle();
    expect(field().value).toBe("24,60");
    await fireEvent.click(screen.getByTestId("seed"));
    await settle();
    expect(field().value).toBe("50,00");
    expect(out("value")).toBe("5000");
  });

  it("a text seed is never read as minor units: „12“ is 12,00", async () => {
    render(Harness, { props: { initialText: "12" } });
    await settle();
    expect(out("value")).toBe("1200");
    // Seeded as the amount (12,00), so typing goes on from there.
    expect(field().value).toBe("12,00");
    typeChars("+5");
    expect(out("value")).toBe("1700");
    // A parent's new text re-seeds the field, still read as euros.
    await fireEvent.click(screen.getByTestId("seed-text"));
    await settle();
    expect(out("value")).toBe("1200");
    await leave();
    expect(field().value).toBe("12,00");
  });

  it("oncents fires on change, not on mount", () => {
    const oncents = vi.fn();
    render(Harness, { props: { oncents } });
    expect(oncents).not.toHaveBeenCalled();
    typeChars("7");
    expect(oncents).toHaveBeenLastCalledWith(700);
    typeChars("+");
    // `7 +`: the amount so far still stands until the next operand, so a
    // form's gate does not flip to „Fehlt noch: Betrag" at the tap.
    expect(oncents).toHaveBeenLastCalledWith(700);
    expect(oncents).toHaveBeenCalledTimes(1);
    typeChars("3");
    expect(oncents).toHaveBeenLastCalledWith(1000);
    typeChars("-");
    expect(oncents).toHaveBeenLastCalledWith(1000);
  });

  it("max in cents is a sentence in money", async () => {
    const { container } = render(Harness, { props: { max: 10000 } });
    typeChars("150");
    await leave();
    expect(line(container).textContent).toContain(`Höchstens 100,00${EUR}.`);
  });
});

describe("hero skin", () => {
  it("the sign leads, the € trails, the example is the placeholder", () => {
    const { container } = render(Harness, {
      props: { size: "hero", sign: "minus" },
    });
    expect(container.querySelector("[data-slot=money-sign]")?.textContent).toBe(
      "−",
    );
    expect(
      container
        .querySelector("[data-slot=smart-shell]")
        ?.getAttribute("data-size"),
    ).toBe("hero");
    expect(ghost(container)).toBeUndefined();
    expect(field().getAttribute("placeholder")).toBe("0,00");
  });

  it("while wrong, the hero's money colour steps aside by default (invalid-figure c)", () => {
    const { container } = render(Harness, {
      props: { size: "hero", sign: "minus" },
    });
    expect(
      container
        .querySelector("[data-invalid-figure]")
        ?.getAttribute("data-invalid-figure"),
    ).toBe("ink");
  });

  it("a press beside the figure puts the caret at the end at once, before the next frame", async () => {
    render(Harness, { props: { size: "hero", sign: "minus", initialCents: 2460 } });
    await tick();
    const el = field();
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0);
    // happy-dom lays nothing out: the figure's box starts at 0, so a press
    // at -10 is a press in front of it.
    await fireEvent.pointerDown(el, { clientX: -10 });
    el.focus();
    el.setSelectionRange(0, 0);
    await fireEvent.pointerUp(el, { clientX: -10 });
    expect(el.selectionStart).toBe(el.value.length);
    // A key in the same task as a native caret reset still lands at the end.
    el.setSelectionRange(0, 0);
    await fireEvent.keyDown(el, { key: "+" });
    expect(el.selectionStart).toBe(el.value.length);
    raf.mockRestore();
  });

  it("a minus typed before the amount holds its reason through the digits, until the leave", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { container } = render(Harness);
      typeChars("-5");
      expect(field().value).toBe("5");
      await vi.advanceTimersByTimeAsync(2500);
      flushSync();
      expect(line(container).textContent).toContain("Ein Minus braucht’s hier nicht.");
      screen.getByTestId("elsewhere").focus();
      await vi.advanceTimersByTimeAsync(50);
      flushSync();
      expect(line(container).textContent).not.toContain("Ein Minus braucht’s hier nicht.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("the hero's live sum carries the role's sign while its own sign steps back (money-composing b)", () => {
    const { container } = render(Harness, { props: { size: "hero", sign: "minus" } });
    typeChars("12+3");
    expect(line(container).textContent).toContain("= −15,00");
  });

  it("a typed minus is refused (the sign is the glyph), and the sign tints", () => {
    const { container } = render(Harness, {
      props: { size: "hero", sign: "minus" },
    });
    typeChars("-");
    expect(field().value).toBe("");
    expect(line(container).textContent).toContain(
      "Ein Minus braucht’s hier nicht.",
    );
  });
});

describe("paste lines, rounding and the summing line", () => {
  it("a pasted line with several amounts asks instead of picking", async () => {
    const { container } = render(Harness);
    paste("Summe: 48,90 EUR (davon MwSt 7,81 EUR)");
    expect(field().value).toBe("");
    const chips = [
      ...container.querySelectorAll<HTMLButtonElement>(
        "[data-slot=money-ask] [data-smart-chip]",
      ),
    ];
    // The total first: the word before it says so.
    expect(chips.map((c) => c.textContent?.trim())).toEqual([
      `48,90${EUR}`,
      `7,81${EUR}`,
    ]);
    await vi.waitFor(() =>
      expect(spoken).toContain(`Meintest du 48,90${EUR} oder 7,81${EUR}?`),
    );
    await fireEvent.click(chips[0]!);
    await settle();
    expect(out("value")).toBe("4890");
  });

  it("a number beside the amount is never glued to it: the field asks, the chip answers", async () => {
    const { container } = render(Harness);
    paste("Rechnung 4711 250,00 €");
    expect(field().value).toBe("");
    expect(out("value")).toBe("");
    const chips = [
      ...container.querySelectorAll<HTMLButtonElement>(
        "[data-slot=money-ask] [data-smart-chip]",
      ),
    ];
    expect(chips.map((c) => c.textContent?.trim())).toEqual([`250,00${EUR}`]);
    await fireEvent.click(chips[0]!);
    await settle();
    expect(field().value).toBe("250,00");
    expect(out("value")).toBe("25000");
  });

  it("a text with two readings is refused with its reason and changes nothing", () => {
    const { container } = render(Harness);
    typeChars("12");
    field().setSelectionRange(0, 2);
    paste("0.250");
    expect(field().value).toBe("12");
    expect(out("value")).toBe("1200");
    expect(line(container).textContent).toContain("„0.250“");
  });

  it("an amount cut with backspace keeps its value on screen and in the form", async () => {
    render(Harness);
    typeChars("1234");
    await leave();
    expect(field().value).toBe("1.234,00");
    field().focus();
    field().setSelectionRange(8, 8);
    for (let i = 0; i < 4; i++) {
      field().dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "deleteContentBackward",
          cancelable: true,
        }),
      );
      flushSync();
    }
    expect(field().value).toBe("123");
    expect(out("value")).toBe("12300");
    await leave();
    expect(field().value).toBe("123,00");
  });

  it("a second paste in the same visit says what it left out too", () => {
    const { container } = render(Harness);
    paste("Summe: 24,60 €");
    expect(line(container).textContent).toContain("„Summe“ haben wir weggelassen.");
    field().setSelectionRange(0, field().value.length);
    paste("Bäcker 3,20");
    expect(field().value).toBe("3,20");
    expect(line(container).textContent).toContain("„Bäcker“ haben wir weggelassen.");
  });

  it("a one-line list of amounts is a sum, said", () => {
    const { container } = render(Harness);
    paste("12,50 €, 3,20 €, 8,90 €");
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    // The note holds until the next edit, so it carries the total itself.
    expect(line(container).textContent).toMatch(/3 Beträge eingefügt – zusammen 24,60[\s\u2060]*€\./u);
  });

  it("a kept third decimal says it will round while focused, and again after leave", async () => {
    const { container } = render(Harness);
    paste("1.234.567,891");
    expect(field().value).toBe("1.234.567,891");
    expect(line(container).textContent).toContain(
      `= 1.234.567,89${EUR}, auf den Cent gerundet`,
    );
    await leave();
    expect(field().value).toBe("1.234.567,89");
    expect(line(container).textContent).toContain(
      "Gerundet – aus 1.234.567,891",
    );
    expect(spoken).toContain(`1.234.567,89${EUR}. Auf den Cent gerundet.`);
  });

  it("12,555 is the 1,234 question; its decimal reading is rounded half away: 12,56", async () => {
    const { container } = render(Harness);
    paste("12,555");
    const chips = [
      ...container.querySelectorAll<HTMLButtonElement>(
        "[data-slot=money-ask] [data-smart-chip]",
      ),
    ];
    expect(chips.map((c) => c.textContent?.trim())).toEqual([
      `12.555,00${EUR}`,
      `12,56${EUR}`,
    ]);
    await fireEvent.click(chips[1]!);
    await settle();
    expect(out("value")).toBe("1256");
  });

  it("1.234,567 rounds and says so on leave", async () => {
    const { container } = render(Harness);
    paste("1.234,567");
    await leave();
    expect(field().value).toBe("1.234,57");
    expect(line(container).textContent).toContain(
      "Gerundet – aus 1.234,567",
    );
  });

  it("the ＋ key comes after the €, and only once there is a number", () => {
    const { container } = render(Harness);
    const trail = container.querySelector("[data-slot=smart-trail]")!;
    const order = [...trail.querySelectorAll("[data-slot]")].map((e) =>
      e.getAttribute("data-slot"),
    );
    expect(order).toEqual(["money-currency-edge", "money-plus"]);
    const plusKey = () =>
      container.querySelector("[data-slot=money-plus]") as HTMLElement;
    expect(plusKey().hasAttribute("data-ready")).toBe(false);
    expect(plusKey().getAttribute("aria-hidden")).toBe("true");
    typeChars("1");
    expect(plusKey().hasAttribute("data-ready")).toBe(true);
    expect(plusKey().getAttribute("aria-hidden")).toBe(null);
  });

  it("the symbol stands where the locale writes it: en-GB £ first, field and line agree", () => {
    const { container } = render(Harness, {
      props: { locale: "en-GB", currency: "GBP" },
    });
    expect(
      container.querySelector("[data-slot=money-currency]")?.textContent,
    ).toBe("£");
    expect(ghost(container)).toBe("0.00");
    typeChars("12.50+3.20");
    expect(ghost(container)).toBeUndefined();
    expect(line(container).textContent).toContain("= £15.70");
  });

  it("backspace over an operator never glues two amounts into one", () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20");
    const input = field();
    // Display `12,50 + 3,20`: the caret after `+ ` is display index 8.
    input.setSelectionRange(8, 8);
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        cancelable: true,
      }),
    );
    flushSync();
    expect(field().value).toBe("12,50 + 3,20");
    expect(line(container).textContent).toContain(
      "Erst eine löschen – sonst kleben sie zusammen.",
    );
    expect(container.querySelector("[data-slot=smart-pop]")?.textContent).toBe(
      "+",
    );
  });

  it("…but 12 + 3 may become 123: that is still a number", () => {
    render(Harness);
    typeChars("12+3");
    const input = field();
    input.setSelectionRange(5, 5);
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        cancelable: true,
      }),
    );
    flushSync();
    expect(field().value).toBe("123");
  });

  it("the settled description is the sentence and the currency, never the button", async () => {
    render(Harness);
    typeChars("2+3");
    await leave();
    expect(field().getAttribute("aria-describedby")).toBe(
      "betrag-currency betrag-working",
    );
    expect(document.getElementById("betrag-working")?.textContent).toBe(
      "Aus 2 + 3 gerechnet",
    );
  });
});

describe("a question about a paste speaks for the field", () => {
  const chips = (c: HTMLElement) => [
    ...c.querySelectorAll<HTMLButtonElement>("[data-slot=money-ask] [data-smart-chip]"),
  ];
  const send = async () => {
    await fireEvent.click(screen.getByTestId("go"));
    await settle();
  };

  it("shows over the sentence of a refused submit, whichever came first", async () => {
    const { container } = render(Harness);
    field().focus();
    await send();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    const missing = line(container).textContent;
    expect(missing).not.toBe("");
    paste("Rechnung 4711 250,00 €");
    await settle();
    expect(chips(container)).toHaveLength(1);
    await vi.waitFor(() => expect(line(container).textContent).not.toContain(missing));
    // Asked again: the question stays, nothing is sent.
    await send();
    expect(chips(container)).toHaveLength(1);
    expect(out("posts")).toBe("0");
    await fireEvent.click(chips(container)[0]!);
    await settle();
    await send();
    expect(out("posted")).toBe("25000");
  });

  it("an optional field stops the submit at the question once", async () => {
    const { container } = render(Harness, { props: { required: false } });
    paste("Rechnung 4711 250,00 €");
    await send();
    expect(out("posts")).toBe("0");
    expect(document.activeElement).toBe(field());
    expect(spoken.at(-1)).toContain(`Meintest du 250,00${EUR}?`);
    expect(chips(container)).toHaveLength(1);
    await send();
    expect(out("posts")).toBe("1");
    expect(out("posted")).toBe("");
    // The same text pasted once more is a new question.
    paste("Rechnung 4711 250,00 €");
    await send();
    expect(out("posts")).toBe("1");
  });

  it("a filled field keeps its amount and stops once too", async () => {
    const { container } = render(Harness, { props: { initialCents: 1000 } });
    field().focus();
    field().setSelectionRange(0, 5);
    paste("Rechnung 4711 250,00 €");
    expect(out("value")).toBe("1000");
    await send();
    expect(out("posts")).toBe("0");
    expect(chips(container)).toHaveLength(1);
    await send();
    expect(out("posted")).toBe("1000");
  });

  it.each([
    ["at once", false],
    ["after a leave", true],
  ])("an amount just typed keeps the question through its settle (%s)", async (_when, leaves) => {
    const { container } = render(Harness);
    typeChars("100");
    paste("Rechnung 4711 250,00 €");
    if (leaves) await leave();
    await send();
    expect(field().value).toBe("100,00");
    expect(out("posts")).toBe("0");
    expect(chips(container)).toHaveLength(1);
    await fireEvent.click(chips(container)[0]!);
    await settle();
    expect(out("value")).toBe("35000");
    await send();
    expect(out("posted")).toBe("35000");
  });

  it("the answer replaces what was selected, also when a leave has worked the sum out since", async () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20");
    field().setSelectionRange(field().value.length - 4, field().value.length);
    paste("Rechnung 4711 250,00 €");
    await leave();
    expect(field().value).toBe("15,70");
    await fireEvent.click(chips(container)[0]!);
    await settle();
    expect(out("text")).toBe("12,50+250,00");
  });

  it("a refused paste ends it and says its own reason", async () => {
    const { container } = render(Harness);
    paste("Rechnung 4711 250,00 €");
    paste("01.09.2026");
    await settle();
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    expect(line(container).textContent).toContain("Betrag");
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("250,00"));
  });

  it("a second question after a held submit holds anew, and the form knows it", async () => {
    render(Harness, { props: { required: false } });
    const guard = smartSubmitGuard(field().form!);
    paste("Rechnung 4711 250,00 €");
    await send();
    expect(guard.softStopped).toBe(true);
    paste("Rechnung 4712 80,00 €");
    expect(guard.softStopped).toBe(false);
    await send();
    expect(out("posts")).toBe("0");
  });

  it("an error of the group is what the field is described by", async () => {
    const { rerender } = render(Harness, { props: { required: false } });
    paste("Rechnung 4711 250,00 €");
    await settle();
    expect(field().getAttribute("aria-describedby")).toContain("betrag-ask");
    await rerender({ error: "Betrag fehlt." });
    await settle();
    expect(field().getAttribute("aria-describedby")).toContain("betrag-error");
  });

  it("the server's sentence steps back for it", async () => {
    const { container } = render(Harness, { props: { error: "Betrag fehlt." } });
    expect(line(container).textContent).toContain("Betrag fehlt.");
    paste("Rechnung 4711 250,00 €");
    await settle();
    expect(chips(container)).toHaveLength(1);
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("Betrag fehlt."));
  });

  it("nobody is asked while the field is disabled", async () => {
    const { container, rerender } = render(Harness);
    paste("Rechnung 4711 250,00 €");
    expect(chips(container)).toHaveLength(1);
    await rerender({ disabled: true });
    await settle();
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    expect(container.querySelector("[data-pending]")).toBe(null);
    await vi.waitFor(() => expect(line(container).textContent).not.toContain("250,00"));
  });
});

describe("the field's own working is no foreign paste", () => {
  it.each([
    ["24:12", "2,00", "200"],
    ["30-10-12", "8,00", "800"],
  ])("„Rechenweg zeigen“ brings %s back, though it looks like a time or a day", async (typed, result, cents) => {
    const { container } = render(Harness);
    typeChars(typed);
    await leave();
    expect(field().value).toBe(result);
    await fireEvent.click(container.querySelector("[data-slot=money-show]")!);
    flushSync();
    expect(out("text")).toBe(typed);
    expect(out("value")).toBe(cents);
  });

  it.each(["24:12", "12:30", "30-10-12", "10/2026", "089/123456", "2026-09-01"])(
    "a text from outside that reads %s is no calculation",
    async (initialText) => {
      render(Harness, { props: { initialText } });
      await settle();
      expect(out("value")).toBe("");
    },
  );

  it("pasted, the same texts are still a time and a day", () => {
    render(Harness);
    paste("24:12");
    expect(field().value).toBe("");
    paste("30-10-12");
    expect(field().value).toBe("");
  });
});

describe("the open decisions are props", () => {
  it("afterLeave=expression: the working stays in the field, the result in the line", async () => {
    const { container } = render(Harness, { props: { afterLeave: "expression" } });
    typeChars("12,50+3,20+8,90+");
    await leave();
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    expect(out("value")).toBe("2460");
    expect(line(container).textContent).toContain(`= 24,60${EUR}`);
    expect(container.querySelector("[data-slot=money-show]")).toBe(null);
  });

  it("afterLeave=ghost: the result, with the working small beside it", async () => {
    const { container } = render(Harness, { props: { afterLeave: "ghost" } });
    typeChars("12,50+3,20+8,90");
    await leave();
    expect(field().value).toBe("24,60");
    expect(container.querySelector("[data-slot=money-was]")?.textContent).toBe(
      "12,50 + 3,20 + 8,90 =",
    );
    expect(container.querySelector("[data-slot=money-show]")).toBe(null);
    expect(field().getAttribute("aria-describedby")).toBe(
      "betrag-currency betrag-working",
    );
  });

  it("phoneSums=key (default) on a phone: the ＋ key, the decimal pad", () => {
    const { container } = render(Harness, { props: { touch: true } });
    expect(
      container.querySelector("[data-slot=money-field]")?.hasAttribute("data-coarse"),
    ).toBe(true);
    expect(container.querySelector("[data-slot=money-plus]")).not.toBe(null);
    expect(field().getAttribute("inputmode")).toBe("decimal");
  });

  it("phoneSums=text: the text keyboard, no ＋ key", () => {
    const { container } = render(Harness, { props: { touch: true, phoneSums: "text" } });
    expect(field().getAttribute("inputmode")).toBe("text");
    expect(container.querySelector("[data-slot=money-plus]")).toBe(null);
  });

  it("phoneSums=off: on a phone a plain amount, + is refused", () => {
    const { container } = render(Harness, { props: { touch: true, phoneSums: "off" } });
    expect(container.querySelector("[data-slot=money-plus]")).toBe(null);
    typeChars("12+");
    expect(field().value).toBe("12");
    expect(line(container).textContent).toContain("Hier gehen nur Ziffern.");
  });
});

describe("paste over a selection and the spoken question", () => {
  it("a multi-amount line pasted over a selected value keeps it and asks; the chip replaces the selection", async () => {
    const { container } = render(Harness);
    typeChars("12,50");
    field().setSelectionRange(0, field().value.length);
    paste("Summe: 48,90 EUR (davon MwSt 7,81 EUR)");
    expect(field().value).toBe("12,50");
    expect(out("value")).toBe("1250");
    const chips = [
      ...container.querySelectorAll<HTMLButtonElement>(
        "[data-slot=money-ask] [data-smart-chip]",
      ),
    ];
    expect(chips).toHaveLength(2);
    await vi.waitFor(() =>
      expect(spoken).toContain(`Meintest du 48,90${EUR} oder 7,81${EUR}?`),
    );
    await fireEvent.click(chips[0]!);
    await settle();
    expect(field().value).toBe("48,90");
    expect(out("value")).toBe("4890");
  });

  it("a paste with no amount over a selection changes nothing (#1, #6)", () => {
    const { container } = render(Harness);
    typeChars("12,50");
    field().setSelectionRange(0, field().value.length);
    paste("DE89 3704 0044 0532 0130 00");
    expect(field().value).toBe("12,50");
    expect(line(container).textContent).toContain(
      "können wir nicht als Betrag lesen.",
    );
  });

  it("the 1,234 question is spoken even when the line held the settled working", async () => {
    render(Harness);
    typeChars("2+3");
    await leave();
    spoken.length = 0;
    field().focus();
    field().setSelectionRange(0, field().value.length);
    paste("1,234");
    await vi.waitFor(() =>
      expect(
        spoken.filter((t) => t === `Meintest du 1.234,00${EUR} oder 1,23${EUR}?`),
      ).toHaveLength(1),
      // The leave's own announcement opened a 2 s window: the question waits for it.
      { timeout: 3000 },
    );
  });

  it("while a question stands, the description is the question, chip names left out", () => {
    const { container } = render(Harness);
    paste("1,234");
    expect(field().getAttribute("aria-describedby")).toBe("betrag-ask");
    expect(container.querySelector("#betrag-ask")?.textContent).toBe(
      `Meintest du 1.234,00${EUR} oder 1,23${EUR}?`,
    );
  });

  it("the live sum's description has no extra currency name", () => {
    render(Harness);
    typeChars("12+3");
    expect(field().getAttribute("aria-describedby")).toBe("betrag-hint");
  });

  it("a fifth digit after a thousands dot gets the grouping reason", () => {
    const { container } = render(Harness);
    typeChars("1.2345");
    expect(field().value).toBe("1.234");
    expect(line(container).textContent).toContain(
      "Nach dem Punkt kommen genau drei Ziffern.",
    );
  });

  it("without a max, a number beyond the field says so in words", async () => {
    const { container } = render(Harness);
    paste("99999999999999999");
    await leave();
    expect(line(container).textContent).toContain(
      "Das ist mehr, als dieses Feld rechnen kann.",
    );
  });
});

describe("the action charge (owner decision, 08.10, chargeFor / chargeOf)", () => {
  it("steady: a single amount charges, a sum being typed stays open until it settles", async () => {
    render(Harness);
    const go = screen.getByTestId("go");
    const charge = async () => {
      await tick();
      return go.getAttribute("data-charge");
    };
    expect(await charge()).not.toBe("full");
    typeChars("0");
    expect(await charge()).not.toBe("full");
    field().setSelectionRange(0, 1);
    typeChars("12,");
    // `12,` is on its way to an amount: no drain.
    typeChars("5");
    // The shell holds the bloom until the person pauses (hold before bloom).
    await new Promise((r) => setTimeout(r, 1500));
    expect(await charge()).toBe("full");
    const seen: string[] = [];
    for (const k of "+3+4") {
      typeChars(k);
      seen.push((await charge()) ?? "");
    }
    // While the sum is typed, never full and never flickering back.
    expect(seen.every((x) => x !== "full")).toBe(true);
    await leave();
    expect(await charge()).toBe("full");
  });
});

describe("misread letters, multipliers and the description", () => {
  it("„1O,50“ is never 0,50: the letter is named and 10,50 € is offered", async () => {
    const { container } = render(Harness);
    paste("1O,50");
    expect(field().value).toBe("");
    expect(out("value")).toBe("");
    const ask = container.querySelector("[data-slot=money-ask]");
    expect(ask?.textContent).toContain("„O“ ist keine Ziffer – meintest du");
    const chip = ask!.querySelector<HTMLButtonElement>("[data-smart-chip]")!;
    expect(chip.textContent?.trim()).toBe(`10,50${EUR}`);
    await fireEvent.click(chip);
    await settle();
    expect(out("value")).toBe("1050");
  });

  it("a forgotten receipt typed mid-sum is added, not swallowed", () => {
    render(Harness);
    typeChars("12,50+8,90");
    field().setSelectionRange(5, 5);
    typeChars("+3,20");
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    expect(out("value")).toBe("2460");
  });

  it("a multiplier is no amount: 3 × 4,50 is announced with its working", async () => {
    render(Harness);
    typeChars("3x4,50");
    await leave();
    await vi.waitFor(() =>
      expect(spoken).toContain(`13,50${EUR}, aus 3 mal 4,50 gerechnet.`),
    );
  });

  it("required: 0,00 € is missing, never posted as 0 Cent", async () => {
    const { container } = render(Harness);
    typeChars("0");
    await fireEvent.click(screen.getByTestId("go"));
    await settle();
    expect(out("posted")).toBe("");
    expect(line(container).textContent).toContain(
      "ist kein Betrag – wie viel soll es sein?",
    );
  });

  it("the description says the currency first, as a sentence", async () => {
    render(Harness);
    typeChars("2+3");
    await leave();
    expect(field().getAttribute("aria-describedby")).toBe(
      "betrag-currency betrag-working",
    );
    expect(document.getElementById("betrag-currency")?.textContent).toBe(
      "Betrag in Euro.",
    );
  });
});

describe("sentence wording, minor refusals and the status mark", () => {
  it("the rounding leads the sentence, so a cut at the end never takes it", async () => {
    const { container } = render(Harness);
    typeChars("100:3+1,25");
    await leave();
    const sentence = container.querySelector(".money-sentence")!.textContent!;
    expect(sentence.startsWith("Gerundet")).toBe(true);
    expect(sentence).toBe("Gerundet – aus 100 : 3 + 1,25");
  });

  it("the working is shortened at + and − only, a × or : term stays whole (minor)", async () => {
    const { container } = render(Harness);
    typeChars("12,50+3,20+8,90+10:3");
    await leave();
    expect(container.querySelector(".money-sentence")!.textContent).toContain(
      "12,50 + … + 10 : 3",
    );
  });

  it("an explicit 0 gets its own warm sentence, not the empty-field one (minor)", async () => {
    const { container } = render(Harness);
    typeChars("0");
    await leave();
    const l = line(container).textContent!;
    expect(l).toContain("kein Betrag – wie viel soll es sein?");
    expect(l).not.toContain("Das brauchen wir noch.");
  });

  it("a digit past what the field can count is refused at the key (minor)", () => {
    const { container } = render(Harness);
    typeChars("1234567890123456789");
    // 9.007.199.254.740.991 cents is the ceiling: 14 integer digits at most.
    expect(field().value.replace(/\D/g, "").length).toBeLessThanOrEqual(15);
    expect(line(container).textContent).toContain("Mehr passt hier nicht rein.");
  });

  it("+ typed right after finishing an amount steps over the operator the comma made (minor)", () => {
    render(Harness);
    typeChars("12,50+8,90");
    field().setSelectionRange(8, 8);
    typeChars("3,20+");
    expect(field().value).toBe("12,50 + 3,20 + 8,90");
    expect(out("value")).toBe("2460");
  });

  it("a sum that evaluates is as sendable as an amount: full again once it rests, no leave needed (minor)", async () => {
    render(Harness);
    const go = screen.getByTestId("go");
    typeChars("12,50+3+4");
    expect(out("verdict")).toBe("valid");
    await new Promise((r) => setTimeout(r, 1500));
    await tick();
    expect(go.getAttribute("data-charge")).toBe("full");
  });

  it("the status mark stays in the DOM with a box and is invisible while fieldCharge is none (ruling b)", () => {
    const { container } = render(Harness);
    const mark = container.querySelector<HTMLElement>("[data-slot=smart-status]")!;
    expect(mark).not.toBeNull();
    expect(container.querySelector("[data-slot=money-field]")!.getAttribute("data-charge")).toBe("none");
    expect(mark.style.display).not.toBe("none");
  });

  it("fieldCharge is forwarded: asked for, the ring is on", () => {
    const { container } = render(Harness, { props: { fieldCharge: "ring" } });
    expect(container.querySelector("[data-slot=money-field]")!.getAttribute("data-charge")).toBe("ring");
  });
});

describe("separators ending a sum and quiet zeros", () => {
  it("a sum whose last operand ends in a separator settles and sends", async () => {
    render(Harness);
    typeChars("12,50+3,");
    await leave();
    expect(field().value).toBe("15,50");
    expect(out("value")).toBe("1550");
  });

  it("a typed 0,00 keeps its sentence after leave, as 0 and 0,0 do", async () => {
    for (const [typed, props] of [
      ["0,00", {}],
      ["0,0", {}],
      ["0", {}],
      ["0,00", { size: "hero", sign: "minus" }],
      ["0,00", { size: "hero", sign: "minus", touch: true }],
    ] as const) {
      const { container, unmount } = render(Harness, { props });
      typeChars(typed);
      await leave();
      expect(line(container).textContent, typed).toContain("kein Betrag – wie viel soll es sein?");
      expect(field().getAttribute("aria-invalid"), typed).toBe("true");
      unmount();
    }
  });

  it("a lone 0 on the way to 0,50 is quiet while focused, and the sentence comes on leave (minor)", async () => {
    const { container } = render(Harness);
    typeChars("0");
    await new Promise((r) => setTimeout(r, 1500));
    expect(line(container).textContent).not.toContain("kein Betrag");
    await leave();
    expect(line(container).textContent).toContain("kein Betrag – wie viel soll es sein?");
  });
});

describe("refusal timing", () => {
  it("a refusal reason after a valid value stays 3 s, not until the typing pause settles", async () => {
    const { container } = render(Harness);
    typeChars("12,345");
    expect(field().value).toBe("12,34");
    // The pause settles the (already valid) value at about 0.9 s; the reason
    // must outlive that settle.
    await new Promise((r) => setTimeout(r, 2500));
    expect(line(container).textContent).toContain(
      "Nur zwei Nachkommastellen – Cent ist Cent.",
    );
    await new Promise((r) => setTimeout(r, 1000));
    expect(line(container).textContent).not.toContain("Nachkommastellen");
  });
});

/** Delete raw characters from..to of a plain amount in one act. */
function deleteRange(from: number, to: number) {
  const input = field();
  input.focus();
  input.setSelectionRange(from, to);
  input.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      cancelable: true,
    }),
  );
  flushSync();
}

function undoKey(shiftKey = false) {
  field().dispatchEvent(
    new KeyboardEvent("keydown", { key: "z", metaKey: true, shiftKey, cancelable: true }),
  );
  flushSync();
}

const askChips = (c: HTMLElement) => [
  ...c.querySelectorAll<HTMLButtonElement>("[data-slot=money-ask] [data-smart-chip]"),
];
const send = async () => {
  await fireEvent.click(screen.getByTestId("go"));
  await settle();
};

describe("pasteBeside: a paste with other numbers beside its amount", () => {
  const LEFT_OUT = "„Rechnung 4711“ haben wir weggelassen.";

  it("take: the amount goes in, the line says what stayed out, and it is sent", async () => {
    const { container } = render(Harness, { props: { pasteBeside: "take" } });
    paste("Rechnung 4711 250,00 €");
    expect(field().value).toBe("250,00");
    expect(out("value")).toBe("25000");
    expect(askChips(container)).toHaveLength(0);
    expect(line(container).textContent).toContain(LEFT_OUT);
    await leave();
    expect(field().value).toBe("250,00");
    await send();
    expect(out("posted")).toBe("25000");
  });

  it("take: one undo brings back what the paste replaced", () => {
    render(Harness, { props: { pasteBeside: "take", initialCents: 1250 } });
    field().focus();
    field().setSelectionRange(0, field().value.length);
    paste("Rechnung 4711 250,00 €");
    expect(field().value).toBe("250,00");
    undoKey();
    expect(field().value).toBe("12,50");
    expect(out("value")).toBe("1250");
  });

  it("ask: a selected amount stays until the chip replaces it", async () => {
    const { container } = render(Harness, {
      props: { pasteBeside: "ask", initialCents: 1250 },
    });
    field().focus();
    field().setSelectionRange(0, field().value.length);
    paste("Rechnung 4711 250,00 €");
    expect(field().value).toBe("12,50");
    await fireEvent.click(askChips(container)[0]!);
    await settle();
    expect(field().value).toBe("250,00");
  });

  it.each(["ask", "take"] as const)("%s: two amounts are a question", async (pasteBeside) => {
    const { container } = render(Harness, { props: { pasteBeside } });
    paste("48,90 davon 7,81");
    expect(field().value).toBe("");
    expect(askChips(container).map((c) => c.textContent?.trim())).toEqual([
      `48,90${EUR}`,
      `7,81${EUR}`,
    ]);
    await send();
    expect(out("posts")).toBe("0");
  });

  it("take in en-US", () => {
    render(Harness, {
      props: { pasteBeside: "take", locale: "en-US", currency: "USD" },
    });
    paste("Invoice 4711 $1,250.00");
    expect(field().value).toBe("1,250.00");
    expect(out("value")).toBe("125000");
  });

  it.each([{ disabled: true }, { readonly: true }])(
    "take: what was taken stays while the field is %o",
    async (state) => {
      const { container, rerender } = render(Harness, { props: { pasteBeside: "take" } });
      paste("Rechnung 4711 250,00 €");
      await rerender(state);
      await settle();
      expect(field().value).toBe("250,00");
      expect(askChips(container)).toHaveLength(0);
    },
  );
});

describe("groupCut: a deletion inside a group", () => {
  const ask = { groupCut: "ask", initialCents: 123400 } as const;

  it("digits: the digits stay, and nobody is asked", () => {
    const { container } = render(Harness, {
      props: { groupCut: "digits", initialCents: 123400 },
    });
    deleteRange(4, 8);
    expect(field().value).toBe("123");
    expect(out("value")).toBe("12300");
    expect(askChips(container)).toHaveLength(0);
  });

  it.each([
    [0, "123,00", "12300"],
    [1, "1,23", "123"],
  ])("ask: the text stays, and chip %i makes it %s", async (chip, text, cents) => {
    const { container } = render(Harness, { props: ask });
    deleteRange(4, 8);
    expect(field().value).toBe("1.23");
    expect(out("value")).toBe("");
    expect(askChips(container).map((c) => c.textContent?.trim())).toEqual([
      `123,00${EUR}`,
      `1,23${EUR}`,
    ]);
    await vi.waitFor(() =>
      expect(spoken).toContain(`Meintest du 123,00${EUR} oder 1,23${EUR}?`),
    );
    await fireEvent.click(askChips(container)[chip]!);
    await settle();
    expect(field().value).toBe(text);
    expect(out("value")).toBe(cents);
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(0));
  });

  it("ask: a leave decides nothing, and a submit waits for the answer", async () => {
    const { container } = render(Harness, { props: { ...ask, required: false } });
    deleteRange(4, 8);
    await leave();
    expect(field().value).toBe("1.23");
    expect(askChips(container)).toHaveLength(2);
    await send();
    await send();
    expect(out("posts")).toBe("0");
    await fireEvent.click(askChips(container)[0]!);
    await settle();
    await send();
    expect(out("posted")).toBe("12300");
  });

  it("ask: undo ends the question, redo asks it again", async () => {
    const { container } = render(Harness, { props: ask });
    deleteRange(4, 8);
    undoKey();
    expect(field().value).toBe("1.234,00");
    expect(out("value")).toBe("123400");
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(0));
    undoKey(true);
    expect(field().value).toBe("1.23");
    expect(out("value")).toBe("");
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(2));
  });

  it.each([
    ["emptied first", (el: HTMLInputElement) => deleteRange(0, el.value.length)],
    ["answered first", () => fireEvent.click(askChips(document.body)[1]!)],
  ])("ask: the same text typed anew is an amount, %s", async (_, before) => {
    const { container } = render(Harness, { props: ask });
    deleteRange(4, 8);
    await before(field());
    await settle();
    deleteRange(0, field().value.length);
    typeChars("1.23");
    expect(field().value).toBe("1.23");
    expect(out("text")).not.toContain("?");
    expect(out("value")).toBe("123");
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(0));
    // Back to the text that was cut: its question is open again.
    for (let i = 0; i < 9 && field().value !== "1.234,00"; i++) undoKey();
    expect(field().value).toBe("1.234,00");
    undoKey(true);
    expect(field().value).toBe("1.23");
    expect(out("value")).toBe("");
  });

  it("ask: a paste over all of it is the new amount", () => {
    render(Harness, { props: ask });
    deleteRange(4, 8);
    field().setSelectionRange(0, 4);
    paste("250,00");
    expect(field().value).toBe("250,00");
    expect(out("value")).toBe("25000");
  });

  it("ask: a paste over a part of the amount asks about what is left of it", async () => {
    const { container } = render(Harness, { props: ask });
    field().focus();
    field().setSelectionRange(4, 8);
    paste("250,00");
    // The question goes out with the text it is about.
    expect(out("text")).toBe("1.23?+250,00");
    expect(out("value")).toBe("");
    await fireEvent.click(askChips(container)[0]!);
    await settle();
    expect(out("text")).toBe("123,00+250,00");
    expect(out("value")).toBe("37300");
  });

  it("ask in en-US", () => {
    const { container } = render(Harness, {
      props: { ...ask, locale: "en-US", currency: "USD" },
    });
    deleteRange(4, 8);
    expect(field().value).toBe("1,23");
    expect(askChips(container).map((c) => c.textContent?.replace(/[^\d.,]/g, ""))).toEqual([
      "123.00",
      "1.23",
    ]);
  });

  it.each([{ disabled: true }, { readonly: true }])(
    "ask: nobody is asked while the field is %o",
    async (state) => {
      const { container, rerender } = render(Harness, { props: ask });
      deleteRange(4, 8);
      expect(askChips(container)).toHaveLength(2);
      await rerender(state);
      await settle();
      await vi.waitFor(() => expect(askChips(container)).toHaveLength(0));
      expect(field().value).toBe("1.23");
      expect(out("value")).toBe("");
    },
  );

  /** What the form posts without its submit guard; happy-dom fires no `formdata` of its own. */
  const formEntry = () => {
    const form = field().form!;
    const formData = new FormData(form);
    const ev = new Event("formdata");
    Object.defineProperty(ev, "formData", { value: formData });
    form.dispatchEvent(ev);
    return String(formData.get("betragCents"));
  };

  it.each([{}, { readonly: true }])(
    "ask: a post past the open question is no amount for the server (%o)",
    async (state) => {
      const { rerender } = render(Harness, { props: ask });
      deleteRange(4, 8);
      await rerender(state);
      await settle();
      expect(formEntry()).toBe("1.23?");
      expect(parseMoneyText(formEntry(), moneyConfig())).toMatchObject({
        minor: null,
        eval: { verdict: "partial" },
      });
    },
  );

  it.each(["ask", "digits"] as const)(
    "a field seeded with a text that is in question asks again (%s)",
    async (groupCut) => {
      const { container } = render(Harness, { props: { groupCut, initialText: "1.23?" } });
      await settle();
      expect(field().value).toBe("1.23");
      expect(out("value")).toBe("");
      expect(out("text")).toBe("1.23?");
      expect(askChips(container)).toHaveLength(2);
      await fireEvent.click(askChips(container)[0]!);
      await settle();
      expect(out("value")).toBe("12300");
      expect(out("text")).toBe("123,00");
    },
  );

  it("ask: the question stays when the field no longer asks about new cuts", async () => {
    const { container, rerender } = render(Harness, { props: ask });
    deleteRange(4, 8);
    await rerender({ groupCut: "digits" });
    await settle();
    expect(field().value).toBe("1.23");
    expect(out("value")).toBe("");
    expect(askChips(container)).toHaveLength(2);
  });

  it("ask: undo behind an amount from outside brings the text back with its question", async () => {
    const { container } = render(Harness, { props: ask });
    deleteRange(4, 8);
    await fireEvent.click(askChips(container)[0]!);
    await settle();
    await fireEvent.click(screen.getByTestId("seed"));
    await settle();
    undoKey();
    expect(field().value).toBe("1.23");
    expect(out("value")).toBe("");
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(2));
  });

  it("ask: an amount from outside starts afresh", async () => {
    const { container } = render(Harness, { props: ask });
    deleteRange(4, 8);
    await fireEvent.click(screen.getByTestId("seed"));
    await settle();
    expect(field().value).toBe("50,00");
    await vi.waitFor(() => expect(askChips(container)).toHaveLength(0));
  });
});
