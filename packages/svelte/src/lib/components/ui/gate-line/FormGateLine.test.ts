import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import FormGateLine, {
  gapItems,
  GATE_GAP_CLASS,
  type FormGateLineProps,
} from "./FormGateLine.svelte";
import Provided from "./FormGateLine.test.svelte";
import { GATE_GRAMMAR, GATE_WRONG_MARK } from "./grammar.js";

afterEach(() => cleanup());

const line = () => document.querySelector<HTMLElement>('[data-slot="form-gate-line"]')!;
const gapButtons = () =>
  [...document.querySelectorAll<HTMLButtonElement>('[data-slot="form-gate-gap"]')];

// The chip grammar is GateReason's chip: the field corner (--field-radius,
// else --au-radius-control), the meta type role and the warn tone's own tint, edge
// and text tokens (no alpha mix), so option B is one chip in the kit.
const CHIP_BASE =
  "flex items-start gap-1.5 rounded-(--field-radius,var(--au-radius-control)) border px-3 py-2 text-meta font-semibold";
const CHIP_MISSING =
  "border-severity-warn-edge bg-severity-warn-tint text-severity-warn-text";

describe("FormGateLine — grammar", () => {
  it("ships the meta line: no tint, no edge, no amber, the hourglass", () => {
    expect(GATE_GRAMMAR).toBe("meta");
    render(FormGateLine, { props: { ok: false, text: "Fehlt noch: Kategorie" } });
    const cls = line().className;
    expect(line().dataset.grammar).toBe("meta");
    expect(cls).toContain("text-meta");
    expect(cls).toContain("text-ink-700");
    expect(cls).not.toMatch(/warn|tint|border/);
    expect(line().querySelector("svg")!.getAttribute("class")).toContain("hourglass");
  });

  it("the met state is a line in success ink, not a chip", () => {
    render(FormGateLine, { props: { ok: true, text: "Alles da" } });
    const cls = line().className;
    expect(cls).toContain("text-severity-success-text");
    expect(cls).not.toContain("bg-severity-success-tint");
  });
});

describe("FormGateLine — wrong", () => {
  const icon = () => line().querySelector("svg")!.getAttribute("class") ?? "";

  it("a wrong value wears the warn triangle in warn ink; the words stay quiet ink", () => {
    expect(GATE_WRONG_MARK).toBe("warn");
    render(FormGateLine, { props: { ok: false, wrong: true, text: "Stimmt noch nicht: IBAN." } });
    expect(line().dataset.wrong).toBe("true");
    expect(line().className).toContain("text-ink-700");
    expect(icon()).toContain("triangle-alert");
    expect(icon()).toContain("text-severity-warn-text");
  });

  it("the hourglass option keeps one mark for missing and wrong", () => {
    render(FormGateLine, {
      props: { ok: false, wrong: true, wrongMark: "hourglass", text: "Stimmt noch nicht: IBAN." },
    });
    expect(icon()).toContain("hourglass");
    expect(icon()).toContain("text-ink-500");
  });

  it("a missing value keeps the hourglass, and ok ignores wrong", () => {
    render(FormGateLine, { props: { ok: false, text: "Fehlt noch: Betrag." } });
    expect(icon()).toContain("hourglass");
    expect(line().dataset.wrong).toBeUndefined();
    cleanup();
    render(FormGateLine, { props: { ok: true, wrong: true, text: "Passt." } });
    expect(line().dataset.wrong).toBeUndefined();
    expect(icon()).toContain("circle-check");
  });
});

describe("FormGateLine — caution (a soft stop held the press)", () => {
  it("ready but worth a look: warn ink and the triangle, still ok", () => {
    render(FormGateLine, { props: { ok: true, caution: true, text: "Kleiner Tippfehler?" } });
    expect(line().dataset.ok).toBe("true");
    expect(line().dataset.caution).toBe("true");
    expect(line().className).toContain("text-severity-warn-text");
    expect(line().className).not.toContain("text-severity-success-text");
    expect(line().querySelector("svg")!.getAttribute("class")).toContain("triangle-alert");
  });

  it("a missing field is never a caution: caution needs ok", () => {
    render(FormGateLine, { props: { ok: false, caution: true, text: "Fehlt noch: Name" } });
    expect(line().dataset.caution).toBeUndefined();
    expect(line().querySelector("svg")!.getAttribute("class")).toContain("hourglass");
  });

  it("the chip grammar wears the warn chip", () => {
    render(FormGateLine, { props: { ok: true, caution: true, grammar: "chip", text: "x" } });
    expect(line().className).toContain(CHIP_MISSING);
  });
});

