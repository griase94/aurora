import { describe, expect, it } from "vitest";
import { splitMinor } from "./split-minor.js";

describe("splitMinor", () => {
  it.each([
    // two kinds of separator: the last is the decimal, in either locale
    ["1.173,00 €", ".", "1.173", ",00 €"],
    ["1.173,00 €", ",", "1.173", ",00 €"],
    ["$1,234.56", ",", "$1,234", ".56"],
    ["$1,234.56", ".", "$1,234", ".56"],
    ["−1.234.567,89 €", ".", "−1.234.567", ",89 €"],
    // one separator followed by other than three digits: the decimal
    ["12,50 €", ".", "12", ",50 €"],
    ["$0.5", ",", "$0", ".5"],
    // grouping only: no cents to demote
    ["1.234.567 €", ",", "1.234.567 €", ""],
    ["1,234,567", ".", "1,234,567", ""],
    ["42 €", ",", "42 €", ""],
    // one separator before three digits: the page's decimal decides
    ["1,173", ".", "1,173", ""],
    ["1.173", ",", "1.173", ""],
    ["0,125 KWD", ",", "0", ",125 KWD"],
    // Arabic-Indic digits (ar-EG): `٫` is the decimal, `٬` the grouping
    ["\u200f١٬١٧٣٫٠٠ ج.م.\u200f", "٫", "\u200f١٬١٧٣", "٫٠٠ ج.م.\u200f"],
    ["١٢٫٥٠", ",", "١٢", "٫٥٠"],
  ])("%s with the page decimal %s: %s | %s", (value, dec, main, rest) => {
    expect(splitMinor(value, dec)).toEqual({ main, rest });
  });
});
