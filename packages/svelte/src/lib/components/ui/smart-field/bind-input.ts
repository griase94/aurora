/**
 * bind-input — wires a `Mask` to a real `<input>`.
 *
 * Two binding modes:
 *
 *  - STRUCTURAL (IBAN, postcode, date digits, amount): display differs from
 *    raw, so every edit is intercepted in `beforeinput`, run through the pure
 *    engine and written back with the caret mapped through raw space. Undo is
 *    the engine's own history (not the browser's), reached through
 *    `historyUndo`/`historyRedo` AND a keydown fallback (⌘Z, Ctrl+Z, ⌘⇧Z,
 *    Ctrl+Y, Ctrl+⇧Z), because engines stop firing `historyUndo` once the
 *    native stack is empty — and it is, since every native edit was prevented.
 *  - LIGHT (email): display equals raw. Native edits happen; the `input`
 *    event diffs them (`fromNative`) and removes an impossible character again
 *    WITH the refusal, never silently. Dictation, QuickType, macOS text
 *    substitution and native undo keep working. Rewrites go through
 *    `execCommand("insertText")` so they land on the native undo stack.
 *
 * Both modes:
 *  - multi-grapheme inserts take the paste path (normalize);
 *  - during an IME / Android composition the value is never rewritten; the
 *    edit is reconciled once, at `compositionend`;
 *  - an `input` the binding did not write (autofill, a password manager, an
 *    Android backspace that could not be cancelled) is reconciled through
 *    `fromNative`;
 *  - LEAVE is focus moving from the field's own controls (the input, a trail
 *    button, a chip) to somewhere outside them while the document still has
 *    focus, once per visit of the input. Tab from the input to a trail button
 *    is not a leave; the next Tab from that button is. Switching apps (copying
 *    an IBAN from the banking app) is not a leave;
 *  - the selection is only set while the input is focused (WebKit moves focus
 *    into an input whose selection is set while unfocused).
 */
import {
  applyDelete,
  applyInsert,
  applyWhole,
  createHistory,
  fromNative,
  type DeleteDir,
  type EditHistory,
  type EditResult,
  type HistoryKind,
  type Mask,
  type Refusal,
  type Note,
} from "./edit-model.js";
import { graphemeCount } from "./normalize-text.js";
import type { EditSource } from "./timing.js";

export interface EditMeta {
  /** Where the edit came from, for the timing machine. */
  source: EditSource;
  /** What kind of edit it was, for progress (a deletion may lower it). */
  kind: HistoryKind | "undo" | "redo" | "native";
  /** The edit is a finished composition (an IME / text-keyboard word): typing, not a paste. */
  composed?: boolean;
}

export interface BindHooks {
  mask(): Mask;
  /** The field's current raw value. */
  raw(): string;
  /** The value changed (already written to the input). */
  commit(result: EditResult, meta: EditMeta): void;
  /** A character was refused (the value did not change, or a paste was cut). */
  refused(refusal: Refusal, meta: { paste: boolean }): void;
  /** `paste`: the notes belong to a paste-like edit (said every time); typed ones are said once per visit. */
  notes(notes: Note[], meta: { paste: boolean }): void;
  composing(on: boolean): void;
  /** The person left the field. */
  leave(): void;
  /** Is this element part of the field (its line chips, in-field buttons)? */
  isOwn(el: Element | null): boolean;
  /**
   * A host's own undo step (a suggestion taken into ANOTHER field). Asked
   * before the field's history on every undo/redo key and `historyUndo`/
   * `historyRedo` input; returning true means the host handled it, and the
   * field's own history stays untouched.
   */
  external?(dir: "undo" | "redo"): boolean;
  /** The form is going back to its start: the browser has emptied the input, and that is no edit. */
  resetting?(): boolean;
}

export interface MaskBinding {
  /** Write a raw value to the input (display + caret in raw space, caret only while focused). */
  write(raw: string, caret?: number): void;
  /** Replace the raw range a..b with text through the engine (a suggestion taken). One undo step. */
  replace(text: string, a?: number, b?: number, source?: EditSource): void;
  /** Re-read what the input holds (mount, bfcache restore, typing before hydration). */
  resync(source?: EditSource): void;
  undo(): boolean;
  redo(): boolean;
  readonly history: EditHistory;
  /** The current raw selection. */
  selection(): [number, number];
  destroy(): void;
}

