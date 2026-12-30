/**
 * AuroraContext v2: the reactive half of `aurora-context.ts`.
 *
 * One object per provider, whose fields are read through getters. A getter
 * read inside `$derived`, an `$effect` or markup follows a change: when the
 * app's input function returns another locale, or someone calls
 * `ctx.update({ locale })`, every component below re-renders in place,
 * without remounting.
 *
 * Resolution, last wins: built-in default -> the provider above -> this
 * provider's input -> `update()` -> a component's own prop.
 */
import {
  DEFAULT_TABLE_DURATION_STYLE,
  type DurationStyle,
} from "../../../engines/date/duration-style.js";
import { hourCycleOf } from "../../../engines/date/hour-cycle.js";
import { weekStartOf, type IsoWeekday } from "../../../engines/date/week-start.js";
import { runtimeTimeZone, todayIn } from "../../../engines/date/zone.js";
import { BROWSER, DEV } from "esm-env";
import {
  assignDefined,
  mergePacks,
  type AuroraMessages,
  type MessageFamily,
  type MessageFamilyDef,
  type MessagePack,
} from "../../../locales/types.js";
import { historyRouter, type AuroraRouter } from "./aurora-router.js";
import type { EmptyIllustration } from "./illustration.js";
import type { EntityRowPhoneLayout } from "../entity-row/phone-layout.js";
import type { ThemeColor } from "./theme-color.js";
import { claimThemeColorLater } from "./theme-color-later.js";
import type { SegmentChip } from "../segmented-control/segment-chip.js";
import type { SwitchThumbGlyph } from "../switch/thumb-glyph.js";
import type { TabsStripVariant } from "../tabs/variant.js";
import type { ChoiceCardVariant } from "../radio-group/choice-card.js";
import type { OverlayActions, OverlayScrollEdge } from "../overlay/footer-looks.js";
import type { DateQuickAt } from "../date-field/quick-picks.js";
import type { FileFieldVariant } from "../file-field/variant.js";
import type { NumberFieldSteppers } from "../number-field/steppers.js";
import type { FormRhythm } from "../field-group/form-rhythm.js";
import type { ToastFace } from "../toast/face.js";
import type { ToastLifetimes } from "../toast/lifetime.js";

export type AuroraDir = "ltr" | "rtl";
export type AuroraDensity = "compact" | "comfortable" | "touch" | "kiosk";
/**
 * Light, Dark, or the operating system's: the same three values as the
 * tokens package's `ThemeMode` (`data-aurora-mode`), held equal by a type
 * test (locales/context.test.ts).
 */
export type AuroraMode = "light" | "dark" | "system";

/** The clock a time is shown on: 12 hours with am/pm, or 24 hours. */
export type AuroraHourCycle = 12 | 24;
/** The keyboard family a shortcut is drawn for: `apple` shows ⌘ and ⌥, `other` Ctrl and Alt. */
export type AuroraPlatform = "apple" | "other";
/** Where overlays render: an element, or a function that finds it when asked. */
export type AuroraPortal = HTMLElement | (() => HTMLElement | null);

/**
 * A tenant's logo: one source per mode, an optional square mark, and its text.
 * The intrinsic sizes are in CSS pixels; with them a logo reserves its space
 * before the image has loaded.
 */
export interface AuroraBrandLogo {
  light: string;
  dark?: string;
  mark?: string;
  alt: string;
  /** Intrinsic width of the wordmark in pixels. */
  width?: number;
  /** Intrinsic height of the wordmark in pixels. */
  height?: number;
  /** Intrinsic width of the square mark in pixels. */
  markWidth?: number;
  /** Intrinsic height of the square mark in pixels. */
  markHeight?: number;
}

/** Who the app is for: a name and a logo. Colours are the theme's, not here. */
export interface AuroraBrand {
  id?: string;
  name: string;
  logo?: AuroraBrandLogo;
}

