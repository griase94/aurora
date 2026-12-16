/**
 * AuroraContext v2 and the message packs: the defaults, the override layer,
 * the plural rules and a language switch at runtime without a remount.
 */
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach } from "vitest";
import { flushSync } from "svelte";
import {
  AURORA_DEFAULTS,
  createAuroraContext,
  dirOf,
  messagesOf,
} from "../components/ui/_shared/aurora-context.js";
import { overlayMessages } from "../components/ui/close-button/messages.js";
import { de } from "./de/index.js";
import { en } from "./en/index.js";
import { plural, pluralCategory } from "./plural.js";
import { mergePacks, type AuroraMessages } from "./types.js";
import SwitchHost from "./SwitchHost.test.svelte";
import type { AuroraMode } from "../components/ui/_shared/aurora-context.js";
import type { ThemeMode } from "../../../../tokens/src/lib/index.js";
import Money from "../components/ui/money/money.svelte";
import Pagination from "../components/ui/pagination/pagination.svelte";
import { countNoun } from "../components/ui/list-query/labels.js";
import {
  listMessagesEn,
  nounForms,
  type ListMessages,
} from "../components/ui/list-query/messages.js";
import { setAuroraFallback } from "../components/ui/_shared/aurora-context.js";

afterEach(() => cleanup());

describe("core defaults without a provider", () => {
  it("English, no currency, the runtime's zone, the locale's week, left to right", () => {
    const ctx = createAuroraContext();
    expect(ctx.locale).toBe("en");
    expect(ctx.currency).toBeUndefined();
    expect(ctx.timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(ctx.weekStart).toBe(7);
    expect(ctx.dir).toBe("ltr");
    expect(ctx.density).toBe("comfortable");
    expect(ctx.mode).toBe("system");
    expect(ctx.brand).toBeUndefined();
    expect(AURORA_DEFAULTS.currency).toBeUndefined();
    expect(messagesOf(ctx, overlayMessages).close).toBe("Close");
  });

  it("reads the direction from the locale unless named", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("he-IL")).toBe("rtl");
    expect(dirOf("de-DE")).toBe("ltr");
    expect(createAuroraContext({ locale: "fa" }).dir).toBe("rtl");
    expect(createAuroraContext({ locale: "fa", dir: "ltr" }).dir).toBe("ltr");
  });

  it("a nested context inherits what it leaves out; a new locale brings its own week and direction", () => {
    const outer = createAuroraContext({
      locale: "ar-EG",
      currency: "EGP",
      brand: { name: "Tenant A" },
      density: "touch",
    });
    const inner = createAuroraContext({ locale: "en-GB" }, outer);
    expect(inner.currency).toBe("EGP");
    expect(inner.brand?.name).toBe("Tenant A");
    expect(inner.density).toBe("touch");
    expect(outer.dir).toBe("rtl");
    expect(inner.dir).toBe("ltr");
    expect(inner.weekStart).toBe(1);
  });
});

