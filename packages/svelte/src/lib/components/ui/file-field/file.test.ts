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
});

describe("the words for a file", () => {
  const kind = (k: string) => k.toUpperCase();
  it("names what accept takes, each once, and leaves out what says nothing", () => {
    expect(acceptedTypes("image/*,application/pdf,.pdf,image/jpeg,.jpeg", kind)).toEqual(["IMAGE", "PDF", "JPG"]);
    expect(acceptedTypes("application/vnd.oasis.opendocument.text,*/*", kind)).toEqual([]);
  });
  it("names a type by the ending, else by the MIME type", () => {
    expect(typeName({ name: "a.jpeg" })).toBe("JPG");
    expect(typeName({ name: "scan", type: "application/pdf" })).toBe("PDF");
    expect(typeName({ name: "scan" })).toBe("");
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
  it("narrows the cut part to the glyphs that show, so no gap stands in the name", () => {
    expect(cutWidth([10, 20, 30, 40], 12, 45)).toBe(42);
    expect(cutWidth([10, 20], 12, 5)).toBe(12);
  });
});