export interface AuroraContext {
  /** BCP 47 locale: numbers, money, dates, plural rules. */
  readonly locale: string;
  /** ISO 4217 code a `<Money>` prints when it names none; none by default. */
  readonly currency: string | undefined;
  /** IANA zone in which "today" is counted. */
  readonly timeZone: string;
  /** First column of a calendar grid, ISO (1 = Monday ... 7 = Sunday). */
  readonly weekStart: IsoWeekday;
  /** Today in `timeZone`, ISO `YYYY-MM-DD`. Read when needed, never cached. */
  today(): string;
  /** The current instant (clocks, elapsed time). */
  now(): Date;
  /** URL, shallow history state and navigation (see `aurora-router.ts`). */
  readonly router: AuroraRouter;
  /** Writing direction, from the locale unless the app names one. */
  readonly dir: AuroraDir;
  /** Every message pack in effect, merged per family. */
  readonly messages: MessagePack;
  /** The tenant's name and logo, if the app names one. */
  readonly brand: AuroraBrand | undefined;
  readonly density: AuroraDensity;
  /** The colour mode the app is in; `system` follows the device. */
  readonly mode: AuroraMode;
  /** The picture of every first-use EmptyState that names none; none if unset. */
  readonly emptyIllustration: EmptyIllustration | undefined;
  /** 12 or 24 hours, from the locale unless the app names one. */
  readonly hourCycle: AuroraHourCycle;
  /**
   * How a duration is written by default: `units` ("7 hr, 30 min"), `clock`
   * ("7:30") or `decimal` ("7.5 hr"). A table or a column may name its own.
   */
  readonly durationStyle: DurationStyle;
  /**
   * The thumb look of every Switch that names none: `check`, `plain` or
   * `marks`. Unset, a Switch draws its default (`check`).
   */
  readonly switchThumbGlyph: SwitchThumbGlyph | undefined;
  /**
   * The chosen segment of every SegmentedControl and segmented Tabs that names
   * none: `edged` or `plain`. Unset, they draw `edged`.
   */
  readonly segmentChip: SegmentChip | undefined;
  /**
   * The page's `theme-color`, for every AppShell that names none and for a page
   * without one: `top`, `ground`, `none` or a CSS colour. Unset, it is `top`,
   * and a tag of the app's own stays in force.
   */
  readonly themeColor: ThemeColor | undefined;
  /**
   * Where the phone rows of every EntityList and EntityRow that names none put
   * status and amount: `compact`, `status-first` or `regular`. Unset, they draw `compact`.
   */
  readonly entityRowPhoneLayout: EntityRowPhoneLayout | undefined;
  /**
   * The look of every Tabs strip that names none: `underline` or `soft`.
   * Unset, Tabs draws its default (`underline`).
   */
  readonly tabsVariant: TabsStripVariant | undefined;
  /**
   * The look of every card one chooses from (RadioGroup's cards, OptionGrid)
   * that names none: `dot` or `ring`. Unset, they draw their default (`dot`).
   */
  readonly choiceCardVariant: ChoiceCardVariant | undefined;
  /**
   * How the actions of every Dialog and Sheet footer that names no `layout`
   * stand on a phone: `inline` or `stacked`. Unset, they stand `inline`.
   */
  readonly overlayActions: OverlayActions | undefined;
  /**
   * What says in every Dialog and Sheet that names no `scrollEdge` that more
   * follows: `fade`, `line` or `both`. Unset, they `fade`.
   */
  readonly overlayScrollEdge: OverlayScrollEdge | undefined;
  /**
   * Where the quick picks of every DateField that names no `quickAt` stand:
   * `auto`, `line`, `inside`, `label` or `calendar`. Unset, a DateField uses
   * its default (`auto`).
   */
  readonly dateQuickAt: DateQuickAt | undefined;
  /**
   * Where the step buttons of every NumberField that names no `steppers`
   * stand. Unset, a NumberField uses its default (`auto`).
   */
  readonly numberSteppers: NumberFieldSteppers | undefined;
  /** How every FileField that names no `variant` asks for a file. Unset, a FileField is a `dropzone`. */
  readonly fileFieldVariant: FileFieldVariant | undefined;
  /**
   * The pitch of every form that names none: `auto`, `dense`, `tight`, `snug`,
   * `regular` or `roomy`. Unset, it is `auto`, which a `compact` density holds
   * at `tight` on a wide screen.
   */
  readonly formRhythm: FormRhythm | undefined;
  /**
   * Whether a field's hint stays beside its error in every field that does not
   * say it itself. Unset, only the fields that ask for it keep theirs.
   */
  readonly keepHint: boolean | undefined;
  /**
   * How the Toaster draws a toast when it names no `face`: `panel`, `tint` or
   * `quiet`. Unset, it draws its default (`panel`).
   */
  readonly toastFace: ToastFace | undefined;
  /**
   * How long toasts stay: what `short` and `long` mean and the lifetime of
   * each tone. The Toaster reads it where it stands, for every toast of the
   * page. Unset, the library's lifetimes hold.
   */
  readonly toastLifetimes: ToastLifetimes | undefined;
  /**
   * The keyboard family shortcuts are drawn for. The server value comes from
   * the user agent the app passes in (`other` without one). Without a named
   * platform or user agent, the outermost provider reads the browser once
   * after mount, so hydration matches the server; nested providers inherit.
   */
  readonly platform: AuroraPlatform;
  /**
   * The element or function overlays render into before they fall back to
   * `document.body`; unset by default.
   */
  readonly portal: AuroraPortal | undefined;
  /**
   * Change values of this provider at runtime, from an event handler (a
   * kiosk's language button). A patched value wins over the provider's input
   * until `update(null)` drops every patch; patched `messages` layer over the
   * input's packs, patched `toastLifetimes` over the input's keys. Not during
   * server rendering: the server keeps the first resolution, so the client
   * would hydrate other words. On the built-in default or a host fallback it
   * does nothing (they are shared by the whole page); provide a context and
   * update that one.
   */
  update(patch: AuroraContextInput | null): void;
}

