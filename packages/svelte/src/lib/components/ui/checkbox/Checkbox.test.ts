/**
 * Checkbox — the Aurora selection checkbox (sr-only native input + styled
 * surrogate box). Asserts native semantics survive the surrogate: role,
 * checked reflection, click→toggle→onchange, the disabled gate, data-testid
 * forwarding, and the aria-label wrapper for label-less (icon-only) use.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import FieldHarness from "../field/FieldHarness.test.svelte";
import { Checkbox, type CheckboxProps } from "./index.js";

afterEach(() => cleanup());

const text = (words: string) =>
  createRawSnippet(() => ({ render: () => `<b>${words}</b>` }));
const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
const classes = (name: string) => slot(name).className.split(/\s+/);
/** The texts the input's description points at, in order. */
const described = () =>
  (screen.getByRole("checkbox").getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.trim());

describe("Checkbox", () => {
  it("renders an accessible checkbox, unchecked by default (no tick)", () => {
    const { container } = render(Checkbox, {
      props: { label: "Zeile auswählen" },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.checked).toBe(false);
    // The surrogate tick (lucide Check <svg>) is absent when unchecked.
    expect(container.querySelector("svg")).toBeNull();
  });

  it("checked=true reflects on the input and shows the tick", () => {
    const { container } = render(Checkbox, {
      props: { checked: true, label: "x" },
    });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      true,
    );
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("click toggles the input and fires onchange", async () => {
    const onchange = vi.fn();
    render(Checkbox, { props: { checked: false, label: "x", onchange } });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    await fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(onchange).toHaveBeenCalledTimes(1);
  });

  it("disabled blocks the toggle and suppresses onchange", async () => {
    const onchange = vi.fn();
    render(Checkbox, {
      props: { checked: false, disabled: true, label: "x", onchange },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.disabled).toBe(true);
    await fireEvent.click(box);
    expect(box.checked).toBe(false);
    expect(onchange).not.toHaveBeenCalled();
  });

  it("read-only shows its state, refuses the toggle and stays focusable", async () => {
    const onchange = vi.fn();
    const onCheckedChange = vi.fn();
    render(Checkbox, {
      props: { checked: true, readonly: true, label: "x", onchange, onCheckedChange },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    expect(box.getAttribute("aria-readonly")).toBe("true");
    // The native attribute does nothing on a checkbox and must not pretend to.
    expect(box.hasAttribute("readonly")).toBe(false);
    expect(box.disabled).toBe(false);
    await fireEvent.click(box);
    expect(box.checked).toBe(true);
    expect(onchange).not.toHaveBeenCalled();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("read-only and unticked does not stop the form, though it is required", () => {
    render(Checkbox, { props: { checked: false, readonly: true, required: true, label: "x" } });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checkValidity()).toBe(true);
    cleanup();
    render(Checkbox, { props: { checked: false, required: true, label: "x" } });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checkValidity()).toBe(false);
  });

  it("read-only is submitted, and refuses where an ancestor stops the click", () => {
    const form = document.body.appendChild(document.createElement("form"));
    const target = form.appendChild(document.createElement("div"));
    target.addEventListener("click", (e) => e.stopPropagation());
    render(Checkbox, {
      target,
      props: { checked: true, readonly: true, name: "news", value: "yes", label: "x" },
    });
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    box.click();
    expect(box.checked).toBe(true);
    expect(new FormData(form).get("news")).toBe("yes");
    form.remove();
  });

  it("forwards data-testid to the underlying input", () => {
    render(Checkbox, {
      props: { label: "x", "data-testid": "member-row-select" },
    });
    expect(screen.getByTestId("member-row-select").tagName).toBe("INPUT");
  });

  it("carries the `label` as the wrapper aria-label for icon-only selection", () => {
    const { container } = render(Checkbox, {
      props: { label: "Anna Fixture auswählen" },
    });
    expect(container.querySelector("label")?.getAttribute("aria-label")).toBe(
      "Anna Fixture auswählen",
    );
  });

  it("checked and unchecked differ in forced colours too", () => {
    // Round 1: both painted Canvas with a Canvas tick. The box opts out of
    // the forcing and names the system pair for each state.
    const { container, unmount } = render(Checkbox, { props: { label: "x", checked: true } });
    const on = container.querySelector('[data-slot="checkbox-box"]')!.className;
    expect(on).toContain("forced-colors:forced-color-adjust-none");
    expect(on).toContain("forced-colors:bg-[Highlight]");
    expect(container.querySelector("svg")!.getAttribute("class")).toContain(
      "forced-colors:text-[HighlightText]",
    );
    unmount();
    const off = render(Checkbox, { props: { label: "x", checked: false } });
    const offBox = off.container.querySelector('[data-slot="checkbox-box"]')!.className;
    expect(offBox).toContain("forced-colors:border-[CanvasText]");
    expect(offBox).toContain("forced-colors:bg-[Canvas]");
  });

  it("indeterminate: native mixed state and a dash while unchecked; checked wins", async () => {
    const { container, rerender } = render(Checkbox, {
      props: { indeterminate: true, label: "Alle offenen" },
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.indeterminate).toBe(true);
    const box = container.querySelector('[data-slot="checkbox-box"]')!;
    expect(box.getAttribute("data-state")).toBe("indeterminate");
    expect(container.querySelector("svg")).not.toBeNull();
    await rerender({ indeterminate: true, checked: true, label: "Alle offenen" });
    expect(input.indeterminate).toBe(false);
    expect(box.getAttribute("data-state")).toBe("checked");
  });
});

describe("Checkbox: the parts", () => {
  it("class is the whole control, boxProps the drawn box, labelProps the words", () => {
    render(Checkbox, {
      props: {
        children: text("All"),
        class: "w-full gap-3",
        boxProps: { class: "size-6", "data-testid": "box" } as never,
        labelProps: { class: "flex items-center", id: "words", title: "Everyone" },
      },
    });
    expect(slot("checkbox").tagName).toBe("LABEL");
    expect(classes("checkbox")).toEqual(expect.arrayContaining(["w-full", "gap-3"]));
    expect(classes("checkbox")).not.toContain("gap-2");
    expect(classes("checkbox-box")).toContain("size-6");
    expect(classes("checkbox-box")).not.toContain("size-full");
    expect(screen.getByTestId("box")).toBe(slot("checkbox-box"));
    expect(slot("checkbox-label").className).toBe("flex items-center");
    expect(slot("checkbox-label").id).toBe("words");
    expect(slot("checkbox-label").title).toBe("Everyone");
  });

  it("the component's own attributes win over boxProps and labelProps", () => {
    render(Checkbox, {
      props: {
        checked: true,
        children: text("All"),
        boxProps: { "aria-hidden": "false", "data-slot": "x", "data-state": "x" } as never,
        labelProps: { "data-slot": "x" } as never,
      },
    });
    expect(slot("checkbox-box").getAttribute("aria-hidden")).toBe("true");
    expect(slot("checkbox-box").getAttribute("data-state")).toBe("checked");
    expect(slot("checkbox-label").textContent).toBe("All");
  });

  it("the input is the part ref, id and test ids reach", () => {
    let ref: HTMLInputElement | null = null;
    render(Checkbox, {
      props: {
        label: "x",
        id: "all",
        "data-testid": "all",
        get ref() {
          return ref;
        },
        set ref(v: HTMLInputElement | null) {
          ref = v;
        },
      },
    });
    flushSync();
    expect(ref).toBe(slot("checkbox-input"));
    expect(screen.getByTestId("all")).toBe(ref);
    expect(slot("checkbox-input")).toBe(screen.getByRole("checkbox"));
    expect(slot("checkbox-input").id).toBe("all");
  });
});

describe("Checkbox: the deprecated names", () => {
  it("each warns once in development; the new names do not", () => {
    // First in this block: the guard is per module, once for the whole file.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Checkbox, { props: { label: "x", class: "w-full", labelProps: { class: "flex" } } });
    flushSync();
    expect(warn).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) {
      render(Checkbox, { props: { label: "x", labelClass: "w-full", contentClass: "flex" } });
      flushSync();
    }
    expect(warn.mock.calls.map((call) => call[0])).toEqual([
      "Aurora: Checkbox `labelClass` is deprecated: use `class`.",
      "Aurora: Checkbox `contentClass` is deprecated: use `labelProps={{ class }}`.",
    ]);
    warn.mockRestore();
  });

  it("labelClass and contentClass render what class and labelProps render", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const root = "grid w-full gap-3 py-2 text-lead";
    const body = "flex min-w-0 items-center";
    const looks = (props: Partial<CheckboxProps>) => {
      const { unmount } = render(Checkbox, { props: { children: text("All"), ...props } });
      const found = ["checkbox", "checkbox-box", "checkbox-label"].map((s) => slot(s).className);
      unmount();
      return found;
    };
    const old = looks({ labelClass: root, contentClass: body });
    expect(old).toEqual(looks({ class: root, labelProps: { class: body } }));
    // What these two rendered before the names moved, and how a label wraps.
    expect(old[0]).toBe(
      "group/checkbox content-center items-start align-middle text-pretty [overflow-wrap:break-word] grid-cols-[auto_minmax(0,1fr)] cursor-pointer grid w-full gap-3 py-2 text-lead",
    );
    expect(old[2]).toBe(body);
    vi.restoreAllMocks();
  });
});

describe("Checkbox: invalid", () => {
  it("marks the input and the unchecked box; aria-invalid keeps working", () => {
    const { unmount } = render(Checkbox, { props: { label: "x", invalid: true } });
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("true");
    expect(slot("checkbox").hasAttribute("data-invalid")).toBe(true);
    expect(classes("checkbox-box")).toContain("border-severity-critical-accent");
    unmount();
    const aria = render(Checkbox, { props: { label: "x", "aria-invalid": "true" } });
    expect(classes("checkbox-box")).toContain("border-severity-critical-accent");
    aria.unmount();
    render(Checkbox, { props: { label: "x", checked: true, invalid: true } });
    expect(slot("checkbox-box").hasAttribute("data-invalid")).toBe(false);
  });

  it("wins over aria-invalid and over the Field, false too", () => {
    const { unmount } = render(Checkbox, {
      props: { label: "x", invalid: false, "aria-invalid": "true" },
    });
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("false");
    expect(slot("checkbox-box").hasAttribute("data-invalid")).toBe(false);
    unmount();
    const own = render(FieldHarness, {
      props: { control: "checkbox", root: { error: "Confirm this." }, own: { invalid: false } },
    });
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("false");
    expect(slot("checkbox-box").hasAttribute("data-invalid")).toBe(false);
    own.unmount();
    render(FieldHarness, { props: { control: "checkbox", own: { invalid: true } } });
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("true");
    expect(slot("checkbox-box").hasAttribute("data-invalid")).toBe(true);
  });
});

describe("Checkbox: description", () => {
  it("alone it describes the box, and the words alone name it", () => {
    render(Checkbox, {
      props: { children: text("Reminders"), description: "One email.", "aria-describedby": "more" },
    });
    const input = screen.getByRole("checkbox", { name: "Reminders" });
    expect(input.getAttribute("aria-describedby")).toBe(`${slot("checkbox-description").id} more`);
    expect(slot("checkbox-description").textContent?.trim()).toBe("One email.");
    // In the words' column, under them.
    expect(slot("checkbox-description").parentElement).toBe(slot("checkbox-text"));
    expect(slot("checkbox-label").nextElementSibling).toBe(slot("checkbox-description"));
  });

  it("keeps a name the caller gives, and takes a snippet", () => {
    render(Checkbox, {
      props: { children: text("Reminders"), description: text("One email."), "aria-label": "Mail" },
    });
    expect(screen.getByRole("checkbox", { name: "Mail" })).toBeTruthy();
    expect(described()).toEqual(["One email."]);
  });

  it("beside a box without words the label prop stays the name", () => {
    render(Checkbox, { props: { label: "Reminders", description: "One email." } });
    expect(slot("checkbox").getAttribute("aria-label")).toBe("Reminders");
    expect(screen.getByRole("checkbox").hasAttribute("aria-labelledby")).toBe(false);
    expect(described()).toEqual(["One email."]);
  });

  it("under a Field's label the label, then the words name it", () => {
    for (const control of ["checkbox", "checkbox-row"] as const) {
      const { unmount } = render(FieldHarness, {
        props: { control, label: "Newsletter", own: { description: "One a month." } },
      });
      expect(screen.getByRole("checkbox", { name: "Newsletter Send a receipt" })).toBeTruthy();
      expect(described()).toEqual(["One a month."]);
      unmount();
    }
    // No label rendered: no id that points at nothing.
    render(FieldHarness, { props: { control: "checkbox", own: { description: "One a month." } } });
    expect(screen.getByRole("checkbox").getAttribute("aria-labelledby")).toBe(slot("checkbox-label").id);
  });

  it("without words the Field's label alone names it; without any name it warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { unmount } = render(FieldHarness, {
      props: {
        control: "checkbox-bare",
        label: "Newsletter",
        own: { description: "One a month." },
      },
    });
    flushSync();
    expect(screen.getByRole("checkbox", { name: "Newsletter" })).toBeTruthy();
    unmount();
    expect(warn).not.toHaveBeenCalled();
    render(Checkbox, { props: { description: "One a month." } });
    flushSync();
    expect(warn.mock.calls.map((call) => call[0])).toEqual([
      expect.stringContaining("a Checkbox has a `description` and no name"),
    ]);
    warn.mockRestore();
  });

  it("in a Field it joins the Field's description and error, each once", () => {
    const { unmount } = render(FieldHarness, {
      props: {
        control: "checkbox",
        root: { description: "By email." },
        own: { description: "One a month." },
      },
    });
    expect(described()).toEqual(["One a month.", "By email."]);
    unmount();
    render(FieldHarness, {
      props: {
        control: "checkbox",
        root: { error: "Confirm this." },
        own: { description: "One a month." },
      },
    });
    expect(described()).toEqual(["One a month.", "Confirm this."]);
  });

  it("without one there is no id, no description and no wrapper", () => {
    render(Checkbox, { props: { children: text("Reminders") } });
    expect(slot("checkbox-text")).toBeNull();
    expect(slot("checkbox-label").parentElement).toBe(slot("checkbox"));
    expect(slot("checkbox-label").hasAttribute("id")).toBe(false);
    expect(screen.getByRole("checkbox").hasAttribute("aria-labelledby")).toBe(false);
    expect(screen.getByRole("checkbox").hasAttribute("aria-describedby")).toBe(false);
  });
});

describe("Checkbox: sizes", () => {
  it.each([
    [undefined, "md", "size-5", "size-3.5", "1.25rem"],
    ["sm", "sm", "size-4", "size-3", "1rem"],
    ["lg", "lg", "size-6", "size-4", "1.5rem"],
    ["xl", "xl", "size-8", "size-5.5", "2rem"],
  ] as const)("%s draws its box, its tick and the first line", (size, name, box, tick, side) => {
    render(Checkbox, { props: { size, checked: true, children: text("All") } });
    const frame = slot("checkbox-input").parentElement!.className.split(/\s+/);
    expect(slot("checkbox").dataset["size"]).toBe(name);
    expect(frame).toContain(box);
    expect(frame).toContain(`mt-[max(0px,calc((1lh-${side})/2))]`);
    expect(slot("checkbox-box").querySelector("svg")!.classList.contains(tick)).toBe(true);
    expect(classes("checkbox-box")).toContain("hit-area");
  });

  it("lg and xl centre a first line lower than the box, with a description too", () => {
    const margins = (size: "sm" | "md" | "lg" | "xl", part: string, description?: string) => {
      const { unmount } = render(Checkbox, { props: { size, description, children: text("All") } });
      const found = classes(part).filter((c) => c.startsWith("mt-"));
      unmount();
      return found;
    };
    expect(margins("sm", "checkbox-label")).toEqual([]);
    expect(margins("md", "checkbox-label")).toEqual([]);
    for (const [size, side] of [["lg", "1.5rem"], ["xl", "2rem"]] as const) {
      const first = [`mt-[max(0px,calc((${side}-1lh)/2))]`];
      expect(margins(size, "checkbox-label")).toEqual(first);
      expect(margins(size, "checkbox-text", "More.")).toEqual(first);
      expect(margins(size, "checkbox-label", "More.")).toEqual([]);
    }
  });

  it("sm and md take the type around them, lg and xl set their own", () => {
    const type = (size: "sm" | "md" | "lg" | "xl") => {
      const { unmount } = render(Checkbox, { props: { size, children: text("All") } });
      const found = classes("checkbox").filter((c) => /^text-(?!pretty$)/.test(c));
      unmount();
      return found;
    };
    expect(type("sm")).toEqual([]);
    expect(type("md")).toEqual([]);
    expect(type("lg")).toEqual(["text-lead"]);
    expect(type("xl")).toEqual(["text-title-s"]);
  });
});
