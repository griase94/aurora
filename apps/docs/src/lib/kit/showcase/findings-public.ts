// The public build's stand-in for findings.ts: the review
// findings are the maintainers'. atlas-config.ts `publicStubs` resolves
// findings.ts to this file when KIT_PUBLIC=1, so the gap text never reaches
// the public bundle.
import type { Finding } from "./findings";

export type { Finding };
export const KNOWN_GAPS: Finding[] = [];
export const findingsFor = (_id: string): Finding[] => [];
