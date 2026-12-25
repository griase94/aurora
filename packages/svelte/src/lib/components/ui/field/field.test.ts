/**
 * Field: the context wires one control's id, label, description, error,
 * required and disabled. Each kit control that joins (Input, Textarea,
 * Select, Checkbox) gets the same wiring; outside a Field nothing changes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Harness from "./FieldHarness.test.svelte";
import Probe from "./FieldJoinProbe.test.svelte";
import { Input } from "../input/index.js";
import { Textarea } from "../textarea/index.js";
import { Select } from "../select/index.js";
import { Checkbox } from "../checkbox/index.js";

afterEach(() => cleanup());

const control = () => screen.getByTestId("control");
const describedText = (el: HTMLElement) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.trim())
    .join(" | ");
/** The native element the wiring lands on (Checkbox's input sits inside its frame). */
const native = (el: HTMLElement) =>
  el instanceof HTMLLabelElement ? el.querySelector("input")! : el;

describe("Field wiring per joined control", () => {
  it.each(["input", "textarea", "select"] as const)(
    "%s: label for, name, required, description and error",
    (kind) => {
      render(Harness, {
        props: {
          control: kind,
          root: {
            name: "purpose",
            required: true,
            description: "Shown on the statement.",
            error: "Enter a purpose.",
          },
        },
      });
      const el = native(control());
      const label = screen.getByText("Purpose").closest("label")!;
      expect(label.htmlFor).toBe(el.id);
      expect(el.id).toMatch(/-control$/);
      expect(el.getAttribute("name")).toBe("purpose");
      expect(el.hasAttribute("required")).toBe(true);
      expect(el.getAttribute("aria-invalid")).toBe("true");
      // The error replaces the description.
      expect(describedText(el)).toBe("Enter a purpose.");
    },
  );

  it("checkbox: takes id, name, required, disabled and the description", () => {
    render(Harness, {
      props: {
        control: "checkbox",
        root: { name: "receipt", required: true, disabled: true, description: "By email." },
      },
    });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.id).toMatch(/-control$/);
    expect(input.name).toBe("receipt");
    expect(input.required).toBe(true);
    expect(input.disabled).toBe(true);
    expect(describedText(input)).toBe("By email.");
    expect(screen.getByTestId("field").hasAttribute("data-disabled")).toBe(true);
  });

  it("checkbox row: a disabled or read-only field reaches the box; its own prop wins", async () => {
    const { unmount } = render(Harness, { props: { control: "checkbox-row", root: { disabled: true } } });
    expect((screen.getByRole("checkbox") as HTMLInputElement).disabled).toBe(true);
    unmount();
    const own = render(Harness, {
      props: { control: "checkbox-row", root: { disabled: true }, own: { disabled: false } },
    });
    expect((screen.getByRole("checkbox") as HTMLInputElement).disabled).toBe(false);
    own.unmount();
    render(Harness, { props: { control: "checkbox-row", root: { readonly: true } } });
    const input = screen.getByRole("checkbox") as HTMLInputElement;
    expect(input.getAttribute("aria-readonly")).toBe("true");
    await fireEvent.click(input);
    expect(input.checked).toBe(false);
  });

  it("checkbox: the field's error marks the box invalid", () => {
    render(Harness, { props: { control: "checkbox", root: { error: "Confirm this." } } });
    const input = screen.getByRole("checkbox");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector('[data-slot="checkbox-box"]')?.getAttribute("data-invalid")).toBe("true");
  });

  it("Field.Control hands the same attributes to a control that does not read the context", () => {
    render(Harness, { props: { control: "control", root: { for: "colour", description: "Badge colour." } } });
    const el = control();
    expect(el.id).toBe("colour");
    expect(screen.getByText("Purpose").closest("label")!.htmlFor).toBe("colour");
    expect(describedText(el)).toBe("Badge colour.");
  });

  it("marks a field with a description, also while an error stands in its place", () => {
    const field = () => document.querySelector('[data-slot="field"]')!;
    render(Harness, { props: { control: "input", root: { description: "Eight characters.", error: "Too short." } } });
    expect(field().hasAttribute("data-hint")).toBe(true);
    cleanup();
    render(Harness, { props: { control: "input", root: { error: "Too short." } } });
    expect(field().hasAttribute("data-hint")).toBe(false);
  });

  it("keepDescription keeps the description beside the error", () => {
    render(Harness, {
      props: { root: { description: "Eight characters.", error: "Too short.", keepDescription: true } },
    });
    expect(describedText(control())).toBe("Eight characters. | Too short.");
  });

  it("a list of errors renders one line each", () => {
    render(Harness, { props: { root: { error: ["One.", "Two."] } } });
    expect(document.querySelectorAll('[data-slot="field-error"]')).toHaveLength(2);
  });

  it("the control's own prop wins on its element; describedby is joined", () => {
    render(Harness, {
      props: {
        root: { required: true, description: "Help." },
        own: { required: false, "aria-describedby": "own-hint" },
      },
    });
    const el = control();
    expect(el.hasAttribute("required")).toBe(false);
    expect(el.getAttribute("aria-describedby")).toMatch(/^own-hint \S+-description$/);
  });

  it("a control's own id wins and warns once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Harness, { props: { own: { id: "mine" } } });
    expect(control().id).toBe("mine");
    expect(warn).toHaveBeenCalledWith("Field: set the control's id on Field.Root `for`");
    warn.mockRestore();
  });

  it("a second control warns and gets no ids", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Harness, { props: { control: "two", root: { description: "Help." } } });
    expect(control().id).toMatch(/-control$/);
    expect(screen.getByTestId("second").id).toBe("");
    expect(screen.getByTestId("second").hasAttribute("aria-describedby")).toBe(false);
    expect(warn).toHaveBeenCalledWith("Field holds two controls; use a Fieldset");
    warn.mockRestore();
  });

  it("the slot passes on: once the first control is gone, the next one joins", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(Harness, { props: { control: "two", root: { description: "Help." } } });
    expect(screen.getByTestId("second").id).toBe("");
    await rerender({ control: "two", root: { description: "Help." }, dropFirst: true });
    flushSync();
    const second = screen.getByTestId("second");
    expect(second.id).toMatch(/-control$/);
    expect(describedText(second)).toBe("Help.");
    warn.mockRestore();
  });

  it("useFieldControl: inField is true only for the control that holds the slot", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Probe);
    expect(screen.getByTestId("first").textContent).toBe("true");
    expect(screen.getByTestId("second").textContent).toBe("false");
    expect(screen.getByTestId("outside").textContent).toBe("false");
    warn.mockRestore();
  });

  it.each(["input", "textarea", "select", "checkbox"] as const)(
    "%s: an own false wins over the Field; undefined falls through",
    (kind) => {
      render(Harness, {
        props: { control: kind, root: { required: true, disabled: true }, own: { disabled: false } },
      });
      const el = native(control()) as HTMLInputElement;
      expect(el.disabled).toBe(false);
      expect(el.required).toBe(true);
    },
  );

  it("non-labelable: the label is a span that names the control by aria-labelledby", () => {
    render(Harness, { props: { control: "radio", root: { labelable: false, required: true } } });
    const label = screen.getByText("Purpose").closest('[data-slot="field-label"]')!;
    expect(label.tagName).toBe("SPAN");
    const el = control();
    expect(el.getAttribute("aria-labelledby")).toBe(label.id);
    expect(el.getAttribute("aria-required")).toBe("true");
    expect(el.hasAttribute("required")).toBe(false);
    fireEvent.click(label);
    expect(document.activeElement).toBe(el);
  });

  it("the error steps back on the next edit and returns with a new errorKey", async () => {
    const { rerender } = render(Harness, {
      props: { root: { error: "Taken.", errorKey: 1 } },
    });
    const el = control();
    expect(el.getAttribute("aria-invalid")).toBe("true");
    await fireEvent.input(el, { target: { value: "x" } });
    expect(el.hasAttribute("aria-invalid")).toBe(false);
    expect(document.querySelector('[data-slot="field-error"]')).toBeNull();
    await rerender({ root: { error: "Taken.", errorKey: 2 } });
    flushSync();
    expect(el.getAttribute("aria-invalid")).toBe("true");
  });

  it("the error region is always mounted and polite", () => {
    render(Harness);
    const live = document.querySelector('[data-slot="field-error-live"]')!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(control().hasAttribute("aria-describedby")).toBe(false);
  });

  it("optional draws the word inside the label", () => {
    render(Harness, { props: { root: { optional: true } } });
    expect(screen.getByText("Purpose").closest("label")!.textContent).toContain("optional");
  });

  it("width sets data-width and --au-field-width on the root", () => {
    render(Harness, { props: { root: { width: "xs" } } });
    const root = screen.getByTestId("field");
    expect(root.dataset.width).toBe("xs");
    expect(root.getAttribute("style")).toContain("--au-field-width: max(6rem,");
  });

  it("the root has the label, the control and the line as its children", () => {
    render(Harness);
    const slots = [...screen.getByTestId("field").children].map((c) => c.getAttribute("data-slot"));
    expect(slots).toEqual(["field-label", "input", "field-line"]);
  });
});

