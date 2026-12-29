/**
 * Budget tiers for the actions of a list head.
 *
 * A secondary action is a WORD button, and a word button costs between 77px
 * („CSV") and 243px („Überweisungs-Werkstatt" with its counter). Row 1 is
 * `flex-nowrap` and must never break, so at some width the words have to go
 * somewhere — and the question is only whether that decision is taken by a
 * measurement or by a class.
 *
 * It is taken by a class. Every action declares the breakpoint it earns its
 * inline place at (`inlineFrom`), and both halves of the anatomy — the inline
 * button and its copy in the ⋯ menu — derive their visibility from that ONE
 * declaration. So an action is inline OR in the menu at every width, never
 * both and never neither, without a `ResizeObserver`, a `scrollWidth` read or
 * a hydration-dependent branch (no runtime measurement).
 *
 * The tiers are the measured ones from the width probe:
 *
 *   'md'    a head from 34rem of its own width (outside a list's head: a
 *                    window from 768): the query row's second line, beside the
 *                    triggers that fold into „+ Filter“ as the room runs out:
 *                    the one primary bulk action of a list (Mitglieder's
 *                    „Erinnern“, at 768 it hid behind a dot on the ⋯)
 *   'lg'    ≥ 1024 — the row has 720px; a mid-weight door fits
 *   'xl'    ≥ 1280 — the row has 976px; a second and third word fit
 *   'never' —        an action that is always a menu entry, whatever the
 *                    width. „Auswählen" is the example: a once-a-year action
 *                    with ONE place and one test path is worth more than a
 *                    button that appears at 1280 and vanishes at 1279.
 *
 * 'lg' and 'xl' stay steps of the WINDOW: an app chose them by name against
 * its own shell, and no width of the head gives today's answer at 1024, 1280
 * and 1440 at once (a page without a shell is 60rem wide at 1024, one beside a
 * sidebar at 1280 just over that). A head under 34rem holds every action in
 * its ⋯, whatever the window measures; that is ListHead's doing.
 */
import type { Component } from "svelte";

/** The width from which an action may claim its inline place: `md` of the list's head (34rem), `lg` and `xl` of the window. */
export type ActionTier = "md" | "lg" | "xl" | "never";

export interface ToolbarAction {
  /**
   * Stable id. It is also the testid contract: the inline control carries
   * `<id>`, its menu twin `<id>-menu`. Two elements, two names — a spec that
   * says „the button moved into the menu" is then greppable rather than a
   * `:visible` guess.
   */
  id: string;
  /** German UI label. Shown inline AND in the menu — one word for one action. */
  label: string;
  icon: Component;
  /** Link actions pass `href`; button actions pass `onclick`. Never both. */
  href?: string;
  onclick?: () => void;
  /**
   * With `href`: the link points at a file, not at a page. The browser
   * downloads it (`true`, or the file name to save it under) and the client
   * router leaves it alone, inline, in the menu and in the phone's sheet.
   * Browsers honour it for the page's own origin only.
   */
  download?: boolean | string;
  /**
   * A pool size that belongs to the action („Überweisungs-Werkstatt · 2"). It
   * rides the inline button as a `CountBadge` and the menu entry as a tinted
   * one, and it is what makes the ⋯ trigger wear its dot.
   */
  count?: number;
  /**
   * The badge stays mounted at 0 and keeps the width of „9.999“, so a count
   * that changes while a question is typed („Erinnern 841“ to „Erinnern 0“)
   * never resizes the button or moves its neighbours (the sort beside it slid 30 px when a search matched nobody).
   */
  steadyCount?: boolean;
  /**
   * Testid for the count badge, where a route already established one.
   * `werkstatt-count` predates this component and two e2e specs read it; a
   * derived `<id>-count` would have renamed it silently (grep the stock, do not invent).
   */
  countTestId?: string;
  /**
   * Whether the count raises the ⋯ trigger's dot while the action is
   * folded into it. Default true: a queue that fills and empties (the
   * Werkstatt's „2 warten“) is worth a mark. `false` for a standing pool
   * that is high most of the year (Erinnern's „1.701“ in January): a
   * mark that is always on says nothing, and a grey dot with no visible
   * meaning was all a phone saw (tf2 finish review). The count still
   * stands beside the action in the menu and the sheet, and in the
   * trigger's accessible name.
   */
  marksOverflow?: boolean;
  inlineFrom: ActionTier;
  /** Overrides the accessible name when the label alone is too terse. */
  ariaLabel?: string;
  /**
   * What the count counts, as the inline button's tooltip: a number with
   * a rule behind it (Erinnern counts who would get mail now) says the
   * rule, or it reads as a bug beside another number.
   */
  title?: string;
  /**
   * Present but not operable now (button actions only): an action whose
   * pool the current question emptied („Erinnern“ when nobody matches) stays
   * in its place, so the row does not move under the person typing, and
   * offers nothing it cannot do.
   */
  disabled?: boolean;
}

/**
 * The `download` attribute of an action's link: the file name, "" for
 * `true`, and none for a page. Written out because a boolean in the markup
 * becomes the text "true" or "false", and either one is a file name.
 */
export function downloadName(action: ToolbarAction): string | undefined {
  if (action.download === undefined || action.download === false)
    return undefined;
  return action.download === true ? "" : action.download;
}

