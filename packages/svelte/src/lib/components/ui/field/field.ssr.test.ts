// @vitest-environment node
/**
 * Field on the server: every attribute the label, the control and the line
 * need is a Field.Root prop, so the HTML is wired before any script runs.
 */
import { describe, expect, it } from "vitest";
import { render as renderServer } from "svelte/server";
import Harness from "./FieldHarness.test.svelte";

describe("server HTML", () => {
  it("is wired before any script runs", () => {
    const { body } = renderServer(Harness, {
      props: { root: { for: "amount", error: "Too high.", description: "Gross." } },
    });
    expect(body).toContain('for="amount"');
    expect(body).toMatch(/<input[^>]*aria-invalid="true"/);
    const describedBy = /aria-describedby="([^"]+)"/.exec(body)?.[1];
    expect(describedBy).toBeTruthy();
    expect(body).toContain(`id="${describedBy}"`);
    expect(body).toContain("Too high.");
  });
});
