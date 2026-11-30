// How a viewport frame is sized: pure rules, so the stage and its tests share
// them. A frame shows at 100 % whenever it fits; it is never drawn below
// MIN_SCALE (text at 46 % reads as broken); its height follows its specimen.

/** A device's edge: the bezel's width and the outer corner radius, in px. */
export const DEVICE = {
  phone: { bezel: 6, radius: 32 },
  tablet: { bezel: 8, radius: 22 },
  none: { bezel: 0, radius: 18 },
} as const;
export type DeviceKind = keyof typeof DEVICE;
/** The screen width of each viewport preset, in CSS px. */
export const SCREEN = { phone: 390, tablet: 768 } as const;
/** A page or shell frame's natural screen height: a real device's, never the specimen's own. */
export const NATURAL_HEIGHT = { phone: 844, tablet: 1024, none: 844 } as const;

/** The frame is never drawn smaller than this fraction of its true size. */
export const MIN_SCALE = 0.75;
/** The shortest and tallest screen of a frame that fits its specimen. */
export const FIT_MIN = 320;
export const FIT_MAX = 760;
/** The tallest a frame is drawn. */
export const PAGE_MAX = 1200;

/** The device a viewport preset draws. */
export function deviceFor(vp: "390" | "768"): DeviceKind {
  return vp === "768" ? "tablet" : "phone";
}

/** A frame's outer width, bezel included, for a screen width. */
export function outerWidth(screen: number, device: DeviceKind): number {
  return screen + 2 * DEVICE[device].bezel;
}

/** The gap between two frames of the stage, in px. */
export const FRAME_GAP = 24;

/**
 * Whether `n` frames of one preset fit side by side in `avail` px at a
 * scale of at least MIN_SCALE; `gap` is the space between them.
 */
export function framesFit(
  n: number,
  screen: number,
  device: DeviceKind,
  avail: number,
  gap = FRAME_GAP,
): boolean {
  return n * outerWidth(screen, device) + (n - 1) * gap <= avail + 0.5;
}

/** The scale one frame is drawn at in `avail` px: 1 when it fits, a floor at MIN_SCALE otherwise (the page then scrolls it). */
export function frameScale(
  screen: number,
  device: DeviceKind,
  avail: number,
): number {
  const w = outerWidth(screen, device);
  return avail >= w ? 1 : Math.max(MIN_SCALE, avail / w);
}

/**
 * The width one frame's cell has, from the canvas width (the stage card's
 * inside), the horizontal air around the frames and the number standing
 * side by side.
 */
export function cellWidth(canvasW: number, air: number, cols: number): number {
  return (canvasW - air - (cols - 1) * FRAME_GAP) / cols;
}

/** A screen's readout in words: "390 × 612 px · 100 %". */
export function scalePercent(scale: number): number {
  return Math.round(scale * 100);
}

export type FrameKind = "page" | "fit" | "overlay";

/**
 * What a frame is: an overlay (sized to its open surface), a page or shell
 * (a tall fixed slab that grows to its content), or a fit frame (anything else:
 * a component shown at a viewport, a part of a page).
 */
export function frameKind(e: {
  group: string;
  stage?: { mode?: string; fit?: boolean; height?: number };
}): FrameKind {
  if (e.group === "overlays") return "overlay";
  if (e.stage?.mode === "frame" && !e.stage.fit) return "page";
  return "fit";
}

/**
 * The screen height of a frame, in px. Before the specimen is measured a
 * fit frame is as short as it may be (so it never starts tall and jumps) and
 * an overlay frame is its declared height. A page or shell frame is a device:
 * its declared height, else the device's natural one. It never follows what
 * its specimen reports: a shell is `min-h-dvh` tall, so a height that follows
 * the shell grows its own dvh, and the frame ran away to PAGE_MAX.
 */
export function frameHeight(
  kind: FrameKind,
  declared: number | undefined,
  reported: number,
  device: DeviceKind,
): number {
  const base = declared ?? NATURAL_HEIGHT[device];
  if (kind === "page") return Math.min(PAGE_MAX, base);
  if (kind === "overlay")
    return reported ? Math.min(base, Math.max(160, reported)) : base;
  const cap = declared ? Math.min(declared, PAGE_MAX) : FIT_MAX;
  return reported
    ? Math.min(cap, Math.max(FIT_MIN, reported))
    : Math.min(cap, FIT_MIN);
}

/**
 * The zoom an inline specimen is drawn at, as a factor of true size: the one
 * the reader asked for, held back to the most the component allows
 * (`entry.stage.maxZoom`, 2 when it names none) and to what its ground has
 * room for (`fit`; 1: none). One figure for the stage corner's note, the
 * Display trigger and the drawn transform, so they never disagree.
 */
export function drawnZoom(asked: number, cap: number, fit: number): number {
  return Math.max(1, Math.min(asked, cap, fit));
}
