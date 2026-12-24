/**
 * IbanField whose registry arrives while the page is in use. A file of its
 * own, because the module keeps the registry once it has loaded.
 */
import { cleanup, render, within } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, expect, it, vi } from "vitest";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => spoken.push(message),
}));
const chunk = vi.hoisted(() => {
  let arrive!: () => void;
  const here = new Promise<void>((resolve) => (arrive = resolve));
  return { arrive, here };
});
vi.mock("./iban-registry.js", async (importActual) => {
  await chunk.here;
  return await importActual<typeof import("./iban-registry.js")>();
});

import Harness from "./IbanField.test.svelte";
import { ibanRegistryReady } from "./iban.js";
import { DEMO_IBANS } from "./demo-banks.js";

afterEach(cleanup);

const settle = async () => {
  await new Promise((r) => setTimeout(r, 5));
  flushSync();
};

it("shows its check once the list is there, and speaks only about the typed one", async () => {
  const stored = render(Harness, { props: { initial: DEMO_IBANS.sparkasse } });
  const typed = render(Harness);
  const status = (at: typeof stored) =>
    at.container
      .querySelector("[data-slot=smart-status]")
      ?.getAttribute("data-s");
  const input = within(typed.container).getByRole("textbox");
  input.focus();
  for (const data of DEMO_IBANS.commerzbank) {
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data,
        cancelable: true,
      }),
    );
    flushSync();
  }
  await settle();
  expect(ibanRegistryReady()).toBe(false);
  expect([status(stored), status(typed)]).toEqual(["none", "none"]);
  expect(spoken).toEqual([]);

  chunk.arrive();
  await vi.waitFor(() => {
    flushSync();
    expect([status(stored), status(typed)]).toEqual(["check", "check"]);
  }, 3000);
  await settle();
  expect(spoken).toHaveLength(1);
});
