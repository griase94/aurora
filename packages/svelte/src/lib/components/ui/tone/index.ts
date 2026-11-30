/**
 * `@aurora/svelte/tone`: the one Tone vocabulary (success, info, warn,
 * critical, neutral, …), its token parts and its glyphs.
 */
import type { ComponentProps } from "svelte";
import type { InfoMark, OpenRing } from "../_shared/tone.js";

export * from "../_shared/tone.js";
export type InfoMarkProps = ComponentProps<typeof InfoMark>;
export type OpenRingProps = ComponentProps<typeof OpenRing>;
