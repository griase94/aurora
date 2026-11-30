/**
 * EntityRow `titleContent`: a search hit marks the visible name, and
 * the `title` string stays the link's accessible name.
 */
import { render, cleanup } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import EntityRow from "./EntityRow.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

describe("EntityRow — titleContent", () => {
  it("renders the snippet in the title span and keeps the link named by title", () => {
    const titleContent = createRawSnippet(() => ({
      render: () => `<span>Käthe <mark>Müller</mark></span>`,
    }));
    const { container } = render(EntityRow, {
      props: { title: "Käthe Müller", href: "/m/1", titleContent },
    });
    const title = container.querySelector('[data-slot="entity-row-title"]')!;
    expect(title.querySelector("mark")?.textContent).toBe("Müller");
    expect(container.querySelector('[data-slot="entity-row-link"]')?.getAttribute("aria-label")).toBe(
      "Käthe Müller öffnen",
    );
  });
});
