/**
 * EntityRow contract tests.
 *
 * They pin what a class-only diff cannot catch: the whole row is the link,
 * the name wraps unless `truncate` asks for a cut (and then carries its own
 * tooltip), a row takes its list's variant, an archived row never fades, and
 * the kebab is a thumb-sized target on touch without inheriting 44px on a
 * desktop.
 */
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import EntityRowTest from "./entity-row.test.svelte";
import { KEBAB_TRIGGER } from "./RowActionsMenu.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

const row = () => screen.getByTestId("row-under-test");

describe("EntityRow", () => {
  it("renders title, meta and leading slots in their grid cells", () => {
    render(EntityRowTest, { props: { title: "Anna Huber" } });
    expect(screen.getByText("Anna Huber")).toBeTruthy();
    expect(
      screen.getByTestId("row-meta").closest('[data-slot="entity-row-meta"]'),
    ).toBeTruthy();
    expect(
      screen.getByTestId("row-leading").closest('[data-slot="entity-row-lead"]'),
    ).toBeTruthy();
  });

  it("wraps the name by default: no truncate, no tooltip", () => {
    render(EntityRowTest, { props: { title: "Ein sehr langer Kundenname" } });
    const titleEl = screen.getByText("Ein sehr langer Kundenname");
    expect(titleEl.className).not.toMatch(/\btruncate\b|line-clamp/);
    expect(titleEl.className).toContain("text-pretty");
    expect(titleEl.getAttribute("title")).toBeNull();
  });

  it("truncate is opt-in and then carries the full name as a tooltip", () => {
    render(EntityRowTest, {
      props: { title: "Ein sehr langer Kundenname", truncate: true },
    });
    const titleEl = screen.getByText("Ein sehr langer Kundenname");
    expect(titleEl.className).toContain("truncate");
    expect(titleEl.getAttribute("title")).toBe("Ein sehr langer Kundenname");
  });

  it("is its own container, so its anatomy follows its width, not the viewport", () => {
    render(EntityRowTest, { props: { title: "Anna" } });
    expect(row().className).toContain("@container");
  });

  it("stretches ONE link across the whole row when href is given", () => {
    const { container } = render(EntityRowTest, {
      props: { title: "Anna", href: "/app/mitglieder/1" },
    });
    const link = container.querySelector('[data-slot="entity-row-link"]');
    expect(link).toBeTruthy();
    expect(link!.className).toContain("absolute");
    expect(link!.getAttribute("aria-label")).toBe("Anna öffnen");
  });

  it("has no link and no chevron without href", () => {
    const { container } = render(EntityRowTest, { props: { title: "Anna" } });
    expect(container.querySelector('[data-slot="entity-row-link"]')).toBeNull();
    expect(
      container.querySelector('[data-slot="entity-row-chevron"]'),
    ).toBeNull();
  });

  it("shows the disclosure chevron for linked rows, and lets a callsite opt out", () => {
    const { container } = render(EntityRowTest, {
      props: { title: "Anna", href: "/x" },
    });
    expect(
      container.querySelector('[data-slot="entity-row-chevron"]'),
    ).toBeTruthy();
    cleanup();
    const { container: c2 } = render(EntityRowTest, {
      props: { title: "Anna", href: "/x", chevron: false },
    });
    expect(c2.querySelector('[data-slot="entity-row-chevron"]')).toBeNull();
  });

  it("the chevron rests visible (no hover needed) and nudges from its host", () => {
    render(EntityRowTest, { props: { title: "Anna", href: "/x" } });
    expect(row().hasAttribute("data-chevron-host")).toBe(true);
    const chevron = row().querySelector('[data-slot="entity-row-chevron"]')!;
    expect(chevron.className).toContain("text-ink-300");
    expect(chevron.className).not.toMatch(/\bopacity-\d/);
  });

  it("outside a list a row is a card on the canon edge; inside a ledger it is flush", () => {
    render(EntityRowTest, { props: { title: "Anna" } });
    expect(row().dataset.variant).toBe("card");
    expect(row().className).toContain("shadow-elev-1");
    expect(row().className).toContain("bg-card");
    cleanup();
    render(EntityRowTest, { props: { title: "Anna", inList: "ledger" } });
    expect(row().dataset.variant).toBe("flush");
    expect(row().className).not.toContain("shadow-elev-1");
    expect(row().className).not.toContain("bg-card");
  });

  it("an explicit variant wins over the list's", () => {
    render(EntityRowTest, {
      props: { title: "Anna", inList: "ledger", variant: "card" },
    });
    expect(row().dataset.variant).toBe("card");
  });

  it("an archived row steps its name down to ink-500 and never fades", () => {
    render(EntityRowTest, { props: { title: "Anna", muted: true } });
    expect(row().outerHTML).not.toMatch(/\bopacity-60\b|\bopacity-40\b/);
    expect(screen.getByText("Anna").className).toContain("text-ink-500");
  });

  it("keeps the actions slot clickable above the stretched link", () => {
    render(EntityRowTest, {
      props: { title: "Anna", href: "/x", withActions: true },
    });
    const wrapper = screen.getByTestId("row-action").parentElement!;
    expect(wrapper.className).toContain("pointer-events-auto");
    expect(wrapper.className).toContain("z-20");
    const link = row().querySelector('[data-slot="entity-row-link"]')!;
    expect(link.className).toContain("z-0");
  });

  it("trailing facts fall through to the row link", () => {
    render(EntityRowTest, {
      props: { title: "Anna", href: "/x", withTrailing: true },
    });
    const grid = row().querySelector('[data-slot="entity-row-grid"]')!;
    expect(grid.className).toContain("pointer-events-none");
    expect(
      screen.getByTestId("row-trailing").closest('[data-slot="entity-row-trail"]'),
    ).toBeTruthy();
  });

  it("the trail says whether facts stand before it", () => {
    const trail = () => row().querySelector('[data-slot="entity-row-trail"]')!;
    const { unmount } = render(EntityRowTest, {
      props: { title: "Anna", withMeta: false, withTrailing: true },
    });
    expect(trail().hasAttribute("data-after-facts")).toBe(false);
    unmount();
    render(EntityRowTest, {
      props: { title: "Anna", withTrailing: true },
    });
    expect(trail().hasAttribute("data-after-facts")).toBe(true);
  });

  it("trailingClass lands on the trailing wrapper beside its defaults", () => {
    render(EntityRowTest, {
      props: { title: "Anna", withTrailing: true, trailingClass: "@max-lg:self-start" },
    });
    const cls = screen
      .getByTestId("row-trailing")
      .parentElement!.className.split(/\s+/);
    expect(cls).toContain("@max-lg:self-start");
    expect(cls).toContain("shrink-0");
  });

  it("a row with actions shows the kebab and no chevron: one trailing control", () => {
    const { container } = render(EntityRowTest, {
      props: { title: "Anna", href: "/x", withActions: true },
    });
    expect(screen.getByTestId("row-action")).toBeTruthy();
    expect(container.querySelector('[data-slot="entity-row-chevron"]')).toBeNull();
    const act = container.querySelector('[data-slot="entity-row-act"]')!;
    expect(act.hasAttribute("data-chevron-only")).toBe(false);
  });

  it("uses the focus-ring outline, never a box-shadow ring", () => {
    const { container } = render(EntityRowTest, {
      props: { title: "Anna", href: "/x", inList: "ledger" },
    });
    const link = container.querySelector('[data-slot="entity-row-link"]')!;
    expect(link.className).toContain("focus-visible:focus-ring-inset");
    expect(link.className).not.toMatch(/ring-2|outline-none/);
  });
});

describe("RowActionsMenu — KEBAB_TRIGGER", () => {
  it("is 44px, 40 from md, and 44 again under a coarse pointer (an iPad)", () => {
    expect(KEBAB_TRIGGER).toContain("size-11");
    expect(KEBAB_TRIGGER).toContain("md:size-10");
    expect(KEBAB_TRIGGER).toContain("pointer-coarse:size-11");
    expect(KEBAB_TRIGGER).toContain("focus-visible:focus-ring");
  });

  it("names the class that sizes its icon", () => {
    expect(KEBAB_TRIGGER.split(" ")).toContain("row-menu-trigger");
  });
});
