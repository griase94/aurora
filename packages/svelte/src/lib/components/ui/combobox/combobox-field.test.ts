/** The Combobox inside a Field: the wiring every other field control gets. */
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadPopoverSurface } from "../popover/load-surface.svelte.js";

// The list's surface loads once the page runs; here it is there from the start.
beforeAll(() => loadPopoverSurface());

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import Harness from "./ComboboxField.test.svelte";

afterEach(() => cleanup());

const trigger = (c: HTMLElement) =>
  c.querySelector<HTMLButtonElement>('[data-slot="combobox-trigger"]')!;

/** A reset is answered in a timer, after the browser's own part. */
async function settled() {
  await new Promise((r) => setTimeout(r));
  await tick();
}

describe("Combobox in a Field", () => {
  it("the label names the trigger; the error and the name arrive", () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", error: "Pick a kind." } },
    });
    const button = trigger(container);
    expect(container.querySelector("label")!.htmlFor).toBe(button.id);
    // The name is the label plus the pick, never the label alone.
    expect(button.getAttribute("aria-labelledby")).toMatch(
      new RegExp(`^${button.id} `),
    );
    expect(button.getAttribute("aria-invalid")).toBe("true");
    const described = (button.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "");
    expect(described.join(" ")).toContain("Pick a kind.");
    expect(
      container.querySelector<HTMLInputElement>('input[name="kind"]')!.value,
    ).toBe("a");
  });

  it("a disabled Field disables the trigger and what it submits", () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", disabled: true } },
    });
    expect(trigger(container).disabled).toBe(true);
    expect(
      container.querySelector<HTMLInputElement>('input[name="kind"]')!.disabled,
    ).toBe(true);
  });
});

async function pick(c: HTMLElement, name: string) {
  await fireEvent.click(trigger(c));
  await fireEvent.click(screen.getByRole("option", { name }));
}
const sent = (c: HTMLElement) =>
  new FormData(c.querySelector("form")!).getAll("kind");
const standIn = (c: HTMLElement) =>
  c.querySelector<HTMLInputElement>('[data-slot="combobox-stand-in"]')!;

describe("Combobox: a pick reaches the Field and the form", () => {
  it.each([[false], [true]])(
    "dismisses the server's error and says one input and one change (required: %j)",
    async (required) => {
      const { container } = render(Harness, {
        props: { root: { name: "kind", error: "Pick another.", required } },
      });
      const heard: unknown[] = [];
      const form = container.querySelector("form")!;
      for (const type of ["input", "change"])
        form.addEventListener(type, () => heard.push([type, sent(container)]));
      await pick(container, "Beta");
      expect(heard).toEqual([
        ["input", ["b"]],
        ["change", ["b"]],
      ]);
      expect(screen.queryByText("Pick another.")).toBeNull();
      expect(trigger(container).hasAttribute("aria-invalid")).toBe(false);
    },
  );
});

