/** Types of atlas-public-rules.mjs (a plain module the .mjs check imports too). */
export declare const DEFAULT_RULES_FILE: string;
export interface ProseRule {
  id: string;
  kind: string;
  re: RegExp;
}
export interface AtlasPublicRules {
  markers: string[];
  prose: ProseRule[];
}
export declare function loadRules(
  env?: Record<string, string | undefined>,
): AtlasPublicRules;
