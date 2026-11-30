// The IANA list is a lazy chunk: no claim about an ending before it loads,
// the real answer after.
import { describe, expect, it } from "vitest";
import { ianaTldsReady, isIanaTld, loadIanaTlds } from "./iana-tlds.js";

describe("the lazy IANA list", () => {
  it("makes no claim before it has loaded, then answers from the list", async () => {
    expect(ianaTldsReady()).toBe(false);
    expect(isIanaTld("dee")).toBe(true);
    await loadIanaTlds();
    expect(ianaTldsReady()).toBe(true);
    expect(isIanaTld("de")).toBe(true);
    expect(isIanaTld("DE")).toBe(true);
    expect(isIanaTld("xn--p1ai")).toBe(true);
    expect(isIanaTld("dee")).toBe(false);
    // Loads once: the same promise on every later call.
    expect(loadIanaTlds()).toBe(loadIanaTlds());
  });
});
