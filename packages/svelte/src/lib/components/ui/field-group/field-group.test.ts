/**
 * FieldGroup — the ONE label/hint/error anatomy.
 *
 * Guards the drift this primitive exists to end: 37 label chains, errors in
 * three colour families, and seven ways of drawing a required asterisk.
 */
import { render, cleanup, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, it, expect, afterEach } from "vitest";
import Harness from "./FieldGroup.test.svelte";

afterEach(() => cleanup());

describe("FieldGroup", () => {
  it("labels the control it is given (for/id actually connect)", () => {
    const { container } = render(Harness, { props: {} });
    const label = container.querySelector("label")!;
    expect(label.getAttribute("for")).toBe("fg-test");
    expect(container.querySelector("#fg-test")).toBeTruthy();
    expect(label.className).toContain("text-body");
    expect(label.className).toContain("font-medium");
    expect(label.className).toContain("[color:var(--field-label,var(--ink-700))]");
  });

  it("draws no asterisk for a required field; the control's own required is announced", () => {
    const { container } = render(Harness, { props: { required: true } });
    expect(container.querySelector("label")!.textContent).not.toContain("*");
    expect(container.querySelector("#fg-test")!.hasAttribute("required")).toBe(true);
  });

  it("marks an optional field beside the label, where an error cannot replace it", () => {
    const { container } = render(Harness, { props: { optional: true, error: "Zu lang" } });
    const marker = container.querySelector('[data-slot="field-optional"]')!;
    expect(marker.closest("label")).toBeTruthy();
    expect(marker.textContent).toBe("optional");
    expect(container.querySelector('[data-slot="field-error"]')!.textContent).toContain("Zu lang");
  });

  it("describes the field with the error, announces it politely, and REPLACES the hint with it", () => {
    const { container } = render(Harness, {
      props: { hint: "So steht es auf der Rechnung", error: "Bitte ausfüllen" },
    });
    const err = container.querySelector('[data-slot="field-error"]')!;
    expect(err.textContent?.trim()).toBe("Bitte ausfüllen");
    // Not an alert (an assertive interrupt per field), but a polite live
    // line beside it: round 1 announced nothing at all.
    expect(err.getAttribute("role")).toBeNull();
    // The visible line itself sits in the region: one copy of the text.
    const live = container.querySelector('[data-slot="field-error-live"]')!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.contains(err)).toBe(true);
    expect(screen.getAllByText("Bitte ausfüllen")).toHaveLength(1);
    expect(err.className).toContain("text-severity-critical-text");
    // hint is gone while the error stands
    expect(container.querySelector('[data-slot="field-hint"]')).toBeNull();
  });

  // A plain control standing in for a smart field that loads later
  // keeps the field's line and its reserved rows from the first render.
  it("keeps the smart line and its reserved rows for a stand-in (`lineRows`)", () => {
    const { container } = render(Harness, {
      props: { hint: "So steht es auf der Rechnung", lineRows: 2 },
    });
    const line = container.querySelector<HTMLElement>("[data-smart-line]")!;
    expect(line).toBeTruthy();
    expect(line.dataset["reserve"]).toBe("2");
    expect(line.id).toBe("fg-test-hint");
    expect(line.textContent).toContain("So steht es auf der Rechnung");
    expect(container.querySelector("#fg-test")!.getAttribute("aria-describedby")).toBe(
      "fg-test-hint",
    );
  });

  it("says a stand-in's error in the same line, under the error id", () => {
    const { container } = render(Harness, {
      props: { hint: "So steht es auf der Rechnung", error: "Bitte ausfüllen", lineRows: 1 },
    });
    const line = container.querySelector<HTMLElement>("[data-smart-line]")!;
    expect(line.id).toBe("fg-test-error");
    expect(line.textContent).toContain("Bitte ausfüllen");
    expect(line.textContent).not.toContain("So steht es auf der Rechnung");
    expect(container.querySelector("#fg-test")!.getAttribute("aria-describedby")).toBe(
      "fg-test-error",
    );
  });

  it("marks a field with a hint, also while an error or the line speaks for it", () => {
    const mark = (props: Record<string, unknown>) => {
      const { container } = render(Harness, { props });
      const group = container.querySelector('[data-slot="field-group"]')!;
      const line = container.querySelector("[data-smart-line]");
      cleanup();
      return [group, line].map((el) => el && [el.hasAttribute("data-hint"), el.hasAttribute("data-silent")]);
    };
    expect(mark({ hint: "So steht es" })).toEqual([[true, false], null]);
    expect(mark({ hint: "So steht es", error: "Fehler" })).toEqual([[true, false], null]);
    expect(mark({ error: "Fehler" })).toEqual([[false, false], null]);
    expect(mark({ hint: "So steht es", error: "Fehler", lineRows: 1 })).toEqual([
      [true, false],
      [true, false],
    ]);
    expect(mark({ lineRows: 1 })).toEqual([
      [false, false],
      [false, true],
    ]);
  });

  it("renders no reserved line without `lineRows`", () => {
    const { container } = render(Harness, { props: { hint: "So steht es" } });
    expect(container.querySelector("[data-smart-line]")).toBeNull();
  });

  it("uses ONE error colour family — never destructive or a raw red", () => {
    const { container } = render(Harness, { props: { error: "Fehler" } });
    const cls = container.querySelector('[data-slot="field-error"]')!.className;
    expect(cls).not.toMatch(/text-destructive/);
    expect(cls).not.toMatch(/text-red-\d/);
  });

  it("keeps the live line present and empty without an error", () => {
    const { container } = render(Harness, { props: {} });
    const live = container.querySelector('[data-slot="field-error-live"]')!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent?.trim()).toBe("");
  });

  it("stays quiet inside a form whose ErrorSummary speaks for every field", async () => {
    const { container } = render(Harness, {
      props: { withSummary: true, error: "Sag kurz, wofür das Geld war." },
    });
    await tick();
    const live = container.querySelector('[data-slot="field-error-live"]')!;
    expect(live.getAttribute("aria-live")).toBe("off");
    // Still described: focus on the field reads its sentence.
    expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toBe(
      "fg-test-error",
    );
  });

  it("draws one icon per error: the message icon yields to the field's own", () => {
    const { container } = render(Harness, { props: { error: "Fehler" } });
    const icon = container.querySelector('[data-slot="field-error-icon"]')!;
    expect(icon.getAttribute("class")).toContain("[display:var(--field-icon-owned,inline)]");
    const group = container.querySelector('[data-slot="field-group"]')!.className;
    expect(group).toContain("group/field");
    expect(group).toContain("[aria-invalid=true]]:[--field-icon-owned:none]");
  });

  it("dims the label for a disabled control from the group (a custom property), not via peer or group-has-*", () => {
    const { container } = render(Harness, { props: {} });
    const cls = container.querySelector("label")!.className;
    expect(cls).toContain("[color:var(--field-label,var(--ink-700))]");
    expect(container.querySelector('[data-slot="field-group"]')!.className).toContain(
      "has-[:is(input:not([type=hidden]),select,textarea,[data-slot=combobox-trigger]):disabled]:[--field-label:var(--ink-500)]",
    );
    // Round 2: any disabled <button> in the group dimmed the label, so a
    // read-only DateField (whose calendar trigger was a disabled button)
    // read as disabled.
    expect(cls).not.toContain("textarea,button):disabled");
  });

  it("yields its error line to a DateField's own verdict, as the hint does", () => {
    const { container } = render(Harness, { props: { error: "Ende vor Start" } });
    expect(container.querySelector('[data-slot="field-error"]')!.getAttribute("class")).toContain(
      "[display:var(--field-verdict-owned,flex)]",
    );
    expect(container.querySelector('[data-slot="field-group"]')!.className).toContain(
      "has-[[data-slot=date-field-error]]:[--field-verdict-owned:none]",
    );
  });

  it("stacks on the anatomy's rhythm", () => {
    const { container } = render(Harness, { props: {} });
    expect(container.querySelector('[data-slot="field-group"]')!.className).toContain("gap-[var(--space-label");
  });
});

describe("FieldGroup — a11y wiring is the primitive's job", () => {
  it("points the control at the error while one is showing", () => {
    const { container } = render(Harness, { props: { error: "Bitte ausfüllen" } });
    const input = container.querySelector("#fg-test")!;
    const err = container.querySelector('[data-slot="field-error"]')!;
    expect(input.getAttribute("aria-describedby")).toBe(err.id);
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("points the control at the hint when there is no error", () => {
    const { container } = render(Harness, { props: { hint: "So steht es auf der Rechnung" } });
    const input = container.querySelector("#fg-test")!;
    const hint = container.querySelector('[data-slot="field-hint"]')!;
    expect(input.getAttribute("aria-describedby")).toBe(hint.id);
    expect(input.getAttribute("aria-invalid")).toBeNull();
  });

  it("describes nothing when there is nothing to describe", () => {
    const { container } = render(Harness, { props: {} });
    expect(container.querySelector("#fg-test")!.getAttribute("aria-describedby")).toBeNull();
  });
});
