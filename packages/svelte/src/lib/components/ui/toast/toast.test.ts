/**
 * The toast facade queues data for svelte-sonner: the tone as sonner's type,
 * the lifetime by tone and action, the dismiss reason, `update` in place,
 * `promise` settling to success or critical. svelte-sonner is mocked here;
 * toaster.test.ts draws the real one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sonnerMock, announceMock } = vi.hoisted(() => {
  const fn = vi.fn((_m: unknown, d?: { id?: string }) => d?.id ?? "x") as ReturnType<typeof vi.fn> &
    Record<string, ReturnType<typeof vi.fn>>;
  for (const k of ["success", "info", "warning", "error", "loading", "dismiss"]) {
    fn[k] = vi.fn((_m: unknown, d?: { id?: string }) => d?.id ?? "x");
  }
  // Every toast raised since the last test is on show.
  const raising = [fn, ...["success", "info", "warning", "error", "loading"].map((k) => fn[k]!)];
  fn.getActiveToasts = vi.fn(() => raising.flatMap((m) => m.mock.calls.map(([, d]) => ({ id: d?.id }))));
  return { sonnerMock: fn, announceMock: vi.fn() };
});

vi.mock("svelte-sonner", () => ({ toast: sonnerMock }));
vi.mock("../../../a11y/announce.js", () => ({ announce: announceMock }));

import {
  currentToastLifetimes,
  lendToastLifetimes,
  resolveToastLifetime,
  type ToastLifetime,
  type ToastLifetimes,
} from "./lifetime.js";
import { TOAST_LONG_MS, TOAST_SHORT_MS } from "./timing.js";
import { attachToaster, markClosePress, SONNER_TYPE, toast, toastFacts, type ToastTone } from "./toast.js";
import { undoToast } from "./undo-toast.js";

type Data = {
  id: string;
  duration: number;
  important: boolean;
  description?: string;
  action?: unknown;
  onDismiss: () => void;
  onAutoClose: () => void;
};

/** The data of the last call of a sonner method. */
function last(method?: string): Data {
  const fn = method ? sonnerMock[method]! : sonnerMock;
  return fn.mock.calls.at(-1)![1] as Data;
}

// A Toaster is mounted for these calls (none is rendered: sonner is mocked).
attachToaster();

beforeEach(() => {
  sonnerMock.mockClear();
  for (const k of ["success", "info", "warning", "error", "loading", "dismiss"]) sonnerMock[k]!.mockClear();
  announceMock.mockClear();
});

const OFF = Number.POSITIVE_INFINITY;
const action = { label: "Open", onAction: () => {} };

describe("resolveToastLifetime", () => {
  const app: ToastLifetimes = { short: 5000, long: 10000, tone: { critical: "long", info: 3000, success: "off" } };
  const rows: [string, ToastTone, { duration?: ToastLifetime; action?: unknown }, ToastLifetimes | undefined, number][] = [
    ["library: neutral is short", "neutral", {}, undefined, TOAST_SHORT_MS],
    ["library: info is short", "info", {}, undefined, TOAST_SHORT_MS],
    ["library: success is short", "success", {}, undefined, TOAST_SHORT_MS],
    ["library: warn is long", "warn", {}, undefined, TOAST_LONG_MS],
    ["library: critical is off", "critical", {}, undefined, OFF],
    ["library: an action is off", "success", { action }, undefined, OFF],
    ["the app's short", "neutral", {}, app, 5000],
    ["the app's long", "warn", {}, app, 10000],
    ["the app's tone by name", "critical", {}, app, 10000],
    ["the app's tone in ms", "info", {}, app, 3000],
    ["the app's tone off", "success", {}, app, OFF],
    ["an action beats the app's tone", "critical", { action }, app, OFF],
    ["the call beats an action", "success", { action, duration: 6000 }, app, 6000],
    ["the call by name takes the app's value", "critical", { duration: "short" }, app, 5000],
    ["the call by name takes the library's value", "critical", { duration: "long" }, undefined, TOAST_LONG_MS],
    ["the call off", "success", { duration: "off" }, app, OFF],
    ["Infinity is off", "success", { duration: OFF }, app, OFF],
    ["past the timer limit is off", "success", { duration: 2 ** 31 - 1 }, app, OFF],
    ["below the timer limit is kept", "success", { duration: 2 ** 31 - 2 }, app, 2 ** 31 - 2],
    ["an app's short of Infinity is off", "neutral", {}, { short: OFF }, OFF],
    ["calm is the library's short", "neutral", {}, { pace: "calm" }, TOAST_SHORT_MS],
    ["calm is the library's long", "warn", {}, { pace: "calm" }, TOAST_LONG_MS],
    ["brisk shortens the short", "neutral", {}, { pace: "brisk" }, 5000],
    ["brisk shortens the long", "warn", {}, { pace: "brisk" }, 10000],
    ["brisk reaches a call by name", "critical", { duration: "short" }, { pace: "brisk" }, 5000],
    ["brisk leaves critical off", "critical", {}, { pace: "brisk" }, OFF],
    ["the app's own number wins over the pace", "neutral", {}, { pace: "brisk", short: 6000 }, 6000],
    ["an unknown pace is the library's", "neutral", {}, { pace: "slow" as "calm" }, TOAST_SHORT_MS],
  ];
  it.each(rows)("%s", (_name, tone, options, setting, ms) => {
    expect(resolveToastLifetime(tone, options, setting)).toBe(ms);
  });

  it("warns about 0, a negative number and NaN, and falls back one level", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const duration of [0, -1, Number.NaN]) {
      warn.mockClear();
      expect(resolveToastLifetime("info", { duration }, app)).toBe(3000);
      expect(resolveToastLifetime("info", { duration, action }, app)).toBe(OFF);
      expect(resolveToastLifetime("info", {}, { tone: { info: duration } })).toBe(TOAST_SHORT_MS);
      expect(resolveToastLifetime("warn", {}, { long: duration })).toBe(TOAST_LONG_MS);
      const texts = warn.mock.calls.map((c) => String(c[0]));
      expect(texts[0]).toContain("`duration`");
      expect(texts[2]).toContain("`toastLifetimes.tone.info`");
      expect(texts[3]).toContain("`toastLifetimes.long`");
      expect(texts).toHaveLength(4);
    }
    warn.mockRestore();
  });
});