describe("FormGateLine — chip grammar", () => {
  it("names no literal corner: the radius follows the field role and the brand", () => {
    render(FormGateLine, { props: { ok: false, text: "x", grammar: "chip" } });
    expect(line().className).not.toContain("rounded-[");
    expect(line().className).toContain("rounded-(--field-radius,var(--au-radius-control))");
  });

  it("missing: byte-identical classes, amber, polite status", () => {
    render(FormGateLine, {
      props: { ok: false, text: "Fehlt noch: Kategorie", grammar: "chip" },
    });
    expect(line().className).toBe(`${CHIP_BASE} ${CHIP_MISSING}`);
    expect(line().getAttribute("role")).toBe("status");
    expect(line().getAttribute("aria-live")).toBe("polite");
    expect(line().dataset.ok).toBe("false");
    expect(line().dataset.mode).toBe("text");
    expect(line().textContent!.trim()).toBe("Fehlt noch: Kategorie");
  });

  it("ok: same geometry, but the success family instead of the Einnahme identity token", () => {
    render(FormGateLine, { props: { ok: true, text: "Alles da", grammar: "chip" } });
    const cls = line().className;
    expect(cls.startsWith(CHIP_BASE)).toBe(true);
    expect(cls).toContain("bg-severity-success-tint");
    expect(cls).toContain("text-severity-success-text");
    expect(cls).toContain("border-severity-success-edge");
    expect(cls).not.toMatch(/einnahme/);
  });
});

describe("FormGateLine — count mode", () => {
  const onjump = () => {};

  it("renders the count and one button per gap, in order (core default: English)", () => {
    render(FormGateLine, { props: { gaps: ["Kund:in", "Betrag", "Datum"], onjump } });
    expect(line().dataset.mode).toBe("count");
    expect(
      document.querySelector('[data-slot="form-gate-count"]')!.textContent,
    ).toBe("3 still open");
    expect(gapButtons().map((b) => b.textContent)).toEqual(["Kund:in", "Betrag", "Datum"]);
    for (const b of gapButtons()) expect(b.getAttribute("type")).toBe("button");
  });

  it("reads as one sentence in the pack's list form (German pack via provider)", () => {
    render(Provided, { props: { gaps: ["Kund:in", "Betrag", "Datum"], onjump } });
    // Real space text nodes between the flex items: copy and AT read the
    // sentence exactly as written, joining word included.
    expect(line().textContent!.trim()).toBe("Noch 3 offen · Kund:in, Betrag und Datum");
    const word = document.querySelector('[data-slot="form-gate-word"]')!;
    expect(word.textContent).toBe("und");
    expect(word.closest('[aria-hidden="true"]')).toBeNull();
    for (const t of document.querySelectorAll('[data-slot="form-gate-tail"]'))
      expect(t.closest('[aria-hidden="true"]')).toBeNull();
    expect(gapButtons().map((b) => b.textContent)).toEqual(["Kund:in", "Betrag", "Datum"]);
  });

  it("core list form: commas only, each comma glued to the name before it", () => {
    render(FormGateLine, { props: { gaps: ["A", "B", "C"], onjump } });
    const tails = gapButtons().map((b) => b.nextElementSibling?.textContent ?? "");
    expect(tails).toEqual([",", ",", ""]);
    expect(document.querySelector('[data-slot="form-gate-divider"]')!.textContent).toBe("·");
  });

  it("divider and list form come from the pack, per key", () => {
    render(FormGateLine, {
      props: {
        gaps: ["A", "B"],
        onjump,
        messages: {
          gateDivider: "—",
          listParts: (names: string[]) => [
            { type: "element", value: names[0]! },
            { type: "literal", value: " / " },
            { type: "element", value: names[1]! },
          ],
        },
      },
    });
    expect(document.querySelector('[data-slot="form-gate-divider"]')!.textContent).toBe("—");
    // " / " has no leading mark, so "/" is an item of its own between the names.
    expect(line().textContent!.trim()).toBe("2 still open — A / B");
  });

  it("a gap with a target puts focus on its field by itself", async () => {
    document.body.insertAdjacentHTML("beforeend", '<input id="fgl-iban" />');
    const gaps = [
      { label: "Amount", target: "fgl-amount" },
      { label: "IBAN", target: "fgl-iban" },
    ];
    const { rerender } = render(FormGateLine, { props: { gaps } });
    expect(gapButtons().map((b) => b.textContent)).toEqual(["Amount", "IBAN"]);
    await fireEvent.click(gapButtons()[1]!);
    const field = document.getElementById("fgl-iban")!;
    expect(document.activeElement).toBe(field);
    // A page that has to show the field first jumps itself.
    const onJump = vi.fn();
    await rerender({ gaps, onJump });
    gapButtons()[1]!.focus();
    await fireEvent.click(gapButtons()[1]!);
    expect(onJump).toHaveBeenCalledWith(1);
    expect(document.activeElement).not.toBe(field);
    field.remove();
  });

  it("calls onJump(index) for gaps that are only names", async () => {
    const onJump = vi.fn();
    render(FormGateLine, { props: { gaps: ["A", "B", "C", "D"], onJump } });
    await fireEvent.click(gapButtons()[2]!);
    expect(onJump).toHaveBeenCalledWith(2);
  });

  it("calls the old name onjump(index) on click", async () => {
    const onjump = vi.fn();
    render(FormGateLine, { props: { gaps: ["A", "B", "C", "D"], onjump } });
    await fireEvent.click(gapButtons()[2]!);
    expect(onjump).toHaveBeenCalledWith(2);
  });

  it("calls onjump(index) on Enter, as a native button does", async () => {
    const onjump = vi.fn();
    render(FormGateLine, { props: { gaps: ["A", "B"], onjump } });
    const b = gapButtons()[1]!;
    b.focus();
    expect(document.activeElement).toBe(b);
    // Real browsers turn Enter on a <button> into a click; happy-dom does not
    // synthesise it, so the test sends the key and the click the browser would.
    await fireEvent.keyDown(b, { key: "Enter" });
    await fireEvent.click(b);
    expect(onjump).toHaveBeenCalledWith(1);
  });

  it("a messages prop overrides one key over the pack in effect", () => {
    render(Provided, {
      props: { gaps: ["A"], onjump, messages: { gateCount: (n: number) => `${n} left` } },
    });
    expect(document.querySelector('[data-slot="form-gate-count"]')!.textContent).toBe("1 left");
  });

  it("the gaps are the state: empty is done, never an empty amber pill", () => {
    render(FormGateLine, { props: { gaps: [], onjump } });
    expect(line().dataset.ok).toBe("true");
    expect(line().className).toContain("text-severity-success-text");
    expect(line().textContent!.trim()).toBe("All set");
    cleanup();
    render(FormGateLine, { props: { gaps: ["A"], onjump } });
    expect(line().dataset.ok).toBe("false");
    expect(line().className).toContain("text-ink-700");
  });

  it("ok passed with gaps is ignored at runtime too (the type forbids it)", () => {
    render(FormGateLine, {
      // A caller that bypasses the type: the stale flag must not win.
      props: { ok: false, gaps: [], onjump } as unknown as FormGateLineProps,
    });
    expect(line().dataset.ok).toBe("true");
    expect(line().textContent!.trim()).toBe("All set");
  });

  it("once done, shows the text and no gap buttons", () => {
    render(FormGateLine, { props: { gaps: [], onjump, text: "Alles da – bereit." } });
    expect(gapButtons().length).toBe(0);
    expect(line().textContent!.trim()).toBe("Alles da – bereit.");
  });

  it("once ok without text, never renders an empty pill: it says the pack's gateDone", () => {
    render(FormGateLine, { props: { gaps: [], onjump } });
    expect(line().textContent!.trim()).toBe("All set");
    cleanup();
    render(Provided, { props: { gaps: [], onjump } });
    expect(line().textContent!.trim()).toBe("Alles da");
  });
});

