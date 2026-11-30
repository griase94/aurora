/**
 * Same-origin story frames — the mechanism behind the Stage and the size table.
 *
 * WHY IFRAMES AND NOT A DIV. Two things a width-constrained `<div>` cannot do,
 * and both of them are load-bearing for this site:
 *
 *  1. A media query resolves against the VIEWPORT, not against a container.
 *     Every `md:` class in this kit (`h-11 md:h-10`, the control-height canon)
 *     therefore reads wrong in a 390px-wide div inside a 1280px page — it
 *     reports the desktop height while showing the mobile frame. Chapter 06
 *     says the measurement has to happen at 375 and 1280; an iframe is the only
 *     way to mean it.
 *  2. Light next to Dark. The dark tokens live under `[data-theme="aurora"].dark`
 *     and the `dark:` variant is `&:is(.dark *)`, so a light container nested
 *     under a dark `<html>` still paints its children dark. Two documents have
 *     no such ancestor problem.
 *
 * The frames are same-origin (Storybook's own `iframe.html`), so the page can
 * read `contentDocument` and measure real boxes instead of trusting a class
 * name to mean what it says.
 */

/** Themes the toolbar offers; the names are the `theme` global's values. */
export type KitTheme = "Light" | "Dark";

/**
 * The query flag that tells a Stage rendering INSIDE a frame to drop its own
 * chrome and show only the specimen. Without it the frame would render a Stage
 * inside a Stage, for ever.
 */
export const BARE_FLAG = "kit-bare";

/** True when this document is a specimen frame rather than the docs page. */
export function isBareFrame(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get(BARE_FLAG) === "1";
}

/**
 * The URL of one specimen frame.
 *
 * `globals=theme:Dark` is Storybook's own query form for presetting a global,
 * which is what makes a frame's theme independent of the toolbar — the Stage's
 * "Both" mode needs exactly that.
 *
 * A specimen frame also puts the a11y addon in manual mode
 * (`a11y.manual:!true`; `!true` is the URL form of the boolean). The addon
 * otherwise scans every story it renders, and in a frame that full-document
 * scan reaches no panel: the frame has no manager, and the footer's readout
 * comes from `runAxeHere` below. It doubled the axe work of every Stage
 * (app#586). The isolated story (`bare = false`) opens as Storybook serves it.
 */
export function frameUrl(
  storyId: string,
  theme: KitTheme,
  bare = true,
): string {
  const params = new URLSearchParams({
    id: storyId,
    viewMode: "story",
    globals: bare ? `theme:${theme};a11y.manual:!true` : `theme:${theme}`,
  });
  if (bare) params.set(BARE_FLAG, "1");
  return `iframe.html?${params.toString()}`;
}

/** What a measured specimen box reports in the Stage footer. */
export interface FrameMeasurement {
  /** Rendered width in CSS pixels, rounded to 0.1. */
  width: number;
  /** Rendered height in CSS pixels, rounded to 0.1. */
  height: number;
  /**
   * The smaller side of the first INTERACTIVE element, including padding and
   * border. The 44px floor is a floor on what a finger
   * has to hit, so measuring the outer box would have reported a chip ROW at
   * 96px and called it comfortable while every chip in it could be 20.
   * Null when the specimen has nothing to press.
   */
  hit: number | null;
  /** What the hit number is about, e.g. 'button[role="radio"]'. */
  hitSubject: string | null;
  /** Computed border-radius of the measured element, as authored. */
  radius: string;
  /** The tag + first class of what was measured, so the number has a subject. */
  subject: string;
  /**
   * How many top-level kit components the specimen holds. Above 1 the
   * readout says it measured the first of them, not the row.
   */
  instances: number;
}

/**
 * Measure the first interactive-or-visible element inside a frame.
 *
 * Deliberately not "the first child": Storybook wraps a story in its own
 * `#storybook-root` and a padding div, so the first child is chrome. We take
 * the first element that has a box of its own.
 */
export function measureFrame(doc: Document): FrameMeasurement | null {
  return measureSpecimen(doc.querySelector("#storybook-root") ?? doc.body);
}