describe("the app's lifetimes", () => {
  let release = () => {};
  afterEach(() => release());

  it("a toast takes them when it is drawn; one raised later follows a change", () => {
    let setting: ToastLifetimes = { short: 5000 };
    release = lendToastLifetimes(() => setting);
    toast.success("Saved");
    expect(last("success").duration).toBe(5000);
    setting = { short: 20000, tone: { critical: "short" } };
    toast.success("Saved");
    expect(last("success").duration).toBe(20000);
    toast.critical("Upload failed");
    expect(last("error").duration).toBe(20000);
  });

  it("an update resolves again; a named duration stays named", () => {
    let setting: ToastLifetimes = { short: 5000 };
    release = lendToastLifetimes(() => setting);
    const id = toast("Uploading", { duration: "short" });
    expect(last().duration).toBe(5000);
    setting = { short: 4000 };
    toast.update(id, { message: "Still uploading" });
    expect(last().duration).toBe(4000);
    toast.update(id, { tone: "critical", duration: undefined });
    expect(last("error").duration).toBe(OFF);
  });

  it("without a mounted Toaster's setting, the library's hold", () => {
    lendToastLifetimes(() => ({ short: 1000 }))();
    expect(currentToastLifetimes()).toBeUndefined();
    toast.success("Export ready", { action });
    expect(last("success").duration).toBe(OFF);
    toast.info("Synced");
    expect(last("info").duration).toBe(TOAST_SHORT_MS);
  });

  it("releasing an earlier Toaster keeps the later one's", () => {
    const first = lendToastLifetimes(() => ({ short: 1000 }));
    release = lendToastLifetimes(() => ({ short: 2000 }));
    first();
    expect(currentToastLifetimes()).toEqual({ short: 2000 });
  });

  it("an undo window is never under 8 s and follows a longer short; a named one follows the app", () => {
    let short = 4000;
    release = lendToastLifetimes(() => ({ short, long: 30000 }));
    undoToast("Archived", { onUndo: () => {} });
    expect(last().duration).toBe(8000);
    short = 20000;
    undoToast("Archived", { onUndo: () => {} });
    expect(last().duration).toBe(20000);
    undoToast("Archived", { onUndo: () => {}, duration: "long" });
    expect(last().duration).toBe(30000);
  });

  it("an undo window always closes, also where short has no end", () => {
    release = lendToastLifetimes(() => ({ short: Number.POSITIVE_INFINITY }));
    undoToast("Archived", { onUndo: () => {}, countdown: "meter" });
    expect(last().duration).toBe(80000);
    expect(String(last().style)).toContain("--undo-ms: 80000ms");
  });
});

describe("tones", () => {
  it("map onto svelte-sonner's types", () => {
    expect(SONNER_TYPE).toEqual({
      neutral: "default",
      info: "info",
      success: "success",
      warn: "warning",
      critical: "error",
    });
    toast("Draft saved");
    expect(sonnerMock).toHaveBeenCalledOnce();
    toast.warn("Receipt missing");
    expect(sonnerMock.warning).toHaveBeenCalledOnce();
    toast.critical("Upload failed");
    expect(sonnerMock.error).toHaveBeenCalledOnce();
    expect(last("warning").duration).toBe(12000);
  });

  it("critical is always important; the facade announces nothing of its own", () => {
    toast.critical("Upload failed", { description: "The file is over 10 MB.", important: false });
    expect(last("error").important).toBe(true);
    toast.success("Saved");
    expect(last("success").important).toBe(false);
    toast.info("Heads up", { important: true });
    expect(last("info").important).toBe(true);
    expect(announceMock).not.toHaveBeenCalled();
  });
});

