/**
 * The context's clock, keyboard family and portal slot, and the logo's
 * intrinsic sizes: each field has a default, an input, inheritance in a
 * nested provider, and a runtime `update()`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { hourCycleOf as engineHourCycleOf } from "../../../engines/date/time.js";
import {
  adoptDevicePlatform,
  createAuroraContext,
  platformOf,
  type AuroraBrand,
} from "./aurora-context.svelte.js";

const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36";

afterEach(() => vi.unstubAllGlobals());

describe("hourCycle", () => {
  it("defaults from the locale: h11 and h12 are 12, h23 and h24 are 24", () => {
    expect(createAuroraContext().hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "en-US" }).hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "de-DE" }).hourCycle).toBe(24);
    expect(createAuroraContext({ locale: "ja-JP-u-hc-h11" }).hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "en-US-u-hc-h23" }).hourCycle).toBe(24);
  });

  it("is the engine's own answer, so a field and a formatted instant agree", () => {
    for (const locale of ["de-US", "ar-DE", "en-BR", "en-US", "de-DE", "ja-JP"])
      expect(createAuroraContext({ locale }).hourCycle, locale).toBe(engineHourCycleOf(locale));
  });

  it("the input wins over the locale", () => {
    expect(createAuroraContext({ locale: "de-DE", hourCycle: 12 }).hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "en", hourCycle: 24 }).hourCycle).toBe(24);
  });

  it("a nested provider inherits it; a new locale brings its own clock unless named", () => {
    const outer = createAuroraContext({ locale: "de-DE", hourCycle: 12 });
    expect(createAuroraContext({}, outer).hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "en-US" }, outer).hourCycle).toBe(12);
    expect(createAuroraContext({ locale: "fr-FR" }, outer).hourCycle).toBe(24);
    expect(createAuroraContext({ locale: "fr-FR", hourCycle: 12 }, outer).hourCycle).toBe(12);
  });

  it("update() switches it, update(null) drops the patch, a locale patch follows the locale", () => {
    const ctx = createAuroraContext({ locale: "de-DE" });
    ctx.update({ hourCycle: 12 });
    expect(ctx.hourCycle).toBe(12);
    ctx.update(null);
    expect(ctx.hourCycle).toBe(24);
    ctx.update({ locale: "en-US" });
    expect(ctx.hourCycle).toBe(12);
  });
});

describe("tabsVariant", () => {
  it("is unset by default, takes the input, is inherited and follows update()", () => {
    expect(createAuroraContext().tabsVariant).toBeUndefined();
    const outer = createAuroraContext({ tabsVariant: "soft" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).tabsVariant).toBe("soft");
    expect(createAuroraContext({ tabsVariant: "underline" }, outer).tabsVariant).toBe("underline");
    outer.update({ tabsVariant: "underline" });
    expect(outer.tabsVariant).toBe("underline");
    outer.update(null);
    expect(outer.tabsVariant).toBe("soft");
  });
});

describe("choiceCardVariant", () => {
  it("is unset by default, takes the input, is inherited and follows update()", () => {
    expect(createAuroraContext().choiceCardVariant).toBeUndefined();
    const outer = createAuroraContext({ choiceCardVariant: "ring" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).choiceCardVariant).toBe("ring");
    expect(createAuroraContext({ choiceCardVariant: "dot" }, outer).choiceCardVariant).toBe("dot");
    outer.update({ choiceCardVariant: "dot" });
    expect(outer.choiceCardVariant).toBe("dot");
    outer.update(null);
    expect(outer.choiceCardVariant).toBe("ring");
  });
});

describe("overlayActions and overlayScrollEdge", () => {
  it("are unset by default, take the input, are inherited and overridden one by one", () => {
    const unset = createAuroraContext();
    expect([unset.overlayActions, unset.overlayScrollEdge]).toEqual([undefined, undefined]);
    const outer = createAuroraContext({ overlayActions: "stacked", overlayScrollEdge: "line" });
    const inner = createAuroraContext({ overlayScrollEdge: "both" }, outer);
    expect([inner.overlayActions, inner.overlayScrollEdge]).toEqual(["stacked", "both"]);
  });
});

describe("themeColor", () => {
  it("is unset by default, inherited, and a nested provider wins", () => {
    expect(createAuroraContext().themeColor).toBeUndefined();
    const outer = createAuroraContext({ themeColor: "ground" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).themeColor).toBe("ground");
    expect(createAuroraContext({ themeColor: "none" }, outer).themeColor).toBe("none");
  });
});

describe("segmentChip", () => {
  it("is unset by default, takes the input and is inherited by a nested provider", () => {
    expect(createAuroraContext().segmentChip).toBeUndefined();
    const outer = createAuroraContext({ segmentChip: "plain" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).segmentChip).toBe("plain");
    expect(createAuroraContext({ segmentChip: "edged" }, outer).segmentChip).toBe("edged");
  });
});

describe("switchThumbGlyph", () => {
  it("is unset by default, takes the input and is inherited by a nested provider", () => {
    expect(createAuroraContext().switchThumbGlyph).toBeUndefined();
    const outer = createAuroraContext({ switchThumbGlyph: "marks" });
    expect(outer.switchThumbGlyph).toBe("marks");
    expect(createAuroraContext({ locale: "fr-FR" }, outer).switchThumbGlyph).toBe("marks");
    expect(createAuroraContext({ switchThumbGlyph: "plain" }, outer).switchThumbGlyph).toBe("plain");
  });

  it("update() switches it and update(null) drops the patch", () => {
    const ctx = createAuroraContext({ switchThumbGlyph: "plain" });
    ctx.update({ switchThumbGlyph: "marks" });
    expect(ctx.switchThumbGlyph).toBe("marks");
    ctx.update(null);
    expect(ctx.switchThumbGlyph).toBe("plain");
  });
});

describe("toastFace", () => {
  it("is unset by default, takes the input, is inherited, and update() switches it", () => {
    expect(createAuroraContext().toastFace).toBeUndefined();
    const outer = createAuroraContext({ toastFace: "quiet" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).toastFace).toBe("quiet");
    expect(createAuroraContext({ toastFace: "tint" }, outer).toastFace).toBe("tint");
    outer.update({ toastFace: "panel" });
    expect(outer.toastFace).toBe("panel");
    outer.update(null);
    expect(outer.toastFace).toBe("quiet");
  });
});

describe("entityRowPhoneLayout", () => {
  it("is unset by default, takes the input and is inherited by a nested provider", () => {
    expect(createAuroraContext().entityRowPhoneLayout).toBeUndefined();
    const outer = createAuroraContext({ entityRowPhoneLayout: "regular" });
    expect(
      createAuroraContext({ locale: "fr-FR" }, outer).entityRowPhoneLayout,
    ).toBe("regular");
    expect(
      createAuroraContext({ entityRowPhoneLayout: "compact" }, outer)
        .entityRowPhoneLayout,
    ).toBe("compact");
  });
});

describe("toastLifetimes", () => {
  it("is unset by default, takes the input and is inherited", () => {
    expect(createAuroraContext().toastLifetimes).toBeUndefined();
    const outer = createAuroraContext({ toastLifetimes: { short: 5000 } });
    expect(outer.toastLifetimes).toEqual({ short: 5000 });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).toastLifetimes).toEqual({ short: 5000 });
  });

  it("a nested provider merges per key and per tone; an undefined key keeps the outer one", () => {
    const outer = createAuroraContext({
      toastLifetimes: { short: 5000, long: 10000, tone: { critical: "long", info: "off" } },
    });
    const inner = createAuroraContext(
      { toastLifetimes: { short: undefined, long: 20000, tone: { info: 3000, warn: undefined } } },
      outer,
    );
    expect(inner.toastLifetimes).toEqual({ short: 5000, long: 20000, tone: { critical: "long", info: 3000 } });
    expect(outer.toastLifetimes).toEqual({
      short: 5000,
      long: 10000,
      tone: { critical: "long", info: "off" },
    });
  });

  it("a pace takes the outer provider's own short and long away, and its tones stay", () => {
    const outer = createAuroraContext({
      toastLifetimes: { short: 4000, long: 9000, tone: { critical: "long" } },
    });
    expect(createAuroraContext({ toastLifetimes: { pace: "calm" } }, outer).toastLifetimes).toEqual({
      pace: "calm",
      tone: { critical: "long" },
    });
    expect(
      createAuroraContext({ toastLifetimes: { pace: "brisk", long: 20000 } }, outer).toastLifetimes,
    ).toEqual({ pace: "brisk", long: 20000, tone: { critical: "long" } });
    expect(outer.toastLifetimes).toEqual({ short: 4000, long: 9000, tone: { critical: "long" } });
  });

  it("a pace that comes by update takes the short and long given before; one left open changes nothing", () => {
    const ctx = createAuroraContext({ toastLifetimes: { short: 4000, long: 9000 } });
    ctx.update({ toastLifetimes: { pace: "brisk" } });
    expect(ctx.toastLifetimes).toEqual({ pace: "brisk" });
    const inner = createAuroraContext({ toastLifetimes: { pace: undefined, long: 20000 } }, ctx);
    expect(inner.toastLifetimes).toEqual({ pace: "brisk", long: 20000 });
  });

  it("update() layers a reader's setting over the input, update(null) drops it", () => {
    const ctx = createAuroraContext({ toastLifetimes: { short: 5000, tone: { critical: "long" } } });
    const nested = createAuroraContext({}, ctx);
    ctx.update({ toastLifetimes: { short: 20000, tone: { warn: "off" } } });
    const patched = { short: 20000, tone: { critical: "long", warn: "off" } };
    expect(ctx.toastLifetimes).toEqual(patched);
    expect(nested.toastLifetimes).toEqual(patched);
    ctx.update(null);
    expect(ctx.toastLifetimes).toEqual({ short: 5000, tone: { critical: "long" } });
  });
});

describe("durationStyle", () => {
  it("defaults to clock and takes the input", () => {
    expect(createAuroraContext().durationStyle).toBe("clock");
    expect(createAuroraContext({ locale: "de-DE" }).durationStyle).toBe("clock");
    expect(createAuroraContext({ durationStyle: "units" }).durationStyle).toBe("units");
  });

  it("is inherited by a nested provider, also when it names a locale, and overridden by its own input", () => {
    const outer = createAuroraContext({ durationStyle: "decimal" });
    expect(createAuroraContext({}, outer).durationStyle).toBe("decimal");
    expect(createAuroraContext({ locale: "fr-FR" }, outer).durationStyle).toBe("decimal");
    expect(createAuroraContext({ durationStyle: "units" }, outer).durationStyle).toBe("units");
  });

  it("update() switches it and update(null) drops the patch", () => {
    const ctx = createAuroraContext({ durationStyle: "units" });
    ctx.update({ durationStyle: "decimal" });
    expect(ctx.durationStyle).toBe("decimal");
    ctx.update(null);
    expect(ctx.durationStyle).toBe("units");
  });
});

describe("platform", () => {
  it("reads the user agent: Apple devices are apple, everything else other", () => {
    expect(platformOf(MAC)).toBe("apple");
    expect(platformOf(IPHONE)).toBe("apple");
    expect(platformOf(WINDOWS)).toBe("other");
    expect(platformOf(undefined)).toBe("other");
  });

  it("defaults to other without a user agent", () => {
    expect(createAuroraContext().platform).toBe("other");
  });

  it("takes the platform or the user agent from the input; the platform wins", () => {
    expect(createAuroraContext({ userAgent: MAC }).platform).toBe("apple");
    expect(createAuroraContext({ userAgent: WINDOWS }).platform).toBe("other");
    expect(createAuroraContext({ platform: "apple" }).platform).toBe("apple");
    expect(createAuroraContext({ platform: "other", userAgent: MAC }).platform).toBe("other");
  });

  it("a nested provider inherits it and can name another", () => {
    const outer = createAuroraContext({ userAgent: MAC });
    expect(createAuroraContext({}, outer).platform).toBe("apple");
    expect(createAuroraContext({ platform: "other" }, outer).platform).toBe("other");
  });

  it("update() switches it", () => {
    const ctx = createAuroraContext({ platform: "other" });
    ctx.update({ platform: "apple" });
    expect(ctx.platform).toBe("apple");
    ctx.update(null);
    expect(ctx.platform).toBe("other");
  });

  it("is corrected once after mount from the browser, unless the app names the platform", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: WINDOWS });
    const guessed = createAuroraContext();
    expect(guessed.platform).toBe("other");
    adoptDevicePlatform(guessed);
    expect(guessed.platform).toBe("apple");

    const named = createAuroraContext({ platform: "other" });
    adoptDevicePlatform(named);
    expect(named.platform).toBe("other");

    const withAgent = createAuroraContext({ userAgent: WINDOWS });
    adoptDevicePlatform(withAgent);
    expect(withAgent.platform).toBe("other");

    const inheriting = createAuroraContext({}, guessed);
    expect(inheriting.platform).toBe("apple");
  });

  it("an inherited platform is not overridden by a nested provider's own device", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: MAC });
    const parent = createAuroraContext({ platform: "other" });
    const child = createAuroraContext({}, parent);
    adoptDevicePlatform(child);
    expect(child.platform).toBe("other");
    parent.update({ platform: "apple" });
    expect(child.platform).toBe("apple");
    parent.update(null);
    expect(child.platform).toBe("other");
  });

  it("a provider over the shared default is the outermost and reads the device", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: MAC });
    const shared = createAuroraContext({}, undefined, true);
    const root = createAuroraContext({}, shared);
    adoptDevicePlatform(root);
    expect(root.platform).toBe("apple");
  });

  it("the shared built-in default is never corrected", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: MAC });
    const shared = createAuroraContext({}, undefined, true);
    adoptDevicePlatform(shared);
    expect(shared.platform).toBe("other");
  });
});

describe("portal", () => {
  it("is unset by default", () => {
    expect(createAuroraContext().portal).toBeUndefined();
  });

  it("takes an element or a function from the input", () => {
    const el = document.createElement("div");
    const find = () => el;
    expect(createAuroraContext({ portal: el }).portal).toBe(el);
    expect(createAuroraContext({ portal: find }).portal).toBe(find);
  });

  it("a nested provider inherits it and can name another", () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    const outer = createAuroraContext({ portal: a });
    expect(createAuroraContext({}, outer).portal).toBe(a);
    expect(createAuroraContext({ portal: b }, outer).portal).toBe(b);
  });

  it("update() sets it, update(null) drops it", () => {
    const el = document.createElement("div");
    const ctx = createAuroraContext();
    ctx.update({ portal: el });
    expect(ctx.portal).toBe(el);
    ctx.update(null);
    expect(ctx.portal).toBeUndefined();
  });
});

describe("brand logo sizes", () => {
  const brand: AuroraBrand = {
    name: "Tenant",
    logo: { light: "/l.svg", alt: "Tenant", width: 120, height: 32, markWidth: 32, markHeight: 32 },
  };

  it("pass through the input, nested providers and update()", () => {
    const ctx = createAuroraContext({ brand });
    expect(ctx.brand?.logo?.width).toBe(120);
    expect(ctx.brand?.logo?.markHeight).toBe(32);
    expect(createAuroraContext({}, ctx).brand?.logo?.height).toBe(32);
    ctx.update({ brand: { name: "B", logo: { light: "/b.svg", alt: "B", width: 90 } } });
    expect(ctx.brand?.logo?.width).toBe(90);
    expect(ctx.brand?.logo?.height).toBeUndefined();
  });

  it("are optional: a logo without sizes still types", () => {
    expect(createAuroraContext({ brand: { name: "T", logo: { light: "/l.svg", alt: "T" } } }).brand?.logo?.width).toBeUndefined();
  });
});

describe("numberSteppers", () => {
  it("is unset by default, inherited, and a nested provider wins", () => {
    expect(createAuroraContext().numberSteppers).toBeUndefined();
    const outer = createAuroraContext({ numberSteppers: "split" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).numberSteppers).toBe("split");
    expect(createAuroraContext({ numberSteppers: "none" }, outer).numberSteppers).toBe("none");
  });
});

describe("dateQuickAt", () => {
  it("is unset by default, inherits, and the nearest provider wins", () => {
    expect(createAuroraContext().dateQuickAt).toBeUndefined();
    const outer = createAuroraContext({ dateQuickAt: "inside" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).dateQuickAt).toBe("inside");
    expect(createAuroraContext({ dateQuickAt: "label" }, outer).dateQuickAt).toBe("label");
  });
});

describe("fileFieldVariant", () => {
  it("is unset by default, is inherited, and a nested provider's own word goes first", () => {
    expect(createAuroraContext().fileFieldVariant).toBeUndefined();
    const outer = createAuroraContext({ fileFieldVariant: "quiet" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).fileFieldVariant).toBe("quiet");
    expect(createAuroraContext({ fileFieldVariant: "dropzone" }, outer).fileFieldVariant).toBe("dropzone");
  });
});

describe("keepHint", () => {
  it("is unset by default, is inherited, and a nested provider's own word goes first", () => {
    expect(createAuroraContext().keepHint).toBeUndefined();
    const outer = createAuroraContext({ keepHint: true });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).keepHint).toBe(true);
    expect(createAuroraContext({ keepHint: false }, outer).keepHint).toBe(false);
  });
});

describe("formRhythm", () => {
  it("is unset by default, inherited, and the nearest one wins", () => {
    expect(createAuroraContext().formRhythm).toBeUndefined();
    const outer = createAuroraContext({ formRhythm: "roomy" });
    expect(createAuroraContext({ locale: "fr-FR" }, outer).formRhythm).toBe("roomy");
    expect(createAuroraContext({ formRhythm: "tight" }, outer).formRhythm).toBe("tight");
  });
});
