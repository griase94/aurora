// The public build's stand-in for maintainer.ts: no callers,
// no git history. atlas-config.ts `publicStubs` resolves maintainer.ts to this
// file when KIT_PUBLIC=1, so none of that data reaches the public bundle. The
// pages that would show it are gated by INTERNAL as well; this is the second
// lock, the one a static check can see.
export interface HistoryEntry {
  date: string;
  subject: string;
  sha: string;
}
export const usageFor = (_file: string): string[] => [];
export const historyFor = (_file: string): HistoryEntry[] => [];
export const historyEarlier = (_file: string): number => 0;
export const historyUnavailable = (_file: string): boolean => false;
