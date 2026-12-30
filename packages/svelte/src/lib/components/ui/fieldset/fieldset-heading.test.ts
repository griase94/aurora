/**
 * The look and the level of a section's heading: a section title on a page,
 * one rank below the title inside a Dialog or Sheet, and what a caller names
 * wins. The distances and the line are layout: apps/docs/tests/kit/form-rhythm.spec.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import Harness from "./FieldsetHeading.test.svelte";

afterEach(cleanup);

/** Render, wait for the section (an overlay portals it) and return its parts. */
async function section(
  props: ComponentProps<typeof Harness> = {},
  id = "outer",
) {
  render(Harness, { props });
  const root = await screen.findByTestId(id);
  const legend = root.querySelector<HTMLElement>(
    '[data-slot="fieldset-legend"]',
  )!;
  return {
    root,
    legend,
    heading: legend.querySelector<HTMLElement>(
      '[data-slot="fieldset-heading"]',
    )!,
  };
}

describe("Fieldset: the heading of a section", () => {
  it("is a section title of level 2 on a page", async () => {
    const { root, legend, heading } = await section();
    expect(root.dataset.heading).toBe("title");
    expect([...legend.classList]).toContain("text-title-s");
    expect([...legend.classList]).toContain("font-semibold");
    expect(heading.tagName).toBe("H2");
  });

  it("marks an invalid section once: at its message, else at its heading", async () => {
    const icon = '[data-slot="fieldset-invalid-icon"]';
    const silent = await section({ root: { invalid: true } });
    expect(silent.heading.querySelector(icon)).not.toBeNull();
    cleanup();
    const said = await section({ root: { error: "The street is missing." } });
    expect(said.root.hasAttribute("data-invalid")).toBe(true);
    expect(said.heading.querySelector(icon)).toBeNull();
    expect(
      said.root.querySelectorAll('[data-slot="fieldset-error"] svg'),
    ).toHaveLength(1);
  });

  it("stays one on a page that shares a Dialog's Root with its trigger", async () => {
    const { root, heading } = await section({ over: "beside" });
    expect(root.dataset.heading).toBe("title");
    expect(heading.tagName).toBe("H2");
  });

  it.each(["dialog", "sheet"] as const)(
    "is caps of level 3 in a %s, written as it was",
    async (over) => {
      const { root, legend, heading } = await section({ over });
      expect(root.dataset.heading).toBe("caps");
      expect([...legend.classList]).not.toContain("text-title-s");
      expect(heading.tagName).toBe("H3");
      expect(heading.textContent).toBe("Home address");
    },
  );

  it("takes the look and the level a caller names, in a dialog and on a page", async () => {
    const inDialog = await section({
      over: "dialog",
      root: { heading: "title", headingLevel: 4 },
    });
    expect(inDialog.root.dataset.heading).toBe("title");
    expect([...inDialog.legend.classList]).toContain("text-title-s");
    expect(inDialog.heading.tagName).toBe("H4");
    cleanup();
    const caps = await section({ root: { heading: "caps" } });
    expect(caps.root.dataset.heading).toBe("caps");
    expect(caps.heading.tagName).toBe("H2");
    cleanup();
    const lead = await section({ root: { heading: "lead" } });
    expect([...lead.legend.classList]).toContain("text-lead");
    expect([...lead.legend.classList]).toContain("font-semibold");
  });

  it("a nested section decides for itself, by the same rule", async () => {
    const own = await section(
      { over: "dialog", root: { heading: "title" }, nested: {} },
      "inner",
    );
    expect(own.root.dataset.heading).toBe("caps");
    cleanup();
    const page = await section(
      { root: { heading: "caps" }, nested: {} },
      "inner",
    );
    expect(page.root.dataset.heading).toBe("title");
  });

  it("a class on the Legend wins over the named look", async () => {
    const title = await section({ legendClass: "text-lead" });
    expect([...title.legend.classList]).toContain("text-lead");
    expect([...title.legend.classList]).toContain("font-semibold");
    expect([...title.legend.classList]).not.toContain("text-title-s");
    cleanup();
    // caps is styled in the components layer: only the caller's class is here.
    const caps = await section({ over: "dialog", legendClass: "normal-case" });
    expect(caps.legend.className).toBe("fieldset-legend normal-case");
  });

  it("a group has a label, not a heading, wherever it stands", async () => {
    render(Harness, { props: { over: "dialog", root: { variant: "group" } } });
    const root = await screen.findByTestId("outer");
    expect(root.hasAttribute("data-heading")).toBe(false);
    expect(root.querySelector('[data-slot="fieldset-heading"]')).toBeNull();
  });
});