describe("nesting", () => {
  it("a Fieldset hands disabled and orientation to the Field and counts invalid Fields", () => {
    render(Harness, {
      props: { fieldset: { disabled: true, orientation: "horizontal" }, root: { error: "Missing." } },
    });
    const root = screen.getByTestId("field");
    expect(root.dataset.orientation).toBe("horizontal");
    expect(root.hasAttribute("data-disabled")).toBe(true);
    expect(control().hasAttribute("disabled")).toBe(true);
  });

  it("useFieldset counts the invalid Fields inside", async () => {
    render(Harness, { props: { fieldset: {}, root: { error: "Missing." }, probe: true } });
    flushSync();
    expect(screen.getByTestId("invalid-count").textContent).toBe("1");
  });

  it("a disabled Fieldset wins over Field.Root disabled={false}", () => {
    render(Harness, { props: { fieldset: { disabled: true }, root: { disabled: false } } });
    expect(screen.getByTestId("field").hasAttribute("data-disabled")).toBe(true);
    expect(control().hasAttribute("disabled")).toBe(true);
  });

  it("a Fieldset without a Legend renders its line itself, so describedby names what is there", () => {
    render(Harness, { props: { fieldset: { legend: false, description: "Where we send it.", error: "Incomplete." } } });
    const fs = screen.getByTestId("fieldset");
    expect(describedText(fs)).toBe("Where we send it. | Incomplete.");
    expect(fs.querySelectorAll('[data-slot="fieldset-line"]')).toHaveLength(1);
  });

  it("a Fieldset with a Legend renders the line once, after the legend", () => {
    render(Harness, { props: { fieldset: { description: "Where we send it." } } });
    const fs = screen.getByTestId("fieldset");
    expect(fs.querySelectorAll('[data-slot="fieldset-line"]')).toHaveLength(1);
    expect(fs.querySelector("legend")?.nextElementSibling?.getAttribute("data-slot")).toBe("fieldset-line");
  });

  it("a Fieldset whose Legend goes away renders its line itself again", async () => {
    const { rerender } = render(Harness, {
      props: { fieldset: { description: "Where we send it.", error: "Incomplete." } },
    });
    await rerender({ fieldset: { legend: false, description: "Where we send it.", error: "Incomplete." } });
    flushSync();
    const fs = screen.getByTestId("fieldset");
    expect(fs.querySelector("legend")).toBeNull();
    expect(fs.querySelectorAll('[data-slot="fieldset-line"]')).toHaveLength(1);
    expect(describedText(fs)).toBe("Where we send it. | Incomplete.");
  });

  it("a Fieldset's error describes the fieldset", () => {
    render(Harness, { props: { fieldset: { error: "Choose one." } } });
    const fs = screen.getByTestId("fieldset");
    expect(describedText(fs)).toBe("Choose one.");
    expect(fs.querySelector("legend")?.textContent).toBe("Address");
  });

  it("a control joins the nearest Field", () => {
    render(Harness, { props: { control: "nested" } });
    expect(control().id).toBe("inner-id");
    expect(screen.getByText("Inner").closest("label")!.htmlFor).toBe("inner-id");
  });
});