const PASTE_TYPES = new Set([
  "insertReplacementText",
  "insertFromPaste",
  "insertFromPasteAsQuotation",
  "insertFromDrop",
  "insertFromYank",
]);

const DELETE_DIR: Record<string, DeleteDir> = {
  deleteContentBackward: "back",
  deleteContentForward: "fwd",
  deleteContent: "back",
  deleteWordBackward: "wordBack",
  deleteWordForward: "wordFwd",
  deleteSoftLineBackward: "back",
  deleteSoftLineForward: "fwd",
  deleteHardLineBackward: "back",
  deleteHardLineForward: "fwd",
  deleteEntireSoftLine: "back",
};

export function attachMask(
  input: HTMLInputElement,
  hooks: BindHooks,
): MaskBinding {
  const history = createHistory();
  let lastWritten = input.value;
  let composing = false;
  let writing = false;

  const focused = () => input.ownerDocument.activeElement === input;
  const now = () =>
    typeof performance !== "undefined" ? performance.now() : Date.now();

  function selection(): [number, number] {
    const d = hooks.mask().display(hooks.raw());
    const len = input.value.length;
    return [
      d.toRaw(input.selectionStart ?? len),
      d.toRaw(input.selectionEnd ?? len),
    ];
  }

  function write(raw: string, caret?: number) {
    const d = hooks.mask().display(raw);
    if (input.value !== d.text) input.value = d.text;
    lastWritten = d.text;
    if (caret !== undefined && focused()) {
      const p = d.toDisplay(caret);
      input.setSelectionRange(p, p);
    }
  }

  /** Light mode: rewrite through the native undo stack where the engine allows it. */
  function writeLight(r: EditResult) {
    if (input.value === r.display) {
      lastWritten = r.display;
      return;
    }
    if (focused()) {
      writing = true;
      input.setSelectionRange(0, input.value.length);
      const ok = insertText(input, r.display);
      writing = false;
      if (!ok || input.value !== r.display) input.value = r.display;
      lastWritten = r.display;
      input.setSelectionRange(r.caret, r.caret);
    } else {
      input.value = lastWritten = r.display;
    }
  }

  function apply(
    r: EditResult,
    meta: EditMeta,
    before: { raw: string; caret: number; selected?: boolean },
    typed = "",
  ) {
    // Refusals and notes are reported AFTER the commit: a commit clears the
    // transient line, so reporting first would wipe a paste's note at once.
    const report = () => {
      // A refused key or delete gets the gesture; a paste only the line.
      if (r.refused)
        hooks.refused(r.refused, {
          // A composed word is typing, not a paste: the glyph pops at the stop.
          paste:
            meta.kind !== "type" &&
            meta.kind !== "delete" &&
            !meta.composed,
        });
      if (r.notes.length)
        hooks.notes(r.notes, { paste: meta.kind !== "type" && meta.kind !== "delete" });
    };
    if (!r.changed) {
      report();
      // A typed character that equals the one it overtypes changes no value
      // but still CONSUMES its position: the caret moves on like any other
      // key (iban head). A refusal keeps the caret where it is.
      if (
        !r.refused &&
        meta.kind !== "delete" &&
        hooks.mask().mode !== "light" &&
        input.value === r.display
      ) {
        write(r.raw, r.caret);
        return;
      }
      // Nothing to store, but the display may still need restoring (a light
      // edit that was removed again, a native edit that was structure only).
      if (input.value !== r.display) {
        if (hooks.mask().mode === "light") writeLight(r);
        else write(r.raw, r.caret);
      }
      return;
    }
    if (meta.kind !== "undo" && meta.kind !== "redo") {
      const hk: HistoryKind = meta.kind === "native" ? "paste" : meta.kind;
      history.record(before, hk, now(), typed);
      history.landed({ raw: r.raw, caret: r.caret });
      taken = untaken = null;
    }
    if (hooks.mask().mode === "light") writeLight(r);
    else write(r.raw, r.caret);
    hooks.commit(r, meta);
    report();
  }

  function restore(to: { raw: string; caret: number } | null, kind: "undo" | "redo"): boolean {
    if (!to) return false;
    const raw = hooks.raw();
    const r: EditResult = {
      raw: to.raw,
      display: hooks.mask().display(to.raw).text,
      caret: to.caret,
      changed: to.raw !== raw,
      refused: null,
      notes: [],
    };
    apply(r, { source: "type", kind }, { raw, caret: to.caret });
    return true;
  }

  const undo = () => restore(history.undo({ raw: hooks.raw(), caret: selection()[1] }), "undo");
  const redo = () => restore(history.redo({ raw: hooks.raw(), caret: selection()[1] }), "redo");

  function onBeforeInput(e: InputEvent) {
    if (writing || e.isComposing || composing) return;
    const t = e.inputType;
    const mask = hooks.mask();
    if (t === "historyUndo" || t === "historyRedo") {
      if (hooks.external?.(t === "historyUndo" ? "undo" : "redo")) {
        e.preventDefault();
        return;
      }
      if (mask.mode === "light") return;
      e.preventDefault();
      if (t === "historyUndo") undo();
      else redo();
      return;
    }
    if (mask.mode === "light") return;
    const raw = hooks.raw();
    const [a, b] = selection();
    const before = { raw, caret: b, selected: a !== b };
    if (t === "insertText" || PASTE_TYPES.has(t)) {
      const text = e.data ?? e.dataTransfer?.getData("text/plain") ?? null;
      if (text === null) return; // let the input fallback reconcile it
      e.preventDefault();
      const paste = PASTE_TYPES.has(t) || graphemeCount(text) > 1;
      const r = applyInsert(mask, raw, a, b, text, paste ? "paste" : "type");
      const kind = paste ? "paste" : "type";
      apply(r, { source: kind, kind }, before, text);
      return;
    }
    // Enter: a single-line input never inserts a line break, and Chromium
    // treats a cancelled insertLineBreak as a cancelled implicit submission
    // (Enter would do nothing in every structural field). Let it through.
    if (t === "insertLineBreak" || t === "insertParagraph") return;
    const dir = DELETE_DIR[t];
    if (dir) {
      e.preventDefault();
      // ⌘⌫ / ⌘⌦: to the start / end of the value.
      if (
        t.startsWith("deleteSoftLine") ||
        t.startsWith("deleteHardLine") ||
        t === "deleteEntireSoftLine"
      ) {
        const from = t.endsWith("Forward") ? a : 0;
        const to = t.endsWith("Forward") ? raw.length : b;
        const r = applyDelete(mask, raw, from, to, "back");
        apply(r, { source: "type", kind: "delete" }, before);
        return;
      }
      apply(
        applyDelete(mask, raw, a, b, dir),
        { source: "type", kind: "delete" },
        before,
      );
    }
    // deleteByCut / deleteByDrag: the clipboard must still get the text, so
    // they are not prevented; `input` reconciles them.
  }

  function reconcile(source: EditSource, composed = false) {
    const raw = hooks.raw();
    const mask = hooks.mask();
    const r = fromNative(mask, raw, input.value);
    // One grapheme typed natively (light mode, a one-char composition) is
    // typing: its refusal gets the gesture. Anything longer is a paste.
    const grew = graphemeCount(input.value) - graphemeCount(mask.display(raw).text);
    const kind = source === "type" && grew <= 1 ? "type" : "native";
    apply(r, { source, kind, composed }, { raw, caret: raw.length });
  }

  function onInput(e: Event) {
    if (writing || composing) return;
    if (input.value === lastWritten) return;
    const type = (e as InputEvent).inputType;
    // An input event without an inputType is autofill / a password manager.
    reconcile(type ? "type" : "autofill");
  }

  function onCompositionStart() {
    composing = true;
    hooks.composing(true);
  }

  function onCompositionEnd() {
    composing = false;
    hooks.composing(false);
    // Engines disagree on whether `input` follows `compositionend`; reconcile
    // on the next task either way (`onInput` skips what was already written).
    setTimeout(() => {
      if (input.value !== lastWritten) reconcile("type", true);
    }, 0);
  }

  // Light mode: the one undo step right after a replace() (a taken chip or
  // ghost) is ours. WebKit merges the programmatic insertText into the
  // preceding typing group, so its ⌘Z would empty the whole field.
  let taken: { before: string; after: string; caret: number } | null = null;
  let untaken: { before: string; after: string; caret: number } | null = null;
  function lightUndo(e: KeyboardEvent): boolean {
    const raw = hooks.raw();
    const k = e.key.toLowerCase();
    const redoKey = (k === "z" && e.shiftKey) || (k === "y" && e.ctrlKey && !e.metaKey);
    if (k === "z" && !e.shiftKey && taken && raw === taken.after) {
      const t = taken;
      taken = null;
      untaken = t;
      apply(applyWhole(hooks.mask(), raw, t.before), { source: "type", kind: "undo" }, { raw, caret: raw.length });
      return true;
    }
    if (redoKey && untaken && raw === untaken.before) {
      const t = untaken;
      untaken = null;
      taken = t;
      apply(applyWhole(hooks.mask(), raw, t.after), { source: "type", kind: "redo" }, { raw, caret: raw.length });
      return true;
    }
    return false;
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (!mod || e.altKey) return;
    const key = e.key.toLowerCase();
    const dir =
      key === "z" ? (e.shiftKey ? "redo" : "undo")
      : key === "y" && e.ctrlKey && !e.metaKey ? "redo"
      : null;
    if (dir && hooks.external?.(dir)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (hooks.mask().mode === "light") {
      if (lightUndo(e)) e.preventDefault();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (
      (k === "z" && e.shiftKey) ||
      (k === "y" && e.ctrlKey && !e.metaKey)
    ) {
      e.preventDefault();
      redo();
    }
  }

  // A visit starts when the input gets focus; it ends with ONE leave, whether
  // focus exits from the input itself or from one of the field's own controls
  // it went to first (a calendar trigger or ＋ key in the trail is a tab stop).
  const doc = input.ownerDocument;
  let inside = doc.activeElement === input;
  const own = (el: EventTarget | null) =>
    el === input || (el instanceof Element && hooks.isOwn(el));
  function onFocus() {
    inside = true;
    // The browser may have restored text without any event (see below).
    resync("prefill");
  }
  let blurTimer: ReturnType<typeof setTimeout> | undefined;
  // A Tab from the field's own controls is a leave even when it takes focus
  // out of the document (the last field of a page, a Storybook iframe): the
  // browser then reports hasFocus() false, as for an app switch.
  let tabbedOut = false;
  function onDocKeydown(e: KeyboardEvent) {
    if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey && own(e.target))
      tabbedOut = true;
  }
  function onFocusOut(e: FocusEvent) {
    if (!inside || !own(e.target)) return;
    if (own(e.relatedTarget)) {
      tabbedOut = false;
      return;
    }
    clearTimeout(blurTimer);
    const tabbed = tabbedOut;
    tabbedOut = false;
    // Decide on the next task: during the blur of an app switch some engines
    // still report hasFocus() true.
    blurTimer = setTimeout(() => {
      if (!inside || (!doc.hasFocus() && !tabbed)) return; // app or tab switch: not a leave
      if (own(doc.activeElement)) return;
      inside = false;
      hooks.leave();
    }, 0);
  }

  // Back/forward and session restore put text into the input WITHOUT an
  // input event, sometimes after the field mounted (Chromium restores
  // script-inserted controls late). A value the field does not know about
  // would show the ghost over the digits and post nothing; so whenever the
  // text may have been restored, the engine reads it like a prefill.
  function onPageShow() {
    resync("prefill");
  }

  function resync(source: EditSource = "prefill") {
    if (composing || hooks.resetting?.()) return;
    const mask = hooks.mask();
    const raw = hooks.raw();
    if (input.value === mask.display(raw).text) {
      lastWritten = input.value;
      return;
    }
    const r = applyWhole(mask, raw, input.value);
    apply(r, { source, kind: "replace" }, { raw, caret: raw.length });
  }

  function replace(
    text: string,
    a = 0,
    b = hooks.raw().length,
    source: EditSource = "paste",
  ) {
    const mask = hooks.mask();
    const raw = hooks.raw();
    if (mask.mode === "light" && focused()) {
      // Through the native stack: one undo step, and the `input` event
      // reconciles it like any other native edit.
      const d = mask.display(raw);
      input.setSelectionRange(d.toDisplay(a), d.toDisplay(b));
      const ok = insertText(input, text);
      if (ok) {
        if (input.value !== lastWritten) reconcile(source);
        const after = hooks.raw();
        taken = after !== raw ? { before: raw, after, caret: b } : null;
        untaken = null;
        return;
      }
    }
    const r = applyInsert(mask, raw, a, b, text, "replace");
    apply(r, { source, kind: "replace" }, { raw, caret: b });
  }

  // Light mode: a paste goes through the mask like a structural paste. The
  // native paste into a single-line input strips newlines BEFORE the mask
  // could see them („max@web.de⏎anna@gmx.de" became one glued address);
  // the clipboard's text/plain still has them.
  function onPaste(e: ClipboardEvent) {
    const mask = hooks.mask();
    if (mask.mode !== "light" || composing) return;
    const text = e.clipboardData?.getData("text/plain");
    if (text == null || text === "") return;
    e.preventDefault();
    const raw = hooks.raw();
    const [a, b] = selection();
    const r = applyInsert(mask, raw, a, b, text, "paste");
    apply(r, { source: "paste", kind: "paste" }, { raw, caret: b }, text);
  }

  // Light mode: a DROP of several lines would be flattened like a paste. The
  // browser's drop caret is not readable from script, so only such a drop is
  // taken over: it lands at the end (or replaces an empty or fully selected
  // value), through the mask. A one-line drop keeps the native path (its
  // `input` reconciles through the engine as before).
  function onDrop(e: DragEvent) {
    const mask = hooks.mask();
    if (mask.mode !== "light" || composing) return;
    const text = e.dataTransfer?.getData("text/plain");
    if (!text || !/[\r\n]/.test(text)) return;
    e.preventDefault();
    input.focus({ preventScroll: true });
    const raw = hooks.raw();
    const [a, b] = selection();
    const all = raw === "" || (a === 0 && b === raw.length);
    const at = all ? 0 : raw.length;
    const r = applyInsert(mask, raw, at, all ? raw.length : at, text, "paste");
    apply(r, { source: "paste", kind: "paste" }, { raw, caret: b }, text);
  }

  input.addEventListener("beforeinput", onBeforeInput);
  input.addEventListener("paste", onPaste);
  input.addEventListener("drop", onDrop);
  input.addEventListener("input", onInput);
  input.addEventListener("compositionstart", onCompositionStart);
  input.addEventListener("compositionend", onCompositionEnd);
  input.addEventListener("keydown", onKeydown);
  input.addEventListener("focus", onFocus);
  doc.addEventListener("focusout", onFocusOut, true);
  doc.addEventListener("keydown", onDocKeydown, true);
  const win = input.ownerDocument.defaultView;
  win?.addEventListener("pageshow", onPageShow);
  // Restores can land seconds after mount (a slow back navigation, a session
  // restore): a few cheap checks while the field is not focused, so the ghost
  // is never drawn over digits the field does not know about.
  const unfocusedResync = () => {
    if (!focused()) resync("prefill");
  };
  const lateRestore = [win?.requestAnimationFrame(() => resync("prefill"))];
  const lateTimers = [250, 600, 1200, 2500, 5000].map((ms) => win?.setTimeout(unfocusedResync, ms));
  const onLoad = () => resync("prefill");
  if (doc.readyState !== "complete") win?.addEventListener("load", onLoad, { once: true });

  return {
    write,
    replace,
    resync,
    undo,
    redo,
    history,
    selection,
    destroy() {
      clearTimeout(blurTimer);
      input.removeEventListener("beforeinput", onBeforeInput);
      input.removeEventListener("paste", onPaste);
      input.removeEventListener("drop", onDrop);
      input.removeEventListener("input", onInput);
      input.removeEventListener("compositionstart", onCompositionStart);
      input.removeEventListener("compositionend", onCompositionEnd);
      input.removeEventListener("keydown", onKeydown);
      input.removeEventListener("focus", onFocus);
      doc.removeEventListener("focusout", onFocusOut, true);
      doc.removeEventListener("keydown", onDocKeydown, true);
      win?.removeEventListener("pageshow", onPageShow);
      win?.removeEventListener("load", onLoad);
      if (lateRestore[0] !== undefined) win?.cancelAnimationFrame(lateRestore[0]);
      for (const t of lateTimers) if (t !== undefined) win?.clearTimeout(t);
    },
  };
}

/**
 * `execCommand("insertText")` over the input's current selection, so the edit
 * lands on the native undo stack (light mode, the smart-field spec).
 * Deprecated but present in every engine; false where it is refused.
 */
function insertText(input: HTMLInputElement, text: string): boolean {
  try {
    return input.ownerDocument.execCommand?.("insertText", false, text) ?? false;
  } catch {
    return false;
  }
}
