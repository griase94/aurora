/**
 * FormFooter `secondary`: rendered before the submit, owned layout per `layout`,
 * never disabled by the submit's busy state or the gate; without it the submit
 * and its reason have no such row.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import Harness from "./FormFooter.secondary.test.svelte";
import * as announcer from "../../a11y/announce.js";

afterEach(() => cleanup());

const actions = () => screen.getByTestId("form-footer-actions");

describe("FormFooter secondary", () => {
  it("speaks the word it shows when the submit starts", async () => {
    const announce = vi.spyOn(announcer, "announce").mockImplementation(() => {});
    const { rerender } = render(Harness, { props: { submitting: false } });
    const submit = screen.getByRole("button", { name: "Speichern" });
    submit.focus();
    await rerender({ submitting: true });
    expect(announce.mock.calls.map((c) => c[0])).toEqual([submit.textContent!.trim()]);
    announce.mockRestore();
  });

  it("renders the secondary before the submit in DOM (and so Tab) order", () => {
    render(Harness);
    const cancel = screen.getByRole("button", { name: "Abbrechen" });
    const submit = screen.getByRole("button", { name: "Speichern" });
    expect(
      cancel.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(submit.getAttribute("type")).toBe("submit");
    expect(cancel.getAttribute("type")).toBe("button");
  });

  it("keeps the reason after the submit in the DOM and linked to it", () => {
    render(Harness, { props: { missing: ["Betrag"] } });
    const submit = screen.getByRole("button", { name: "Speichern" });
    const reason = screen.getByTestId("form-footer-missing");
    expect(submit.getAttribute("aria-describedby")).toBe(reason.id);
    expect(
      submit.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("without secondary renders no layout row, whatever `layout` says", () => {
    render(Harness, { props: { withSecondary: false, layout: "inline" } });
    expect(screen.queryByTestId("form-footer-actions")).toBeNull();
    const footer = screen.getByTestId("form-footer");
    expect(footer.querySelector("[data-slot='form-footer-secondary']")).toBeNull();
    expect(footer.querySelectorAll("button")).toHaveLength(1);
    // The one button follows the form's own width too, never the window's.
    expect(footer.querySelector(".\\@container")).not.toBeNull();
    expect(footer.innerHTML).not.toContain("sm:flex-row");
  });

  it.each([
    [undefined, false, "fill"],
    [undefined, true, "fill"],
    ["fill", false, "fill"],
    ["label", false, "label"],
    ["label", true, "label"],
  ] as const)("a submit alone, submitWidth=%s, sticky=%s: %s", (submitWidth, sticky, expected) => {
    render(Harness, {
      props: { withSecondary: false, sticky, submitWidth, missing: ["Betrag"] },
    });
    const row = screen.getByTestId("form-footer").querySelector("[data-submit-width]")!;
    expect(row.getAttribute("data-submit-width")).toBe(expected);
    const submit = screen.getByRole("button", { name: "Speichern" });
    const reason = screen.getByTestId("form-footer-missing");
    expect(submit.getAttribute("aria-describedby")).toBe(reason.id);
    // Filled, what is missing is a line above the button; as wide as its label, beside it.
    const reasonFirst = !!(
      reason.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(reasonFirst).toBe(expected === "fill");
    expect(row.className.includes("@md:flex-row")).toBe(expected === "label");
    expect(submit.className.includes("var(--_fill)")).toBe(expected === "fill");
  });

  it("with a secondary `submitWidth` changes nothing", () => {
    render(Harness, { props: { missing: ["Betrag"] } });
    const before = screen.getByTestId("form-footer").innerHTML;
    cleanup();
    render(Harness, { props: { missing: ["Betrag"], submitWidth: "label" } });
    const strip = (html: string) => html.replace(/(id|aria-describedby)="[^"]*"/g, "");
    expect(strip(screen.getByTestId("form-footer").innerHTML)).toBe(strip(before));
  });

  it.each([
    ["inline", "inline", false],
    ["stack", "stack", true],
    // The old name of the one order there is.
    ["stack-reverse", "stack", true],
  ] as const)("layout=%s sets data-layout and its classes", (layout, attr, stacks) => {
    render(Harness, { props: { layout } });
    const row = actions();
    expect(row.getAttribute("data-layout")).toBe(attr);
    expect(row.className.includes("@md:flex-row")).toBe(stacks);
    const submit = screen.getByRole("button", { name: "Speichern" });
    // The buttons stand in the order Tab reaches them, the submit last; only the reason moves, above both.
    const secondary = row.querySelector("[data-slot='form-footer-secondary']")!;
    for (const el of [submit, secondary]) expect(el.className).not.toMatch(/\border-/);
    expect(row.querySelector("[aria-live]")!.classList.contains("order-first")).toBe(true);
  });

  it("defaults to stack", () => {
    render(Harness);
    expect(actions().getAttribute("data-layout")).toBe("stack");
  });

  it.each([
    [undefined, "inline"],
    ["stack", "stack"],
    ["stack-reverse", "stack"],
  ] as const)("sticky with layout=%s lays out %s", (layout, attr) => {
    render(Harness, { props: { sticky: true, layout } });
    expect(actions().getAttribute("data-layout")).toBe(attr);
  });

  it("grows the submit, and a lone secondary, on a narrow footer in inline only", () => {
    const secondary = () =>
      actions().querySelector("[data-slot='form-footer-secondary']")!.classList;
    render(Harness, { props: { sticky: true } });
    const submit = screen.getByRole("button", { name: "Speichern" });
    expect(submit.classList.contains("grow-[999]")).toBe(true);
    expect(submit.classList.contains("@md:grow-0")).toBe(true);
    for (const cls of ["grow", "flex-wrap", "*:grow", "@md:grow-0"])
      expect(secondary().contains(cls)).toBe(true);
    cleanup();
    render(Harness);
    expect(
      screen
        .getByRole("button", { name: "Speichern" })
        .classList.contains("grow-[999]"),
    ).toBe(false);
    expect(secondary().contains("grow")).toBe(false);
  });

  it("drops the busy label out of the inline row's line breaking", () => {
    render(Harness, { props: { sticky: true, submitting: true } });
    const submit = actions().querySelector('button[type="submit"]')!;
    expect(submit.classList.contains("basis-0")).toBe(true);
    cleanup();
    render(Harness, { props: { sticky: true } });
    expect(
      screen.getByRole("button", { name: "Speichern" }).classList.contains("basis-0"),
    ).toBe(false);
  });

  it("leaves the secondary enabled while submitting and while gaps are open", () => {
    render(Harness, { props: { submitting: true, missing: ["Betrag"] } });
    const cancel = screen.getByRole("button", { name: "Abbrechen" }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    expect(cancel.getAttribute("aria-disabled")).toBeNull();
  });
});
