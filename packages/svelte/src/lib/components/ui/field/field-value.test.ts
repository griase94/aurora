/**
 * What a person typed is never lost between the native field and the bound
 * value: text typed or autofilled before hydration reaches the value, and a
 * form reset takes the value along. Input and Textarea alike.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { flushSync, hydrate, mount, tick, unmount } from "svelte";
import { cleanup, render } from "@testing-library/svelte";
import { join } from "node:path";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Harness from "./FieldValue.test.svelte";

type Field = HTMLInputElement | HTMLTextAreaElement;
type Props = Record<string, unknown>;

let server: ServerBuild;
let app: Record<string, unknown> | undefined;
const target = document.createElement("div");

beforeAll(async () => {
  document.body.append(target);
  server = await buildServer(join(import.meta.dirname, "FieldValue.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());
afterEach(() => {
  cleanup();
  if (app) void unmount(app);
  app = undefined;
  target.innerHTML = "";
});

const field = () => target.querySelector<Field>("input, textarea")!;
const bound = () => JSON.parse(target.querySelector("[data-bound]")!.textContent!) as unknown;

async function settle() {
  flushSync();
  await tick();
  await Promise.resolve();
  flushSync();
}

/** Server HTML, `typed` put into the field by a person, then hydration. */
async function hydrated(props: Props, typed?: string) {
  target.innerHTML = server.render(props);
  if (typed !== undefined) field().value = typed;
  app = hydrate(Harness, { target, props: props as never });
  await settle();
}

const KINDS = [["input"], ["textarea"]] as const;

