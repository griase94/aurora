/**
 * Card in the DOM: which parts are there, the heading, the one link and its
 * name, and the warning for a card in a card. Where the parts stand, and that
 * a press on the empty ground follows the link, is measured in
 * apps/docs/tests/kit/card.spec.ts.
 */
import { cleanup, render, screen, within } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import Host from "./card.test.svelte";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function card(props: ComponentProps<typeof Host> = {}) {
  render(Host, { props });
  const root = screen.getByTestId("card");
  return {
    root,
    part: (name: string) =>
      root.querySelector<HTMLElement>(`[data-slot="card-${name}"]`),
  };
}

describe("Card", () => {
  it("draws only the parts it is given", () => {
    const { root, part } = card();
    expect(root.tagName).toBe("DIV");
    expect(root.hasAttribute("role")).toBe(false);
    for (const name of ["head", "content", "actions"])
      expect(part(name)).toBeNull();
  });

  it("puts head, content and foot in this order", () => {
    const { root } = card({
      title: "Lease",
      parts: ["aside", "content", "actions"],
    });
    expect(
      [...root.children].map((el) => el.getAttribute("data-slot")),
    ).toEqual(["card-head", "card-content", "card-actions"]);
  });

  it("has a head for an aside alone, without an empty heading", () => {
    const { part } = card({ parts: ["aside"] });
    expect(part("head")).not.toBeNull();
    expect(part("text")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("marks an aside without a title only where there is a first line to stand on", () => {
    const untitled = (props: ComponentProps<typeof Host>) => {
      const has = card(props).root.hasAttribute("data-untitled");
      cleanup();
      return has;
    };
    expect(untitled({ parts: ["aside", "content"] })).toBe(true);
    expect(untitled({ parts: ["aside"] })).toBe(false);
    expect(untitled({ parts: ["aside", "content"], inset: "none" })).toBe(
      false,
    );
    expect(untitled({ title: "Lease", parts: ["aside", "content"] })).toBe(
      false,
    );
  });

  it("has a chevron only as a link", () => {
    const { root } = card({ title: "Lease" });
    expect(root.querySelector('[data-slot="chevron-slide"]')).toBeNull();
    expect(root.hasAttribute("data-chevron-host")).toBe(false);
  });

  it("the title is a heading of level 2, or the level a caller names", () => {
    card({ title: "Lease" });
    expect(
      screen.getByRole("heading", { level: 2, name: "Lease" }),
    ).toBeTruthy();
    cleanup();
    card({ title: "Lease", headingLevel: 4, heading: "caps" });
    // The capitals are drawn, never written: a screen reader reads words.
    expect(
      screen.getByRole("heading", { level: 4, name: "Lease" }),
    ).toBeTruthy();
  });

  it("takes title and description as marked-up text", () => {
    const { part } = card({ marked: true });
    expect(part("title")!.querySelector("em")).not.toBeNull();
    expect(part("description")!.querySelector("strong")).not.toBeNull();
  });

  it("says its look and its inset on the root", () => {
    const { root } = card({ title: "Lease" });
    expect(root.dataset["heading"]).toBe("title");
    expect(root.dataset["inset"]).toBe("regular");
    expect(root.hasAttribute("data-link")).toBe(false);
    cleanup();
    const other = card({ title: "Lease", heading: "caps", inset: "none" });
    expect(other.root.dataset["heading"]).toBe("caps");
    expect(other.root.dataset["inset"]).toBe("none");
  });

  it("href: one link, named by the title; the buttons stay outside of it", () => {
    const onclick = vi.fn((event: MouseEvent) => event.preventDefault());
    const { root } = card({
      title: "Lease",
      href: "#lease",
      linkProps: { target: "_blank", rel: "noopener", onclick },
      parts: ["aside", "content", "actions"],
    });
    expect(root.hasAttribute("data-link")).toBe(true);
    const links = within(root).getAllByRole("link");
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(link.textContent).toBe("Lease");
    // The sign that the card opens is drawn, never read.
    const chevron = link.querySelector('[data-slot="chevron-slide"]')!;
    expect(chevron.getAttribute("aria-hidden")).toBe("true");
    expect(link.getAttribute("href")).toBe("#lease");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("heading", { name: "Lease" }).contains(link)).toBe(
      true,
    );
    for (const name of ["Edit", "Renew"]) {
      const button = screen.getByRole("button", { name });
      expect(link.contains(button)).toBe(false);
      button.click();
    }
    expect(onclick).not.toHaveBeenCalled();
    link.click();
    expect(onclick).toHaveBeenCalledOnce();
  });

  it("an empty title makes no link, and development says so once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { root } = card({ href: "#lease", emptyTitle: true });
    expect(root.hasAttribute("data-link")).toBe(false);
    expect(root.className).not.toContain("hover:");
    expect(screen.queryByRole("link")).toBeNull();
    cleanup();
    card({ href: "#lease", emptyTitle: true });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain("title");
  });

  it("warns once about a card inside a card, and not about one alone", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    card({ title: "Alone", parts: ["content"] });
    expect(warn).not.toHaveBeenCalled();
    cleanup();
    card({ title: "Outer", nested: true });
    cleanup();
    card({ title: "Outer", nested: true });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain("WELL_SURFACE");
  });
});
