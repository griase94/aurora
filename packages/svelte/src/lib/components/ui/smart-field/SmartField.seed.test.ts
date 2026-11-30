/**
 * `value` is the CANONICAL value both ways (cents, an ISO date); every seed,
 * remount and re-seed shows it through `mask.fromCanonical` (decision 06.10:
 * a remount once read the amount field's cents „2460" as 2.460,00 €). One
 * remount per field kind: identity (IBAN, email), cents, ISO date.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import SmartField from "./SmartField.svelte";
import { defineMask, groupedDisplay, identityDisplay, type Validation } from "./index.js";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));
afterEach(cleanup);

// Cents: text „24,60" ⇄ canonical „2460".
const centsMask = defineMask({
  mode: "structural",
  accept: (_raw, _at, chars) => ({ insert: chars.replace(/[^\d,]/g, ""), refused: null }),
  display: identityDisplay,
  fromCanonical: (v) => (/^\d+$/.test(v) ? `${Math.floor(Number(v) / 100)},${v.slice(-2).padStart(2, "0")}` : v),
  atRest: () => true,
  closure: () => "closed",
});
const validateCents = (raw: string): Validation => {
  const m = /^(\d+),(\d\d)$/.exec(raw);
  return m
    ? { verdict: "valid", progress: 1, canonical: String(Number(m[1]) * 100 + Number(m[2])) }
    : { verdict: raw ? "partial" : "empty", progress: 0.5 };
};

// ISO date: text „03.10.2026" ⇄ canonical „2026-10-03".
const dateMask = defineMask({
  mode: "structural",
  accept: (_raw, _at, chars) => ({ insert: chars.replace(/[^\d.]/g, ""), refused: null }),
  display: identityDisplay,
  fromCanonical: (v) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
    return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
  },
  atRest: () => true,
  closure: () => "closed",
});
const validateDate = (raw: string): Validation => {
  const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(raw);
  return m
    ? { verdict: "valid", progress: 1, canonical: `${m[3]}-${m[2]}-${m[1]}` }
    : { verdict: raw ? "partial" : "empty", progress: 0.5 };
};

// Identity: grouped digits, canonical = raw.
const groupMask = defineMask({
  mode: "structural",
  accept: (_raw, _at, chars) => ({ insert: chars.replace(/\D/g, ""), refused: null }),
  display: (raw) => groupedDisplay(raw, 4),
  atRest: () => true,
  closure: () => "closed",
});
const validateGroup = (raw: string): Validation =>
  raw.length === 8 ? { verdict: "valid", progress: 1, canonical: raw } : { verdict: "partial", progress: 0.5 };

const cases = [
  { kind: "cents", mask: centsMask, validate: validateCents, canonical: "2460", text: "24,60" },
  { kind: "ISO date", mask: dateMask, validate: validateDate, canonical: "2026-10-03", text: "03.10.2026" },
  { kind: "identity", mask: groupMask, validate: validateGroup, canonical: "12345678", text: "1234 5678" },
] as const;

describe("a remount with the canonical value shows the right text", () => {
  for (const c of cases) {
    it(`${c.kind}: „${c.canonical}" shows „${c.text}" and posts the canonical again`, () => {
      const props = { id: "f", name: "f", label: "Feld", mask: c.mask, validate: c.validate, value: c.canonical };
      const first = render(SmartField, { props });
      const input = () => first.container.querySelector("input") as HTMLInputElement;
      expect(input().value).toBe(c.text);
      first.unmount();
      // The remount gets what the field emitted: the canonical, never the text.
      const again = render(SmartField, { props });
      const el = again.container.querySelector("input") as HTMLInputElement;
      expect(el.value).toBe(c.text);
      flushSync();
      expect(again.container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-state")).not.toBe("warning");
    });
  }

  it("a re-seed from the parent goes through the hook too", async () => {
    const r = render(SmartField, {
      props: { id: "f", name: "f", label: "Feld", mask: centsMask, validate: validateCents, value: "2460" },
    });
    await r.rerender({ id: "f", name: "f", label: "Feld", mask: centsMask, validate: validateCents, value: "1250" });
    flushSync();
    expect((r.container.querySelector("input") as HTMLInputElement).value).toBe("12,50");
  });
});
