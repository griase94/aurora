/**
 * The DOM wiring of bind-input, in happy-dom. What happy-dom can prove: the
 * right events are prevented, the engine runs, the value and the hooks come
 * out right. What it cannot: the native caret after a
 * real keystroke, native undo, IME — those live in the Storybook play tests
 * and the real-browser check.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attachMask, type BindHooks, type MaskBinding } from "./bind-input.js";
import {
  defineMask,
  groupedDisplay,
  type EditResult,
  type Mask,
} from "./edit-model.js";

const digitsInFours: Mask = defineMask({
  mode: "structural",
  // Only structure goes in normalize; impossible characters are accept's to refuse.
  normalize: (t) => ({ raw: t.replace(/\s/g, ""), notes: [] }),
  accept: (_raw, at, chars) => {
    const bad = [...chars].findIndex((c) => !/\d/.test(c));
    if (bad < 0) return { insert: chars, refused: null };
    return {
      insert: chars.slice(0, bad),
      refused: { key: "digit", text: "Nur Ziffern.", glyph: chars[bad]!, at },
    };
  },
  display: (raw) => groupedDisplay(raw, 4),
});

let input: HTMLInputElement;
let raw = "";
let binding: MaskBinding;
let hooks: BindHooks & {
  commits: EditResult[];
  refusals: string[];
  leaves: number;
};

function bind(mask: Mask = digitsInFours) {
  raw = "";
  const commits: EditResult[] = [];
  const refusals: string[] = [];
  hooks = {
    commits,
    refusals,
    leaves: 0,
    mask: () => mask,
    raw: () => raw,
    commit: (r) => {
      raw = r.raw;
      commits.push(r);
    },
    refused: (r) => refusals.push(r.glyph),
    notes: () => {},
    composing: () => {},
    leave: () => hooks.leaves++,
    isOwn: (el) => !!el?.closest?.("[data-own]"),
  };
  binding = attachMask(input, hooks);
}

function beforeInput(inputType: string, data: string | null = null) {
  const e = new InputEvent("beforeinput", {
    inputType,
    data,
    cancelable: true,
    bubbles: true,
  });
  input.dispatchEvent(e);
  return e.defaultPrevented;
}

beforeEach(() => {
  document.body.innerHTML = `<input id="f" /><button id="own" data-own>chip</button><button id="other">x</button>`;
  input = document.getElementById("f") as HTMLInputElement;
  input.focus();
});
afterEach(() => {
  binding?.destroy();
  document.body.innerHTML = "";
});

describe("structural binding", () => {
  it("leaves Enter alone (a cancelled insertLineBreak cancels implicit submission in Chromium)", () => {
    bind();
    for (const c of "1234") beforeInput("insertText", c);
    expect(beforeInput("insertLineBreak")).toBe(false);
    expect(beforeInput("insertParagraph")).toBe(false);
    expect(raw).toBe("1234");
  });

  it("prevents typing, runs the engine and writes the grouped display", () => {
    bind();
    for (const c of "123456") expect(beforeInput("insertText", c)).toBe(true);
    expect(raw).toBe("123456");
    expect(input.value).toBe("1234 56");
    expect(input.selectionStart).toBe(7);
  });

  it("refuses an impossible character: prevented, value unchanged, hook told", () => {
    bind();
    beforeInput("insertText", "1");
    expect(beforeInput("insertText", "x")).toBe(true);
    expect(raw).toBe("1");
    expect(hooks.refusals).toEqual(["x"]);
    expect(hooks.commits).toHaveLength(1);
  });

  it("backspace right after a group space deletes the digit before it", () => {
    bind();
    for (const c of "12345") beforeInput("insertText", c);
    input.setSelectionRange(5, 5); // "1234 |5"
    beforeInput("deleteContentBackward");
    expect(raw).toBe("1235");
    expect(input.value).toBe("1235");
  });

  it("treats a multi-character insertText (dictation) as a paste", () => {
    bind();
    beforeInput("insertText", "12 34 56");
    expect(raw).toBe("123456");
  });

  it("undo and redo through the keydown fallback (⌘Z / ⌘⇧Z)", () => {
    bind();
    for (const c of "1234") beforeInput("insertText", c);
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        metaKey: true,
        cancelable: true,
      }),
    );
    expect(raw).toBe("");
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        metaKey: true,
        shiftKey: true,
        cancelable: true,
      }),
    );
    expect(raw).toBe("1234");
  });

  it("a host's external undo step is consulted first and keeps the field's history untouched", () => {
    bind();
    for (const c of "1234") beforeInput("insertText", c);
    const asked: string[] = [];
    let hostHas = true;
    hooks.external = (dir) => {
      asked.push(dir);
      if (!hostHas) return false;
      hostHas = false; // the host's step is consumed by this one undo
      return true;
    };
    const key = (shiftKey = false) => {
      const e = new KeyboardEvent("keydown", { key: "z", metaKey: true, shiftKey, cancelable: true });
      input.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(key()).toBe(true);
    expect(raw).toBe("1234"); // the host undid its own step; the typed value stays
    expect(key()).toBe(true); // second undo falls through to the field's history
    expect(raw).toBe("");
    // redo and the browser's historyUndo/historyRedo are asked too
    hostHas = true;
    expect(beforeInput("historyUndo")).toBe(true);
    expect(asked).toEqual(["undo", "undo", "undo"]);
  });

  it("undo through historyUndo beforeinput", () => {
    bind();
    beforeInput("insertFromPaste", "5555");
    expect(beforeInput("historyUndo")).toBe(true);
    expect(raw).toBe("");
  });

  it("reconciles an input it did not write (autofill) through fromNative", () => {
    bind();
    input.value = "9876 5432";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(raw).toBe("98765432");
  });

  it("does not rewrite during a composition; reconciles at compositionend", async () => {
    bind();
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.value = "12x3";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(raw).toBe("");
    input.dispatchEvent(new CompositionEvent("compositionend"));
    await new Promise((r) => setTimeout(r, 5));
    expect(raw).toBe("12");
    expect(hooks.refusals).toEqual(["x"]);
  });

  it("replace() takes a suggestion as one step", () => {
    bind();
    beforeInput("insertText", "1");
    binding.replace("22223333", 0, 1);
    expect(raw).toBe("22223333");
    expect(binding.undo()).toBe(true);
    expect(raw).toBe("1");
  });
});

describe("leave", () => {
  it("a blur to another control while the document has focus is a leave", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    document.getElementById("other")!.focus();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(1);
  });

  it("a blur to the field's own chip is not a leave", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    document.getElementById("own")!.focus();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(0);
  });

  it("Tab to an own trail button is not a leave; the next Tab from it is, once", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    document.getElementById("own")!.focus();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(0);
    document.getElementById("other")!.focus();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(1);
    // Back to the own button without visiting the input, and away again: no second leave.
    document.getElementById("own")!.focus();
    document.getElementById("other")!.focus();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(1);
  });

  it("an app switch (document loses focus) is not a leave", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    input.blur();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(0);
  });

  it("a Tab out of the document (the last field, an iframe) is a leave, from the input or its own button", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    input.blur();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(1);

    input.focus();
    const own = document.getElementById("own")!;
    own.focus();
    own.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true }));
    own.blur();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(2);
  });

  it("Ctrl+Tab (a browser tab switch) stays no leave", async () => {
    bind();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", ctrlKey: true, bubbles: true }));
    input.blur();
    await new Promise((r) => setTimeout(r, 5));
    expect(hooks.leaves).toBe(0);
  });
});

describe("light binding", () => {
  it("a multi-line drop is taken over like a paste; a one-line drop stays native", () => {
    const light = defineMask({
      mode: "light",
      normalize: (t) => ({ raw: t.split("\n")[0]!, notes: [] }),
    });
    bind(light);
    const many = new DataTransfer();
    many.setData("text/plain", "max@web.de\nanna@gmx.de");
    const drop = (dt: DataTransfer) => {
      const e = new Event("drop", { cancelable: true, bubbles: true });
      Object.defineProperty(e, "dataTransfer", { value: dt });
      input.dispatchEvent(e);
      return e;
    };
    const d1 = drop(many);
    expect(d1.defaultPrevented).toBe(true);
    expect(raw).toBe("max@web.de");
    const one = new DataTransfer();
    one.setData("text/plain", "x");
    const d2 = drop(one);
    expect(d2.defaultPrevented).toBe(false);
  });

  it("a paste goes through the mask with the clipboard's newlines (the native paste would strip them)", () => {
    const seen: string[] = [];
    const light = defineMask({
      mode: "light",
      normalize: (t) => {
        seen.push(t);
        return { raw: t.split("\n")[0]!, notes: [{ key: "listCut", text: "Nur die erste." }] };
      },
    });
    bind(light);
    const dt = new DataTransfer();
    dt.setData("text/plain", "max@web.de\nanna@gmx.de");
    const e = new ClipboardEvent("paste", { clipboardData: dt, cancelable: true, bubbles: true });
    input.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(seen).toContain("max@web.de\nanna@gmx.de");
    expect(raw).toBe("max@web.de");
    expect(input.value).toBe("max@web.de");
  });

  it("lets native typing through and removes an impossible character again", () => {
    const light = defineMask({
      mode: "light",
      accept: (_r, at, chars) =>
        /\s/.test(chars)
          ? {
              insert: "",
              refused: {
                key: "space",
                text: "Kein Leerzeichen.",
                glyph: " ",
                at,
              },
            }
          : { insert: chars, refused: null },
    });
    bind(light);
    expect(beforeInput("insertText", "m")).toBe(false);
    input.value = "m";
    input.dispatchEvent(
      new InputEvent("input", { inputType: "insertText", data: "m" }),
    );
    expect(raw).toBe("m");
    input.value = "m ";
    input.dispatchEvent(
      new InputEvent("input", { inputType: "insertText", data: " " }),
    );
    expect(raw).toBe("m");
    expect(input.value).toBe("m");
    expect(hooks.refusals).toEqual([" "]);
  });

  it("a natively typed refused character counts as typing (gesture), a longer native insert as paste", () => {
    const light = defineMask({
      mode: "light",
      accept: (_r, at, chars) => {
        const bad = [...chars].findIndex((c) => /\d/.test(c));
        return bad < 0
          ? { insert: chars, refused: null }
          : { insert: chars.slice(0, bad), refused: { key: "digit", text: "Keine Ziffern.", glyph: chars[bad]!, at } };
      },
    });
    const pasteFlags: boolean[] = [];
    bind(light);
    hooks.refused = (_r, meta) => pasteFlags.push(meta.paste);
    input.value = "a";
    input.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: "a" }));
    input.value = "a1";
    input.dispatchEvent(new InputEvent("input", { inputType: "insertText", data: "1" }));
    input.value = "ab2c";
    input.dispatchEvent(new InputEvent("input", { inputType: "insertFromPaste" }));
    expect(pasteFlags).toEqual([false, true]);
  });
});
