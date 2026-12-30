import { describe, expect, it } from "vitest";
import { cutWidth } from "./close-gap.js";
import { acceptedTypes, accepts, shortName, sizeText, splitName, typeName } from "./file.js";

const file = (name: string, type = "") => ({ name, type });

describe("accepts", () => {
  it("takes everything without a list", () => {
    expect(accepts(file("a.bin"))).toBe(true);
    expect(accepts(file("a.bin"), " ")).toBe(true);
  });
  it("reads endings, types and whole kinds, in any case", () => {
    const accept = ".PDF, image/*,text/plain";
    expect(accepts(file("Receipt.pdf"), accept)).toBe(true);
    expect(accepts(file("a.png", "image/png"), accept)).toBe(true);
    expect(accepts(file("a.txt", "text/plain"), accept)).toBe(true);
    expect(accepts(file("a.csv", "text/csv"), accept)).toBe(false);
    expect(accepts(file("pdf", "application/zip"), accept)).toBe(false);
  });
  it("knows a phone's photo that comes without a type", () => {
    expect(accepts(file("IMG_0001.HEIC"), "image/*")).toBe(true);
    expect(accepts(file("notes"), "image/*")).toBe(false);
  });
  it("knows a CSV and an office file by the ending, whatever the system calls them", () => {
    expect(accepts(file("list.csv", "application/vnd.ms-excel"), "text/csv")).toBe(true);
    expect(accepts(file("list.csv"), "text/csv")).toBe(true);
    expect(accepts(file("Letter.DOCX"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(
      true,
    );
    expect(accepts(file("list.csv", "application/vnd.ms-excel"), "application/vnd.ms-excel")).toBe(true);
    expect(accepts(file("a.constructor"), "text/csv")).toBe(false);
  });
});

describe("the words for a file", () => {
  const kind = (k: string) => k.toUpperCase();
  it("names what accept takes, each once", () => {
    expect(acceptedTypes("image/*,application/pdf,.pdf,image/jpeg,.jpeg", kind)).toEqual(["IMAGE", "PDF", "JPG"]);
    expect(acceptedTypes("text/plain,application/msword,text/csv", kind)).toEqual(["TEXT", "DOC", "CSV"]);
  });
  it("names nothing where one type has no short name: half a list reads as the whole", () => {
    expect(acceptedTypes("image/*,application/vnd.example.drawing", kind)).toEqual([]);
    expect(acceptedTypes("application/pdf,*/*", kind)).toEqual([]);
  });
  it("names a type by an ending it knows, else by the MIME type", () => {
    expect(typeName({ name: "a.jpeg" })).toBe("JPG");
    expect(typeName({ name: "scan", type: "application/pdf" })).toBe("PDF");
    expect(typeName({ name: "scan" })).toBe("");
    expect(typeName({ name: "Invoice 12.2026", type: "application/pdf" })).toBe("PDF");
    expect(typeName({ name: "Invoice 12.2026" })).toBe("");
    expect(typeName({ name: "list.csv", type: "application/vnd.ms-excel" })).toBe("CSV");
    expect(typeName({ name: "notes.md", type: "text/plain" })).toBe("MD");
    expect(typeName({ name: "notes", type: "text/plain" })).toBe("TXT");
  });
  it("writes a size in the locale, never as nothing", () => {
    expect(sizeText(12, "en")).toBe("1 kB");
    expect(sizeText(1_480_000, "en")).toBe("1.4 MB");
    expect(sizeText(1_480_000, "de")).toMatch(/^1,4\sMB$/);
    expect(sizeText(10 * 1024 * 1024, "en")).toBe("10 MB");
    expect(sizeText(1023 * 1024, "en")).toBe("1 MB");
  });
  it("cuts a long name in the middle and keeps its ending", () => {
    expect(splitName("a.pdf")).toEqual(["a.pdf", ""]);
    expect(splitName("receipt-march.pdf")).toEqual(["receipt-m", "arch.pdf"]);
    expect(shortName("receipt-march.pdf")).toBe("receipt-march.pdf");
    const short = shortName("scan-of-the-signed-agreement-second-version.pdf");
    expect(short).toBe("scan-of-the-signed-…sion.pdf");
    expect(short).toHaveLength(28);
  });
  it("never cuts inside a letter or a joined emoji", () => {
    expect(splitName("receipt-Blu\u0308mer.pdf")).toEqual(["receipt-Bl", "u\u0308mer.pdf"]);
    const pair = "\u{1f469}\u200d\u{1f467}";
    expect(splitName(`holiday-${pair}026.pdf`)).toEqual(["holiday-", `${pair}026.pdf`]);
    expect(shortName("a-long-name-for-the-receipt-Blu\u0308mer.pdf")).toMatch(/…u\u0308mer\.pdf$/);
  });
  it("narrows the cut part to the glyphs that show, so no gap stands in the name", () => {
    expect(cutWidth([10, 20, 30, 40], 12, 45)).toBe(42);
    expect(cutWidth([10, 20], 12, 5)).toBe(12);
  });
});
