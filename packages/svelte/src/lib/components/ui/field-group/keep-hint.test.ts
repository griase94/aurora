/**
 * A hint that says how to fill a field in stays beside the error (`keepHint`);
 * without it an error takes the hint's place. Every kind of field reads what it
 * shows, and only what it shows.
 */
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import FieldLine from "./FieldLine.svelte";
import Harness from "./KeepHint.test.svelte";

const HINT = "As printed on the letter.";
const ERROR = "This one is missing.";
type Props = {
  kind?: "plain" | "field" | "money" | "money-group" | "mask-date" | "pair";
  app?: boolean;
  keepHint?: boolean;
  error?: string;
};

afterEach(cleanup);

/** What the control is described by, in reading order. */
const described = (control: Element) =>
  (control.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, " ").trim() ?? `#${id}`)
    .join(" ");

async function show(props: Props) {
  const { container } = render(Harness, { props });
  await tick();
  return container.querySelector<HTMLInputElement>("input")!;
}

describe("keepHint", () => {
  for (const kind of ["plain", "field", "money", "money-group", "pair"] as const) {
    it(`${kind}: the error takes the hint's place unless the field keeps it`, async () => {
      const text = described(await show({ kind, error: ERROR }));
      expect(text).toContain(ERROR);
      expect(text).not.toContain(HINT);
    });

    it(`${kind}: a kept hint is read first, then the error`, async () => {
      const text = described(await show({ kind, error: ERROR, keepHint: true }));
      expect(text).toContain(HINT);
      expect(text.indexOf(HINT)).toBeLessThan(text.indexOf(ERROR));
    });

    it(`${kind}: the app's word counts, and a field's own goes first`, async () => {
      expect(described(await show({ kind, error: ERROR, app: true }))).toContain(HINT);
      cleanup();
      expect(described(await show({ kind, error: ERROR, app: true, keepHint: false }))).not.toContain(HINT);
    });

    it(`${kind}: the hint is there once while nothing is wrong`, async () => {
      const text = described(await show({ kind, keepHint: true }));
      expect(text.split(HINT)).toHaveLength(2);
    });
  }

  it("a date field that says its own error goes on pointing at the hint that stayed", async () => {
    const refuse = async (keepHint: boolean) => {
      const input = await show({ kind: "mask-date", keepHint });
      await fireEvent.focus(input);
      await fireEvent.input(input, { target: { value: "99.99.2026" } });
      await fireEvent.blur(input);
      await tick();
      expect(input.getAttribute("aria-invalid")).toBe("true");
      return described(input);
    };
    expect(await refuse(true)).toContain(HINT);
    cleanup();
    expect(await refuse(false)).not.toContain(HINT);
  });

  it("the pair keeps both hints across its width, above the sentence of either half", async () => {
    const { container } = render(Harness, { props: { kind: "pair", keepHint: true, error: ERROR } });
    await tick();
    const kept = container.querySelector(".pc-kept")!;
    expect(kept.textContent).toBe(`${HINT} Without the district.`);
    for (const input of container.querySelectorAll("input:not([type=hidden])"))
      expect(input.getAttribute("aria-describedby")).toContain(kept.id);
  });
});

describe("the line under a field", () => {
  const line = (content: Record<string, unknown> | null) =>
    render(FieldLine, {
      props: { id: "l", forId: "f", hint: HINT, kept: HINT, content: content as never },
    }).container.querySelector<HTMLElement>("[data-smart-line]")!;

  it("holds the hint and the problem only where the problem may take a row", () => {
    const asked = line({ key: "p", tone: "critical", text: ERROR, grow: true });
    expect(asked.hasAttribute("data-beside")).toBe(true);
    expect(asked.querySelector(".smart-line-kept")!.textContent!.trim()).toBe(HINT);
    cleanup();
    // While someone types nothing may move: the sentence takes the hint's place.
    const typing = line({ key: "p", tone: "critical", text: ERROR });
    expect(typing.hasAttribute("data-beside")).toBe(false);
    expect(typing.textContent).not.toContain(HINT);
  });

  it("an answer that is no problem takes the hint's place", () => {
    const echo = line({ key: "e", tone: "success", text: "Twelve euros", grow: true });
    expect(echo.hasAttribute("data-beside")).toBe(false);
  });
});
