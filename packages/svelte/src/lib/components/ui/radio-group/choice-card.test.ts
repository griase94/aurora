/**
 * The card one chooses from is one look: RadioGroup's cards and an OptionGrid
 * stamp the same marks for the one stylesheet that draws both, take the same
 * `variant` and follow the same app-wide word.
 */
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