export interface AuroraContextInput {
  /** BCP 47 locale for numbers, money, dates and plural rules; `en` by default. */
  locale?: string;
  /** ISO 4217. Aurora names no default: a library does not guess money. */
  currency?: string;
  /** Name of the time zone in which "today" is counted; default: the runtime's zone. */
  timeZone?: string;
  /** Default: the locale's own first day (`weekStartOf`). */
  weekStart?: IsoWeekday;
  /** Default: `todayIn(timeZone)`. Injectable for tests and frozen specimens. */
  today?: () => string;
  /** Default: `new Date()`. */
  now?: () => Date;
  /** Default: the History API router (`historyRouter`). */
  router?: AuroraRouter;
  /** `auto` (the default) reads it from the locale. */
  dir?: AuroraDir | "auto";
  /** One pack or several; later packs win, merged per family. */
  messages?: MessagePack | readonly (MessagePack | undefined | null)[];
  /** The tenant's id, name and logo; the id is the theme's `data-aurora-brand`. */
  brand?: AuroraBrand;
  /** Spacing scale: `compact` for dense desks, `comfortable` (default), `touch` for finger targets, `kiosk` for shared screens. */
  density?: AuroraDensity;
  /** `light` or `dark` fixed, or `system` (default) to follow the device. */
  mode?: AuroraMode;
  /**
   * The application's illustration for a first-use EmptyState, set once at
   * the root: a snippet that receives the state it illustrates. Without it
   * (and without the EmptyState's own `illustration`) no picture is drawn.
   */
  emptyIllustration?: EmptyIllustration;
  /** Default: the locale's own clock (`hourCycleOf`). */
  hourCycle?: AuroraHourCycle;
  /** Default: `clock` (the date engine's `DEFAULT_TABLE_DURATION_STYLE`). */
  durationStyle?: DurationStyle;
  /**
   * The thumb look of every Switch below that names no `thumbGlyph`: `check`
   * (a check on the thumb while on), `plain` or `marks` (I and O in the
   * track). Default: unset, so each Switch draws `check`.
   */
  switchThumbGlyph?: SwitchThumbGlyph;
  /**
   * The chosen segment of every SegmentedControl and segmented Tabs below that
   * names no `chip`, `GateLine`'s too: `edged` (a firm edge) or `plain` (the
   * faint one of its lift). Default: unset, so each draws `edged`.
   */
  segmentChip?: SegmentChip;
  /**
   * The page's `theme-color`, the colour some browsers give their own bars:
   * `top` (the fill of the banner or bar at the page's upper edge; the ground
   * on a page without an AppShell), `ground` (always the ground), `none` (no
   * tag) or a CSS colour. It follows the theme at run time. Default: unset,
   * which is `top` unless the app has a `theme-color` tag of its own.
   */
  themeColor?: ThemeColor;
  /**
   * Where the phone rows (below 30rem) of every EntityList and EntityRow below
   * that names no `phoneLayout` put status and amount: `compact` (beside the
   * name and the meta), `status-first` (the status before the first fact) or
   * `regular` (on a line of their own under the meta).
   * Default: unset, so each draws `compact`.
   */
  entityRowPhoneLayout?: EntityRowPhoneLayout;
  /**
   * The look of every Tabs strip below that names no `variant`: `underline`
   * or `soft`. Default: unset, so each strip draws `underline`.
   */
  tabsVariant?: TabsStripVariant;
  /**
   * The look of every card one chooses from below that names no `variant`, in
   * a RadioGroup with `layout="cards"` and in an OptionGrid: `dot` (a filled
   * mark, a strong edge round the chosen card) or `ring` (an open circle with a
   * dot, a thin edge, a lower card with a smaller label). Default: unset, so
   * each draws `dot`.
   */
  choiceCardVariant?: ChoiceCardVariant;
  /**
   * How the actions of every Dialog and Sheet footer below that names no
   * `layout` stand on a phone: `inline` (side by side, broken where the words
   * do not fit) or `stacked` (each on a line of its own, the act at the
   * bottom). Default: unset, so they stand `inline`.
   */
  overlayActions?: OverlayActions;
  /**
   * What says in every Dialog and Sheet below that names no `scrollEdge` that
   * its contents go on under the header and the footer: `fade`, `line` (a
   * hairline) or `both`. Default: unset, so they `fade`.
   */
  overlayScrollEdge?: OverlayScrollEdge;
  /**
   * Where the quick picks of every DateField below that names no `quickAt`
   * stand: `auto` (`inside` from 48rem, `line` on a smaller screen), `line`
   * (the row under the frame), `inside` (in the frame, gone while the person types),
   * `label` (the end of the label's row) or `calendar` (only in the
   * calendar). Default: unset, so each DateField uses `auto`.
   */
  dateQuickAt?: DateQuickAt;
  /**
   * Where the step buttons of every NumberField below that names no
   * `steppers` stand: `auto` (a pair at the end with a mouse, either side of
   * the number under a finger), `trailing`, `split`, `stacked` or `none`.
   * Default: unset, so each NumberField uses `auto`.
   */
  numberSteppers?: NumberFieldSteppers;
  /**
   * How every FileField below that names no `variant` asks for a file:
   * `dropzone` (a dashed area with the buttons in it) or `quiet` (the frame of
   * every field). Default: unset, so each FileField is a `dropzone`.
   */
  fileFieldVariant?: FileFieldVariant;
  /**
   * The pitch of the forms below, from a field's frame to the next label:
   * `auto` (`dense` on a phone, `snug` from 48rem, in a Dialog or Sheet
   * `tight` from 48rem), `dense` (12 px), `tight`
   * (16 px) or `snug` (20 px), where a sentence moves the form, `regular`
   * (32 px, a one-line sentence fits) or `roomy` (40 px).
   * AuroraRoot stamps it. An app that calls `provideAurora` itself names it
   * twice: here, for dialogs and sheets, and as `formRhythmAttrs` (or
   * `data-aurora-form-rhythm` on `<html>`) for its pages. Default: unset, so
   * it is `auto`, which a `compact` density holds at `tight` on a wide screen.
   */
  formRhythm?: FormRhythm;
  /**
   * `true`: the hint of every field below stays beside its error, except where
   * a field says `keepHint={false}` (`keepDescription` on `Field.Root`).
   * Default: unset, so an error takes the hint's place, and a field whose hint
   * says how to fill it in keeps it with its own prop.
   */
  keepHint?: boolean;
  /**
   * How toasts are drawn: `panel` (the raised surface with the tone in a
   * panel at the start), `tint` (the whole toast on its tone's tint) or
   * `quiet` (the tone only in the icon). Name it on the provider the Toaster
   * stands in. Default: unset, so the Toaster draws `panel`.
   */
  toastFace?: ToastFace;
  /**
   * How long toasts stay: a named `pace` (`calm` 8 and 12 s, `brisk` 5 and
   * 10 s) or `short` and `long` in ms, and a lifetime (`off`, `short`, `long`
   * or ms) per `tone`. Merged per key over the provider above
   * and, through `update()`, over this input, so a reader's own setting names
   * only what it changes; a second `update({ toastLifetimes })` replaces the
   * first. Name it on the provider the Toaster stands in.
   * Default: `pace: "calm"`; neutral, info and success `short`,
   * warn `long`, critical `off`.
   */
  toastLifetimes?: ToastLifetimes;
  /** Default: read from `userAgent`, else `other` (corrected after mount when neither is named). */
  platform?: AuroraPlatform;
  /**
   * The request's user agent header, for the server's value of `platform`.
   * It is not a field of the context.
   */
  userAgent?: string;
  /** Default: none (overlays render into `document.body`). */
  portal?: AuroraPortal;
}

