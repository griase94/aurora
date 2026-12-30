import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { tick } from "svelte";
import {
  render,
  cleanup,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/svelte";
import { typeInto } from "../smart-field/still.js";
import AmountField, { type AmountFieldProps } from "./AmountField.svelte";
import SignCaption, { type SignCaptionProps } from "./SignCaption.svelte";
import { signCaptionText } from "./index.js";
import DateField from "./DateField.svelte";
import UnifiedDateField, { HERO_DATE_ANATOMY } from "../date-field/DateField.svelte";
import { HERO_WRAP, HERO_WRAP_ERROR, HERO_INPUT, HERO_MASK } from "./hero-field-class.js";
import { cn } from "../../../utils.js";
import HeroPair, { HERO_PAIR_LAYOUT, HERO_PAIR_COLUMNS, HERO_PAIR_BETRAG_FIGURE } from "./HeroPair.svelte";
import HeroPairHarness from "./HeroPair.test.svelte";
import { posted, renderInForm } from "../../../test-support/posted.test.helpers";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback, signCaptionMessagesDe } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

describe("Hero-Field-Familie", () => {
  it("Focus is the focus-ring outline, invalid only the red border", () => {
    expect(HERO_WRAP).toContain("has-[input:focus-visible]:focus-ring");
    // No box-shadow ring and no halo: either can be repainted by the
    // invalid state, which is how a focused invalid field turned fully red.
    expect(HERO_WRAP).not.toMatch(/:ring-|:shadow-/);
    // The critical MARK role: the fill in Light, the reading tone in Dark,
    // the same red as the in-shell icon and the message.
    expect(HERO_WRAP_ERROR).toMatch(/^border-severity-critical-accent( |$)/);
    expect(HERO_WRAP_ERROR).not.toMatch(/ring-destructive|shadow-|ring-/);
  });

  it("The edge is the field edge, not the booking type's accent", () => {
    expect(HERO_WRAP).toContain("border-field-edge");
    expect(HERO_WRAP).not.toMatch(/--hero-accent/);
    // The invalid edge holds under the pointer too.
    expect(HERO_WRAP_ERROR).toContain("hover:not-has-[input:disabled]:border-severity-critical-accent");
  });

  it("the ground: the app's colour, else the card's well, else the ground of every field, in all three shells", () => {
    const chain = "var(--au-field-hero-surface,var(--au-field-hero-ground,var(--au-field-ground)))";
    expect(HERO_WRAP).toContain(`bg-[${chain}]`);
    const source = (path: string) =>
      readFileSync(join(process.cwd(), "packages/svelte/src/lib", path), "utf8").replace(/\s+/g, "");
    for (const file of ["money-field/MoneyField.svelte", "date-field/SmartDateField.svelte"])
      expect(source(`components/ui/${file}`), file).toContain(`:${chain};`);
  });

  it("a card sets the well, a scope and a quiet fill take it back, in that order, and a scope of data-aurora-fields in the card reads it again", () => {
    const css = readFileSync(
      join(process.cwd(), "packages/svelte/src/lib/styles/surfaces-chrome.css"),
      "utf8",
    ).replace(/\/\*[\s\S]*?\*\//g, "");
    const again = css.indexOf(":where([data-aurora-fields])");
    expect(css.slice(again).match(/--au-field-hero-ground:\s*([^;]+);/)?.[1]).toBe("var(--au-field-hero-well)");
    expect(css.slice(css.indexOf("}", again)), "the last word on the hero ground").not.toContain("--au-field-hero-ground");
    const plain = css.slice(0, css.lastIndexOf("}", again));
    const rules = [...plain.matchAll(/:where\(([^{}]*)\)\s*\{\s*--au-field-hero-ground:\s*([^;]+);/g)].map(
      (m) => [m[1]!.replace(/\s+/g, " ").trim(), m[2]!] as const,
    );
    expect(rules.map(([, value]) => value)).toEqual(["initial", "var(--au-field-hero-well)", "initial"]);
    const selectors = rules.map(([list]) => list.split(",").map((s) => s.trim()));
    expect(selectors).toEqual([
      ["[data-aurora-brand]", "[data-theme]"],
      [
        ".shadow-elev-1",
        ".shadow-elev-2",
        ".shadow-elev-3",
        ".shadow-elev-4",
        '[data-slot="dialog-content"]',
        '[data-slot="sheet-content"]',
        '[data-slot="popover-content"]',
      ],
      [".bg-muted", ".bg-accent", ".bg-secondary", ".bg-wash"],
    ]);
    // Declared nowhere, or a field could not tell that an app set it.
    expect(css).not.toMatch(/--au-field-hero-surface\s*:/);
  });

  it("The figure is sized from its field (container query), 18 to 24px", () => {
    expect(HERO_WRAP).toMatch(/(^| )@container( |$)/);
    expect(HERO_INPUT).toContain("text-[clamp(1.125rem,8cqi,1.5rem)]");
    // Below a 12rem shell the figure steps down a role instead of clipping.
    expect(HERO_INPUT).toContain("@max-[10.5rem]:text-lead");
    expect(HERO_INPUT).toContain("sm:@max-[12rem]:text-lead");
  });

  it("A date's mask is quieter than a figure: the same size, in the plain weight", () => {
    const date = cn(HERO_INPUT, HERO_MASK).split(" ");
    expect(date).toContain(
      "placeholder:font-[weight:var(--au-date-mask-weight,400)]",
    );
    expect(date).not.toContain("placeholder:font-semibold");
    // One size for the pair, empty too, unless an app scales the mask down.
    expect(date.filter((c) => c.startsWith("placeholder:text-["))).toEqual([
      "placeholder:text-[length:max(0.9375rem,clamp(0.9375rem,8cqi,1.5rem)_*_var(--au-date-mask-scale,1))]",
    ]);
    expect(date).toContain("placeholder:text-placeholder");
    // „0,00" is a figure and keeps its weight.
    expect(HERO_INPUT).toContain("placeholder:font-semibold");
  });

  it("forced colours: the shell's ring is the only one (the input opts out of the forced outline)", () => {
    expect(HERO_INPUT).toContain("forced-colors:forced-color-adjust-none");
    expect(HERO_INPUT).toContain("forced-colors:[--focus-forced:transparent]");
    // Opted out of forcing, the text takes the system colours by hand.
    expect(HERO_INPUT).toContain("forced-colors:text-[CanvasText]");
  });

  it("the container shell declares an intrinsic width and never a min-width floor", () => {
    // Size containment ignores the content, so a shrink-to-fit parent needs
    // a declared intrinsic width ...
    expect(HERO_WRAP).toContain("[contain-intrinsic-inline-size:9.5rem]");
    expect(HERO_WRAP).toContain("sm:[contain-intrinsic-inline-size:11rem]");
    // ... but a min-width floor overflowed the grid-cols-2 hero pair at 320
    // and 375: a definite column may be narrower.
    expect(HERO_WRAP).toMatch(/(^| )min-w-0( |$)/);
    expect(HERO_WRAP).not.toMatch(/min-w-\[/);
  });

  it("Ui/date-field DateField size=hero is the hero date; the shim renders the same", () => {
    render(UnifiedDateField, { props: { name: "datum", size: "hero" } });
    const unified = screen.getByTestId("date-field").className;
    expect(screen.getByTestId("date-field-input")).toBeTruthy();
    cleanup();
    render(DateField, { props: { name: "datum" } });
    expect(screen.getByTestId("date-field").className).toBe(unified);
    cleanup();
    render(UnifiedDateField, { props: { name: "datum" } });
    expect(screen.queryByTestId("date-field")).toBeNull();
    expect(screen.getByTestId("datefield-input")).toBeTruthy();
  });

  it("the Betrag is MoneyField's hero, in its money accent", () => {
    render(AmountField, {
      props: { name: "cents", direction: "in", sign: "plus" },
    });
    const field = document.querySelector(
      '[data-slot="money-field"]',
    ) as HTMLElement;
    expect(field.dataset.size).toBe("hero");
    expect(field.hasAttribute("data-signed")).toBe(true);
    expect(field.getAttribute("style")).toContain(
      "--money-accent: var(--einnahme-ink-aa)",
    );
  });

  const accentOf = (props: Partial<AmountFieldProps>) => {
    cleanup();
    render(AmountField, { props: { name: "cents", ...props } });
    return document
      .querySelector<HTMLElement>('[data-slot="money-field"]')!
      .style.getPropertyValue("--money-accent");
  };

  it("an amount without a direction is neutral: ink, no sign, nothing said about one", () => {
    expect(accentOf({})).toBe("var(--ink-900)");
    const field = document.querySelector('[data-slot="money-field"]')!;
    expect(field.hasAttribute("data-signed")).toBe(false);
    expect(document.body.textContent).not.toContain("gebucht");
  });

  it("direction picks the accent, and the old words of `type` still do", () => {
    const accents = {
      out: "var(--type-ausgabe)",
      in: "var(--einnahme-ink-aa)",
      gift: "var(--type-spende)",
      neutral: "var(--ink-900)",
    } as const;
    const words = { ausgabe: "out", einnahme: "in", spende: "gift", neutral: "neutral" } as const;
    for (const type of ["ausgabe", "einnahme", "spende", "neutral"] as const) {
      const direction = words[type];
      expect(accentOf({ direction }), direction).toBe(accents[direction]);
      expect(accentOf({ type }), type).toBe(accents[direction]);
    }
    expect(accentOf({ direction: "gift", type: "ausgabe" }), "direction wins").toBe(accents.gift);
  });

  it("the sign caption takes the same words, old and new", () => {
    const caption = (props: SignCaptionProps) => {
      cleanup();
      const { container } = render(SignCaption, { props });
      const el = container.querySelector<HTMLElement>('[data-slot="sign-caption"]')!;
      return [el.dataset["direction"], el.dataset["type"], el.textContent?.trim()];
    };
    const out = ["out", "ausgabe", "Wird als Ausgabe mit Minus gebucht."];
    expect(caption({ direction: "out" })).toEqual(out);
    expect(caption({ type: "ausgabe" })).toEqual(out);
    expect(caption({ direction: "gift" })[2]).toBe("Wird als Spende mit Plus gebucht.");
    for (const [old, word] of [["ausgabe", "out"], ["einnahme", "in"], ["spende", "gift"]] as const)
      expect(signCaptionText(old), old).toBe(signCaptionText(word));
  });

  it("a message pack that still reads `type` keeps its words", () => {
    const { container } = render(SignCaption, {
      props: { direction: "in", messages: { caption: ({ type }) => ["", type, ""] } },
    });
    expect(container.textContent?.trim()).toBe("einnahme");
  });

  it("a read-only Betrag stays, cannot be changed and is still submitted", () => {
    const { container } = render(AmountField, { props: { name: "cents", value: "42,80", readonly: true } });
    const input = container.querySelector<HTMLInputElement>("[data-slot=smart-input]")!;
    expect([input.readOnly, input.disabled, input.value]).toEqual([true, false, "42,80"]);
    const cents = container.querySelector<HTMLInputElement>('input[name="cents"]')!;
    expect([cents.value, cents.disabled]).toEqual(["4280", false]);
  });

  it("a disabled Betrag drops its accent (sign, figure and € in the disabled ink)", () => {
    render(AmountField, { props: { name: "cents", disabled: true } });
    const field = document.querySelector(
      '[data-slot="money-field"]',
    ) as HTMLElement;
    expect(field.getAttribute("style") ?? "").not.toContain("--money-accent");
  });

  it("the paired date is the Betrag's twin figure by default", () => {
    expect(HERO_DATE_ANATOMY).toBe("figure");
    render(DateField, { props: { name: "datum" } });
    const wrap = screen.getByTestId("date-field");
    // The smart engine (DATE_ENGINE): the hero shell at the Betrag's 56px,
    // the calendar glyph leading, the date a bold right-aligned figure.
    const shell = wrap.querySelector('[data-slot="smart-shell"]');
    expect(shell?.getAttribute("data-size")).toBe("hero");
    expect(wrap.querySelector('[data-slot="date-field-glyph"], .date-figure-trigger')).not.toBeNull();
  });

  it("the field grammar at the hero's 56px stays one prop away", () => {
    render(DateField, { props: { name: "datum", heroAnatomy: "field" } });
    const wrap = screen.getByTestId("date-field");
    const input = screen.getByTestId("date-field-input");
    // No hero shell and no display figure: the Betrag stays the only figure.
    expect(wrap.hasAttribute("data-hero-shell")).toBe(false);
    expect(input.className).not.toMatch(/(^| )font-bold( |$)/);
    // The field shell at the pair size, which smart-field.css holds at the
    // hero shell's 56px (3.5rem).
    const shell = wrap.querySelector('[data-slot="smart-shell"]');
    expect(shell?.getAttribute("data-size")).toBe("pair");
    expect(HERO_WRAP).toContain("min-h-[calc(3.5rem*var(--field-box,1))]");
  });

  it("the mask engine's paired date keeps the same field grammar", () => {
    render(DateField, { props: { name: "datum", engine: "mask", heroAnatomy: "field" } });
    const wrap = screen.getByTestId("date-field");
    const input = screen.getByTestId("date-field-input");
    expect(wrap.hasAttribute("data-hero-shell")).toBe(false);
    expect(input.className).not.toMatch(/(^| )font-bold( |$)/);
    expect(input.className).not.toMatch(/(^| )text-right( |$)/);
    expect(input.className.split(/\s+/)).toEqual(expect.arrayContaining(["h-14", "min-h-[calc(3.5rem*var(--field-box,1))]"]));
  });

  it("invariant: the mask engine's figure DateField keeps the HERO_WRAP anatomy MoneyField's hero was built on", () => {
    render(DateField, {
      props: { name: "datum", heroAnatomy: "figure", engine: "mask" },
    });
    const dateWrap = screen.getByTestId("date-field");
    for (const cls of HERO_WRAP.split(/\s+/).filter(Boolean)) {
      expect(dateWrap.className).toContain(cls);
    }
  });

  it("the smart engine's figure DateField is the hero shell at the Betrag's height", () => {
    render(DateField, { props: { name: "datum", heroAnatomy: "figure" } });
    const shell = screen.getByTestId("date-field").querySelector('[data-slot="smart-shell"]');
    expect(shell?.getAttribute("data-size")).toBe("hero");
  });

  describe("AmountField (a skin of MoneyField)", () => {
    const hiddenOf = (container: HTMLElement, name = "betragCents") =>
      (
        container.querySelector(
          `input[type="hidden"][name="${name}"]`,
        ) as HTMLInputElement
      ).value;
    /** Types one character at a time, as a person does (InputEvent insertText). */
    async function type(input: HTMLInputElement, text: string) {
      for (const ch of text) {
        typeInto(input, ch);
        await tick();
      }
    }

    it("parses a German amount into the hidden cents input", async () => {
      const { container } = render(AmountField, {
        props: { name: "betragCents" },
      });
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await type(input, "12,50");
      expect(hiddenOf(container)).toBe("1250");
    });

    it('reads its seed like a paste: "12" is 12,00 €, never 12 cents', () => {
      const { container } = render(AmountField, {
        props: { name: "betragCents", value: "12" },
      });
      expect(hiddenOf(container)).toBe("1200");
    });

    it("refuses letters at the caret: nothing reaches the cents", async () => {
      const { container } = render(AmountField, {
        props: { name: "betragCents", required: true },
      });
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await type(input, "abc");
      expect(input.value).toBe("");
      expect(hiddenOf(container)).toBe("");
    });

    it("renders the € suffix", () => {
      render(AmountField, { props: { name: "cents" } });
      expect(screen.getAllByText(/€/).length).toBeGreaterThan(0);
    });

    // As MoneyField says it: a third decimal is refused at the caret
    // with its reason, never rounded into the cents and never silent.
    it("refuses a third decimal and says why", async () => {
      const { container } = render(AmountField, {
        props: { name: "betragCents" },
      });
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await type(input, "12,34");
      expect(hiddenOf(container)).toBe("1234");
      await type(input, "5");
      expect(input.value).toBe("12,34");
      expect(hiddenOf(container)).toBe("1234");
      await waitFor(() =>
        expect(container.textContent).toContain(
          "Nur zwei Nachkommastellen – Cent ist Cent.",
        ),
      );
    });

    it("refuses a Betrag above the cap the server keeps", async () => {
      const { container } = render(AmountField, {
        props: { name: "betragCents" },
      });
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "10000000" } });
      expect(hiddenOf(container)).toBe("");
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(container.textContent).toContain("Höchstens 9.999.999,99");
    });

    it("takes the cap a caller names (a Beitragssatz)", async () => {
      const { container } = render(AmountField, {
        props: { name: "betrag", size: "field", max: 10_000_000 },
      });
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "100000,01" } });
      expect(hiddenOf(container, "betrag")).toBe("");
      expect(container.textContent).toContain("Höchstens 100.000,00");
    });

    it("tells onchange the cents on a change, never on mount", async () => {
      const seen: (number | null)[] = [];
      render(AmountField, {
        props: {
          name: "c",
          value: "5,00",
          onchange: (c: number | null) => seen.push(c),
        },
      });
      expect(seen).toEqual([]);
      const input = screen.getByTestId("amount-field-input") as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "50,00" } });
      expect(seen.at(-1)).toBe(5000);
    });
  });

  describe("DateField", () => {
    it("posts a valid TT.MM.JJJJ date as ISO (the smart engine's formdata)", async () => {
      const { form } = renderInForm(DateField, { name: "datum" });
      const input = screen.getByTestId("date-field-input") as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "15.03.2026" } });
      await fireEvent.blur(input);
      expect(posted(form).get("datum")).toBe("2026-03-15");
    });

    it("rejects an invalid calendar date (30.02.2026) and flags invalid on leave", async () => {
      const { form } = renderInForm(DateField, { name: "datum" });
      const input = screen.getByTestId("date-field-input") as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "30.02.2026" } });
      await fireEvent.blur(input);
      // No ISO date for it: the form posts the text, the server refuses it.
      expect(posted(form).get("datum")).not.toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("the mask engine commits ISO to its hidden input on blur", async () => {
      const { container } = render(DateField, { props: { name: "datum", engine: "mask" } });
      const input = screen.getByTestId("date-field-input");
      await fireEvent.input(input, { target: { value: "15.03.2026" } });
      await fireEvent.blur(input);
      const hidden = container.querySelector(
        'input[type="hidden"][name="datum"]',
      ) as HTMLInputElement;
      expect(hidden.value).toBe("2026-03-15");
    });
  });
});

