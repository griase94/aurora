/**
 * springCss — a damped spring, sampled into a CSS `linear()` easing.
 *
 * CSS has no spring timing function, but `linear()` with enough stops draws
 * any curve, including one that overshoots past 1 and settles back. This turns
 * spring physics (stiffness, damping, mass) into exactly that: an `easing`
 * string for `transition-timing-function` / `animation-timing-function`, the
 * duration `ms` at which the spring has visibly settled, and the `peak` it
 * reaches on the way (1 = no overshoot).
 *
 * One source for every spring in the system (press release, sheet open, drag
 * release), so a curve can be tuned by physics instead of by hand-picked
 * bezier points, and the same physics reads the same everywhere.
 *
 *   const { easing, ms } = springCss({ stiffness: 380, damping: 32 });
 *   el.style.transition = `scale ${ms}ms ${easing}`;
 *
 * Reduced motion is the CALLER's concern: a spring is still motion, so under
 * `prefers-reduced-motion: reduce` swap the transition for an instant change.
 */

export interface SpringOptions {
  /** Spring constant k. Higher = faster. Typical UI range 150–600. */
  stiffness: number;
  /** Damping coefficient c. damping = 2·√(k·m) is critically damped (no overshoot). */
  damping: number;
  /** Mass m. Default 1. */
  mass?: number;
  /** Number of `linear()` segments. Default 40; more stops = smoother, longer string. */
  samples?: number;
  /**
   * How close to rest counts as settled, as a fraction of the travel. Default
   * 0.002. A press that travels 3% of scale can use a much looser value.
   */
  eps?: number;
}

export interface SpringCss {
  /** A CSS `linear(…)` easing, from 0 to exactly 1. */
  easing: string;
  /** Duration in whole milliseconds until the spring stays within `eps` of rest. */
  ms: number;
  /** Highest value the curve reaches; 1 when it never overshoots. */
  peak: number;
}

/** Damping ratio ζ = c / (2·√(k·m)). < 1 overshoots, 1 is critical, > 1 creeps. */
export function dampingRatio({
  stiffness,
  damping,
  mass = 1,
}: SpringOptions): number {
  return damping / (2 * Math.sqrt(stiffness * mass));
}

/** Position of a spring released from 0 towards 1, at time `t` seconds. */
export function springAt(o: SpringOptions, t: number): number {
  const m = o.mass ?? 1;
  const w0 = Math.sqrt(o.stiffness / m);
  const zeta = dampingRatio(o);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const e = Math.exp(-zeta * w0 * t);
    return 1 - e * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta === 1) {
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  }
  // Overdamped: two real roots.
  const s = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + s;
  const r2 = -zeta * w0 - s;
  const c2 = r1 / (r2 - r1);
  const c1 = -1 - c2;
  return 1 + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

const STEP = 1 / 240; // 240 Hz is finer than any display refresh
const MAX_S = 4;

/** Settle time in ms: the last moment the spring is further than `eps` from 1. */
export function settleMs(o: SpringOptions): number {
  const eps = o.eps ?? 0.002;
  let last = 0;
  for (let t = 0; t <= MAX_S; t += STEP) {
    if (Math.abs(springAt(o, t) - 1) > eps) last = t;
  }
  return Math.max(1, Math.ceil(last * 1000));
}

/** The spring as a CSS `linear()` easing plus its settle duration and peak. */
export function springCss(o: SpringOptions): SpringCss {
  if (!(o.stiffness > 0) || !(o.damping > 0) || !((o.mass ?? 1) > 0)) {
    throw new RangeError("springCss: stiffness, damping and mass must be > 0");
  }
  const samples = Math.max(2, Math.round(o.samples ?? 40));
  const ms = settleMs(o);
  const stops: string[] = [];
  for (let i = 0; i <= samples; i++) {
    // Pin both ends exactly: a curve that ends at 0.998 leaves a visible
    // 0.2% jump when the transition completes.
    const x =
      i === 0
        ? 0
        : i === samples
          ? 1
          : springAt(o, ((i / samples) * ms) / 1000);
    stops.push(trim(x));
  }
  // The peak is measured on the dense 240 Hz grid, not on the sampled stops,
  // so a coarse `samples` value never under-reports the overshoot.
  let peak = 1;
  for (let t = 0; t <= ms / 1000; t += STEP)
    peak = Math.max(peak, springAt(o, t));
  return {
    easing: `linear(${stops.join(", ")})`,
    ms,
    peak: Math.round(peak * 10000) / 10000,
  };
}

/** 4 decimals, without trailing zeros ("0.5", not "0.5000"). */
function trim(x: number): string {
  const s = x.toFixed(4).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
}

/**
 * A snappier spring for JS-driven presses (ζ ≈ 0.82, peak ≈ 1.011). Not the
 * CSS house spring: that is SPRING_SHEET below.
 */
export const SPRING_SNAPPY: SpringOptions = { stiffness: 380, damping: 32 };

/**
 * The house spring, the one CSS spring (owner decision, 29.09): the
 * default open of every Sheet, Dialog and BottomSheet. Softer and a touch
 * slower than the ratified 320ms overshoot (ζ ≈ 0.82, peak ≈ 1.010, at rest
 * by 380ms), and, because it runs as a transition, interruptible: a close
 * during the open retargets from where the surface is. `--ease-spring` and
 * `--dur-overlay` in packages/svelte/src/lib/styles/motion.css are this call, precomputed;
 * a test keeps them equal. The overlay tokens (`--ease-overlay-spring`,
 * `--dur-overlay-spring`) are deprecated aliases of those two.
 */
export const SPRING_SHEET: SpringOptions = { stiffness: 450, damping: 35 };