/**
 * The class that keeps an inline action off the row below its tier.
 *
 * It is meant for a WRAPPER element that carries no display utility of its
 * own. `TOOLBAR_BUTTON` sets `inline-flex`, and a bare `hidden` beside it is
 * decided by stylesheet order rather than by intent — the bug
 * `responsive-visibility.test.ts` exists for. The `max-*` variants sort after
 * base utilities and win regardless; `'never'` gets the bare `hidden`, which
 * is unambiguous because it has no counterpart to lose against.
 */
export function inlineClass(tier: ActionTier): string {
  if (tier === "never") return "hidden";
  return tier === "xl" ? "max-xl:hidden" : tier === "md" ? "max-md:hidden" : "max-lg:hidden";
}

/**
 * {@link inlineClass} for the row of a list's head, where `md` is 34rem of the
 * head: a container variant sorts after the window's, so inside a head its own
 * width answers and outside one the window does. The menu is portalled out of
 * the head and cannot ask it, so ToolbarOverflow leaves `md` out of the row's
 * menu: where the row is drawn, that action stands in it.
 */
export function rowInlineClass(tier: ActionTier): string {
  return tier === "md"
    ? `${inlineClass(tier)} @min-[34rem]/list:block`
    : inlineClass(tier);
}

/**
 * The mirror of {@link inlineClass}: the class that shows a menu entry
 * exactly where its inline twin is absent. Both ask the window at every tier,
 * so a row of an app's own holds each action once wherever it stands.
 *
 * `inlineClass` and `menuClass` are complements by construction — that is the
 * whole invariant, and `tiers.test.ts` pins it as one over every tier rather
 * than as two lists that could drift apart.
 */
export function menuClass(tier: ActionTier): string {
  if (tier === "never") return "";
  return tier === "xl" ? "xl:hidden" : tier === "md" ? "md:hidden" : "lg:hidden";
}

/**
 * Whether the ⋯ menu has anything to hold at a given width.
 *
 * Used by the tests and by {@link overflowClass}; a menu with no entries at
 * the current width must not render a trigger, because an empty menu is a
 * control that lies about having something behind it.
 */
export function hasOverflowAt(
  actions: readonly ToolbarAction[],
  bp: "base" | "md" | "lg" | "xl",
): boolean {
  return actions.some((a) => {
    if (a.inlineFrom === "never") return true;
    if (bp === "base") return true; // below md nothing is inline
    if (bp === "md") return a.inlineFrom === "lg" || a.inlineFrom === "xl";
    if (bp === "lg") return a.inlineFrom === "xl";
    return false; // ≥ xl everything but 'never' is inline
  });
}

/**
 * Visibility class for the ⋯ trigger itself.
 *
 * Returns `null` when the trigger must not be rendered at ANY width — an
 * action list that is empty, or one whose every member is inline from `lg`
 * would still need the trigger below `lg`, so `null` really only happens for
 * an empty list. Callers branch on `null`, not on `actions.length`, so the
 * rule lives in one place.
 */
export function overflowClass(
  actions: readonly ToolbarAction[],
): string | null {
  if (actions.length === 0) return null;
  if (hasOverflowAt(actions, "xl")) return ""; // something is always hidden
  if (hasOverflowAt(actions, "lg")) return "xl:hidden";
  if (hasOverflowAt(actions, "md")) return "lg:hidden";
  return "md:hidden";
}

/**
 * The sum of the counts an action list carries.
 *
 * The ⋯ trigger uses it for the badge it wears BELOW md, where every action is
 * collapsed and the number is the reason to open the menu at all („2 warten").
 * Above md the same information is a plain dot — see {@link overflowDotClass}.
 */
export function overflowCount(actions: readonly ToolbarAction[]): number {
  return actions.reduce((sum, a) => sum + (a.count ?? 0), 0);
}

/**
 * The ⋯ trigger's accessible name with what its badge counts: „Weitere
 * Aktionen — Ausgaben (Überweisungs-Werkstatt: 1)". On a phone the trigger
 * wears a bare figure (the number is the reason to open the menu); the name
 * says what the figure counts, so a screen reader never
 * hears a menu with an unexplained number, and the figure is not the only
 * place that says it.
 */
export function overflowLabel(
  label: string,
  actions: readonly ToolbarAction[],
  locale = "en",
): string {
  const counted = actions
    .filter((a) => (a.count ?? 0) > 0)
    .map((a) => `${a.label}: ${(a.count ?? 0).toLocaleString(locale)}`);
  return counted.length ? `${label} (${counted.join(", ")})` : label;
}

/**
 * Visibility class for the desktop dot on the ⋯ trigger, or `null` for no dot.
 *
 * The dot means „something with a number is folded away here". Which is a
 * per-width statement, and it is derived rather than guessed: it is exactly
 * {@link overflowClass} of the COUNTED actions. An action whose count is
 * visible on its own inline button must not also raise a dot on the menu —
 * that would be the same number claimed twice in one row.
 */
export function overflowDotClass(
  actions: readonly ToolbarAction[],
): string | null {
  return overflowClass(markingActions(actions));
}

/**
 * The counted actions that may mark the ⋯ (`marksOverflow` not false).
 * The phone's trigger wears its dot when any of them has a count; the
 * desktop's only where one of them is folded away ({@link overflowDotClass}).
 */
export function markingActions(
  actions: readonly ToolbarAction[],
): ToolbarAction[] {
  return actions.filter(
    (a) => (a.count ?? 0) > 0 && a.marksOverflow !== false,
  );
}