/**
 * Built-in defaults, used where neither a provider nor a fallback names a
 * value: English, no currency, the runtime's time zone, left to right.
 */
export const AURORA_DEFAULTS = Object.freeze({
  locale: "en",
  currency: undefined as string | undefined,
  density: "comfortable" as AuroraDensity,
  mode: "system" as AuroraMode,
  platform: "other" as AuroraPlatform,
});

// Languages written right to left (ISO 639 codes). Read only where the
// runtime has no `Intl.Locale#getTextInfo`.
const RTL = new Set(["ar", "arc", "ckb", "dv", "fa", "ha", "he", "iw", "ks", "ku", "ps", "sd", "syr", "ug", "ur", "yi"]);

type LocaleWithTextInfo = Intl.Locale & {
  getTextInfo?: () => { direction?: string };
  textInfo?: { direction?: string };
};

/** The writing direction of `locale`: `rtl` for Arabic, Hebrew, Persian, ... */
export function dirOf(locale: string): AuroraDir {
  try {
    const l = new Intl.Locale(locale) as LocaleWithTextInfo;
    const info = l.getTextInfo?.() ?? l.textInfo;
    if (info?.direction === "rtl" || info?.direction === "ltr") return info.direction;
    return RTL.has(l.language) ? "rtl" : "ltr";
  } catch {
    return "ltr";
  }
}

