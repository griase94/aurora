import { describe, expect, it } from "vitest";
import { gateGap, gateReadout, gateVerdict, listAnd } from "./gate-gap.js";
import { GATE_WORDS_DE } from "../../../locales/de/gate.js";

const gateReadoutCore = gateReadout;

describe("gateGap", () => {
  it("an empty field is open only when it is required", () => {
    expect(gateGap("empty", true)).toBe("open");
    expect(gateGap("empty")).toBeNull();
    expect(gateGap(null, true)).toBe("open");
    expect(gateGap(undefined)).toBeNull();
  });

  it("a value on its way is open in a required field, wrong in an optional one", () => {
    expect(gateGap("partial", true)).toBe("open");
    expect(gateGap("partial")).toBe("wrong");
  });

  it("a whole value that cannot be right is wrong", () => {
    expect(gateGap("invalid")).toBe("wrong");
    expect(gateGap("malformed", true)).toBe("wrong");
  });

  it("valid and unusual values leave the gate alone", () => {
    expect(gateGap("valid", true)).toBeNull();
    expect(gateGap("unusual", true)).toBeNull();
  });
});

describe("gateVerdict", () => {
  type V = Parameters<typeof gateVerdict>[0]["verdict"];
  const PROBLEM = { key: "problem:leave", tone: "critical", text: "Noch eine Stelle." };
  const st = (verdict: V, focused: boolean, shown: unknown = null, progress = 0.6) => ({
    verdict,
    focused,
    progress,
    shown,
  });

  it("a half-typed value in a focused field is still being typed: no gap", () => {
    expect(gateVerdict(st("partial", true))).toBeNull();
    expect(gateGap(gateVerdict(st("partial", true)))).toBeNull();
    // A required field is still open, never „wrong“, while it is typed.
    expect(gateGap(gateVerdict(st("partial", true)), true)).toBe("open");
  });

  it("a half value the field says is wrong counts, focused or not", () => {
    expect(gateGap(gateVerdict(st("partial", false, PROBLEM)))).toBe("wrong");
    // The refused press: the guard focused the field it held, the field is
    // red; the gate keeps naming it instead of saying „Passt“.
    expect(gateGap(gateVerdict(st("partial", true, PROBLEM)))).toBe("wrong");
    expect(gateGap(gateVerdict(st("partial", true, PROBLEM)), true)).toBe("open");
  });

  it("a half value the field does not show yet says nothing (stored, registry loading)", () => {
    expect(gateVerdict(st("partial", false))).toBeNull();
    expect(gateVerdict(st("partial", false, null, Number.NaN))).toBeNull();
    // Shown while the registry still loads: the field speaks, so does the gate.
    expect(gateVerdict(st("partial", false, PROBLEM, Number.NaN))).toBe("partial");
  });

  it("a word the date field cannot read counts once the field says so", () => {
    // „gest“ left in an optional date: partial with no honest count.
    const said = { key: "problem:leave", tone: "critical", text: "Das verstehe ich nicht." };
    expect(gateGap(gateVerdict(st("partial", false, said, Number.NaN)))).toBe("wrong");
  });

  it("a whole wrong value counts at rest, and while focused once the field shows it", () => {
    expect(gateVerdict(st("invalid", false))).toBe("invalid");
    expect(gateVerdict(st("malformed", false))).toBe("malformed");
    expect(gateVerdict(st("invalid", true))).toBeNull();
    expect(gateVerdict(st("invalid", true, PROBLEM))).toBe("invalid");
    expect(gateVerdict(st("valid", true))).toBe("valid");
    expect(gateVerdict(st("empty", false))).toBe("empty");
  });
});

describe("listAnd", () => {
  it("joins with commas and a final „and“ (or the pack's word)", () => {
    expect(listAnd([])).toBe("");
    expect(listAnd(["IBAN"])).toBe("IBAN");
    expect(listAnd(["Amount", "Receipt"])).toBe("Amount and Receipt");
    expect(listAnd(["Betrag", "Beleg"], GATE_WORDS_DE.and)).toBe("Betrag und Beleg");
    expect(listAnd(["Name", "IBAN", "Beleg"], GATE_WORDS_DE.and)).toBe("Name, IBAN und Beleg");
  });

  it("glues a name's own hyphen, never a suspended one", () => {
    expect(listAnd(["E-Mail"])).toBe("E‑Mail");
    expect(listAnd(["Vor- und Nachname"])).toBe("Vor- und Nachname");
  });
});

describe("gateReadout", () => {
  it("says nothing against the submit when nothing stands", () => {
    expect(gateReadout([], [])).toBeNull();
  });

  it("speaks English by default", () => {
    expect(gateReadout(["Amount"], ["IBAN"])?.text).toBe(
      "Still missing: Amount · Not\u00a0right\u00a0yet: IBAN.",
    );
  });

  it("names what is missing and what is wrong, both at once", () => {
    const gateReadout = (m: string[], w: string[]) => gateReadoutCore(m, w, GATE_WORDS_DE);
    expect(gateReadout(["Betrag"], [])?.text).toBe("Fehlt noch: Betrag.");
    expect(gateReadout([], ["IBAN"])?.text).toBe("Stimmt\u00a0noch\u00a0nicht: IBAN.");
    // The wrong flag drives FormGateLine's wrong mark.
    expect(gateReadout([], ["IBAN"])?.wrong).toBe(true);
    expect(gateReadout(["Betrag"], [])?.wrong).toBe(false);
    expect(gateReadout(["Betrag", "Beleg"], ["IBAN"])?.text).toBe(
      "Fehlt noch: Betrag und Beleg · Stimmt\u00a0noch\u00a0nicht: IBAN.",
    );
  });
});
