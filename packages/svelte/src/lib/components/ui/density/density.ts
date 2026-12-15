/**
 * Density: how much room the controls and rows of a scope take.
 *
 *   comfortable  the default
 *   compact      a dense back office: rows and row controls shrink, fields hold
 *   touch        a tablet or phone held in the hand: rows and options grow
 *   kiosk        a shared touch screen; it has no size values of its own
 *                yet, so it restates the comfortable ones (on a kiosk's coarse
 *                pointer, the 44px touch floors), inside any other scope too
 *
 * One attribute carries it, `data-aurora-density`, and the nearest one wins:
 * the generated token CSS restates the size tokens under each scope, so no
 * component reads the density to size itself. The app stamps its density
 * on its root element and provides it (`provideAurora`); a scope component (a table, a sheet, a kiosk shell) takes a
 * `density` prop, provides it to the components below and stamps the
 * attribute with `densityAttrs`.
 */
import {
  useAurora,
  type AuroraDensity,
} from "../_shared/aurora-context.js";

/** The density of a scope. The only density type in the kit. */
export type Density = AuroraDensity;

/** Every density, the default first. */
export const DENSITIES: readonly Density[] = Object.freeze([
  "comfortable",
  "compact",
  "touch",
  "kiosk",
]);

/**
 * The attribute that makes an element a density scope; nothing when the
 * caller names no density, so the scope around it stays in effect.
 *
 *   <section {...densityAttrs(density)}>
 */
export function densityAttrs(
  density: Density | null | undefined,
): { "data-aurora-density"?: Density } {
  return density ? { "data-aurora-density": density } : {};
}

/**
 * The density in effect for the calling component: its own `density` prop
 * when it names one, else the nearest scope's (a provider set by
 * the app's root or a scope component), else `comfortable`. Pass the prop as
 * a getter and read `current` in markup or `$derived`, so it follows a
 * change. Call during component initialisation.
 *
 *   let { density }: { density?: Density } = $props();
 *   const d = useDensity(() => density);
 *   <div {...densityAttrs(density)} data-dense={d.current === "compact"}>
 */
export function useDensity(own?: () => Density | null | undefined): {
  readonly current: Density;
} {
  const ctx = useAurora();
  return {
    get current() {
      return own?.() ?? ctx.density;
    },
  };
}
