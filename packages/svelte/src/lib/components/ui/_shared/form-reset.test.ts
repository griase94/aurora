import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RadioGroup } from "../radio-group/index.js";
import { Switch } from "../switch/index.js";
import Closes from "./FormResetCloses.test.svelte";
import { onFormReset } from "./form-reset.js";

const later = () => new Promise((r) => setTimeout(r, 5));
const press = (form: HTMLFormElement) =>
  form.dispatchEvent(new Event("reset", { bubbles: true, cancelable: true }));

function setup() {
  const form = document.body.appendChild(document.createElement("form"));
  let value = "changed";
  const restore = vi.fn();
  const stop = onFormReset(form, () => value, restore);
  return { form, restore, stop, write: (next: string) => (value = next) };
}

describe("onFormReset", () => {
  afterEach(() => document.body.replaceChildren());

  it("waits past the microtasks: a click runs them before the browser's own reset", async () => {
    const { form, restore, stop } = setup();
    press(form);
    await Promise.resolve();
    await Promise.resolve();
    expect(restore).not.toHaveBeenCalled();
    await later();
    expect(restore).toHaveBeenCalledOnce();
    stop();
  });

  it("hands over the value from before any listener of the caller", async () => {
    const { form, restore, stop, write } = setup();
    form.addEventListener("reset", () => write("the caller's"));
    press(form);
    await later();
    expect(restore).toHaveBeenCalledWith("changed");
    stop();
  });

  it("stays quiet when the reset was cancelled, for another form and once stopped", async () => {
    const { form, restore, stop } = setup();
    form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
    press(form);
    press(document.body.appendChild(document.createElement("form")));
    await later();
    expect(restore).not.toHaveBeenCalled();
    stop();
    press(form);
    await later();
    expect(restore).not.toHaveBeenCalled();
  });

  it("says when the reset is over: before the value goes back, and after a cancelled one", async () => {
    const form = document.body.appendChild(document.createElement("form"));
    const seen: string[] = [];
    const stop = onFormReset(form, () => seen.push("read"), () => seen.push("restore"), () => seen.push("over"));
    press(form);
    expect(seen).toEqual(["read"]);
    await later();
    expect(seen).toEqual(["read", "over", "restore"]);
    form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
    press(form);
    await later();
    expect(seen).toEqual(["read", "over", "restore", "read", "over"]);
    stop();
  });
});

describe("a control in a form that is reset by a click", () => {
  afterEach(() => {
    cleanup();
    document.body.replaceChildren();
  });

  const form = () => document.body.appendChild(document.createElement("form"));

  /** The order of a person's click: the event, the microtasks, then the browser puts each input back. */
  async function click(owner: HTMLFormElement) {
    press(owner);
    await Promise.resolve();
    for (const el of owner.querySelectorAll("input")) el.checked = el.defaultChecked;
    await later();
    flushSync();
  }

  it("RadioGroup shows the answer it started with", async () => {
    const target = form();
    const items = ["a", "b"].map((value) => ({ value, label: value.toUpperCase() }));
    render(RadioGroup, { props: { label: "L", items, value: "a" }, target });
    const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;
    await click(target);
    expect(radio("A").checked).toBe(true);
    await fireEvent.click(radio("B"));
    await click(target);
    expect(radio("A").checked).toBe(true);
    expect(radio("B").checked).toBe(false);
  });

  it("a bound value goes back although the reset closed the form", async () => {
    const { container } = render(Closes);
    const said = container.querySelector("output")!;
    await fireEvent.click(screen.getByRole("radio", { name: "B" }));
    expect(said.textContent).toBe("b");
    press(container.querySelector("form")!);
    await later();
    flushSync();
    expect(container.querySelector("form")).toBeNull();
    expect(said.textContent).toBe("a");
  });

  it("Switch shows the state it started with", async () => {
    const target = form();
    const { container } = render(Switch, { props: { "aria-label": "x", checked: true }, target });
    const input = screen.getByRole("switch") as HTMLInputElement;
    await click(target);
    expect(input.checked).toBe(true);
    await fireEvent.click(input);
    await click(target);
    expect(input.checked).toBe(true);
    expect(container.querySelector('[data-slot="switch"]')!.getAttribute("data-state")).toBe("checked");
  });
});