describe("outside a Field nothing changes", () => {
  it.each([
    ["input", Input],
    ["textarea", Textarea],
    ["select", Select],
  ] as const)("%s keeps exactly its own attributes", (_kind, Comp) => {
    const { container } = render(Comp as never, {
      props: { id: "x", name: "n", "aria-describedby": "h", "aria-invalid": false },
    });
    const el = container.querySelector("input, textarea, select")!;
    expect(el.id).toBe("x");
    expect(el.getAttribute("name")).toBe("n");
    expect(el.getAttribute("aria-describedby")).toBe("h");
    expect(el.getAttribute("aria-invalid")).toBe("false");
    expect(el.hasAttribute("required")).toBe(false);
    expect(el.hasAttribute("disabled")).toBe(false);
  });

  it("a control outside a Field adds no attribute of its own", () => {
    const { container } = render(Input, { props: {} });
    const el = container.querySelector("input")!;
    expect([...el.attributes].map((a) => a.name).sort()).toEqual(["class", "data-slot"]);
  });

  it("checkbox keeps its own disabled and invalid", () => {
    const { container } = render(Checkbox, { props: { label: "x", disabled: true, "aria-invalid": true } });
    const input = container.querySelector("input")!;
    expect(input.disabled).toBe(true);
    expect(input.id).toBe("");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });
});