describe("message packs", () => {
  it("en and de hold the same keys in every family", () => {
    for (const family of Object.keys(en) as (keyof AuroraMessages)[]) {
      expect(Object.keys(de[family]).sort(), family).toEqual(
        Object.keys(en[family]).sort(),
      );
    }
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("later packs win, merged shallowly per family; empty slots are skipped", () => {
    const tenant = { overlay: { close: "Zumachen" } };
    const merged = mergePacks([de, undefined, tenant]);
    expect(merged.overlay?.close).toBe("Zumachen");
    expect(merged.overlay?.cancel).toBe("Abbrechen");
    expect(merged.pagination?.next).toBe("Weiter");
  });

  it("a component's own messages beat every pack", () => {
    const ctx = createAuroraContext({
      messages: [de, { overlay: { close: "Zu" } }],
    });
    expect(messagesOf(ctx, overlayMessages).close).toBe("Zu");
    expect(messagesOf(ctx, overlayMessages, { close: "Fertig" }).close).toBe(
      "Fertig",
    );
    expect(messagesOf(ctx, overlayMessages).cancel).toBe("Abbrechen");
  });

  it("a key whose value is undefined never erases a word", () => {
    const merged = mergePacks([
      { overlay: { close: "Schliessen", cancel: "Abbrechen" } },
      { overlay: { close: undefined } },
    ]);
    expect(merged.overlay?.close).toBe("Schliessen");
    const ctx = createAuroraContext({
      messages: { overlay: { close: undefined } },
    });
    expect(messagesOf(ctx, overlayMessages, { cancel: undefined })).toEqual({
      close: "Close",
      cancel: "Cancel",
      pendingRefuse: "Still working. This closes when it is done.",
      dragHandle: "Drag down to close",
    });
  });

  it("a non-English pack that leaves a key out says so once per key in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ctx = createAuroraContext({
      locale: "fr-FR",
      messages: { overlay: { close: "Fermer" } },
    });
    expect(messagesOf(ctx, overlayMessages).cancel).toBe("Cancel");
    messagesOf(ctx, overlayMessages);
    const said = warn.mock.calls.map((c) => String(c[0]));
    expect(
      said.filter((m) => m.includes('"overlay"') && m.includes('"cancel"')),
    ).toHaveLength(1);
    expect(said.some((m) => m.includes('"close"'))).toBe(false);
    // English needs no pack: nothing to say.
    warn.mockClear();
    messagesOf(createAuroraContext({ locale: "en-GB" }), overlayMessages);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("a nested provider's packs merge over the packs above", () => {
    const outer = createAuroraContext({ messages: de });
    const inner = createAuroraContext(
      { messages: { overlay: { cancel: "Lieber nicht" } } },
      outer,
    );
    expect(messagesOf(inner, overlayMessages)).toMatchObject({
      close: "Schließen",
      cancel: "Lieber nicht",
    });
  });
});

describe("plural rules for every CLDR category", () => {
  const files = {
    one: (n: number) => `${n} plik`,
    few: (n: number) => `${n} pliki`,
    many: (n: number) => `${n} plików`,
    other: (n: number) => `${n} pliku`,
  };

  it("Polish picks one, few, many and other", () => {
    expect(plural("pl", 1, files)).toBe("1 plik");
    expect(plural("pl", 3, files)).toBe("3 pliki");
    expect(plural("pl", 5, files)).toBe("5 plików");
    expect(plural("pl", 22, files)).toBe("22 pliki");
    expect(plural("pl", 1.5, files)).toBe("1.5 pliku");
  });

  it("Arabic uses all six categories", () => {
    const cats = [0, 1, 2, 3, 11, 100].map((n) => pluralCategory("ar", n));
    expect(cats).toEqual(["zero", "one", "two", "few", "many", "other"]);
    const forms = {
      zero: "zero",
      one: "one",
      two: "two",
      few: "few",
      many: "many",
      other: "other",
    };
    expect([0, 1, 2, 3, 11, 100].map((n) => plural("ar", n, forms))).toEqual(
      cats,
    );
  });

  it("a form the pack leaves out falls back to other", () => {
    expect(plural("ar", 2, { one: "one", other: "other" })).toBe("other");
  });
});

describe("counts and nouns reach the pack whole", () => {
  // A Polish pack: three plural forms in use, picked by the pack, not by code.
  const plList: ListMessages = {
    ...listMessagesEn,
    countNoun: ({ n, count, noun }) => `${count} ${plural("pl", n, noun)}`,
    selectedOf: ({ n, count, noun }) =>
      `${plural("pl", n, { one: "Wybrano", other: "Wybrano" })} ${count} ${plural("pl", n, noun)}.`,
  };
  const pliki = { one: "plik", few: "pliki", many: "plików", other: "pliku" };
  const pl = { messages: plList, locale: "pl" };

  it("a Polish noun takes one, few and many: 1, 2, 5, 22", () => {
    expect([1, 2, 5, 22].map((n) => countNoun(n, pliki, pl))).toEqual([
      "1 plik",
      "2 pliki",
      "5 plików",
      "22 pliki",
    ]);
    expect(plList.selectedOf({ n: 22, count: "22", noun: pliki })).toBe(
      "Wybrano 22 pliki.",
    );
  });

  it("the deprecated two-form noun still works: many becomes other", () => {
    expect(nounForms({ one: "entry", many: "entries" })).toEqual({
      one: "entry",
      other: "entries",
    });
    expect(countNoun(1482, { one: "entry", many: "entries" })).toBe(
      "1,482 entries",
    );
  });

  it("Pagination's range is one message with numbers in the locale, isolated for right-to-left", () => {
    const { container } = render(Pagination, {
      props: { page: 2, pageSize: 25, total: 1482, onPageChange: () => {} },
    });
    const range = container.querySelector('[data-slot="pagination-range"]')!;
    expect(range.textContent?.trim()).toBe("26–50 of 1,482");
    expect(range.querySelector("bdi")?.textContent).toBe("26–50");
    cleanup();
    setAuroraFallback({
      locale: "ja",
      messages: {
        pagination: {
          range: ({ range, total }) => [`${total}件中 `, range, ""],
        },
      },
    });
    try {
      const ja = render(Pagination, {
        props: { page: 2, pageSize: 25, total: 1482, onPageChange: () => {} },
      });
      expect(
        ja.container
          .querySelector('[data-slot="pagination-range"]')
          ?.textContent?.trim(),
      ).toBe("1,482件中 26～50");
    } finally {
      setAuroraFallback();
    }
  });
});

describe("a runtime switch re-renders in place", () => {
  it("switches language and packs without remounting the components", async () => {
    const { getByTestId, container } = render(SwitchHost, {
      props: { tenant: { overlay: { close: "Dismiss" } } },
    });
    const close = getByTestId("close");
    const nav = container.querySelector('[data-slot="pagination"]')!;
    expect(close.getAttribute("aria-label")).toBe("Dismiss");
    expect(nav.getAttribute("aria-label")).toBe("Pagination");
    expect(nav.textContent).toContain("of 30");
    // The list machinery: its words and its number format follow too.
    const more = getByTestId("list-query-more");
    expect(more.textContent?.replace(/\s+/g, " ").trim()).toBe("Show 100 more");
    expect(container.textContent).toContain("100 of 1,482");

    await fireEvent.click(getByTestId("switch"));
    flushSync();
    // The tenant's override stays on top of the German pack.
    expect(close.getAttribute("aria-label")).toBe("Dismiss");
    expect(nav.getAttribute("aria-label")).toBe("Seitennavigation");
    expect(nav.textContent).toContain("von 30");
    expect(more.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "Weitere 100 anzeigen",
    );
    expect(container.textContent).toContain("100 von 1.482");
    expect(getByTestId("list-query-more")).toBe(more);
    // The same nodes, not new ones: nothing remounted.
    expect(getByTestId("close")).toBe(close);
    expect(container.querySelector('[data-slot="pagination"]')).toBe(nav);
    expect(close.isConnected).toBe(true);

    await fireEvent.click(getByTestId("switch"));
    flushSync();
    expect(nav.getAttribute("aria-label")).toBe("Pagination");
  });

  it("update() switches a provider's values from inside the tree", () => {
    const ctx = createAuroraContext({ locale: "en" });
    expect(messagesOf(ctx, overlayMessages).close).toBe("Close");
    ctx.update({ locale: "de-DE", messages: de });
    expect(ctx.locale).toBe("de-DE");
    expect(ctx.weekStart).toBe(1);
    expect(messagesOf(ctx, overlayMessages).close).toBe("Schließen");
  });

  it("patched messages layer over the input's packs; update(null) drops every patch", () => {
    let locale = "de-DE";
    const ctx = createAuroraContext(() => ({ locale, messages: de }));
    ctx.update({ messages: { overlay: { close: "Zumachen" } } });
    expect(messagesOf(ctx, overlayMessages)).toEqual({
      close: "Zumachen",
      cancel: "Abbrechen",
      pendingRefuse: "Läuft noch. Das schließt sich, sobald es fertig ist.",
      dragHandle: "Zum Schließen nach unten ziehen",
    });
    ctx.update({ locale: "de-AT" });
    locale = "en";
    expect(ctx.locale).toBe("de-AT");
    ctx.update(null);
    expect(ctx.locale).toBe("en");
    expect(messagesOf(ctx, overlayMessages).close).toBe("Schließen");
  });

  it("update() on the shared built-in default changes nothing and warns in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shared = createAuroraContext({}, undefined, true);
    shared.update({ locale: "de-DE" });
    expect(shared.locale).toBe("en");
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

describe("Money without a currency", () => {
  it("prints a plain number and warns once in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(Money, { props: { valueInCents: -123456 } });
    flushSync();
    expect(container.textContent).toBe("−1,234.56");
    render(Money, { props: { valueInCents: 5 } });
    flushSync();
    expect(
      warn.mock.calls.filter((c) =>
        String(c[0]).startsWith("Money: no currency"),
      ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it("prints the currency a provider or the prop names", () => {
    const { container } = render(Money, {
      props: { valueInCents: 123456, currency: "USD" },
    });
    expect(container.textContent).toBe("$1,234.56");
  });
});

describe("mode", () => {
  it("names the same modes as the tokens package's ThemeMode", () => {
    // One mode vocabulary: the context's `mode` is what the tokens'
    // `data-aurora-mode` and `resolveMode` take. Not an import in the
    // package itself, so its published types name no second package.
    expectTypeOf<AuroraMode>().toEqualTypeOf<ThemeMode>();
  });
});
