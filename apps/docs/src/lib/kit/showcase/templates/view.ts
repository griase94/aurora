// What the template page's controls offer, shared with the frame that obeys
// them: the densities AuroraRoot takes, and the device each width draws.
import type { AuroraDensity } from "../../../../../../../packages/svelte/src/lib/components/ui/aurora-root/index.js";
import {
  DEVICE,
  MIN_SCALE,
  outerWidth,
  type DeviceKind,
} from "../stage/frame-size";

/** A record, so a density added to or dropped from AuroraRoot fails the type check here. */
const DENSITY = {
  compact: 1,
  comfortable: 1,
  touch: 1,
  kiosk: 1,
} satisfies Record<AuroraDensity, 1>;
export const DENSITIES = Object.keys(DENSITY) as AuroraDensity[];
export const DEFAULT_DENSITY: AuroraDensity = "comfortable";

export function densityOf(v: string | undefined): AuroraDensity {
  return DENSITIES.find((d) => d === v) ?? DEFAULT_DENSITY;
}

export interface Screen {
  w: number;
  h: number;
  device: DeviceKind;
}
export const SCREENS = {
  "390": { w: 390, h: 844, device: "phone" },
  "768": { w: 768, h: 1024, device: "tablet" },
  "1280": { w: 1280, h: 800, device: "none" },
} satisfies Record<string, Screen>;
export type ScreenKey = keyof typeof SCREENS;
export const SCREEN_KEYS = Object.keys(SCREENS) as ScreenKey[];

export function screenOf(v: string | undefined): ScreenKey {
  return SCREEN_KEYS.find((k) => k === v) ?? "390";
}

/**
 * The screen a stage `room` px wide draws: the one asked for, or the widest
 * one below it that still shows at MIN_SCALE. A phone always shows, at the
 * room's own width and without its bezel where the device does not fit.
 * `room` 0 is "not measured yet".
 */
export function drawnScreen(asked: ScreenKey, room: number): Screen {
  if (room > 0)
    for (const k of SCREEN_KEYS.slice(
      0,
      SCREEN_KEYS.indexOf(asked) + 1,
    ).reverse()) {
      const s = SCREENS[k];
      if (k !== "390" && outerWidth(s.w, s.device) * MIN_SCALE <= room)
        return s;
    }
  const s = room > 0 ? SCREENS["390"] : SCREENS[asked];
  if (room > 0 && room < s.w + 2 * DEVICE.phone.bezel)
    return { ...s, w: Math.min(s.w, Math.floor(room)), device: "none" };
  return s;
}