/**
 * The same measurement for a specimen rendered inline in the page (the Stage's
 * default, no frame): `root` holds the specimen, nothing else.
 */
export function measureSpecimen(root: Element): FrameMeasurement | null {
  const candidate = firstPaintedElement(root);
  if (!candidate) return null;
  const control =
    firstControl(candidate) ?? (isControl(candidate) ? candidate : null);
  // Box and radius belong to the COMPONENT, not to the story's layout
  // wrapper: Button's Stage read "div: 688 × 44 px · Radius 0px" for a
  // visibly rounded button. The first control is the
  // component whenever there is one; a static specimen keeps its box.
  // ...except for a composite: when the first control covers less than ~90 %
  // of the candidate's area (a link inside a matrix, one chip in a chip row)
  // the footer would describe a part, so the candidate keeps the box.
  // A slotted component wins over both: Button's Overview
  // is a flex row of two buttons, so the row failed the 90 % test and the
  // footer read "Specimen 848 × 44 px · Radius 0 px" for a 193px rounded
  // button. `data-slot` is the kit's own mark of a component root: when the
  // specimen is one, or a row of nothing else, the first IS the component and
  // the row is only the story's layout.
  const roots = slottedRoots(candidate);
  const slotted = roots[0] ?? null;
  const candidateRect = candidate.getBoundingClientRect();
  const controlBox = control?.getBoundingClientRect();
  const isSpecimen =
    control !== null &&
    controlBox !== undefined &&
    controlBox.width * controlBox.height >=
      0.9 * candidateRect.width * candidateRect.height;
  // An overlay opened inside an OverlayFrame: the frame is the story's
  // layout (scrim and page), the surface is the component. Without this the
  // Dialog and ConfirmDialog Overviews read „Radius 0 px“ from the frame.
  const surface = candidate.querySelector(
    '[data-overlay-frame] :is([data-slot="dialog-content"], [data-slot="sheet-content"])',
  );
  // A smart field in its FieldGroup: the group is layout (label and line),
  // the shell is the component; the group measured „Radius 0 px".
  const shell = slotted?.matches('[data-slot="field-group"]')
    ? slotted.querySelector('[data-slot="smart-shell"]')
    : null;
  const subject =
    surface ?? shell ?? slotted ?? (isSpecimen ? control : candidate);
  const rect = subject.getBoundingClientRect();
  const style = root.ownerDocument.defaultView?.getComputedStyle(subject);
  const controlRect = control?.getBoundingClientRect();
  return {
    width: Math.round(rect.width * 10) / 10,
    height: Math.round(rect.height * 10) / 10,
    hit: controlRect
      ? Math.round(Math.min(controlRect.width, controlRect.height) * 10) / 10
      : null,
    hitSubject: control ? subjectOf(control) : null,
    radius: formatRadius(style?.borderRadius, rect),
    subject: subjectOf(subject),
    instances: Math.max(roots.length, 1),
  };
}

const SLOT = "[data-slot]";