describe("Combobox: read-only", () => {
  it.each([
    ["the Field's", { root: { name: "kind", readonly: true } }],
    ["its own", { root: { name: "kind" }, own: { readonly: true } }],
  ])(
    "%s: stays focusable and submitted, and does not open",
    async (_, props) => {
      const { container } = render(Harness, { props });
      const button = trigger(container);
      expect(button.disabled).toBe(false);
      expect(button.dataset.readonly).toBe("");
      // A button takes no aria-readonly.
      expect(button.hasAttribute("aria-readonly")).toBe(false);
      await fireEvent.click(button);
      expect(screen.queryByRole("listbox")).toBeNull();
      expect(button.getAttribute("aria-expanded")).toBe("false");
      expect(sent(container)).toEqual(["a"]);
    },
  );

  it("does not open for a caller's `open` either", () => {
    render(Harness, { props: { own: { readonly: true, open: true } } });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("does not block a submit it gives no way to answer", () => {
    const { container } = render(Harness, {
      props: { root: { required: true, readonly: true }, initial: [] },
    });
    expect(container.querySelector("form")!.checkValidity()).toBe(true);
  });
});

describe("Combobox: required", () => {
  it("blocks the submit while nothing is chosen, and passes after a pick", async () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", required: true }, initial: [] },
    });
    const form = container.querySelector("form")!;
    expect(form.checkValidity()).toBe(false);
    expect(standIn(container).validity.valueMissing).toBe(true);
    await pick(container, "Beta");
    expect(form.checkValidity()).toBe(true);
    // The stand-in carries the choice itself, once.
    expect([...new FormData(form).entries()]).toEqual([["kind", "b"]]);
  });

  it("submits every choice in order, nothing while empty, and the initial one after a reset", async () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind", required: true }, initial: ["a", "c"], own: { multiple: true } },
    });
    const form = container.querySelector("form")!;
    const sentAll = () => new FormData(form).getAll("kind");
    expect(sentAll()).toEqual(["a", "c"]);
    await pick(container, "Alpha");
    expect(sentAll()).toEqual(["c"]);
    form.reset();
    await settled();
    expect(sentAll()).toEqual(["a", "c"]);
    const empty = render(Harness, {
      props: { root: { name: "kind", required: true }, initial: [] },
    });
    expect([...new FormData(empty.container.querySelector("form")!).keys()]).toEqual([]);
  });

  it("the stand-in is out of the tab order and hands focus to the trigger", () => {
    const { container } = render(Harness, {
      props: { own: { required: true }, initial: [] },
    });
    expect(standIn(container).tabIndex).toBe(-1);
    expect(standIn(container).getAttribute("aria-hidden")).toBe("true");
    standIn(container).focus();
    expect(document.activeElement).toBe(trigger(container));
  });

  it("the smart submit guard stops on it", () => {
    const { container } = render(Harness, {
      props: { root: { required: true }, initial: [] },
    });
    const form = container.querySelector("form")!;
    const off = smartSubmitGuard(form).register({
      input: document.createElement("input"),
      label: () => "",
      settle() {},
      blocking: () => false,
      complete: () => true,
      showProblem() {},
      problemText: () => "",
      focus() {},
      speak() {},
    });
    const problem = vi.fn();
    form.addEventListener("fieldproblem", problem);
    const event = new Event("submit", { bubbles: true, cancelable: true });
    form.dispatchEvent(event);
    off();
    expect(event.defaultPrevented).toBe(true);
    expect(problem).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger(container));
  });

  it.each([
    [{}, "Kind"],
    [{ "aria-label": "Category" }, "Category"],
  ])("the guard's list of gaps calls it by its name (%j)", (own, name) => {
    const { container } = render(Harness, { props: { root: { required: true }, own, initial: [] } });
    const [gap] = smartSubmitGuard(container.querySelector("form")!).gaps();
    expect(gap!.label).toBe(name);
  });

  it("is not there while the field is optional", () => {
    const { container } = render(Harness, { props: { initial: [] } });
    expect(standIn(container)).toBeNull();
  });
});

describe("Combobox: a form reset", () => {
  async function reset(container: HTMLElement) {
    container.querySelector("form")!.reset();
    await settled();
  }

  it("brings the initial value back", async () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind" } },
    });
    await pick(container, "Beta");
    expect(sent(container)).toEqual(["b"]);
    await reset(container);
    expect(sent(container)).toEqual(["a"]);
    expect(trigger(container).textContent).toContain("Alpha");
  });

  it("a caller that writes the value in its own reset listener keeps it", async () => {
    const { container } = render(Harness, {
      props: { root: { name: "kind" }, onreset: () => ["c"] },
    });
    await pick(container, "Beta");
    await reset(container);
    expect(sent(container)).toEqual(["c"]);
  });
});

describe("Combobox: Field.Root labelable={false}", () => {
  const nameOf = (c: HTMLElement) =>
    trigger(c)
      .getAttribute("aria-labelledby")!
      .split(" ")
      .map((id) => document.getElementById(id)!.textContent!.trim())
      .join(" ");

  it("is named by the Field's label, then the pick", () => {
    const { container } = render(Harness, {
      props: { root: { labelable: false } },
    });
    expect(nameOf(container)).toBe("Kind Alpha");
  });

  it("is named by the label alone while nothing is chosen", () => {
    const { container } = render(Harness, {
      props: { root: { labelable: false }, initial: [] },
    });
    expect(nameOf(container)).toBe("Kind");
  });
});