describe("FormGateLine — wrapped hit areas", () => {
  const onjump = () => {};

  it("layers the hit areas under every text box: isolated pill, negative z on both pseudos", () => {
    render(FormGateLine, { props: { gaps: ["A", "B", "C", "D"], onjump } });
    expect(line().className).toContain("isolate");
    for (const b of gapButtons()) expect(b.className).toBe(GATE_GAP_CLASS);
    expect(GATE_GAP_CLASS).toContain("after:-z-2");
    expect(GATE_GAP_CLASS).toContain("after:-inset-y-3.5");
    // A short name („IBAN“) still offers a finger 44 px across.
    expect(GATE_GAP_CLASS).toContain("after:w-[max(100%_+_0.5rem,2.75rem)]");
    expect(GATE_GAP_CLASS).toContain("before:-z-1");
    // ::before reaches exactly half the row gap below: rows split at the middle.
    expect(GATE_GAP_CLASS).toContain("before:-bottom-[calc(var(--gate-row-gap)/2)]");
  });

  it("rows sit 24px apart under a coarse pointer (row gap 8px)", () => {
    render(FormGateLine, { props: { gaps: ["A", "B"], onjump } });
    const list = document.querySelector('[data-slot="form-gate-list"]')!;
    expect(list.className).toContain("gap-y-(--gate-row-gap)");
    expect(list.className).toContain("pointer-coarse:[--gate-row-gap:--spacing(2)]");
  });

  it("text mode stays byte-identical: no isolate, no list", () => {
    render(FormGateLine, { props: { ok: false, text: "x" } });
    expect(line().className).not.toContain("isolate");
  });
});

describe("gapItems()", () => {
  it("glues trailing punctuation to the name and gives a joining word its own item", () => {
    const parts = new Intl.ListFormat("en", { type: "conjunction", style: "long" }).formatToParts([
      "A",
      "B",
      "C",
    ]) as { type: "element" | "literal"; value: string }[];
    expect(gapItems(parts, ["A", "B", "C"])).toEqual([
      { index: 0, name: "A", tail: "," },
      { index: 1, name: "B", tail: "," },
      { word: "and" },
      { index: 2, name: "C", tail: "" },
    ]);
  });
});
