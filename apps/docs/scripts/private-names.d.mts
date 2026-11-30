/** Types of private-names.mjs (a plain module the .mjs checks import too). */
export declare const REPO: string;
export declare const STAND_IN_NAMES: string[];
export interface PrivateConfig {
  names: string[];
  denylist: { id: string; re: RegExp }[];
}
export declare function privateConfig(root?: string): PrivateConfig;
export declare function namesSource(names: readonly string[]): string;