/** The keyboard family of a user agent string: `apple` for Mac, iPhone, iPad and iPod. */
export function platformOf(userAgent: string | undefined | null): AuroraPlatform {
  return userAgent && /\b(Macintosh|Mac OS X|iPhone|iPad|iPod)\b/.test(userAgent) ? "apple" : "other";
}

/** The browser's own platform, or `undefined` outside a browser. */
function devicePlatform(): AuroraPlatform | undefined {
  if (!BROWSER || typeof navigator === "undefined") return undefined;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const name = nav.userAgentData?.platform ?? nav.platform ?? "";
  // An iPad that asks for the desktop site calls itself a Mac: still Apple.
  return /mac|iphone|ipad|ipod/i.test(name) || platformOf(nav.userAgent) === "apple" ? "apple" : "other";
}

type Resolved = Omit<AuroraContext, "update">;

function asList(m: AuroraContextInput["messages"]): readonly (MessagePack | undefined | null)[] {
  if (!m) return [];
  return Array.isArray(m) ? m : [m as MessagePack];
}

/**
 * `own` over `base`, key by key and tone by tone; a key left undefined keeps
 * the base's. A pace says what `short` and `long` mean, so it takes the
 * base's own numbers for them away.
 */
function mergeToastLifetimes(
  base: ToastLifetimes | undefined,
  own: ToastLifetimes | undefined,
): ToastLifetimes | undefined {
  if (!base || !own) return own ?? base;
  const kept = { ...base };
  if (own.pace) {
    delete kept.short;
    delete kept.long;
  }
  const merged = assignDefined(kept, own);
  if (base.tone && own.tone) merged.tone = assignDefined({ ...base.tone }, own.tone);
  return merged;
}

/**
 * What `input` makes of `base`: a value `input` names wins, one it leaves
 * out is inherited. The week start and the direction follow a new locale
 * unless named; today follows a new zone unless a clock is named.
 */
