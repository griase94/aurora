// @vitest-environment node
/**
 * The illustration slot on the server: a first-use page renders the
 * context's illustration into the HTML, the same markup on every render, and
 * with no illustration it renders none.
 */
import { afterAll, describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import EmptyStateTest from "./empty-state.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import type { EmptyIllustrationState } from "./empty-state.svelte";

const picture = createRawSnippet((state: () => EmptyIllustrationState) => ({
  render: () => `<svg data-testid="context-picture" data-pose="${state().pose}"></svg>`,
}));

afterAll(() => setAuroraFallback());

describe("EmptyState on the server", () => {
  it("renders the context's illustration, the same markup every time", () => {
    setAuroraFallback({ emptyIllustration: picture });
    const a = render(EmptyStateTest, { props: { title: "x" } }).body;
    const b = render(EmptyStateTest, { props: { title: "x" } }).body;
    expect(a).toContain('data-testid="context-picture" data-pose="start"');
    expect(a).toContain('data-character="illustration"');
    expect(b).toBe(a);
  });

  it("renders no picture without one", () => {
    setAuroraFallback();
    const html = render(EmptyStateTest, { props: { title: "x" } }).body;
    expect(html).not.toContain("empty-state-icon");
    expect(html).not.toContain("data-character");
  });
});
