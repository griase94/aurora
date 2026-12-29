/**
 * A hint that says how to fill a field in stays beside the error (`keepHint`);
 * without it an error takes the hint's place. Every kind of field reads what it
 * shows, and only what it shows.
 */
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import FieldLine from "./FieldLine.svelte";
import Harness from "./KeepHint.test.svelte";

const HINT = "As printed on the letter.";
const ERROR = "This one is missing.";
type Props = {
  kind?: "plain" | "field" | "money" | "money-group" | "mask-date" | "pair" | "time";
  app?: boolean;
  keepHint?: boolean;
  error?: string;
  townError?: string;
  groupError?: string;
  lineRows?: number;
  asSnippet?: boolean;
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
  for (const kind of ["plain", "field", "money", "money-group", "pair", "time"] as const) {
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

  it("markup and a line with rows of its own read the same", async () => {
    for (const more of [{ asSnippet: true }, { lineRows: 1 }, { asSnippet: true, lineRows: 1 }]) {
      const text = described(await show({ ...more, error: ERROR, keepHint: true }));
      expect(text.split(HINT), JSON.stringify(more)).toHaveLength(2);
      expect(text.indexOf(HINT)).toBeLessThan(text.indexOf(ERROR));
      cleanup();
    }
  });

  it("an error of the group around an amount is read, with the hint that stays", async () => {
    for (const asSnippet of [false, true]) {
      const text = described(
        await show({ kind: "money-group", groupError: ERROR, keepHint: true, asSnippet }),
      );
      expect(text).toContain(ERROR);
      expect(text.split(HINT)).toHaveLength(2);
      cleanup();
    }
    expect(described(await show({ kind: "money-group", groupError: ERROR }))).toContain(ERROR);
  });

  it("the sentence of a stopped submit stands below a kept hint", async () => {
    const form = document.body.appendChild(document.createElement("form"));
    render(Harness, { target: form, props: { required: true, keepHint: true } });
    smartSubmitGuard(form);
    await fireEvent.submit(form);
    await tick();
    const input = form.querySelector("input")!;
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const text = described(input);
    expect(text.startsWith(HINT)).toBe(true);
    expect(text.length).toBeGreaterThan(HINT.length + 5);
    form.remove();
  });

  it("a date field that says its own error goes on pointing at the hint that stayed", async () => {
    const refuse = async (keepHint: boolean, groupError?: string, lineRows?: number) => {
      const input = await show({ kind: "mask-date", keepHint, groupError, lineRows });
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
    cleanup();
    // The group's older error hides behind the date's own: only the hint is there to be read.
    const text = await refuse(true, ERROR);
    expect(text).toContain(HINT);
    expect(text).not.toContain(ERROR);
    cleanup();
    // In a line with rows of its own both stay on screen, and both are read.
    const inLine = await refuse(true, ERROR, 1);
    expect(inLine).toContain(HINT);
    expect(inLine).toContain(ERROR);
  });

  it("the town's error alone keeps the hints too, and each half reads them once", async () => {
    for (const props of [{ townError: ERROR }, { error: ERROR }]) {
      const { container } = render(Harness, { props: { kind: "pair", keepHint: true, ...props } });
      await tick();
      const [code, town] = container.querySelectorAll("input:not([type=hidden])");
      for (const input of [code!, town!]) {
        expect(described(input).split(HINT)).toHaveLength(2);
        expect(described(input).split("Without the district.")).toHaveLength(2);
      }
      expect(described(props.townError ? town! : code!)).toContain(ERROR);
      cleanup();
    }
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

  it("the hint is one element from rest to error and back, so it never fades", async () => {
    const props = { id: "l", forId: "f", hint: HINT, kept: HINT };
    const view = render(FieldLine, { props: { ...props, content: null } });
    const kept = () => view.container.querySelector(".smart-line-kept");
    const first = kept();
    expect(first!.textContent!.trim()).toBe(HINT);
    await view.rerender({
      ...props,
      content: { key: "p", tone: "critical", text: ERROR, grow: true },
    });
    expect(kept()).toBe(first);
    await view.rerender({ ...props, content: null });
    expect(kept()).toBe(first);
  });

  it("the hint comes back at once: no sentence still fades under it and pushes the form down", async () => {
    const said = { key: "e", tone: "success", text: "Twelve euros", grow: true };
    for (const props of [
      { id: "l", forId: "f", hint: HINT, kept: HINT },
      { id: "l", forId: "f", hint: HINT, movesHint: true },
    ]) {
      const view = render(FieldLine, { props: { ...props, content: said as never } });
      await view.rerender({ ...props, content: null });
      expect(view.container.querySelectorAll(".smart-line-cell")).toHaveLength(1);
      expect(view.container.textContent!.trim()).toBe(HINT);
      cleanup();
    }
  });

  it("an answer that is no problem takes the hint's place", () => {
    const echo = line({ key: "e", tone: "success", text: "Twelve euros", grow: true });
    expect(echo.hasAttribute("data-beside")).toBe(false);
  });
});
