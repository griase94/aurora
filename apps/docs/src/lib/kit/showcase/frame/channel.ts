// The one postMessage protocol between a page and the stage frames it holds
// (a viewport frame, a quick look, Compose's phone). Every message is a member
// of a discriminated union, and every send and every listener goes through
// this module, so the origin policy and the "is it my frame" check exist once.

import type { Brand, Lang, Theme } from "../route.svelte";

/** The page tells its frame what to show, and whether it may take focus. */
export type ToFrame =
  | {
      type: "sc:frame";
      route: string;
      theme: Theme;
      lang: Lang;
      brand: Brand;
      /** The reader's single-key shortcuts setting, so a kept frame stops forwarding keys the reader turned off (WCAG 2.1.4). Never written to storage in the frame. */
      singleKeys: boolean;
    }
  /** The quiet frame lets focus in and puts it on the open overlay. */
  | { type: "sc:live" }
  | { type: "sc:still" };

/** The frame reports to its page. */
export type ToParent =
  | { type: "sc:ready" }
  /** The route's content is on screen: the page takes the skeleton away. */
  | { type: "sc:shown" }
  /** The specimen's own height (px, layout), measured by the frame. */
  | { type: "sc:size"; h: number }
  /** A quiet frame's dialog took focus on mount: the page takes it back. */
  | { type: "sc:steal" }
  /** An Esc that nothing in the frame used. */
  | { type: "sc:escape" }
  /** A live overlay closed (its Esc, its close button, its scrim). */
  | { type: "sc:closed" }
  /** The first control's hit area in the frame, in the frame's own px; null when nothing in it can be pressed. */
  | { type: "sc:hit"; size: { w: number; h: number } | null }
  /** The anatomy pins the frame drew, by number; null while unmeasured. */
  | { type: "sc:anatomy"; parts: number[] | null }
  /** A page hotkey pressed inside the frame, for the page to run (never theme or storage writes in the frame). */
  | { type: "sc:key"; key: string; code: string; meta: boolean; ctrl: boolean };

export type ToFrameType = ToFrame["type"];
export type ToParentType = ToParent["type"];

// The runtime allow-lists are records keyed by the unions' own types:
// `satisfies Record<...>` fails `pnpm check` when a member of a union has no
// key here (or a key has no member), so a new message cannot be added and
// then silently dropped by the listeners below.
const TO_FRAME = {
  "sc:frame": 1,
  "sc:live": 1,
  "sc:still": 1,
} as const satisfies Record<ToFrameType, 1>;
const TO_PARENT = {
  "sc:ready": 1,
  "sc:shown": 1,
  "sc:size": 1,
  "sc:steal": 1,
  "sc:escape": 1,
  "sc:closed": 1,
  "sc:hit": 1,
  "sc:anatomy": 1,
  "sc:key": 1,
} as const satisfies Record<ToParentType, 1>;

/** An own key only: a `type` of "constructor" or "toString" must not pass an `in` check. */
function known(table: object, type: string): boolean {
  return Object.prototype.hasOwnProperty.call(table, type);
}

function typeOf(data: unknown): string | undefined {
  return data && typeof data === "object"
    ? (data as { type?: string }).type
    : undefined;
}

/** A page's address for messages: its own origin; a srcdoc document has none ("null"). */
function ownTarget(): string {
  return location.origin === "null" ? "*" : location.origin;
}

/** Page to frame. A srcdoc frame (single-file build) has the opaque origin, so "*". */
export function sendToFrame(
  win: Window | null | undefined,
  msg: ToFrame,
  srcdoc = false,
): void {
  win?.postMessage(msg, srcdoc ? "*" : ownTarget());
}

/** Frame to page. */
export function sendToParent(msg: ToParent): void {
  if (window.parent === window) return;
  window.parent.postMessage(msg, ownTarget());
}

/** Messages from one frame (identified by its window), one listener, one check. Returns the unsubscribe. */
export function onFromFrame(
  frameWindow: () => Window | null | undefined,
  handler: (msg: ToParent) => void,
): () => void {
  const listener = (e: MessageEvent) => {
    const w = frameWindow();
    if (!w || e.source !== w) return;
    const type = typeOf(e.data);
    if (!type || !known(TO_PARENT, type)) return;
    handler(e.data as ToParent);
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}

/** Messages a frame takes from the page that holds it, and from no one else. */
export function onFromParent(handler: (msg: ToFrame) => void): () => void {
  const listener = (e: MessageEvent) => {
    if (window.parent === window || e.source !== window.parent) return;
    const type = typeOf(e.data);
    if (!type || !known(TO_FRAME, type)) return;
    handler(e.data as ToFrame);
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}
