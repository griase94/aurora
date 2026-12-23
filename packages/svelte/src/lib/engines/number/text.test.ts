import { describe, expect, it } from "vitest";
import {
  numberCharacter,
  numberParts,
  numberSymbols,
  parseNumber,
} from "./text.js";

describe("parseNumber", () => {
  it.each([
    // [text, locale, value]
    ["12", "de-DE", 12],
    ["1,5", "de-DE", 1.5],
    ["1.5", "de-DE", 1.5], // the decimal key of a German number pad
    ["1.234", "de-DE", 1234],
    ["1.234", "en-US", 1.234],
    ["1,234", "en-US", 1234],
    ["1,234", "de-DE", 1.234],
    ["1,5", "en-US", 1.5],
    ["0,05", "de-DE", 0.05],
    ["0.05", "de-DE", 0.05],
    ["0,05", "en-US", 0.05],
    ["0.234", "de-DE", 0.234], // no group stands after a zero
    [".234", "de-DE", 0.234],
    ["1234.567", "de-DE", 1234.567], // four digits are no group
    ["1.234", "fr-FR", 1.234], // a French number pad types a point, and French groups with spaces
    ["1.234", "pl-PL", 1.234],
    ["1,234", "fr-FR", 1.234],
    ["1.234", "es-ES", 1234],
    ["1.234.567", "de-DE", 1234567],
    ["1.234.567", "en-US", 1234567],
    ["1,23,456", "en-IN", 123456],
    ["1.234,56", "de-DE", 1234.56],
    ["1,234.56", "de-DE", 1234.56], // pasted from an English page
    ["1.234,56", "en-US", 1234.56],
    ["1 234,5", "fr-FR", 1234.5],
    ["1\u202F234,5", "fr-FR", 1234.5],
    ["12 345 678", "de-DE", 12345678],
    ["1\u00A0234,5", "fr-FR", 1234.5],
    ["1’234.5", "de-CH", 1234.5],
    ["1'234.5", "de-CH", 1234.5],
    ["١٬٢٣٤٫٥", "ar-EG", 1234.5],
    ["۱۲", "fa-IR", 12],
    ["१२", "hi-IN", 12],
    ["１２．５", "ja-JP", 12.5],
    ["-3", "de-DE", -3],
    ["\u22123,5", "de-DE", -3.5],
    ["– 3", "de-DE", -3],
    ["+3", "de-DE", 3],
    ["-0", "de-DE", 0],
    ["1,", "de-DE", 1],
    [",5", "de-DE", 0.5],
    [" 12 ", "de-DE", 12],
  ])("reads %j in %s as %d", (text, locale, value) => {
    expect(parseNumber(text, locale)).toBe(value);
  });

  it.each([
    "",
    " ",
    "-",
    ",",
    "-,",
    "abc",
    "12abc",
    "1e5",
    "3-4",
    "--3",
    "12 h",
    "NaN",
    "Infinity",
    // Digits that are not one number: none of them may become one.
    "12.5.2026",
    "3.4.26",
    "2026-12-23",
    "192.168.1.1",
    "1.2.3",
    "10,20,30",
    "10 20",
    "12\t34",
    "12\n34",
    "1234 5",
    "5'6",
    "1.23.456",
    "1.234 567",
    "1,2,",
    "1..2",
    "1,234.567.890",
    "089/123456",
    "3:45",
    "9007199254740993",
    "089 123 456",
    "0.123.456",
  ])("is null for %j", (text) => {
    for (const locale of ["de-DE", "en-US", "fr-FR", "de-CH"])
      expect(parseNumber(text, locale), locale).toBeNull();
  });

  it("strips the unit and the percent sign of its own format", () => {
    expect(
      parseNumber("1,5 Std.", "de-DE", { style: "unit", unit: "hour" }),
    ).toBe(1.5);
    expect(parseNumber("42 %", "de-DE", { style: "percent" })).toBe(0.42);
    expect(parseNumber("42%", "en", { style: "percent" })).toBe(0.42);
    expect(parseNumber("%42", "tr-TR", { style: "percent" })).toBe(0.42);
    expect(parseNumber("7", "de-DE", { style: "percent" })).toBe(0.07);
    expect(parseNumber("42 %", "de-DE")).toBeNull();
  });

  it("rounds halves away from zero", () => {
    expect(parseNumber("1,005", "de-DE", { maximumFractionDigits: 2 })).toBe(
      1.01,
    );
    expect(parseNumber("-1,005", "de-DE", { maximumFractionDigits: 2 })).toBe(
      -1.01,
    );
    expect(parseNumber("2,5", "de-DE", { maximumFractionDigits: 0 })).toBe(3);
    expect(
      parseNumber("12,34", "de-DE", {
        style: "percent",
        maximumFractionDigits: 1,
      }),
    ).toBe(0.123);
  });

  it("reads back what it writes, in every locale it knows the digits of", () => {
    for (const locale of [
      "de-DE",
      "en-US",
      "en-IN",
      "fr-FR",
      "de-CH",
      "sv-SE",
      "pl-PL",
      "ar-EG",
      "fa-IR",
      "hi-IN",
      "he-IL",
    ]) {
      for (const value of [
        0, 0.05, 1.5, 999, 1234, 1234.5, 1234567.891, -1, -1234.5,
      ]) {
        const { text } = numberParts(value, locale);
        expect(parseNumber(text, locale), `${locale} ${text}`).toBe(value);
      }
    }
  });
});

describe("numberParts", () => {
  it("keeps the unit beside the text", () => {
    expect(numberParts(1234.5, "de-DE")).toEqual({
      text: "1.234,5",
      prefix: "",
      suffix: "",
    });
    expect(numberParts(0.42, "de-DE", { style: "percent" })).toEqual({
      text: "42",
      prefix: "",
      suffix: "%",
    });
    expect(numberParts(0.42, "tr-TR", { style: "percent" })).toEqual({
      text: "42",
      prefix: "%",
      suffix: "",
    });
    expect(
      numberParts(-3, "en-US", { style: "unit", unit: "kilometer-per-hour" }),
    ).toEqual({
      text: "-3",
      prefix: "",
      suffix: "km/h",
    });
  });
});

describe("numberCharacter", () => {
  it("names what a character is in a number", () => {
    expect(numberCharacter("7", "de-DE")).toBe("digit");
    expect(numberCharacter("٧", "de-DE")).toBe("digit");
    expect(numberCharacter("\u2212", "de-DE")).toBe("minus");
    expect(numberCharacter(".", "de-DE")).toBe("mark");
    expect(numberCharacter("\u00A0", "de-DE")).toBe("space");
    expect(numberCharacter("e", "de-DE")).toBeNull();
    expect(numberCharacter("€", "de-DE")).toBeNull();
  });

  it("knows the marks of a locale", () => {
    expect(numberSymbols("de-DE")).toMatchObject({ decimal: ",", group: "." });
    expect(numberSymbols("en-US").decimal).toBe(".");
    expect(numberSymbols("ar-EG").digits[3]).toBe("٣");
  });
});
