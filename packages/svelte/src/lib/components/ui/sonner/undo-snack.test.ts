import { describe, it, expect, vi, beforeEach } from "vitest";

// vi.mock is hoisted above module init, so build the mock inside vi.hoisted.
const { toastMock } = vi.hoisted(() => {
  const fn = vi.fn((_message: string, _opts?: unknown) => "toast-id");
  (fn as unknown as { dismiss: ReturnType<typeof vi.fn> }).dismiss = vi.fn();
  (fn as unknown as { info: ReturnType<typeof vi.fn> }).info = vi.fn();
  (fn as unknown as { error: ReturnType<typeof vi.fn> }).error = vi.fn();
  return { toastMock: fn };
});

vi.mock("svelte-sonner", () => ({
  toast: toastMock,
}));

import {
  undoToast,
  UNDO_DURATION,
  UNDO_FAILED_MESSAGE,
  UNDO_METER_CLASS,
} from "./undo-snack.js";
import { lendToastMessages } from "./messages.js";
import { toastMessagesDe } from "../../../locales/de/index.js";

type ToastOpts = {
  duration: number;
  action: { label: string; onClick: () => void };
  onAutoClose: () => void;
  onDismiss: () => void;
};

const sub = toastMock as unknown as {
  dismiss: ReturnType<typeof vi.fn>;
  info: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  toastMock.mockClear();
  sub.dismiss.mockClear();
  sub.info.mockClear();
  sub.error.mockClear();
});

/** Let the snack's outcome promise settle. */
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("undoToast", () => {
  it("shows an 8-second toast with an Undo action by default", () => {
    undoToast("Gelöscht.", { onUndo: () => {} });
    expect(toastMock).toHaveBeenCalledOnce();
    const opts = toastMock.mock.calls[0]![1] as unknown as ToastOpts;
    expect(opts.duration).toBe(UNDO_DURATION);
    expect(opts.duration).toBe(8000);
    expect(opts.action.label).toBe("Undo");
  });

  it("invokes onUndo (not onExpire) when the action is clicked", () => {
    const onUndo = vi.fn();
    const onExpire = vi.fn();
    undoToast("Gelöscht.", { onUndo, onExpire });
    const opts = toastMock.mock.calls[0]![1] as unknown as ToastOpts;
    opts.action.onClick();
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onExpire).not.toHaveBeenCalled();
    // a later auto-close must NOT double-fire onExpire
    opts.onAutoClose();
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("invokes onExpire once when the window closes without an undo", () => {
    const onUndo = vi.fn();
    const onExpire = vi.fn();
    undoToast("Gelöscht.", { onUndo, onExpire });
    const opts = toastMock.mock.calls[0]![1] as unknown as ToastOpts;
    opts.onAutoClose();
    expect(onExpire).toHaveBeenCalledOnce();
    expect(onUndo).not.toHaveBeenCalled();
  });

  it("reports a returned success with undoneMessage", async () => {
    undoToast("Ausgetragen.", {
      onUndo: async () => ({ ok: true }),
      undoneMessage: "Wiederhergestellt",
    });
    const opts = toastMock.mock.calls[0]![1] as unknown as ToastOpts;
    opts.action.onClick();
    await flush();
    expect(sub.info).toHaveBeenCalledWith("Wiederhergestellt");
    expect(sub.error).not.toHaveBeenCalled();
  });

  it("never reports success for a failed revert: the server's reason, else the fallback", async () => {
    undoToast("Ausgetragen.", {
      onUndo: async () => ({ ok: false, error: "Buchungsjahr festgeschrieben" }),
      undoneMessage: "Wiederhergestellt",
    });
    (toastMock.mock.calls[0]![1] as unknown as ToastOpts).action.onClick();
    await flush();
    expect(sub.error).toHaveBeenCalledWith("Buchungsjahr festgeschrieben");
    expect(sub.info).not.toHaveBeenCalled();

    undoToast("Ausgetragen.", {
      onUndo: () => Promise.reject(new Error("offline")),
      undoneMessage: "Wiederhergestellt",
      undoFailedMessage: "Wiederherstellen fehlgeschlagen",
    });
    (toastMock.mock.calls[1]![1] as unknown as ToastOpts).action.onClick();
    await flush();
    expect(sub.error).toHaveBeenLastCalledWith("Wiederherstellen fehlgeschlagen");
    expect(sub.info).not.toHaveBeenCalled();
  });

  it("the default failure names what happened and what to do", async () => {
    undoToast("Gelöscht.", { onUndo: async () => ({ ok: false }) });
    (toastMock.mock.calls[0]![1] as unknown as ToastOpts).action.onClick();
    await flush();
    expect(sub.error).toHaveBeenLastCalledWith(UNDO_FAILED_MESSAGE);
    expect(UNDO_FAILED_MESSAGE).toBe(
      "Couldn’t undo that. Reload the page and check the entry.",
    );
  });

  it("speaks the mounted Toaster's words (code outside a component has no context)", () => {
    const release = lendToastMessages(() => toastMessagesDe);
    try {
      undoToast("Gelöscht.", { onUndo: () => {} });
      const opts = toastMock.mock.calls.at(-1)![1] as unknown as ToastOpts;
      expect(opts.action.label).toBe("Rückgängig");
    } finally {
      release();
    }
  });
});

describe("undoToast countdown", () => {
  it("default ('none') carries neither the meter class nor --undo-ms", () => {
    undoToast("Gelöscht.", { onUndo: () => {} });
    const opts = toastMock.mock.calls[0]![1] as { class?: string; style?: string };
    expect(opts.class).toBeUndefined();
    expect(opts.style).toBeUndefined();
  });

  it("'meter' adds the meter class and --undo-ms from the duration", () => {
    undoToast("Gelöscht.", { onUndo: () => {}, countdown: "meter", duration: 5000 });
    const opts = toastMock.mock.calls[0]![1] as { class?: string; style?: string; duration: number };
    expect(opts.class).toBe(UNDO_METER_CLASS);
    expect(opts.style).toContain("--undo-ms: 5000ms;");
    // Leading `;` guards against sonner prefixing "undefined " to the style.
    expect(opts.style!.startsWith(";")).toBe(true);
    expect(opts.duration).toBe(5000);
  });

  it("'meter' without a duration drains over UNDO_DURATION", () => {
    undoToast("Gelöscht.", { onUndo: () => {}, countdown: "meter" });
    const opts = toastMock.mock.calls[0]![1] as { style?: string };
    expect(opts.style).toContain(`--undo-ms: ${UNDO_DURATION}ms;`);
  });
});
