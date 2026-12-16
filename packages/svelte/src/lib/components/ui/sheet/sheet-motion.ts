/**
 * The spring a Sheet arrives on: the house spring's stiffness, critically
 * damped (bounce 0), so the surface never passes its rest. sheet.css carries
 * it precomputed as a `linear()` easing over `--dur-overlay`; a test keeps
 * the two equal. Internal.
 */
import type { SpringOptions } from "../../../motion/spring.js";

export const SHEET_SPRING: SpringOptions = { stiffness: 450, damping: 2 * Math.sqrt(450) };
