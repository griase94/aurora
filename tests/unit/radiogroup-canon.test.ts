/**
 * A `role="radio"` is a promise the keyboard has to keep: arrow keys move the
 * selection, the group is ONE tab stop, and focus follows the selection.
 *
 * Six hand-copied radio groups shipped without any of that — clickable only,
 * one tab stop per option, arrow keys dead. None of svelte-check, ESLint or
 * the component tests can see that, because each file was individually valid.
 * So it gets a 0-token guard (Lektion 9, "Lint vor Intelligenz").
 *
 * The role is matched in BOTH spellings, the attribute literal and the ternary.
 * packages/svelte/src/lib/components/ui/segmented-control/segmented-control.svelte writes
 * `role={variant === "lens" ? "tab" : "radio"}`, and after this bundle that
 * file is the ONE place the keyboard lives. A literal-only detector cannot see
 * it: deleting its `onkeydown` would take the arrow keys from every radio group
 * in the app while this guard stayed green.
 *
 * Scope, stated so the next hand does not "simplify" it:
 *  - It matches `role="radio"`, NOT `role="radiogroup"` — the closing quote
 *    right after `radio` rules the longer word out. A group of native
 *    `<input type="radio">` gets its keyboard from the browser and must not be
 *    flagged; src/lib/components/portal/PayoutBlock.svelte is exactly that.
 *  - BOTH quote spellings count, `role="radio"` and `role='radio'`. Prettier
 *    does not normalise attribute quotes in a `.svelte` file (measured: a
 *    single-quoted attribute comes out of `prettier --write` byte for byte
 *    unchanged), so a single-quoted hand copy would otherwise pass Prettier,
 *    ESLint and this guard — the exact case the guard exists for.
 *  - It reads per FILE, not per element. A file that already has an `onkeydown`
 *    and a `tabindex` somewhere passes even if a freshly pasted radio group has
 *    neither. That is the price of a 0-token guard; the component tests are the
 *    backstop for the per-element case.
 *  - It also sees `role="radio"` written inside a prose comment, as
 *    ui/FilterChips.svelte does in its docblock. Harmless there; noted so a
 *    future false positive is recognised rather than "fixed" by weakening it.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { isHandbuchFile } from "./helpers/kit-source";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceDirs } from "./helpers/source-dirs";

const ROOT = process.cwd();

const RADIO_ROLE = /role=(?:["']radio["']|\{[^}]*["']radio["'])/;

export function promisesRadioWithoutKeyboard(src: string): boolean {
  return (
    RADIO_ROLE.test(src) && !(/onkeydown/.test(src) && /tabindex/.test(src))
  );
}

function svelteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) out.push(...svelteFiles(abs));
    else if (entry.endsWith(".svelte") && !isHandbuchFile(abs)) out.push(abs);
  }
  return out;
}

const files = sourceDirs(ROOT).flatMap((d) => svelteFiles(d));

describe("a role=radio promise carries a keyboard", () => {
  it("no radio group ships without arrow keys and a roving tab stop", () => {
    const offenders = files
      .filter((abs) => promisesRadioWithoutKeyboard(readFileSync(abs, "utf-8")))
      .map((abs) => relative(ROOT, abs));
    expect(
      offenders,
      "render ui/segmented-control instead of hand-copying the markup — it owns the keyboard",
    ).toEqual([]);
  });

  it("the scan reaches the tree and the detector fires in both directions", () => {
    expect(files.length).toBeGreaterThan(150);
    // fires: the attribute literal, and the ternary the kit primitive uses
    expect(
      promisesRadioWithoutKeyboard(
        '<button role="radio" aria-checked="true">x</button>',
      ),
    ).toBe(true);
    expect(
      promisesRadioWithoutKeyboard(
        '<button role={x ? "tab" : "radio"}>y</button>',
      ),
    ).toBe(true);
    // fires: the single-quoted attribute Prettier leaves exactly as typed
    expect(
      promisesRadioWithoutKeyboard("<button role='radio'>x</button>"),
    ).toBe(true);
    // quiet: native radios in a group, whose keyboard comes from the browser
    expect(
      promisesRadioWithoutKeyboard(
        '<div role="radiogroup"><input type="radio" name="a" /></div>',
      ),
    ).toBe(false);
    expect(
      promisesRadioWithoutKeyboard(
        "<div role='radiogroup'><input type='radio' name='a' /></div>",
      ),
    ).toBe(false);
    // quiet: a hand-rolled group that does keep the promise
    expect(
      promisesRadioWithoutKeyboard(
        '<button role="radio" tabindex="0" onkeydown={h}>x</button>',
      ),
    ).toBe(false);
  });
});
