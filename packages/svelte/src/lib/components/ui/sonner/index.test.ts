/**
 * The deprecated `@aurora/svelte/sonner` entry keeps every export of 0.13
 * for one minor, with its old values.
 */
import { describe, expect, it, vi } from "vitest";
import * as sonner from "./index.js";

describe("@aurora/svelte/sonner (deprecated since 0.14)", () => {
  it("keeps the old constants", () => {
    expect(sonner.TOASTER_LABELS).toEqual({
      containerAriaLabel: "Notifications, pause with",
      closeButtonAriaLabel: "Close",
    });
    expect(sonner.UNDO_FAILED_MESSAGE).toBe(sonner.toastMessagesEn.undoFailed);
    expect(sonner.TOAST_DURATION).toBe(8000);
    expect(sonner.TOAST_ALERT_DURATION).toBe(12000);
    expect(sonner.ALERT_TOAST_TYPES).toEqual(["error", "warning"]);
    expect(sonner.UNDO_DURATION).toBe(8000);
    expect(sonner.TOAST_GAP).toBe(14);
    expect(sonner.TOAST_FACE).toBe("tint");
  });

  it("maps the old helpers and warns once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(sonner.toasterStacking("deck", true)).toEqual({});
    expect(sonner.toasterStacking("responsive", true)).toEqual({ expand: true, visibleToasts: 3, gap: 14 });
    expect(sonner.toasterStacking("responsive", false)).toMatchObject({ expand: false });
    expect(sonner.toastFaceStyle("quiet")).toContain("--success-bg: var(--color-popover)");
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("applyAlertDurations defaults error and warning to 12 s, once", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.fn();
    const warning = vi.fn();
    const api = sonner.applyAlertDurations({ error, warning });
    sonner.applyAlertDurations(api);
    api.error("x" as never);
    api.warning("y" as never, { duration: 3000 });
    expect(error).toHaveBeenCalledWith("x", { duration: 12000 });
    expect(warning).toHaveBeenCalledWith("y", { duration: 3000 });
  });
});
