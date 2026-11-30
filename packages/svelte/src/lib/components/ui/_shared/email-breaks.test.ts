import { describe, expect, it } from "vitest";
import { emailBreakParts } from "./email-breaks";

describe("emailBreakParts", () => {
  it("breaks after the @ and before each dot, and joins back to the address", () => {
    const parts = emailBreakParts("lena.portal@dev.local");
    expect(parts).toEqual(["lena", ".portal@", "dev", ".local"]);
    expect(parts.join("")).toBe("lena.portal@dev.local");
  });

  it("keeps an address without seams whole", () => {
    expect(emailBreakParts("x")).toEqual(["x"]);
    expect(emailBreakParts("")).toEqual([]);
  });
});
