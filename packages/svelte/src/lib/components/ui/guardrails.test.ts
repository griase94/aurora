/**
 * Aurora — guardrail primitives.
 */
import { describe, it, expect, afterEach, vi, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import FormFooterHarness from "./FormFooter.test.svelte";
import ConfirmDialog from "./ConfirmDialog.svelte";
import { setAuroraFallback } from "./_shared/aurora-context.js";
import { deFallback } from "../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

describe("FormFooter", () => {
  it("renders the live 'Fehlt noch' list when fields are missing", () => {
    render(FormFooterHarness, { props: { missing: ["Betrag", "Kategorie"] } });
    const list = screen.getByTestId("form-footer-missing");
    expect(list.textContent).toContain("Fehlt noch:");
    expect(list.textContent).toContain("Betrag");
    expect(list.textContent).toContain("Kategorie");
  });

  it("hides the list when nothing is missing", () => {
    render(FormFooterHarness, { props: { missing: [] } });
    expect(
      document.querySelector('[data-testid="form-footer-missing"]'),
    ).toBeNull();
  });

  it("pressing submit with gaps focuses the first data-missing field instead of submitting", async () => {
    render(FormFooterHarness, { props: { missing: ["Betrag"] } });
    await fireEvent.click(screen.getByRole("button", { name: "Speichern" }));
    expect(document.activeElement).toBe(screen.getByTestId("gap-field"));
  });

  it("renders the non-field error slot with severity styling", () => {
    render(FormFooterHarness, {
      props: {
        missing: [],
        nonFieldError: {
          severity: "critical",
          message: "Netzwerkfehler – bitte erneut versuchen.",
        },
      },
    });
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Netzwerkfehler");
    expect(alert.className).toContain("severity-critical");
  });
});

describe("ConfirmDialog", () => {
  it("states the consequence and confirms via callback", async () => {
    const onConfirm = vi.fn();
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Ausgabe löschen?",
        consequence: "Die Ausgabe wird endgültig gelöscht.",
        confirmLabel: "Ausgabe löschen",
        onConfirm,
      },
    });
    expect(
      screen.getByText("Die Ausgabe wird endgültig gelöscht."),
    ).toBeTruthy();
    await fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("requireTyped gates the confirm (focusable, never disabled) until the phrase matches", async () => {
    const onConfirm = vi.fn();
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Jahresabschluss 2025",
        consequence:
          "Das Buchungsjahr 2025 wird unwiderruflich festgeschrieben.",
        requireTyped: "2025 festschreiben",
        confirmLabel: "2025 festschreiben",
        onConfirm,
      },
    });
    const confirm = screen.getByTestId(
      "confirm-dialog-confirm",
    ) as HTMLButtonElement;
    expect(confirm.disabled).toBe(false);
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    expect(confirm.hasAttribute("data-gate")).toBe(true);
    // The hint says exactly what unlocks it, and the gated confirm points at it.
    const hint = document.getElementById(confirm.getAttribute("aria-describedby")!);
    expect(hint?.textContent).toContain("2025 festschreiben");
    expect(hint?.textContent).toContain("genau so ein");
    await fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
    const input = screen.getByTestId("confirm-dialog-input");
    await fireEvent.input(input, { target: { value: "2025 festschreiben" } });
    expect(confirm.hasAttribute("aria-disabled")).toBe(false);
    await fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  // An empty phrase is what a caller hands over when the state the phrase comes
  // from hasn't arrived yet. The interlock must fail CLOSED there: field still
  // on screen, confirm locked. The falsy check it replaced did the opposite —
  // no field, confirm live, one click and the irreversible action ran.
  it("an EMPTY requireTyped locks the confirm instead of removing the interlock", async () => {
    const onConfirm = vi.fn();
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Person pseudonymisieren?",
        consequence: "Alle personenbezogenen Daten werden pseudonymisiert.",
        requireTyped: "",
        confirmLabel: "Pseudonymisieren",
        onConfirm,
      },
    });
    expect(screen.getByTestId("confirm-dialog-input")).toBeTruthy();
    const confirm = screen.getByTestId(
      "confirm-dialog-confirm",
    ) as HTMLButtonElement;
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  // The phrase field is as wide as the phrase: its width class and the
  // `--phrase-ch` it reads must land on the same element, Input's frame.
  it("the phrase field's frame carries the width and --phrase-ch together", () => {
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Person pseudonymisieren?",
        consequence: "Alle personenbezogenen Daten werden pseudonymisiert.",
        requireTyped: "LOESCHEN",
        confirmLabel: "Pseudonymisieren",
        onConfirm: () => {},
      },
    });
    const input = screen.getByTestId("confirm-dialog-input");
    const frame = input.closest('[data-slot="input"]') as HTMLElement;
    expect(frame.className).toContain("var(--phrase-ch)");
    expect(frame.style.getPropertyValue("--phrase-ch").trim()).toBe("8");
    expect(input.getAttribute("style") ?? "").not.toContain("--phrase-ch");
  });

  // Before this the confirm was hard-wired to variant="danger", so an
  // affirmative-but-final action („als bezahlt markieren") could not use the
  // primitive at all and got hand-rolled instead — which is how the Kit ends
  // up with a second confirm anatomy.
  it("severity picks the act, and the badge wears the act's tone", () => {
    const cases = [
      ["critical", "bg-severity-critical ", "bg-severity-critical-tint"],
      ["warn", "bg-severity-warn-tint", "bg-severity-warn-tint"],
    ] as const;
    for (const [severity, act, badge] of cases) {
      render(ConfirmDialog, {
        props: {
          open: true,
          title: "Weg damit?",
          consequence: "Weg ist weg.",
          severity,
          confirmLabel: "Eintrag löschen",
          onConfirm: () => {},
        },
      });
      expect(
        screen.getByTestId("confirm-dialog-confirm").className + " ",
        severity,
      ).toContain(act);
      expect(
        document.querySelector('[data-slot="confirm-dialog-badge"]')!.className,
        severity,
      ).toContain(badge);
      cleanup();
    }
  });

  it("is an alertdialog, so the consequence is read on open", () => {
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Beitrag stornieren?",
        consequence: "Die Zahlung wird aus der EÜR genommen.",
        confirmLabel: "Beitrag stornieren",
        onConfirm: () => {},
      },
    });
    const surface = screen.getByTestId("confirm-dialog");
    expect(surface.getAttribute("role")).toBe("alertdialog");
    const described = surface.getAttribute("aria-describedby")!;
    expect(document.getElementById(described)?.textContent).toContain("EÜR");
  });

  it("while loading nothing dismisses it: Abbrechen is disabled and the X refuses", () => {
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Beitrag stornieren?",
        consequence: "Die Zahlung wird aus der EÜR genommen.",
        confirmLabel: "Beitrag stornieren",
        loading: true,
        closeOnConfirm: false,
        onConfirm: () => {},
      },
    });
    // A pending dialog keeps its X focusable and refusing (aria-disabled), so
    // a keyboard user learns why it will not close.
    const close = document.querySelector<HTMLButtonElement>('[data-overlay-close="dialog"]')!;
    expect(close.getAttribute("aria-disabled")).toBe("true");
    const cancel = screen.getByRole("button", { name: "Abbrechen" }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(true);
  });

  it("confirmVariant='safe' reaches the affirmative button AND its badge", () => {
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Als bezahlt markieren?",
        consequence: "Die Rechnung gilt danach als beglichen.",
        severity: "warn",
        confirmVariant: "safe",
        confirmLabel: "Als bezahlt markieren",
        onConfirm: () => {},
      },
    });
    expect(screen.getByTestId("confirm-dialog-confirm").className).toContain(
      "bg-cta-success",
    );
    // The red warning triangle would contradict the green confirm below it.
    expect(
      screen.getByTestId("confirm-dialog").getAttribute("data-confirm-variant"),
    ).toBe("success");
  });

  it("confirmVariant='primary' puts the act on the primary and keeps the badge in the severity's tone", () => {
    render(ConfirmDialog, {
      props: {
        open: true,
        title: "Formular verlassen?",
        consequence: "Was du eingetragen hast, bleibt als Entwurf auf diesem Gerät.",
        severity: "warn",
        confirmVariant: "primary",
        confirmLabel: "Entwurf behalten und gehen",
        onConfirm: () => {},
      },
    });
    expect(
      screen.getByTestId("confirm-dialog").getAttribute("data-confirm-variant"),
    ).toBe("primary");
    // The safe way on wears the duo, never the warn tint.
    const act = screen.getByTestId("confirm-dialog-confirm").className;
    expect(act).toContain("var(--c-duo)");
    expect(act).not.toContain("bg-severity-warn-tint");
    // The warning stays on the badge.
    const badge = document.querySelector('[data-slot="confirm-dialog-badge"]')!;
    expect(badge.className).toContain("bg-severity-warn-tint");
  });
});

describe("Euro receipts", () => {
  // A Verein that books in euros never shows a dollar sign: Lucide's plain
  // `receipt` draws a $, `receipt-euro` the €. Every kit file under ui/ uses
  // the euro receipt.

  it("no ui/ file imports the dollar receipt", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const root = join(import.meta.dirname);
    const files = (readdirSync(root, { recursive: true }) as string[])
      .filter((f) => /\.(svelte|ts)$/.test(f));
    const offenders = files.filter((f) =>
      /@lucide\/svelte\/icons\/receipt["']/.test(readFileSync(join(root, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
