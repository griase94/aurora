/**
 * FormFooter `secondary`: rendered before the submit, owned layout per `layout`,
 * never disabled by the submit's busy state or the gate, and no change at all
 * without it.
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
    expect(footer.innerHTML).not.toContain("@container");
    expect(footer.innerHTML).toContain("sm:flex-row");
  });

  it.each([
    ["inline", "inline", false],
    ["stack", "stack", true],
    ["stack-reverse", "stack-reverse", true],
  ] as const)("layout=%s sets data-layout and its classes", (layout, attr, stacks) => {
    render(Harness, { props: { layout } });
    const row = actions();
    expect(row.getAttribute("data-layout")).toBe(attr);
    expect(row.className.includes("@md:flex-row")).toBe(stacks);
    const submit = screen.getByRole("button", { name: "Speichern" });
    expect(submit.className.includes("order-1")).toBe(layout === "stack");
    const secondary = row.querySelector("[data-slot='form-footer-secondary']")!;
    expect(secondary.className.includes("order-3")).toBe(layout === "stack");
  });

  it("defaults to stack", () => {
    render(Harness);
    expect(actions().getAttribute("data-layout")).toBe("stack");
  });

  it("leaves the secondary enabled while submitting and while gaps are open", () => {
    render(Harness, { props: { submitting: true, missing: ["Betrag"] } });
    const cancel = screen.getByRole("button", { name: "Abbrechen" }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    expect(cancel.getAttribute("aria-disabled")).toBeNull();
  });
});