function resolve(
  input: AuroraContextInput,
  base: Resolved | undefined,
  measured: AuroraPlatform | undefined,
  inheritsPlatform: boolean,
): Resolved {
  const locale = input.locale ?? base?.locale ?? AURORA_DEFAULTS.locale;
  const currency = input.currency ?? base?.currency ?? AURORA_DEFAULTS.currency;
  const timeZone = input.timeZone ?? base?.timeZone ?? runtimeTimeZone();
  const localeChanged = input.locale !== undefined;
  const weekStart =
    input.weekStart ?? (localeChanged ? undefined : base?.weekStart) ?? weekStartOf(locale);
  const dir =
    input.dir && input.dir !== "auto"
      ? input.dir
      : input.dir === "auto" || localeChanged || !base
        ? dirOf(locale)
        : base.dir;
  const hourCycle =
    input.hourCycle ?? (localeChanged ? undefined : base?.hourCycle) ?? hourCycleOf(locale);
  const durationStyle =
    input.durationStyle ?? base?.durationStyle ?? DEFAULT_TABLE_DURATION_STYLE;
  const platform =
    input.platform ??
    (input.userAgent !== undefined ? platformOf(input.userAgent) : undefined) ??
    (inheritsPlatform ? base?.platform : undefined) ??
    measured ??
    AURORA_DEFAULTS.platform;
  const inheritedToday = input.timeZone === undefined && base ? () => base.today() : undefined;
  const today = input.today ?? inheritedToday ?? (() => todayIn(timeZone));
  const now = input.now ?? (base ? () => base.now() : () => new Date());
  const ownPacks = asList(input.messages);
  const messages = ownPacks.length ? mergePacks([base?.messages, ...ownPacks]) : (base?.messages ?? {});
  return {
    locale,
    currency,
    timeZone,
    weekStart,
    today,
    now,
    router: input.router ?? base?.router ?? historyRouter(),
    dir,
    messages,
    brand: input.brand ?? base?.brand,
    density: input.density ?? base?.density ?? AURORA_DEFAULTS.density,
    mode: input.mode ?? base?.mode ?? AURORA_DEFAULTS.mode,
    emptyIllustration: input.emptyIllustration ?? base?.emptyIllustration,
    hourCycle,
    durationStyle,
    switchThumbGlyph: input.switchThumbGlyph ?? base?.switchThumbGlyph,
    segmentChip: input.segmentChip ?? base?.segmentChip,
    themeColor: input.themeColor ?? base?.themeColor,
    entityRowPhoneLayout:
      input.entityRowPhoneLayout ?? base?.entityRowPhoneLayout,
    tabsVariant: input.tabsVariant ?? base?.tabsVariant,
    choiceCardVariant: input.choiceCardVariant ?? base?.choiceCardVariant,
    overlayActions: input.overlayActions ?? base?.overlayActions,
    overlayScrollEdge: input.overlayScrollEdge ?? base?.overlayScrollEdge,
    dateQuickAt: input.dateQuickAt ?? base?.dateQuickAt,
    numberSteppers: input.numberSteppers ?? base?.numberSteppers,
    fileFieldVariant: input.fileFieldVariant ?? base?.fileFieldVariant,
    formRhythm: input.formRhythm ?? base?.formRhythm,
    keepHint: input.keepHint ?? base?.keepHint,
    toastFace: input.toastFace ?? base?.toastFace,
    toastLifetimes: mergeToastLifetimes(base?.toastLifetimes, input.toastLifetimes),
    platform,
    portal: input.portal ?? base?.portal,
  };
}

/**
 * One provider's context. `input` is read inside a `$derived`, so a function
 * that reads `$state` (or props) keeps the context in step with it.
 */
class AuroraContextState implements AuroraContext {
  #input: () => AuroraContextInput;
  #base: AuroraContext | undefined;
  #shared: boolean;
  #patch = $state<AuroraContextInput>({});
  #measured = $state<AuroraPlatform>();
  #r: Resolved = $derived.by(() =>
    resolve(
      withPatch(this.#input(), this.#patch),
      this.#base,
      this.#measured,
      this.#hasProviderAbove(),
    ),
  );

  constructor(input: () => AuroraContextInput, base?: AuroraContext, shared = false) {
    this.#input = input;
    this.#base = base;
    this.#shared = shared;
  }

