/**
 * refusable — the smart fields' refusal for ANY text control (owner decision, 08.10;
 * part of the shell's anatomy): the impossible character does not go
 * in, the refused GLYPH pops where the caret is (tint, rise, fade; on a repeat
 * within 2 s it wiggles), the field itself never moves. The reason is spoken
 * through the same throttled gate as a smart field (one polite announcement
 * per 2 s window, the latest wins) and shown in the line of the FieldGroup or
 * Field around it until the next keystroke.
 *
 *   <FieldGroup label="Mitgliedsnummer" for="nr" hint="Acht Ziffern.">
 *     {#snippet children({ describedBy })}
 *       <Input id="nr" aria-describedby={describedBy}
 *         {@attach refusal((ch) => (/\d/.test(ch) ? null : "Hier gehen nur Ziffern."))} />
 *     {/snippet}
 *   </FieldGroup>
 *
 * `refusal(rule, { mode })` is the attachment (the kit Input and Textarea pass
 * attachments to their element); `use:refusable={rule}` or
 * `use:refusable={{ rule, mode }}` is the action for a native control.
 * `mode`: 'escalate' (C, default: pop, wiggle on a repeat) | 'pop' (B).
 *
 * A paste is normalised (width forms, unicode spaces), then loses only the
 * graphemes the rule refuses: the first reason and the count are said
 * („Hier gehen nur Ziffern. 2 Zeichen weggelassen."). `paste: 'stop'` cuts at the first refused
 * one instead (positional rules).
 * The reason reaches the line of a FieldGroup or Field through a bubbling
 * `fieldrefuse` event (detail: { reason }, and `stays` for one that waits for the
 * next edit); on attach a `fieldrefuse-ready` event lets a FieldGroup reserve the
 * row and describe the control by it from the start.
 */
import "./refusable.css";
import { announce } from "../../../a11y/announce.js";
import { createRefusalMemory } from "../../../motion/refuse.js";
import { applyRule, type PasteRefusal, type Refuse } from "./plain-mask.js";
import { graphemes } from "./normalize-text.js";
import type { SmartFieldMessages } from "./messages.js";
import { refusedMoreEn } from "./refused-more.js";
import { createAnnounceGate } from "./timing.js";

export interface FieldRefuseDetail {
  reason: string;
  /**
   * Leave the reason in the line until the control's next edit, not for three seconds. A
   * `fieldrefuse-over` on the Field or FieldGroup, with the control as its detail, ends it earlier.
   */
  stays?: boolean;
}
export type RefusableMode = "pop" | "escalate";
export interface RefusableOptions {
  rule: Refuse;
  mode?: RefusableMode;
  /**
   * What a paste does with refused characters (default `drop`: keep what fits). `whole`: a text
   * with one refused character changes nothing, for a value whose rest would be another value.
   */
  paste?: PasteRefusal | "whole";
  /** How a refusal counts the characters it left out; default English. */
  messages?: Pick<SmartFieldMessages, "refusedMore">;
}

const TYPED = new Set(["insertText", "insertReplacementText", "insertFromPaste", "insertFromDrop", "insertFromYank"]);
const MIRRORED = [
  "boxSizing", "width", "borderLeftWidth", "borderRightWidth", "paddingLeft", "paddingRight",
  "paddingTop", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing",
  "wordSpacing", "textTransform", "textIndent", "lineHeight", "fontVariantNumeric", "fontFeatureSettings",
] as const;

/** Where the caret at `index` sits, in viewport px (a mirror of the control's text). */
function caretPoint(node: HTMLInputElement | HTMLTextAreaElement, index: number): { x: number; y: number } {
  const doc = node.ownerDocument;
  const cs = getComputedStyle(node);
  const mirror = doc.createElement("div");
  const st = mirror.style;
  for (const k of MIRRORED) st[k] = cs[k];
  st.position = "absolute";
  st.visibility = "hidden";
  st.top = "0";
  st.left = "-9999px";
  st.whiteSpace = node instanceof HTMLTextAreaElement ? "pre-wrap" : "pre";
  mirror.textContent = node.value.slice(0, index);
  const mark = doc.createElement("span");
  mark.textContent = String.fromCharCode(0x200b); // zero-width: a caret-sized marker
  mirror.append(mark);
  doc.body.append(mirror);
  const left = mark.offsetLeft;
  const top = mark.offsetTop;
  mirror.remove();
  const r = node.getBoundingClientRect();
  const isArea = node instanceof HTMLTextAreaElement;
  const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
  return {
    x: r.left + parseFloat(cs.borderLeftWidth) + left - node.scrollLeft,
    y: isArea ? r.top + parseFloat(cs.borderTopWidth) + top - node.scrollTop + line / 2 : r.top + r.height / 2,
  };
}

