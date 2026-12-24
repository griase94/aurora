/**
 * IbanField while its registry is not there: the chunk is on its way, or it
 * never comes (offline, a page older than the last deploy). A file of its own,
 * because the other tests load the registry first.
 */
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => spoken.push(message),
}));
vi.mock("./iban-registry.js", () => {
  throw new Error("the chunk is gone");
});

import Harness from "./IbanField.test.svelte";
import { ibanRegistryReady, normalizeIban } from "./iban.js";
import { DEMO_IBANS } from "./demo-banks.js";

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

const settle = async () => {
  await new Promise((r) => setTimeout(r, 5));
  flushSync();
};
const field = () => screen.getByRole("textbox") as HTMLInputElement;
const posted = () =>
  normalizeIban(screen.getByTestId("posted").textContent ?? "");

async function send(initial: string, countries?: readonly string[]) {
  const { container } = render(Harness, { props: { initial, countries } });
  await settle();
  const status = container.querySelector("[data-slot=smart-status]");
  const atRest = status?.getAttribute("data-s");
  field().form!.requestSubmit();
  await settle();
  return { atRest };
}

describe("IbanField without its registry", () => {
  it.each([
    ["22 characters", DEMO_IBANS.sparkasse],
    // The shortest there is.
    ["15 characters", "NO9386011117947"],
  ])("sends a stored IBAN of %s, and says nothing about it", async (_, iban) => {
    const { atRest } = await send(iban);
    expect(ibanRegistryReady()).toBe(false);
    expect(posted()).toBe(iban);
    expect(atRest).toBe("none");
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    expect(spoken).toEqual([]);
  });

  it.each([
    ["a wrong digit", DEMO_IBANS.wrongDigit],
    ["half an IBAN", "DE89370400"],
    ["digits without a country", "89370400440532013000"],
  ])("holds %s back, as with the registry", async (_, initial) => {
    await send(initial);
    expect(posted()).toBe("");
    expect(document.activeElement).toBe(field());
  });

  it("holds an IBAN of a country the form does not take, and sends one it takes", async () => {
    await send(DEMO_IBANS.austria, ["DE"]);
    expect(posted()).toBe("");
    cleanup();
    await send(DEMO_IBANS.austria, ["DE", "AT"]);
    expect(posted()).toBe(DEMO_IBANS.austria);
  });
});
