/**
 * A SmartStill context is shared by every copy of still.ts: a docs site that
 * vendors the module (a second instance, as a bundler may also produce) sets
 * a still that the package's own fields still read. The key is a registered
 * symbol, not a module-private one.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";

import Harness from "./still-key.test.svelte";

afterEach(cleanup);

describe("the SmartStill context key", () => {
  it("is shared between two instances of the module", async () => {
    const original = await import("./still.js");
    // A query string makes the bundler load the file a second time.
    // @ts-expect-error -- a query string is not a module path to the type checker
    const copy = (await import("./still.js?copy")) as typeof original;
    expect(copy.setSmartStill).not.toBe(original.setSmartStill);
    const { getByTestId } = render(Harness, {
      set: copy.setSmartStill,
      read: original.getSmartStill,
    });
    expect(getByTestId("seen").textContent).toBe("true/true");
  });
});
