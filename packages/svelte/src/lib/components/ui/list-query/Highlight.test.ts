/**
 * Highlight: fold-aware marks, one `<mark>` per matched span.
 */
import { render, cleanup } from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import Highlight from "./Highlight.svelte";
import { tokenize } from "../../../engines/query/tokens.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

describe("Highlight", () => {
  it("marks „Müller“ for the query „mueller“ (folded), with the form as data", () => {
    const { container } = render(Highlight, { props: { text: "Käthe Müller", tokens: tokenize("mueller"), mark: "B" as const } });
    const marks = [...container.querySelectorAll("mark")];
    expect(marks.map((m) => m.textContent)).toEqual(["Müller"]);
    expect(container.querySelector<HTMLElement>("[data-match-mark]")!.dataset.matchMark).toBe("B");
  });

  it("marks nothing when nothing matches, and keeps the text whole", () => {
    const { container } = render(Highlight, { props: { text: "Käthe Müller", tokens: tokenize("schmidt") } });
    expect(container.querySelector("mark")).toBeNull();
    expect(container.textContent).toBe("Käthe Müller");
  });

  it("an address breaks only after its „@“ and before a dot, marks included", () => {
    const text = "anna.hohenzollern.sigmaringen18@example.com";
    const { container } = render(Highlight, { props: { text, tokens: tokenize("hohenzollern"), breaks: "email" as const } });
    expect(container.textContent).toBe(text);
    // One <wbr> before each of the three dots and one after the „@“.
    expect(container.querySelectorAll("wbr")).toHaveLength(4);
    const html = container.innerHTML.replace(/<!---->/g, "");
    expect(html).toContain("sigmaringen18@<wbr>example<wbr>.com");
    expect(container.querySelector("mark")?.textContent).toBe("hohenzollern");
  });
});
