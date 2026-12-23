/**
 * A read-only Select keeps its value: HTML has no such state for a select, so
 * the component refuses the keys and puts a change back. What the browser does
 * with a real key or a click is apps/docs/tests/kit/readonly-look.spec.ts.
 */
import { cleanup, createEvent, fireEvent, render } from "@testing-library/svelte";
import { tick, type ComponentProps } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import Harness from "./SelectField.test.svelte";

afterEach(cleanup);

function show(props: ComponentProps<typeof Harness> = {}) {
  const view = render(Harness, { props });
  const select = view.container.querySelector("select")!;
  // Svelte asks the element for its `:checked` option, which happy-dom knows on inputs only.
  const ask = select.querySelector.bind(select);
  Object.defineProperty(select, "querySelector", {
    value: (selector: string) =>
      selector === ":checked" ? (select.selectedOptions[0] ?? null) : ask(selector),
  });
  const sent = () => new FormData(select.form!).get("kind");
  return { ...view, select, sent };
}

/** The element takes another option and says so, as a picker does. */
async function pick(select: HTMLSelectElement, index: number) {
  select.selectedIndex = index;
  await fireEvent.input(select);
  await fireEvent.change(select);
  await tick();
}

/** True when the browser may act on the key. */
async function passes(select: HTMLSelectElement, init: KeyboardEventInit) {
  const event = createEvent.keyDown(select, init);
  await fireEvent(select, event);
  return !event.defaultPrevented;
}

describe("a read-only Select", () => {
  it.each([
    ["its Field", { root: { readonly: true } }],
    ["its own prop", { own: { readonly: true } }],
  ])("says so and stays in the form, by %s", (_, props) => {
    const { select, sent } = show(props);
    expect(select.getAttribute("aria-readonly")).toBe("true");
    expect(select.hasAttribute("data-readonly")).toBe(true);
    // Not a valid attribute of a select, and nothing hears it.
    expect(select.hasAttribute("readonly")).toBe(false);
    expect(select.disabled).toBe(false);
    expect(select.tabIndex).toBe(0);
    expect(sent()).toBe("a");
  });

  it("puts a change back before anybody hears of it", async () => {
    const onvalue = vi.fn();
    const oninput = vi.fn();
    const onchange = vi.fn();
    const { select, sent } = show({
      root: { readonly: true },
      own: { oninput, onchange },
      onvalue,
    });
    select.focus();
    // Twice: the second one finds the same held value and is put back too.
    for (const _ of [1, 2]) {
      await pick(select, 2);
      expect(select.value).toBe("a");
    }
    expect(sent()).toBe("a");
    for (const heard of [onvalue, oninput, onchange])
      expect(heard).not.toHaveBeenCalled();
  });

  it("puts back an option whose value is an object", async () => {
    const options = [{ name: "Fees" }, { name: "Rent" }];
    const { select } = show({
      root: { readonly: true },
      options,
      initial: options[1],
    });
    expect(select.selectedIndex).toBe(1);
    await pick(select, 0);
    expect(select.selectedIndex).toBe(1);
  });

  it("keeps its value through a form reset", async () => {
    const onvalue = vi.fn();
    const { select, sent } = show({
      root: { readonly: true },
      initial: "b",
      onvalue,
    });
    select.focus();
    select.form!.reset();
    // Svelte hears a reset one microtask later, the held value comes back after it.
    await tick();
    await tick();
    await new Promise((r) => setTimeout(r));
    expect(select.value).toBe("b");
    expect(sent()).toBe("b");
    expect(onvalue).not.toHaveBeenCalled();
  });

  it("stays open in a read-only Field where the caller says so", async () => {
    const { select } = show({
      root: { readonly: true },
      own: { readonly: false },
    });
    for (const name of ["readonly", "data-readonly", "aria-readonly"])
      expect(select.hasAttribute(name), name).toBe(false);
    await pick(select, 2);
    expect(select.value).toBe("b");
  });

  it("follows the app's own value, and takes a change again once it is open", async () => {
    const onvalue = vi.fn();
    const { select, component, rerender } = show({
      root: { readonly: true },
      onvalue,
    });
    component.set("b");
    await tick();
    expect(select.value).toBe("b");
    await rerender({ root: { readonly: false } });
    await pick(select, 1);
    expect(select.value).toBe("a");
    expect(onvalue).toHaveBeenLastCalledWith("a");
  });

  it.each([
    [{ key: "ArrowDown" }],
    [{ key: "ArrowUp", altKey: true }],
    [{ key: "Home" }],
    [{ key: "PageDown" }],
    [{ key: "Enter" }],
    [{ key: " " }],
    [{ key: "F4" }],
    [{ key: "r" }],
    [{ key: "Ä" }],
  ])("refuses %j", async (init) => {
    const { select } = show({ root: { readonly: true } });
    expect(await passes(select, init)).toBe(false);
    cleanup();
    expect(await passes(show().select, init)).toBe(true);
  });

  it.each([
    [{ key: "Tab" }],
    [{ key: "Escape" }],
    [{ key: "F5" }],
    [{ key: "r", metaKey: true }],
    [{ key: "r", ctrlKey: true }],
    [{ key: "ArrowLeft", altKey: true }],
    [{ key: "d", altKey: true }],
  ])("lets %j through", async (init) => {
    const { select } = show({ root: { readonly: true } });
    expect(await passes(select, init)).toBe(true);
  });

  it("does not stop a submit on an empty required choice, and keeps the prompt's ink", async () => {
    const root = { required: true };
    const { select, rerender } = show({ root, initial: "" });
    expect(select.form!.checkValidity()).toBe(false);
    await rerender({ root: { ...root, readonly: true } });
    expect(select.form!.checkValidity()).toBe(true);
    expect([...select.classList]).toContain(
      "has-[option[value='']:checked]:text-placeholder",
    );
  });
});