  get locale() {
    return this.#r.locale;
  }
  get currency() {
    return this.#r.currency;
  }
  get timeZone() {
    return this.#r.timeZone;
  }
  get weekStart() {
    return this.#r.weekStart;
  }
  today() {
    return this.#r.today();
  }
  now() {
    return this.#r.now();
  }
  get router() {
    return this.#r.router;
  }
  get dir() {
    return this.#r.dir;
  }
  get messages() {
    return this.#r.messages;
  }
  get brand() {
    return this.#r.brand;
  }
  get density() {
    return this.#r.density;
  }
  get mode() {
    return this.#r.mode;
  }
  get emptyIllustration() {
    return this.#r.emptyIllustration;
  }
  get hourCycle() {
    return this.#r.hourCycle;
  }
  get durationStyle() {
    return this.#r.durationStyle;
  }
  get switchThumbGlyph() {
    return this.#r.switchThumbGlyph;
  }
  get segmentChip() {
    return this.#r.segmentChip;
  }
  get themeColor() {
    return this.#r.themeColor;
  }
  get entityRowPhoneLayout() {
    return this.#r.entityRowPhoneLayout;
  }
  get tabsVariant() {
    return this.#r.tabsVariant;
  }
  get choiceCardVariant() {
    return this.#r.choiceCardVariant;
  }
  get overlayActions() {
    return this.#r.overlayActions;
  }
  get overlayScrollEdge() {
    return this.#r.overlayScrollEdge;
  }
  get dateQuickAt() {
    return this.#r.dateQuickAt;
  }
  get numberSteppers() {
    return this.#r.numberSteppers;
  }
  get fileFieldVariant() {
    return this.#r.fileFieldVariant;
  }
  get formRhythm() {
    return this.#r.formRhythm;
  }
  get keepHint() {
    return this.#r.keepHint;
  }
  get toastFace() {
    return this.#r.toastFace;
  }
  get toastLifetimes() {
    return this.#r.toastLifetimes;
  }
  get platform() {
    return this.#r.platform;
  }
  get portal() {
    return this.#r.portal;
  }
  /** Whether this context was made by a provider (not the shared default or a fallback). */
  get isProvider() {
    return !this.#shared;
  }
  /** A provider above (not the shared default): its platform flows down. */
  #hasProviderAbove() {
    return this.#base instanceof AuroraContextState && this.#base.isProvider;
  }
  /** What this context or one it inherits from names for `key`; `undefined` where only the built-in default applies. */
  named<K extends keyof AuroraContextInput>(key: K): AuroraContextInput[K] {
    const own = withPatch(this.#input(), this.#patch)[key];
    if (own !== undefined) return own;
    return this.#base instanceof AuroraContextState ? this.#base.named(key) : undefined;
  }
  /** Read the browser's platform once after mount, in the outermost provider only. */
  adoptDevicePlatform() {
    if (!this.#shared && !this.#hasProviderAbove()) this.#measured = devicePlatform();
  }
  update(patch: AuroraContextInput | null) {
    if (this.#shared) {
      if (DEV)
        console.warn(
          "Aurora: update() on the built-in or fallback context does nothing. Call provideAurora() and update the context it returns.",
        );
      return;
    }
    if (DEV && !BROWSER)
      console.warn(
        "Aurora: update() during server rendering is not applied to the HTML. Pass the value to provideAurora() instead, and call update() from an event handler.",
      );
    this.#patch = patch === null ? {} : assignDefined({ ...this.#patch }, patch);
  }
}

/**
 * After mount, the outermost provider reads the browser's own platform, so a page the
 * server drew for `other` (no user agent passed) shows the right shortcut
 * glyphs. It changes text only, never the size of a box. Does nothing for a
 * context that is not a provider's.
 */
export function adoptDevicePlatform(ctx: AuroraContext): void {
  if (ctx instanceof AuroraContextState) ctx.adoptDevicePlatform();
}

/**
 * The value `ctx` or a provider above it names for `key`, or `undefined` where
 * the field only shows the built-in default. AuroraRoot stamps a scope
 * attribute from it, so an unnamed value never overrides the page's own.
 */
export function namedInput<K extends keyof AuroraContextInput>(
  ctx: AuroraContext,
  key: K,
): AuroraContextInput[K] {
  return ctx instanceof AuroraContextState ? ctx.named(key) : undefined;
}

/**
 * The input with the patch over it. Patched `messages` layer over the
 * input's packs instead of replacing them, so a tenant pack set at runtime
 * keeps the language below it; patched `toastLifetimes` merge the same way.
 */
function withPatch(input: AuroraContextInput, patch: AuroraContextInput): AuroraContextInput {
  const out = assignDefined({ ...input }, patch);
  if (patch.messages !== undefined && input.messages !== undefined)
    out.messages = [...asList(input.messages), ...asList(patch.messages)];
  out.toastLifetimes = mergeToastLifetimes(input.toastLifetimes, patch.toastLifetimes);
  return out;
}

/**
 * A context over `base` (or over the built-in defaults). Pass a function to
 * keep it reactive; a plain object is read once.
 */
export function createAuroraContext(
  input: AuroraContextInput | (() => AuroraContextInput) = {},
  base?: AuroraContext,
  /** @internal The built-in default or a host fallback: `update()` is a no-op. */
  shared = false,
): AuroraContext {
  const read = typeof input === "function" ? input : () => input;
  return new AuroraContextState(read, base, shared);
}

/** Families and keys already reported as missing, once each per page. */
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping for dev warnings; nothing renders from it
const reported = new Set<string>();

/**
 * Development only: a non-English locale whose packs leave a family or a
 * key out shows English there. Say so once per family and key, so a
 * partial (JSON-loaded, or typed `MessagePack`) language pack is noticed.
 */
function reportMissing(
  locale: string | undefined,
  family: string,
  en: object,
  provided: object | undefined,
): void {
  if (!locale || /^en\b/i.test(locale)) return;
  if (!provided) {
    const id = `${locale}\u0000${family}`;
    if (reported.has(id)) return;
    reported.add(id);
    console.warn(`Aurora: no "${family}" messages for ${locale}, so they are English. Add the family to the pack you provide.`);
    return;
  }
  for (const key of Object.keys(en)) {
    if ((provided as Record<string, unknown>)[key] !== undefined) continue;
    const id = `${locale}\u0000${family}\u0000${key}`;
    if (reported.has(id)) continue;
    reported.add(id);
    console.warn(`Aurora: the "${family}" messages for ${locale} have no "${key}", so it is English.`);
  }
}

/**
 * The strings of one family in `ctx`: the English defaults, then every pack
 * in effect, then `own` (a component's `messages` prop). Pure: read it
 * inside `$derived` to follow a runtime switch.
 */
export function messagesOf<F extends MessageFamily>(
  ctx: Pick<AuroraContext, "messages"> & { readonly locale?: string },
  def: MessageFamilyDef<F>,
  own?: Partial<AuroraMessages[F]> | null,
): AuroraMessages[F] {
  const provided = ctx.messages[def.family] as Partial<AuroraMessages[F]> | undefined;
  if (DEV) reportMissing(ctx.locale, def.family, def.en, provided);
  if (!provided && !own) return def.en;
  const merged = assignDefined({ ...def.en } as Record<string, unknown>, provided);
  return assignDefined(merged, own) as unknown as AuroraMessages[F];
}

/**
 * A live view of one family's strings for a component: read a key
 * (`t.close`) in markup or `$derived` and it follows the context and the
 * `own` getter (the component's `messages` prop). Do not destructure it:
 * a destructured key is read once.
 */
export function messagesView<F extends MessageFamily>(
  ctx: AuroraContext,
  def: MessageFamilyDef<F>,
  own?: () => Partial<AuroraMessages[F]> | null | undefined,
): AuroraMessages[F] {
  const current = $derived(messagesOf(ctx, def, own?.()));
  const view = {} as AuroraMessages[F];
  for (const key of Object.keys(def.en)) {
    Object.defineProperty(view, key, {
      enumerable: true,
      get: () => (current as unknown as Record<string, unknown>)[key],
    });
  }
  return view;
}

/** The outermost provider answers for the page's `theme-color` where no shell does. */
export function pageThemeColor(ctx: AuroraContext): void {
  $effect(() => {
    const color = ctx.themeColor;
    return claimThemeColorLater(() => ({ color }), true);
  });
}
