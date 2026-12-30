/**
 * The card one chooses from is one look: RadioGroup's cards and an OptionGrid
 * stamp the same marks for the one stylesheet that draws both, take the same
 * `variant` and follow the same app-wide word.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { AURORA_CONTEXT_KEY, createAuroraContext, setAuroraFallback } from "../_shared/aurora-context.js";
import { OptionGrid } from "../option-grid/index.js";
import { CHOICE_CARD_VARIANT, RadioGroup, type ChoiceCardVariant } from "./index.js";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const items = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call", description: "Between nine and five" },
];
const options = items.map(({ value, label, description }) => ({ value, label, sub: description }));

type Given = { variant?: ChoiceCardVariant; app?: ChoiceCardVariant };
const context = (app?: ChoiceCardVariant) =>
  app ? new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ choiceCardVariant: app })]]) : undefined;

const draw = {
  RadioGroup: ({ variant, app }: Given = {}) =>
    render(RadioGroup, {
      props: { label: "Contact", layout: "cards", items, value: "email", variant },
      context: context(app),
    }).container,
  OptionGrid: ({ variant, app }: Given = {}) =>
    render(OptionGrid, { props: { legend: "Contact", options, value: "email", variant }, context: context(app) })
      .container,
};

/** What the stylesheet reads from each card, in order. */
const cards = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("label")].map((card) => {
    const mark = card.querySelector<HTMLElement>("input + [data-choice-mark]");
    return {
      card: card.dataset["choiceCard"],
      mark: mark?.dataset["choiceMark"],
      parts: [...card.querySelectorAll<HTMLElement>("[data-choice-part]")].map((p) => p.dataset["choicePart"]),
    };
  });
const looks = (container: HTMLElement) => [...new Set(cards(container).flatMap((c) => [c.card, c.mark]))];

describe("the choice card", () => {
  const css = readFileSync(resolve(import.meta.dirname, "radio-group.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("draws a hover only where a pointer hovers: after a tap it would stay", () => {
    const hovers = css.split("@media (hover: hover) {").slice(1).map((s) => s.split("\n  }\n")[0]!);
    expect(hovers.join("").match(/:hover/g)).toHaveLength(css.match(/:hover/g)!.length);
  });

  it("asks the radio whether it is off, as a fieldset around it stamps nothing on the card", () => {
    const off = ':has(> [type="radio"]:disabled)';
    expect(css).toContain(`[data-choice-card]${off} {\n    cursor: not-allowed;`);
    expect(css.split("[data-choice-card]:not(")[1]!.split(":hover")[0]).toContain(off);
  });

  it("draws the open mark on the tint in the role of the card's edge, which holds 3:1 there in Dark", () => {
    const on = "var(--au-radio-on, var(--au-selected-edge));";
    expect(css).toContain(`[data-choice-card] > [data-choice-mark="ring"] {\n    --_on: ${on}`);
    expect(css).toContain(`box-shadow: inset 0 0 0 var(--_chosen) ${on}`);
  });

  it("is `dot` by default", () => {
    expect(CHOICE_CARD_VARIANT).toBe("dot");
  });

  it("is stamped alike by RadioGroup and OptionGrid, in both looks", () => {
    for (const variant of ["dot", "ring"] as const) {
      const drawn = cards(draw.RadioGroup({ variant }));
      cleanup();
      expect(drawn).toEqual([
        { card: variant, mark: variant, parts: ["text", "label"] },
        { card: variant, mark: variant, parts: ["text", "label", "description"] },
      ]);
      expect(cards(draw.OptionGrid({ variant }))).toEqual(drawn);
      cleanup();
    }
  });

  describe.each(["RadioGroup", "OptionGrid"] as const)("%s", (name) => {
    it("draws `dot`, the app's look where it names one, and its own prop first", () => {
      expect(looks(draw[name]())).toEqual(["dot"]);
      cleanup();
      expect(looks(draw[name]({ app: "ring" }))).toEqual(["ring"]);
      cleanup();
      expect(looks(draw[name]({ app: "ring", variant: "dot" }))).toEqual(["dot"]);
    });

    it("follows a host fallback where no provider stands above", () => {
      setAuroraFallback({ choiceCardVariant: "ring" });
      expect(looks(draw[name]())).toEqual(["ring"]);
    });
  });

  it("does not reach a RadioGroup list: no card, and the list's own mark", () => {
    const { container } = render(RadioGroup, {
      props: { label: "Contact", items, variant: "ring" },
      context: context("ring"),
    });
    expect(container.querySelector("[data-choice-card]")).toBeNull();
    const marks = [...container.querySelectorAll<HTMLElement>("[data-choice-mark]")];
    expect(marks.map((m) => m.dataset["choiceMark"])).toEqual(["dot", "dot"]);
  });
});