export function refusable(node: HTMLInputElement | HTMLTextAreaElement, arg: Refuse | RefusableOptions) {
  let opts: RefusableOptions = typeof arg === "function" ? { rule: arg } : arg;
  const memory = createRefusalMemory(2000);
  const gate = createAnnounceGate();
  let announceTimer: ReturnType<typeof setTimeout> | undefined;
  const pops = new Set<HTMLElement>();
  const now = () => performance.now();
  // The paste this control kept the allowed part of (WebKit undo, see below).
  let taken: { before: string; a: number; b: number; after: string } | null = null;
  const webkit = typeof navigator !== "undefined" && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);
  function onKeydown(ev: Event) {
    const e = ev as KeyboardEvent;
    if (!webkit || !taken || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "z") return;
    if (node.value !== taken.after) {
      taken = null;
      return;
    }
    e.preventDefault();
    const t = taken;
    taken = null;
    node.value = t.before;
    node.setSelectionRange(t.a, t.b);
    node.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "historyUndo" }));
  }

  function speak(text: string) {
    const slot = gate.offer(text, now());
    if (!slot) return;
    if (slot.replaces) clearTimeout(announceTimer);
    const delay = Math.max(0, slot.at - now());
    if (delay === 0) announce(text, { from: node });
    else announceTimer = setTimeout(() => announce(text, { from: node }), delay);
  }

  function pop(glyph: string, at: number, shake: boolean) {
    const p = caretPoint(node, at);
    const cs = getComputedStyle(node);
    const el = node.ownerDocument.createElement("span");
    el.className = "refusable-pop";
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("data-slot", "refusable-pop");
    if (shake) el.setAttribute("data-shake", "");
    el.textContent = glyph === " " ? "␣" : glyph;
    el.style.left = `${p.x + 1}px`;
    el.style.top = `${p.y}px`;
    el.style.fontFamily = cs.fontFamily;
    el.style.fontSize = cs.fontSize;
    node.ownerDocument.body.append(el);
    pops.add(el);
    setTimeout(() => {
      el.remove();
      pops.delete(el);
    }, shake ? 600 : 460);
  }

  // ── Composition and unchecked input ─────────────────────────────────────
  // Android/Gboard composes every word, and beforeinput there is either marked
  // composing or cannot be cancelled: the keystroke check above never sees
  // that text. So the control remembers its value and, when a composition
  // ends (or an `input` arrives whose text beforeinput did not vet), looks at
  // what changed and takes the refused graphemes out in ONE edit-stack step.
  let prev = node.value;
  /** True when the last beforeinput vetted its own text (the following input is not ours to redo). */
  let vetted = false;
  let reconciling = false;

  function reconcile(before: string) {
    const after = node.value;
    let p = 0;
    const max = Math.min(before.length, after.length);
    while (p < max && before[p] === after[p]) p++;
    let s = 0;
    while (s < max - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
    const inserted = after.slice(p, after.length - s);
    if (!inserted) return;
    const head = after.slice(0, p);
    const tail = after.slice(after.length - s);
    const multi = graphemes(inserted).length > 1;
    const r = applyRule(inserted, opts.rule, (allowed) => head + allowed + tail, { paste: opts.paste, normalise: multi });
    let why = r.why;
    // Nothing refused and nothing normalised: the text stands as it is.
    if (!why && r.allowed === inserted) return;
    if (why && r.more) {
      why = (opts.messages?.refusedMore ?? refusedMoreEn)(why, r.more + 1);
    }
    // Whole or nothing: what the edit replaced comes back.
    const kept = why && opts.paste === "whole" ? before.slice(p, before.length - s) : r.allowed;
    reconciling = true;
    try {
      // Never change focus (WCAG 3.2.2): a composition that is still open when
      // the person leaves the control (Gboard keeps the word composing) is
      // committed by the blur and reconciled here afterwards; pulling focus
      // back would send their next keystrokes to the control they left. A
      // focused control keeps the native edit stack (one undo step); an
      // unfocused one is rewritten in place, without focus or caret moves.
      const focused = node.ownerDocument.activeElement === node;
      let ok = false;
      if (focused) {
        node.setSelectionRange(p, p + inserted.length);
        try {
          ok = kept
            ? node.ownerDocument.execCommand("insertText", false, kept)
            : node.ownerDocument.execCommand("delete");
        } catch {
          ok = false;
        }
      }
      if (!ok || node.value !== head + kept + tail) {
        node.setRangeText(kept, p, p + inserted.length, focused ? "end" : "preserve");
        node.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText", data: kept }));
      }
    } finally {
      reconciling = false;
    }
    if (!why) return; // pure normalisation: no pop, no announcement
    const at = p + r.firstAt;
    const { repeat } = memory.note(at, now());
    pop(r.glyph, at, (opts.mode ?? "escalate") === "escalate" && repeat);
    speak(why);
    node.dispatchEvent(new CustomEvent<FieldRefuseDetail>("fieldrefuse", { bubbles: true, detail: { reason: why } }));
  }

  function onCompositionStart() {
    prev = node.value;
  }
  function onCompositionEnd() {
    if (reconciling) return;
    // After the browser has finished the composition: an edit made inside the
    // compositionend handler does not get an undo step of its own.
    const before = prev;
    setTimeout(() => {
      reconcile(before);
      prev = node.value;
      vetted = false;
    }, 0);
  }
  function onInput(ev: Event) {
    const e = ev as InputEvent;
    if (reconciling || e.isComposing) return; // a composition is settled at its end
    if (vetted) {
      vetted = false;
    } else {
      reconcile(prev);
    }
    prev = node.value;
  }

  function onBeforeInput(ev: Event) {
    const e = ev as InputEvent;
    if (reconciling) return;
    if (!e.isComposing) prev = node.value; // the value right before this edit, however it got there
    if (!TYPED.has(e.inputType) || e.isComposing || !e.cancelable) return; // the input handler reconciles it
    const text = e.data ?? e.dataTransfer?.getData("text/plain") ?? "";
    if (!text) return;
    const a = node.selectionStart ?? node.value.length;
    const b = node.selectionEnd ?? a;
    const multi = graphemes(text).length > 1;
    // A paste or drop of even one grapheme (a lone zero-width mark) is cleaned up like a longer one.
    const pasted = e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop";
    const r = applyRule(
      text,
      opts.rule,
      (allowed) => node.value.slice(0, a) + allowed + node.value.slice(b),
      { paste: opts.paste, normalise: multi || pasted },
    );
    const { allowed, glyph } = r;
    let why = r.why;
    if (!why && allowed === text) {
      vetted = true; // nothing refused, nothing to clean: the browser pastes it as it is
      return;
    }
    if (why && r.more) {
      why = (opts.messages?.refusedMore ?? refusedMoreEn)(why, r.more + 1);
    }
    e.preventDefault();
    if (allowed) {
      const before = node.value;
      // Keep what fits (a paste). Through the native edit stack, so Cmd/Ctrl+Z
      // takes the paste back and the caret stays; setRangeText is only the
      // fallback where execCommand is refused.
      node.focus({ preventScroll: true });
      node.setSelectionRange(a, b);
      let ok: boolean;
      try {
        ok = node.ownerDocument.execCommand("insertText", false, allowed);
      } catch {
        ok = false;
      }
      if (!ok) {
        node.setRangeText(allowed, a, b, "end");
        node.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: e.inputType, data: allowed }));
      }
      // WebKit merges a programmatic insertText into the preceding typing group,
      // so its own Cmd+Z would empty the field: the one step right after the
      // paste is ours there (the same rule as the smart field's light mode).
      taken = { before, a, b, after: node.value };
    }
    if (!why) return; // pure normalisation (invisible marks, width forms): no pop, no announcement
    const at = a + r.firstAt;
    if (!multi) {
      const { repeat } = memory.note(at, now());
      pop(glyph, at, (opts.mode ?? "escalate") === "escalate" && repeat);
    }
    speak(why);
    node.dispatchEvent(new CustomEvent<FieldRefuseDetail>("fieldrefuse", { bubbles: true, detail: { reason: why } }));
  }

  node.addEventListener("beforeinput", onBeforeInput);
  node.addEventListener("input", onInput);
  node.addEventListener("compositionstart", onCompositionStart);
  node.addEventListener("compositionend", onCompositionEnd);
  node.addEventListener("keydown", onKeydown);
  // A FieldGroup finds the control by this mark when it mounts, or hears the
  // event when the control comes later.
  node.setAttribute("data-refusable", "");
  queueMicrotask(() => node.dispatchEvent(new CustomEvent("fieldrefuse-ready", { bubbles: true })));
  return {
    update(next: Refuse | RefusableOptions) {
      opts = typeof next === "function" ? { rule: next } : next;
    },
    destroy() {
      node.removeEventListener("beforeinput", onBeforeInput);
      node.removeEventListener("input", onInput);
      node.removeEventListener("compositionstart", onCompositionStart);
      node.removeEventListener("compositionend", onCompositionEnd);
      node.removeEventListener("keydown", onKeydown);
      node.removeAttribute("data-refusable");
      clearTimeout(announceTimer);
      for (const p of pops) p.remove();
      pops.clear();
    },
  };
}

/** The attachment form: `{@attach refusal(rule, { mode })}` on the kit Input / Textarea or a native control. */
export function refusal(rule: Refuse, o: { mode?: RefusableMode; paste?: PasteRefusal } = {}) {
  return (node: Element) => {
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return;
    const a = refusable(node, { rule, mode: o.mode, paste: o.paste });
    return () => a.destroy();
  };
}
