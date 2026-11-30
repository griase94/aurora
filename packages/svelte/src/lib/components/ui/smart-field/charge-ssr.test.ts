// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import { chargeSourceIds } from "../button/charge-source.js";
import Harness from "./SmartField.test.svelte";
import PostcodeHarness from "../postcode-city/PostcodeCity.test.svelte";

// The charge registry is module-level state. A field that registered at
// render time would leak ids from one server request into the next.
describe("charge sources on the server", () => {
  it("two server renders register nothing and share no entries", () => {
    const a = render(Harness, { props: { bindCharge: true } });
    expect(chargeSourceIds()).toEqual([]);
    const b = render(Harness, { props: { bindCharge: true } });
    expect(chargeSourceIds()).toEqual([]);
    expect(a.body.length).toBeGreaterThan(0);
    expect(b.body).toBe(a.body);
  });

  it("a server-rendered postcode pair registers nothing either", () => {
    render(PostcodeHarness, { props: {} });
    render(PostcodeHarness, { props: {} });
    expect(chargeSourceIds()).toEqual([]);
  });
});
