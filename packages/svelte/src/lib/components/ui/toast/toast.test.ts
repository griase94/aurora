/**
 * The toast facade queues data for svelte-sonner: the tone as sonner's type,
 * the lifetime by tone and action, the dismiss reason, `update` in place,
 * `promise` settling to success or critical. svelte-sonner is mocked here;
 * toaster.test.ts draws the real one.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { sonnerMock, announceMock } = vi.hoisted(() => {
  const fn = vi.fn((_m: unknown, d?: { id?: string }) => d?.id ?? "x") as ReturnType<typeof vi.fn> &
    Record<string, ReturnType<typeof vi.fn>>;
  for (const k of ["success", "info", "warning", "error", "loading", "dismiss"]) {
    fn[k] = vi.fn((_m: unknown, d?: { id?: string }) => d?.id ?? "x");
  }
  return { sonnerMock: fn, announceMock: vi.fn() };
});

vi.mock("svelte-sonner", () => ({ toast: sonnerMock }));
vi.mock("../../../a11y/announce.js", () => ({ announce: announceMock }));

import { attachToaster, markClosePress, SONNER_TYPE, toast, TOAST_DURATION, toastDuration, toastFacts } from "./toast.js";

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

describe("lifetimes", () => {
  it("neutral, info and success stay 8 s, warn 12 s, critical until closed", () => {
    expect(TOAST_DURATION).toEqual({
      neutral: 8000,
      info: 8000,
      success: 8000,
      warn: 12000,
      critical: Number.POSITIVE_INFINITY,
    });
  });

  it("a toast with an action has no timer; the caller's own duration wins", () => {
    const action = { label: "Open", onAction: () => {} };
    expect(toastDuration("success", { action })).toBe(Number.POSITIVE_INFINITY);
    expect(toastDuration("success", { action, duration: 5000 })).toBe(5000);
    expect(toastDuration("critical", { duration: 4000 })).toBe(4000);
    toast.success("Export ready", { action });
    expect(last("success").duration).toBe(Number.POSITIVE_INFINITY);
    toast.info("Synced");
    expect(last("info").duration).toBe(8000);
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

  it("every toast is announced once: critical and important assertively, the rest politely", () => {
    toast.critical("Upload failed", { description: "The file is over 10 MB." });
    expect(announceMock).toHaveBeenCalledWith("Upload failed. The file is over 10 MB.", { politeness: "assertive" });
    expect(last("error").important).toBe(true);
    toast.success("Saved");
    expect(announceMock).toHaveBeenLastCalledWith("Saved", { politeness: "polite" });
    toast.info("Heads up", { important: true });
    expect(announceMock).toHaveBeenLastCalledWith("Heads up", { politeness: "assertive" });
    expect(announceMock).toHaveBeenCalledTimes(3);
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