describe.each(KINDS)("%s: text typed before hydration", (kind) => {
  it.each([
    ["no value", undefined],
    ["an empty value", ""],
    ["a value from the server", "Old"],
  ])("is kept over %s", async (_name, initial) => {
    await hydrated({ kind, initial }, "Anna");
    expect(field().value).toBe("Anna");
    expect(bound()).toBe("Anna");
  });

  it("an untouched field keeps the server's value and says nothing", async () => {
    const onValueChange = vi.fn();
    await hydrated({ kind, initial: "Old", onValueChange });
    expect(field().value).toBe("Old");
    expect(bound()).toBe("Old");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("a reset after hydration empties the field and the bound value", async () => {
    await hydrated({ kind, initial: "Old" }, "Anna");
    target.querySelector("form")!.reset();
    await settle();
    expect(field().value).toBe("");
    expect(bound()).toBe("");
  });

  it("is reported also when the caller's `ref` already holds an element", async () => {
    const onValueChange = vi.fn();
    await hydrated({ kind, initial: "", onValueChange, ref: document.createElement(kind) }, "Anna");
    expect(onValueChange.mock.calls).toEqual([["Anna"]]);
  });

  it("reaches a caller that only listens with onValueChange, once", async () => {
    const onValueChange = vi.fn();
    await hydrated({ kind, initial: "", oneway: true, onValueChange }, "Anna");
    expect(onValueChange.mock.calls).toEqual([["Anna"]]);
    expect(field().value).toBe("Anna");
    expect(bound()).toBe("Anna");
  });
});

// Input only: Svelte clears a textarea's server text before it compares, so an
// emptied textarea looks like an untouched one and gets the server's value back.
it("an input the person emptied before hydration stays empty", async () => {
  await hydrated({ initial: "Old" }, "");
  expect(field().value).toBe("");
  expect(bound()).toBe("");
});

describe("a number field", () => {
  it("keeps what was typed before hydration, as a number", async () => {
    await hydrated({ type: "number", initial: 1 }, "42");
    expect(field().value).toBe("42");
    expect(bound()).toBe(42);
  });

  it.each([["5"], ["05"], ["1e3"]])("starts from defaultValue %s without calling it a change", async (defaultValue) => {
    const onValueChange = vi.fn();
    app = mount(Harness, { target, props: { type: "number", defaultValue, onValueChange } });
    await settle();
    expect(bound()).toBe(Number(defaultValue));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("is null after a reset", async () => {
    app = mount(Harness, { target, props: { type: "number", initial: 42 } });
    await settle();
    target.querySelector("form")!.reset();
    await settle();
    expect(field().value).toBe("");
    expect(bound()).toBe(null);
  });
});

describe.each(KINDS)("%s: a form reset", (kind) => {
  it("takes the bound value along", async () => {
    const onValueChange = vi.fn();
    app = mount(Harness, { target, props: { kind, initial: "", onValueChange } });
    await settle();
    field().value = "Anna";
    field().dispatchEvent(new InputEvent("input", { bubbles: true }));
    await settle();
    expect(bound()).toBe("Anna");
    target.querySelector("form")!.reset();
    await settle();
    expect(field().value).toBe("");
    expect(bound()).toBe("");
    // As Switch and RadioGroup: the callback is for what the person changes.
    expect(onValueChange.mock.calls).toEqual([["Anna"]]);
  });

  // "" guards the comparison with the starting text; null also that no "null" is written.
  it.each([[""], [null]])("an empty defaultValue (%j) is no change on mount", async (defaultValue) => {
    const onValueChange = vi.fn();
    app = mount(Harness, { target, props: { kind, defaultValue, onValueChange } });
    await settle();
    expect(field().value).toBe("");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("goes back to defaultValue, which does not count as a change on mount", async () => {
    const onValueChange = vi.fn();
    app = mount(Harness, { target, props: { kind, defaultValue: "Start", onValueChange } });
    await settle();
    expect(bound()).toBe("Start");
    expect(onValueChange).not.toHaveBeenCalled();
    field().value = "Anna";
    field().dispatchEvent(new InputEvent("input", { bubbles: true }));
    await settle();
    target.querySelector("form")!.reset();
    await settle();
    expect(field().value).toBe("Start");
    expect(bound()).toBe("Start");
  });
});

describe.each(KINDS)("%s: a default that is missing or goes away", (kind) => {
  it.each([[null], [undefined]])("resets to empty once the default turns %j", async (gone) => {
    const { container, rerender } = render(Harness, { props: { kind, defaultValue: "x" } });
    const el = container.querySelector<Field>("input, textarea")!;
    await rerender({ defaultValue: gone });
    container.querySelector("form")!.reset();
    await settle();
    expect(el.defaultValue).toBe("");
    expect(el.value).toBe("");
  });

  it.each([[null], [undefined]])("a defaultValue of %j keeps no server text for a reset", async (defaultValue) => {
    await hydrated({ kind, initial: "Old", defaultValue });
    expect(field().value).toBe("Old");
    target.querySelector("form")!.reset();
    await settle();
    expect(field().value).toBe("");
    expect(bound()).toBe("");
  });
});

describe.each(KINDS)("%s: typing", (kind) => {
  it("shows what a caller writes back", async () => {
    app = mount(Harness, { target, props: { kind, initial: "", oneway: true, upper: true } });
    await settle();
    field().value = "anna";
    field().dispatchEvent(new InputEvent("input", { bubbles: true }));
    await settle();
    expect(field().value).toBe("ANNA");
    expect(bound()).toBe("ANNA");
  });

  it("has written the bound value when onValueChange runs", async () => {
    const onBound = vi.fn();
    app = mount(Harness, { target, props: { kind, initial: "", onBound } });
    await settle();
    field().value = "a";
    field().dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(onBound.mock.calls).toEqual([["a"]]);
  });

  it("calls onValueChange before the caller's own oninput", async () => {
    const order: string[] = [];
    app = mount(Harness, {
      target,
      props: { kind, initial: "", onValueChange: () => order.push("value"), oninput: () => order.push("input") },
    });
    await settle();
    field().value = "a";
    field().dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(order).toEqual(["value", "input"]);
  });
});
