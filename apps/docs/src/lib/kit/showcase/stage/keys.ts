// One key vocabulary for every keyboard table in Atlas. The Handbook
// keymaps were written by many hands ("Escape" and "Esc", "ArrowUp",
// "Arrow Right", "↑", conditions inside the chip: "Tab (leaving the field)").
// A chip holds keys only; the condition moves in front of the effect.

/** The keys a chip may name, as Atlas prints them. */
export const KEY_WORDS = [
  "↑",
  "↓",
  "←",
  "→",
  "Enter",
  "Space",
  "Esc",
  // The phone's system Back (gesture or button), which closes a sheet as Esc does.
  "Back",
  "Tab",
  "Shift+Tab",
  "Home",
  "End",
  "Backspace",
  "Delete",
  "0–9",
  "A–Z",
  ",",
  ".",
  // The smart inputs (31.10): paging and modified arrows in a date, undo and
  // redo, the platform's paste (⌘V, Ctrl+V or the menu), and the operators a
  // MoneyField calculates with.
  "PageUp",
  "PageDown",
  "Alt+↓",
  "Shift+↑",
  "Shift+↓",
  "⌘Z",
  "Ctrl+Z",
  // The search over a whole app.
  "⌘K",
  "Ctrl+K",
  "⌘⇧Z",
  "Ctrl+Shift+Z",
  "Paste",
  "+",
  "-",
  "*",
  "x",
  ":",
] as const;

const WORD: Record<string, string> = {
  escape: "Esc",
  esc: "Esc",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  "arrow up": "↑",
  "arrow down": "↓",
  "arrow left": "←",
  "arrow right": "→",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  type: "A–Z",
  letter: "A–Z",
};

export interface KeyChip {
  /** Keys only, joined by " / " (alternatives) or " · " (separate groups). */
  keys: string;
  /** The condition the source wrote into the chip, if any. */
  when?: string;
}

function word(w: string): string {
  const t = w.trim();
  return WORD[t.toLowerCase()] ?? t;
}

/** Split a written key cell into its keys and the condition around them. */
export function keyChip(raw: string): KeyChip {
  let s = raw.trim();
  let when: string | undefined;
  const paren = /\s*\(([^)]*)\)\s*$/.exec(s);
  if (paren) {
    when = paren[1]!.trim();
    s = s.slice(0, paren.index).trim();
  }
  // "Enter on a row", "Enter in the name field": the place is a condition.
  const on = /\s+((?:on|in)\s+.+)$/i.exec(s);
  if (on) {
    when = on[1]!.trim();
    s = s.slice(0, on.index).trim();
  }
  const groups = s.split(/\s*·\s*/).map((g) =>
    g
      .split(/\s*(?:\/|,(?=\s*[A-Z]))\s*/)
      .map((alt) =>
        // "Arrow Right" is one key; "↑ ↓ ← →" and "0–9 , ." are several.
        /^arrow\s+\w+$/i.test(alt)
          ? word(alt)
          : alt.split(/\s+/).map(word).join(" "),
      )
      .join(" / "),
  );
  return when
    ? { keys: groups.join(" · "), when }
    : { keys: groups.join(" · ") };
}

/** Every key a chip names, for the vocabulary check. */
export function chipWords(chip: KeyChip): string[] {
  return chip.keys.split(/\s*(?:·|\/)\s*|\s+/).filter(Boolean);
}