describe("ids, update and dismiss", () => {
  it("returns a fresh string id; the same id updates in place", () => {
    const a = toast("One");
    const b = toast("Two");
    expect(typeof a).toBe("string");
    expect(a).not.toBe(b);
    toast("Saving", { id: "save" });
    toast.success("Saved", { id: "save" });
    expect(last("success").id).toBe("save");
  });

  it("update merges with what is shown and can change the tone", () => {
    const id = toast("Uploading", { description: "receipt.pdf" });
    toast.update(id, { tone: "success", message: "Uploaded" });
    expect(sonnerMock.success).toHaveBeenCalledWith("Uploaded", expect.objectContaining({ id, description: "receipt.pdf" }));
    toast.update("gone", { message: "nothing" });
    expect(sonnerMock.success).toHaveBeenCalledOnce();
  });

  it("onDismiss names the reason, once", () => {
    const reasons: string[] = [];
    const onDismiss = ({ reason }: { reason: string }) => reasons.push(reason);

    toast("Timeout", { onDismiss });
    last().onAutoClose();
    last().onAutoClose();

    toast("Swiped", { onDismiss });
    last().onDismiss();

    toast("Closed", { onDismiss });
    markClosePress();
    last().onDismiss();

    const id = toast("By code", { onDismiss });
    const data = last();
    toast.dismiss(id);
    expect(sonnerMock.dismiss).toHaveBeenCalledWith(id);
    data.onDismiss();

    expect(reasons).toEqual(["timeout", "swipe", "close-button", "programmatic"]);
  });

  it("closing an id that is not on show says nothing about the toast raised with it next", () => {
    const onDismiss = vi.fn();
    toast.dismiss("upload");
    toast("Uploaded", { id: "upload", onDismiss });
    last().onDismiss();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith({ reason: "swipe" });
  });

  it("toastFacts joins the parts with a no-break space before the dot", () => {
    expect(toastFacts("INV-0042", null, "48.60")).toBe("INV-0042\u00a0· 48.60");
  });
});

describe("on the server", () => {
  it("returns an id and keeps no state, draws nothing and announces nothing", () => {
    vi.stubGlobal("window", undefined);
    const id = toast.critical("Server side", { id: "ssr" });
    vi.unstubAllGlobals();
    expect(id).toBe("ssr");
    expect(announceMock).not.toHaveBeenCalled();
    expect(sonnerMock.error).not.toHaveBeenCalled();
    toast.update("ssr", { message: "still nothing" });
    expect(sonnerMock).not.toHaveBeenCalled();
    expect(sonnerMock.error).not.toHaveBeenCalled();
  });
});

describe("loading and promise", () => {
  it("loading has no timer; promise settles the same toast to success", async () => {
    const id = toast.promise(Promise.resolve({ name: "export.csv" }), {
      loading: "Preparing the export",
      success: (f) => `Export ready: ${f.name}`,
      critical: "The export failed",
    });
    expect(sonnerMock.loading).toHaveBeenCalledWith("Preparing the export", expect.objectContaining({ id }));
    expect(last("loading").duration).toBe(Number.POSITIVE_INFINITY);
    await new Promise((r) => setTimeout(r, 0));
    expect(sonnerMock.success).toHaveBeenCalledWith("Export ready: export.csv", expect.objectContaining({ id, duration: 8000 }));
  });

  it("an update without a tone keeps a loading toast pending; a tone settles it", () => {
    const id = toast.loading("Uploading");
    toast.update(id, { message: "Uploading 2 of 3" });
    expect(sonnerMock.loading).toHaveBeenLastCalledWith("Uploading 2 of 3", expect.objectContaining({ id }));
    expect(last("loading").duration).toBe(Number.POSITIVE_INFINITY);
    expect(sonnerMock).not.toHaveBeenCalled();
    toast.update(id, { tone: "success", message: "Uploaded" });
    expect(sonnerMock.success).toHaveBeenCalledWith("Uploaded", expect.objectContaining({ id, duration: 8000 }));
  });

  it("a rejected promise turns critical and stays until closed", async () => {
    const id = toast.promise(() => Promise.reject(new Error("offline")), {
      loading: "Sending",
      success: "Sent",
      critical: (e) => `Not sent: ${(e as Error).message}`,
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(sonnerMock.error).toHaveBeenCalledWith("Not sent: offline", expect.objectContaining({ id }));
    expect(last("error").duration).toBe(Number.POSITIVE_INFINITY);
  });
});
