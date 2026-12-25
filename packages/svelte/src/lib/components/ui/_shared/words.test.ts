/**
 * useWords: the few keys Switch, RadioGroup and FieldLabel read without the
 * whole AuroraContext. English by default, a context pack over it, the
 * realm's fallback outside a provider, and the `messages` prop over all.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { AURORA_CONTEXT_KEY, createAuroraContext, setAuroraFallback } from "./aurora-context.js";
import type { MessagePack } from "../../../locales/types.js";
import { Switch } from "../switch/index.js";
import { RadioGroup } from "../radio-group/index.js";
import FieldHarness from "../field/FieldHarness.test.svelte";

afterEach(() => {
  cleanup();
  setAuroraFallback();
});

const pack: MessagePack = {
  switch: { on: "An", off: "Aus" },
  radioGroup: { required: "Wähle eine Option." },
  field: { optional: "optional (de)" },
};
const context = () => new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ messages: pack })]]);
const items = [{ value: "a", label: "A" }];
const state = (c: HTMLElement) => c.querySelector('[data-slot="switch-state"]')!.textContent;
const required = () => (screen.getAllByRole("radio")[0] as HTMLInputElement).validationMessage;

describe("useWords", () => {
  it("English without a pack", () => {
    const { container } = render(Switch, { props: { "aria-label": "x", stateLabel: true } });
    expect(state(container)).toBe("Off");
  });

  it("a context pack reaches the Switch, RadioGroup and FieldLabel words", () => {
    const { container } = render(Switch, { props: { "aria-label": "x", stateLabel: true }, context: context() });
    expect(state(container)).toBe("Aus");
    cleanup();
    render(RadioGroup, { props: { label: "P", required: true, items }, context: context() });
    flushSync();
    expect(required()).toBe("Wähle eine Option.");
    cleanup();
    render(FieldHarness, { props: { root: { optional: true } }, context: context() });
    expect(screen.getByText("Purpose").closest("label")!.textContent).toContain("optional (de)");
  });

  it("the realm's fallback reaches them outside a provider", () => {
    setAuroraFallback({ messages: [pack] });
    const { container } = render(Switch, { props: { "aria-label": "x", stateLabel: true, checked: true } });
    expect(state(container)).toBe("An");
  });

  it("the messages prop wins over the pack, key by key", () => {
    const { container } = render(Switch, {
      props: { "aria-label": "x", stateLabel: true, messages: { off: "Nope" } },
      context: context(),
    });
    expect(state(container)).toBe("Nope");
    cleanup();
    render(RadioGroup, {
      props: { label: "P", required: true, items, messages: { required: "Pick one" } },
      context: context(),
    });
    flushSync();
    expect(required()).toBe("Pick one");
  });
});