describe("SignCaption", () => {
  const caption = (props: { direction: "out"; indicator?: "none" | "dot" }) =>
    render(SignCaption, { props }).container.querySelector<HTMLElement>(
      '[data-slot="sign-caption"]',
    )!;

  it("is an ordinary sentence with nothing set: no dot, no bold word", () => {
    const el = caption({ direction: "out" });
    expect(el.querySelector("b")).toBeNull();
    expect(el.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(el.textContent?.trim()).toBe(
      signCaptionText("out", signCaptionMessagesDe),
    );
  });

  it('indicator="dot" sets the kind in bold with the money dot before it', () => {
    const el = caption({ direction: "out", indicator: "dot" });
    const bold = el.querySelector("b")!;
    expect(bold.querySelector('[aria-hidden="true"]')!.className).toContain(
      "bg-money-expense",
    );
    expect(el.textContent?.trim()).toBe(
      signCaptionText("out", signCaptionMessagesDe),
    );
  });
});

describe("HeroPair", () => {
  it("ships `below-md`: one column on a phone, side by side from md only where the row holds a whole date in each half", () => {
    expect(HERO_PAIR_LAYOUT).toBe("below-md");
    // 28rem: below it a refused „30.11.2026" clipped its half at the
    // Betrag's 18px (measured 404 to 443px rows); the container query keeps
    // a narrow row (the 242px second panel at 1440) stacked at any viewport.
    expect(HERO_PAIR_COLUMNS["below-md"]).toBe("grid-cols-1 md:@min-[28rem]:grid-cols-2");
    render(HeroPair, { props: {} });
    const outer = document.querySelector('[data-slot="hero-pair"]') as HTMLElement;
    expect(outer.className).toMatch(/(^| )@container( |$)/);
    expect(outer.dataset.layout).toBe("below-md");
    const grid = (outer.firstElementChild as HTMLElement).className.split(/\s+/);
    expect(grid).toContain("grid-cols-1");
    expect(grid).toContain("md:@min-[28rem]:grid-cols-2");
    // No phone-width pairing rule is left in the shipped layout.
    expect(grid.some((c) => /^(max-sm|sm):.*grid-cols-2$/.test(c))).toBe(false);
  });

  it("the date figure takes the Betrag's figure size, and follows it (one size)", async () => {
    render(HeroPairHarness, { props: {} });
    const outer = document.querySelector('[data-slot="hero-pair"]') as HTMLElement;
    const grid = outer.firstElementChild as HTMLElement;
    const figure = outer.querySelector(HERO_PAIR_BETRAG_FIGURE) as HTMLElement;
    expect(figure).not.toBeNull();
    // The Betrag's fit of a long amount lands as an inline size; the pair
    // publishes whatever the Betrag's figure resolves to.
    figure.style.fontSize = "17px";
    await waitFor(() => expect(grid.style.getPropertyValue("--hero-figure-size")).toBe("17px"));
    expect(grid.hasAttribute("data-figure-size")).toBe(true);
    figure.style.fontSize = "14px";
    await waitFor(() => expect(grid.style.getPropertyValue("--hero-figure-size")).toBe("14px"));
  });

  it("a caller's style on the pair never writes over the shared size", async () => {
    const { rerender } = render(HeroPairHarness, { props: { style: "margin-top: 0px" } });
    const outer = document.querySelector('[data-slot="hero-pair"]') as HTMLElement;
    const figure = outer.querySelector(HERO_PAIR_BETRAG_FIGURE) as HTMLElement;
    figure.style.fontSize = "17px";
    const size = () => (outer.querySelector("[data-figure-size]") as HTMLElement | null)?.style.getPropertyValue("--hero-figure-size");
    await waitFor(() => expect(size()).toBe("17px"));
    // A re-render with a new style rewrites the outer element's style attribute.
    await rerender({ style: "margin-top: 1px" });
    await tick();
    expect(outer.style.marginTop).toBe("1px");
    expect(size()).toBe("17px");
  });

  it("a pair without a Betrag publishes no figure size", () => {
    render(HeroPair, { props: {} });
    const outer = document.querySelector('[data-slot="hero-pair"]') as HTMLElement;
    expect(outer.hasAttribute("data-figure-size")).toBe(false);
    expect((outer.firstElementChild as HTMLElement).hasAttribute("data-figure-size")).toBe(false);
  });

  it("the shared size covers both placeholders in both engines, with a 16px touch floor on the date", () => {
    const src = readFileSync(join(__dirname, "HeroPair.svelte"), "utf8");
    const style = src.slice(src.indexOf("<style>"));
    const [plain, coarse] = style.split("@media (pointer: coarse)");
    for (const part of [
      "[data-variant='hero'] .date-shell .smart-slot",
      "[data-variant='hero'] .date-shell .smart-input::placeholder",
      "[data-hero-shell] input:not([type='hidden'])",
      "[data-hero-shell] input:not([type='hidden'])::placeholder",
      ".money-field[data-size='hero'] .smart-input::placeholder",
    ]) {
      expect(plain).toContain(part);
      expect(coarse).toContain(part);
    }
    expect(plain).toMatch(/font-size: var\(--hero-figure-size\);/);
    expect(coarse).toMatch(/font-size: max\(1rem, var\(--hero-figure-size\)\);/);
  });

  it("the pair's notes name the break the code uses", () => {
    const src = readFileSync(join(__dirname, "HeroPair.svelte"), "utf8");
    const rem = /@min-\[([\d.]+rem)\]/.exec(HERO_PAIR_COLUMNS["below-md"])![1];
    const note = src.slice(src.indexOf("- `below-md`"), src.indexOf("- `fit`"));
    expect(note).toContain(`(${rem}:`);
    expect([...note.matchAll(/\b([\d.]+rem)\b/g)].map((m) => m[1])).toEqual([rem]);
  });

  it("a paired smart date in the field grammar is its own container, so its value and placeholder step down in a half", () => {
    render(UnifiedDateField, { props: { size: "hero", heroAnatomy: "field", name: "d", value: "" } });
    // SmartDateField's [data-pair] container rules (16 -> 15 -> 13px).
    expect(screen.getByTestId("date-field").hasAttribute("data-pair")).toBe(true);
  });

  it("a paired date in the field grammar sets its letter placeholder one role below the value in a half (mask engine)", () => {
    render(UnifiedDateField, { props: { size: "hero", heroAnatomy: "field", name: "d", value: "", engine: "mask" } });
    const input = screen.getByTestId("date-field-input");
    // „TT.MM.JJJJ" runs wider than a tabular date: 13px below 11.5rem, 12px below 9.75rem
    expect(input.className).toContain("@min-[9.75rem]:@max-[11.5rem]:placeholder:text-body");
    expect(input.className).toContain("@max-[9.75rem]:placeholder:text-meta");
  });

  it("the comparison layouts stay one prop away", () => {
    render(HeroPair, { props: { layout: "always" } });
    const grid = document.querySelector('[data-slot="hero-pair"] > div') as HTMLElement;
    expect(grid.className).toMatch(/(^| )grid-cols-2( |$)/);
    expect(HERO_PAIR_COLUMNS.fit).toBe(
      "grid-cols-1 max-sm:@min-[19rem]:grid-cols-2 sm:@min-[20.5rem]:grid-cols-2",
    );
  });
});