function isPainted(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/**
 * The component roots the specimen shows, when it shows only components:
 * the specimen itself when it carries a `data-slot`, or every painted child
 * when each of them does (a story's layout row of buttons, pills or chips).
 * Anything else (a header whose back button is the first slotted part, a
 * dialog body) is a composite and keeps the old rule, so the footer never
 * names a part as if it were the specimen. Empty when neither holds.
 */
function slottedRoots(candidate: Element): Element[] {
  if (candidate.matches(SLOT)) return [candidate];
  const children = Array.from(candidate.children).filter(isPainted);
  return children.length > 0 && children.every((c) => c.matches(SLOT))
    ? children
    : [];
}

/**
 * Tailwind's `rounded-full` computes to `calc(infinity * 1px)`, which the
 * browser reports as 33554400px. Any corner of at least half the smaller side
 * reads as "full"; otherwise the value is rounded to 0.1 px.
 */
export function formatRadius(
  raw: string | undefined,
  rect: { width: number; height: number },
): string {
  if (!raw) return "—";
  const parts = raw.split(/\s+/);
  const px = parts.map((p) => parseFloat(p));
  if (parts.some((p) => !p.endsWith("px")) || px.some(Number.isNaN)) return raw;
  const half = Math.min(rect.width, rect.height) / 2;
  const fmt = (n: number) =>
    n > 0 && n >= half
      ? "full"
      : `${Math.round(n * 10) / 10}px`.replace(/\.0px$/, "px");
  const out = px.map(fmt);
  return out.every((v) => v === out[0]) ? out[0]! : out.join(" ");
}

/**
 * Name the measured element the way the kit names it.
 *
 * Not "tag plus first class": these class chains start with Tailwind arbitrary
 * variants, so the footer read `button.aria-invalid:ring-destructive/20` — true,
 * and useless. `data-slot` is the kit's own handle on a part and is what the
 * anatomy chapter points at, so the two chapters agree on what a thing is
 * called.
 */
function subjectOf(el: Element): string {
  const slot = el.getAttribute("data-slot");
  if (slot) return `[data-slot="${slot}"]`;
  const testid = el.getAttribute("data-testid");
  if (testid) return `[data-testid="${testid}"]`;
  return el.tagName.toLowerCase();
}

const CONTROL_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, [role="radio"], [role="tab"], [role="switch"], [tabindex]:not([tabindex="-1"])';

function isControl(el: Element): boolean {
  return el.matches(CONTROL_SELECTOR);
}

/** The first pressable thing inside the specimen, or null. */
function firstControl(root: Element): Element | null {
  for (const el of Array.from(root.querySelectorAll(CONTROL_SELECTOR))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

function firstPaintedElement(root: Element): Element | null {
  const walk = (el: Element): Element | null => {
    for (const child of Array.from(el.children)) {
      const rect = child.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        // A bare wrapper (no class of its own, one child) is chrome, not the
        // specimen — keep descending until something claims a class.
        const isWrapper =
          !child.getAttribute("class") && child.children.length === 1;
        return isWrapper ? (walk(child) ?? child) : child;
      }
      const deeper = walk(child);
      if (deeper) return deeper;
    }
    return null;
  };
  return walk(root);
}

/** One axe violation, reduced to what the footer shows. */
export interface AxeFinding {
  id: string;
  impact: string;
  help: string;
  nodes: number;
}

/** The message a specimen frame posts up with its own axe result. */
export const AXE_RESULT = "kit-axe-result";
/** The message the Stage posts down to ask for a fresh run. */
export const AXE_REQUEST = "kit-axe-request";

/**
 * Resolves once no finite animation has run in this frame for `quietMs`, or
 * after `capMs` at the latest. A specimen that settles after mount (a lazy
 * table arrives and the line fades from the hint to „Passt.“) is measured
 * where it lands: contrast taken halfway through a fade is the fade's
 * opacity, not the component's colours. Infinite animations (a spinner) never
 * count as running.
 */
async function settled(quietMs = 200, capMs = 2000): Promise<void> {
  if (typeof document.getAnimations !== "function") return;
  const start = performance.now();
  let quietSince = start;
  while (performance.now() - start < capMs) {
    await new Promise((done) => requestAnimationFrame(done));
    const running = document
      .getAnimations()
      .some(
        (a) =>
          a.playState === "running" &&
          a.effect?.getComputedTiming().endTime !== Infinity,
      );
    const now = performance.now();
    if (running) quietSince = now;
    else if (now - quietSince >= quietMs) return;
  }
}

/**
 * Resolves once Storybook's a11y addon is not using this frame's axe, or
 * after `capMs`. The addon imports the same axe-core module and runs it after
 * every story's play (its afterEach); a run of ours that overlaps it makes one
 * of the two throw „Axe is already running" (a Stage specimen frame on CI,
 * 31.10). So wait for the story's render to finish (the addon starts no run
 * after that unless someone asks in its panel), then for axe's own running
 * flag to drop. A frame from `frameUrl` has the addon in manual mode, so this
 * returns as soon as the render is done; it still guards a frame opened
 * without that global.
 */
async function addonAxeDone(
  axe: { _running?: boolean },
  capMs = 10_000,
): Promise<void> {
  const DONE = ["completed", "finished", "errored", "aborted"];
  const phase = () =>
    (
      globalThis as {
        __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
      }
    ).__STORYBOOK_PREVIEW__?.currentRender?.phase;
  const start = performance.now();
  while (performance.now() - start < capMs) {
    const p = phase();
    if ((p === undefined || DONE.includes(p)) && !axe._running) return;
    await new Promise((done) => setTimeout(done, 50));
  }
}

let axeQueue: Promise<unknown> = Promise.resolve();

/**
 * Run axe over THIS document, in this realm.
 *
 * The realm is the whole point. `axe.run(otherFrameDocument)` from the parent
 * throws "axe.run arguments are invalid" — the context node belongs to another
 * window — and injecting `axe.source` into the frame works but leaves an
 * uncaught "t is not defined" behind from the injected bundle. Both measured.
 * So each specimen frame runs axe on itself and posts the result up
 * (`AXE_RESULT`); the Stage listens. One realm, no injection, no eval, and the
 * mechanism survives a CSP.
 *
 * `color-contrast` stays ON. The app's e2e suite disables it
 * (tests/e2e/phase-8-axe-a11y.spec.ts:204) because a full screen carries
 * grounds axe cannot resolve; a single specimen on a known ground has no such
 * excuse, and docs/design/kit/COMPONENT-ARCHITECTURE.md:256-261 asks for the
 * check to live exactly here.
 *
 * axe-core is imported lazily: it is 571 kB, and a reader who never opens a
 * Stage should not pay for it.
 *
 * One axe run at a time per frame. axe-core throws „Axe is already running"
 * when a second run starts before the first has finished, and a frame gets a
 * second request whenever the Stage asks again (ready, theme change, Re-check)
 * while `settled()` or the first run is still going. Requests queue instead.
 */
export function runAxeHere(scope?: Element): Promise<AxeFinding[]> {
  const once = () => runAxeOnce(scope);
  const run = axeQueue.then(once, once);
  axeQueue = run.catch(() => undefined);
  return run;
}

/**
 * Rules that judge the whole DOCUMENT, not the element an inline Stage scopes
 * axe to. A docs page holds many specimens and the page's own chrome, so a
 * pattern specimen's banner meets another banner and "landmark-no-duplicate-*"
 * fires on a component that is clean on its own (main's isolated frame
 * reported 0 on the same specimen). An inline run skips them; the frame run
 * (no scope) keeps every rule.
 */
export const DOCUMENT_LEVEL_RULES = [
  "landmark-no-duplicate-banner",
  "landmark-no-duplicate-contentinfo",
  "landmark-no-duplicate-main",
  "landmark-unique",
  "landmark-one-main",
  "page-has-heading-one",
  "region",
  "duplicate-id",
  "duplicate-id-aria",
  "duplicate-id-active",
] as const;

async function runAxeOnce(scope?: Element): Promise<AxeFinding[]> {
  const axe = (await import("axe-core")).default;
  // Scope: the specimen, not the document. Passing `document` made axe report
  // `landmark-one-main` and `page-has-heading-one` on every single component —
  // true of the frame, meaningless about the component, and the fastest way to
  // teach a reader that the axe readout is noise. An element context switches
  // the page-structure rules off because they no longer have a page to judge,
  // WITHOUT silencing a single rule by name.
  const root = scope ?? document.querySelector("#storybook-root") ?? document;
  await settled();
  await addonAxeDone(axe as unknown as { _running?: boolean });
  const results = await axe.run(root, {
    resultTypes: ["violations"],
    rules: {
      "color-contrast": { enabled: true },
      ...(scope
        ? Object.fromEntries(
            DOCUMENT_LEVEL_RULES.map((id) => [id, { enabled: false }]),
          )
        : {}),
    },
  });
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? "unknown",
    help: v.help,
    nodes: v.nodes.length,
  }));
}
