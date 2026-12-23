/**
 * FormFooter: gaps that say where they are. A press leads to the first one,
 * whatever kind of field it is, and every gap shows its sentence.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Demo from "./FormFooterGaps.demo.svelte";
import Harness from "./FormFooter.test.svelte";

vi.mock("../../a11y/announce", () => ({ announce: () => {} }));
afterEach(() => cleanup());

const REQUIRED = "We still need this.";

describe("FormFooter with targets", () => {
  it("names the gaps and leads a press to a smart field", async () => {
    const { container } = render(Demo);
    expect(screen.getByTestId("form-footer-missing").textContent).toContain(
      "Amount, Purpose, Paid on, IBAN, Receipts",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(document.activeElement).toBe(container.querySelector('input[id$="-amount"]'));
  });

  it("shows what is open under every field, native ones too, and in one list", async () => {
    const { container } = render(Demo);
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await tick();
    const purpose = container.querySelector('input[id$="-purpose"]')!;
    expect(purpose.closest('[data-slot="field"]')!.textContent).toContain(REQUIRED);
    expect(screen.getByRole("checkbox").getAttribute("aria-invalid")).toBe("true");
    const rows = [...container.querySelectorAll('[data-slot="error-summary-link"]')];
    expect(rows.map((row) => row.textContent!.split(":")[0])).toEqual([
      "Amount",
      "Purpose",
      "Paid on",
      "IBAN",
      "I have the receipts",
    ]);
    // Each row leads to its field.
    for (const row of rows)
      expect(document.getElementById(row.getAttribute("href")!.slice(1))).not.toBeNull();
  });

  it("drops a row once its field is filled, and keeps one that is only half filled", async () => {
    const { container } = render(Demo);
    const names = () =>
      [...container.querySelectorAll('[data-slot="error-summary-link"]')].map(
        (row) => row.textContent!.split(":")[0],
      );
    const iban = container.querySelector<HTMLInputElement>('input[id$="-iban"]')!;
    iban.focus();
    for (const data of "DE89") {
      iban.dispatchEvent(
        new InputEvent("beforeinput", { inputType: "insertText", data, bubbles: true, cancelable: true }),
      );
      flushSync();
    }
    // The page counts it as given, the field does not.
    expect(screen.getByTestId("form-footer-missing").textContent).not.toContain("IBAN");
    await fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await tick();
    expect(names()).toContain("IBAN");
    await fireEvent.input(container.querySelector('input[id$="-purpose"]')!, {
      target: { value: "Paint" },
    });
    await tick();
    expect(names()).toEqual(["Amount", "Paid on", "IBAN", "I have the receipts"]);
  });

  it("takes a selector, and passes focus on to the first control of a group", async () => {
    render(Harness, {
      props: { missing: [{ label: "Betrag", target: '[data-testid="gap-group"]' }] },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(document.activeElement).toBe(screen.getByTestId("gap-in-group"));
  });

  it("takes an id that reads like a selector, and opens the <details> around it", async () => {
    render(Harness, { props: { missing: [{ label: "Notiz", target: "items[0].note" }] } });
    await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    const folded = screen.getByTestId("gap-folded");
    expect(document.activeElement).toBe(folded);
    expect(folded.closest("details")!.open).toBe(true);
  });

  it.each(["nowhere", "gap-off", "not a [selector"])(
    "falls back to the marked field where the target takes no focus: %s",
    async (target) => {
      render(Harness, { props: { missing: [{ label: "Betrag", target }] } });
      await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
      expect(document.activeElement).toBe(screen.getByTestId("gap-field"));
    },
  );

  it("sends with this press when the list, read again at it, is empty", async () => {
    const { container, rerender } = render(Harness, {
      props: { missing: [{ label: "Betrag", target: "nowhere" }] },
    });
    const form = container.querySelector("form")!;
    const sent = vi.fn((e: SubmitEvent) => e.preventDefault());
    form.addEventListener("submit", sent);
    // As a page does that reads `gaps()` when the guard reports a press.
    form.addEventListener("formrefuse", () => void rerender({ missing: [] }));
    const button = screen.getByRole("button", { name: "Speichern" });
    await fireEvent.click(button);
    expect(sent).toHaveBeenCalledOnce();
    expect(sent.mock.calls[0]![0].submitter).toBe(button);
  });
});

describe("FormFooter's element", () => {
  it.each([false, true])("takes ref, class and attributes; class has the last word (sticky %s)", (sticky) => {
    render(Harness, { props: { sticky, class: "mt-0 px-4", id: "foot", "aria-label": "Send" } });
    const footer = document.getElementById("foot")!;
    expect(footer.dataset["slot"]).toBe("form-footer");
    expect(footer.dataset["testid"]).toBe("form-footer");
    expect(footer.getAttribute("aria-label")).toBe("Send");
    expect(footer.classList).toContain("mt-0");
    expect(footer.classList).toContain("px-4");
    expect(footer.classList).not.toContain("mt-6");
    expect(footer.classList.contains("sticky")).toBe(sticky);
  });
});
