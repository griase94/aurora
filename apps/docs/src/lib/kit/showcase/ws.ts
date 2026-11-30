// The Atlas design options (WS-1 …) that touch a signature moment or the
// page's character. Each one is an owner decision: every option is built and
// live, and Atlas ships the recommended one. A pick is a one-word change
// in WS_PICKS (ws-picks.ts); nothing else in the shell names an option's default.
//
// `today` is the 29.09 build, the "before" of every entry;
// main has no Atlas to compare with.
//
// A development server previews any option without a rebuild: a hash query
// `ws=WS-3.C` (several joined by commas) overrides the pick for that view,
// e.g. `#/?ws=WS-3.C,WS-6.A` or `#frame=/m/hero?ws=WS-2.B`. The override exists
// in development only: a production build resolves every option to its pick
// and never reads the query.
import { ui } from "./route.svelte";
import {
  WS_OPTIONS,
  WS_PICKS,
  TODAY,
  type WsId,
  type WsOption,
} from "./ws-picks";

export { WS_OPTIONS, WS_PICKS, type WsId, type WsOption };

/** Parse `WS-3.C,WS-6.A` into overrides; unknown ids and options are ignored. */
export function parseWs(
  raw: string | undefined,
): Partial<Record<WsId, string>> {
  const out: Partial<Record<WsId, string>> = {};
  for (const part of (raw ?? "").split(",")) {
    const m = /^(WS-\d+)[.:](\w+)$/.exec(part.trim());
    if (!m || !Object.hasOwn(WS_OPTIONS, m[1]!)) continue;
    const id = m[1] as WsId;
    if ((WS_OPTIONS[id] as readonly string[]).includes(m[2]!)) out[id] = m[2];
  }
  return out;
}

/** The view's own overrides: development only; a production build has none. */
function override(): Partial<Record<WsId, string>> {
  return import.meta.env.DEV ? parseWs(ui.query["ws"]) : {};
}

/** The option in force for one decision: the view's override, else the pick. */
export function ws<I extends WsId>(id: I): WsOption<I> {
  const o = override()[id] as WsOption<I> | undefined;
  const v = o ?? WS_PICKS[id];
  return v === "today" ? TODAY[id] : v;
}

/** True while a decision shows its 29.09 state (the Foundations stubs option, key WS-5, needs it: today is its own option). */
export function wsIsToday(id: WsId): boolean {
  return override()[id] === "today";
}

/**
 * The 29.09 hairline (the gap before € and %, key WS-1, option B): U+2009
 * THIN SPACE + U+2060 WORD JOINER in place of main's no-break space before €
 * and %. Only the money ruler and the Type
 * chapter wear it; the app's formatMoney stays main's until the pick ships
 * app-wide first (formatters, charts, mail, PDFs, test expectations).
 */
export function hairline(s: string): string {
  return s.replace(/[\u00a0\u202f ](?=[€%])/gu, "\u2009\u2060");
}

/** A formatted amount or percent with the picked gap before € and % (key WS-1) in force. */
export function wsGap(s: string): string {
  return ws("WS-1") === "B" ? hairline(s) : s;
}

/**
 * The ground under a tile (a wall tile, its quick look, Home's foundation
 * doors, a chapter's emblem; key WS-14), as the class that paints it. The
 * dusk plate, the duo loupe and a component page's stage keep their own.
 */
export function tileGround(): string {
  const o = ws("WS-14");
  return o === "B"
    ? "sc-ground-neutral"
    : o === "C"
      ? "sc-ground-grid"
      : "sc-ground-wash";
}
