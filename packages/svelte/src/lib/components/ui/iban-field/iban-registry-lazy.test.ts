// The SWIFT registry is a lazy chunk: before it loads no lookup claims a
// country, after it every lookup answers from the table. A file of its own,
// so its module graph has never loaded the registry.
import { describe, expect, it } from "vitest";
import {
  ibanRegistryReady,
  ibanSpec,
  ibanStartLetters,
  isIbanCountry,
  loadIbanRegistry,
  nearestCountries,
} from "./iban.js";

describe("the lazy IBAN registry", () => {
  it("knows no country before it loaded, then every registry country", async () => {
    expect(ibanRegistryReady()).toBe(false);
    expect(isIbanCountry("DE")).toBe(false);
    expect(ibanSpec("DE")).toBe(null);
    expect(ibanStartLetters().size).toBe(0);
    expect(nearestCountries("DX")).toEqual([]);
    await loadIbanRegistry();
    expect(ibanRegistryReady()).toBe(true);
    expect(isIbanCountry("DE")).toBe(true);
    expect(ibanSpec("DE")?.length).toBe(22);
    expect(ibanStartLetters().has("D")).toBe(true);
    expect(nearestCountries("DX")[0]).toBe("DE");
  });
});
