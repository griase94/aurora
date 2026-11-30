/**
 * „+ Betrag" on a touch screen never stands in for what the
 * line must say:
 *  - a refusal reason (a third decimal) takes the line for its hold time;
 *  - a Betrag that opens filled keeps its sign caption until the person types;
 *  - the description keeps the sign in words while the action shows;
 *  - the action is a pointer affordance, outside the Tab order.
 */
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { flushSync } from "svelte";
import { render, cleanup, waitFor } from "@testing-library/svelte";
import { typeInto } from "../smart-field/still.js";
import Harness from "./AmountField.plus-line.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

const input = () => document.getElementById("t-betrag") as HTMLInputElement;
const line = () => document.querySelector<HTMLElement>('[data-slot="field-hint"]');
const action = () => document.querySelector<HTMLElement>('[data-slot="money-plus-action"]');
const described = () =>
  (input().getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

async function type(text: string) {
  input().focus();
  typeInto(input(), text);
  flushSync();
  await new Promise((r) => setTimeout(r, 30));
}

describe("AmountField on a touch screen — „+ Betrag“ in the line", () => {
  it("offers „+ Betrag“ once a number is typed, outside the Tab order", async () => {
    render(Harness);
    await type("12,50");
    await waitFor(() => expect(action()).not.toBeNull());
    expect(action()!.getAttribute("tabindex")).toBe("-1");
  });

  it("a third decimal's refusal takes the line, not „+ Betrag“", async () => {
    render(Harness);
    await type("12,50");
    await waitFor(() => expect(action()).not.toBeNull());
    await type("7");
    await waitFor(() => expect(line()?.textContent).toContain("Cent ist Cent"));
    expect(action()).toBeNull();
  });

  it("a Betrag that opens filled keeps its sign caption until the person types", async () => {
    render(Harness, { props: { value: "27,80" } });
    input().focus();
    flushSync();
    await new Promise((r) => setTimeout(r, 30));
    expect(action()).toBeNull();
    expect(line()?.textContent).toContain("Wird als Ausgabe mit Minus gebucht.");
    await type("+");
    await waitFor(() => expect(action()).not.toBeNull());
  });

  it("keeps the sign in words in the description while the action shows", async () => {
    render(Harness);
    await type("12,50");
    await waitFor(() => expect(action()).not.toBeNull());
    expect(described()).toContain("Wird als Ausgabe mit Minus gebucht.");
    // The action's own name is not part of the description.
    expect(described()).not.toMatch(/Betrag\s+Betrag/);
  });

  it("keeps the sign in words while a live sum takes the line, on a mouse too", async () => {
    render(Harness, { props: { touch: false } });
    await type("12,50+7,40");
    await waitFor(() => expect(line()?.textContent).toContain("="));
    expect(described()).toContain("Wird als Ausgabe mit Minus gebucht.");
    // The line now holds the sum, its caption cell is hidden: the sign
    // sentence is described from its own node (the browser's description
    // skips hidden cells, so it read only „= −19,90 €" at 1440).
    const ids = (input().getAttribute("aria-describedby") ?? "").split(/\s+/);
    expect(ids).toContain("t-betrag-sign");
    expect(document.getElementById("t-betrag-sign")?.textContent).toBe("Wird als Ausgabe mit Minus gebucht.");
  });
});
