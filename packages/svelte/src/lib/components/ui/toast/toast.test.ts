/**
 * Toast lifetimes (WCAG 2.2.1): every toast lives 8 s and can
 * be closed by hand; a warning or an error waits 12 s unless its caller says
 * otherwise. The Toaster names its region and close button from the toast family.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { toast } from "svelte-sonner";
import {
  ALERT_TOAST_TYPES,
  TOAST_ALERT_DURATION,
  TOAST_DURATION,
  applyAlertDurations,
  toastFacts,
} from "./toast-defaults";
import { TOASTER_LABELS, TOAST_GAP } from "./sonner.svelte";
import { UNDO_DURATION } from "./undo-snack";
import { toastMessagesDe } from "../../../locales/de/index.js";

function fakeApi() {
  const error = vi.fn();
  const warning = vi.fn();
  const success = vi.fn();
  return { api: { error, warning, success } as unknown as typeof toast, error, warning, success };
}

describe("toast lifetimes", () => {
  it("the default matches the undo window; alerts wait longer", () => {
    expect(TOAST_DURATION).toBe(UNDO_DURATION);
    expect(TOAST_ALERT_DURATION).toBeGreaterThanOrEqual(12000);
    expect(ALERT_TOAST_TYPES).toEqual(["error", "warning"]);
  });

  it("error and warning default to the alert lifetime; a caller's own duration wins", () => {
    const { api, error, warning, success } = fakeApi();
    applyAlertDurations(api);
    api.error("Die IBAN fehlt");
    api.warning("Beleg fehlt noch", { description: "x" });
    api.error("Kurz", { duration: 3000 });
    api.success("Gebucht");
    expect(error.mock.calls[0]?.[1]).toEqual({ duration: TOAST_ALERT_DURATION });
    expect(warning.mock.calls[0]?.[1]).toEqual({ duration: TOAST_ALERT_DURATION, description: "x" });
    expect(error.mock.calls[1]?.[1]).toEqual({ duration: 3000 });
    // success is untouched: the Toaster's 8 s applies.
    expect(success.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("applies once, however often the Toaster module is evaluated", () => {
    const { api, error } = fakeApi();
    applyAlertDurations(api);
    applyAlertDurations(api);
    api.error("x");
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[1]).toEqual({ duration: TOAST_ALERT_DURATION });
  });

  it("the shipped svelte-sonner `toast` is wrapped by importing the Toaster", () => {
    // Importing sonner.svelte (above) applied it to the real object.
    expect(applyAlertDurations(toast)).toBe(toast);
    const id = toast.error("Die IBAN fehlt");
    const active = toast.getActiveToasts?.() ?? [];
    const created = active.find((t) => t.id === id);
    if (created) expect(created.duration).toBe(TOAST_ALERT_DURATION);
    toast.dismiss(id);
  });
});

describe("Toaster labels and spacing", () => {
  it("the region and the close button are named in English by default", () => {
    expect(TOASTER_LABELS).toEqual({
      // sonner appends "alt+T": the region reads
      // "Notifications, pause with alt+T".
      containerAriaLabel: "Notifications, pause with",
      closeButtonAriaLabel: "Close",
    });
  });

  it("the German pack names them so the hotkey reads on", () => {
    expect(toastMessagesDe.region).toBe("Benachrichtigungen, anhalten mit");
    expect(toastMessagesDe.close).toBe("Schließen");
  });

  it("the gap is the one sonner 1.1.1 stacks with (its hard-coded 14), so the hover bridge agrees", () => {
    expect(TOAST_GAP).toBe(14);
  });

  it("no kit code calls toast.promise, whose error state the 12 s default cannot reach", () => {
    // svelte-sonner creates a promise's error state itself, past the
    // wrappers, so it would keep 8 s and sonner's English „Error! …".
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(svelte|ts)$/.test(e.name) && !/\.test\.ts$/.test(e.name))
          if (/\btoast\.promise\s*\(/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    // Aurora's package (an application's code: kit-canon-over-app-code.app.test.ts).
    const repo = join(__dirname, "../../../../../../..");
    walk(join(repo, "packages/svelte/src"));
    expect(hits).toEqual([]);
  });
});

describe("toastFacts", () => {
  it("joins facts with a middle dot that never starts a line", () => {
    expect(toastFacts("AUS-2026-0031", "48,60 €")).toBe("AUS-2026-0031\u00a0· 48,60 €");
  });

  it("drops empty parts, so no dot dangles", () => {
    expect(toastFacts("Lea Hofer", undefined, "", false, "60,00 €")).toBe("Lea Hofer\u00a0· 60,00 €");
    expect(toastFacts("Nur eins")).toBe("Nur eins");
  });
});
