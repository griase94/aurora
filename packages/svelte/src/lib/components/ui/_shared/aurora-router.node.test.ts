// @vitest-environment node
/**
 * The default router on a server, or in Node with no DOM: it reports a
 * neutral URL and empty state, owns no history and never throws, so a core
 * component renders without a provider.
 */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import { historyRouter } from "./aurora-router.js";
import Probe from "./AuroraRouterProbe.test.svelte";
import { runtimeTimeZone } from "../../../engines/date/zone.js";

describe("historyRouter without a window", () => {
  it("reads as a neutral page and writes nothing", async () => {
    const router = historyRouter();
    expect(router.url.href).toBe("http://localhost/");
    expect(router.state).toEqual({});
    expect(router.historyIndex()).toBeNull();
    expect(router.hasShallowEntry()).toBe(false);
    expect(() => router.pushState("", { open: true })).not.toThrow();
    expect(() => router.replaceState("", {})).not.toThrow();
    await expect(router.goto("/app")).resolves.toBeUndefined();
    expect(router.state).toEqual({});
  });

  it("a component outside any provider renders on the server", () => {
    const { body } = render(Probe);
    expect(body).toContain("http://localhost/");
    // The built-in defaults: English and the runtime's own time zone.
    expect(body).toContain(`en ${runtimeTimeZone()}`);
  });
});
