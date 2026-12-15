// @ts-check
/**
 * The generic word rules of check-atlas-public.mjs: the markers and the prose
 * classes (a process label, an internal tool's name, an issue number) that no
 * public file may carry. They live in `atlas-public-rules.json` beside this
 * file, which is the default. A consumer that builds its own Atlas points
 * `ATLAS_PUBLIC_RULES` at its own file; that file REPLACES the default, or,
 * with `"extends": "default"`, adds to it (a rule of the same `id` replaces
 * the default's). The maintainers' own names are not here: they come from
 * private-names.mjs. A relative `ATLAS_PUBLIC_RULES` resolves from the working
 * directory (the package scripts run from apps/docs), not from this file.
 *
 *   {
 *     "extends": "default",                  // optional; omit to replace
 *     "markers": ["a string no file may contain"],
 *     "prose": [
 *       { "id": "slug", "kind": "a house word",   // "carries <kind>" in the report
 *         "pattern": "\\bword\\b",               // or a list of patterns, joined by |
 *         "flags": "i" }                         // optional; "g" and "y" are ignored
 *     ]
 *   }
 *
 * `note` is free text. Any other key is an error, and so is a file whose
 * markers and prose are both empty once merged (`"prose": []` beside markers
 * is fine). A missing, malformed or invalid file throws: a check that cannot
 * read its rules must not pass.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The default rules, which the script reads when nothing overrides them. */
export const DEFAULT_RULES_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  "atlas-public-rules.json",
);

/** @typedef {{ id: string, kind: string, re: RegExp }} ProseRule */
/** @typedef {{ markers: string[], prose: ProseRule[] }} AtlasPublicRules */

/**
 * @param {string} file
 * @returns {{ extends?: string, markers?: string[], prose?: Record<string, unknown>[] }}
 */
function readRules(file) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(
      `cannot read the rules ${file}: ${error instanceof Error ? error.message : error}`,
      { cause: error },
    );
  }
  const fail = (/** @type {string} */ why) => {
    throw new Error(`invalid rules ${file}: ${why}`);
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    fail("the file is not an object");
  if (raw.extends !== undefined && raw.extends !== "default")
    fail('"extends" is "default" or absent');
  for (const key of Object.keys(raw)) {
    if (!["note", "extends", "markers", "prose"].includes(key))
      fail(
        `unknown key ${JSON.stringify(key)} (known: extends, markers, prose, note)`,
      );
  }
  if (raw.markers === undefined && raw.prose === undefined && !raw.extends)
    fail('it lists no "markers" and no "prose"');
  if (raw.markers !== undefined) {
    if (
      !Array.isArray(raw.markers) ||
      raw.markers.some(
        (/** @type {unknown} */ m) => typeof m !== "string" || !m,
      )
    )
      fail('"markers" is a list of non-empty strings');
  }
  if (raw.prose !== undefined && !Array.isArray(raw.prose))
    fail('"prose" is a list of rules');
  if (
    raw.prose?.some(
      (/** @type {unknown} */ r) =>
        !r || typeof r !== "object" || Array.isArray(r),
    )
  )
    fail('"prose" is a list of rule objects');
  return raw;
}

/**
 * @param {Record<string, unknown>} rule
 * @param {string} file
 * @returns {ProseRule}
 */
function compile(rule, file) {
  const { id, kind, pattern, flags = "" } = rule;
  const fail = (/** @type {string} */ why) => {
    throw new Error(`invalid rules ${file}: rule ${JSON.stringify(id)} ${why}`);
  };
  if (typeof id !== "string" || !id) fail('has no "id"');
  if (typeof kind !== "string" || !kind) fail('has no "kind"');
  const parts = Array.isArray(pattern) ? pattern : [pattern];
  if (!parts.length || parts.some((p) => typeof p !== "string" || !p))
    fail('has no "pattern" (a string or a list of strings)');
  if (typeof flags !== "string") fail('has "flags" that is no string');
  try {
    return {
      id: /** @type {string} */ (id),
      kind: /** @type {string} */ (kind),
      re: new RegExp(parts.join("|"), String(flags).replace(/[gy]/g, "")),
    };
  } catch (error) {
    return fail(
      `has a pattern that is no regular expression: ${error instanceof Error ? error.message : error}`,
    );
  }
}

/**
 * The rules in force: the default file, or the file `ATLAS_PUBLIC_RULES` names.
 * @param {Record<string, string | undefined>} [env]
 * @returns {AtlasPublicRules}
 */
export function loadRules(env = process.env) {
  const override = env.ATLAS_PUBLIC_RULES
    ? resolve(env.ATLAS_PUBLIC_RULES)
    : undefined;
  const file = override ?? DEFAULT_RULES_FILE;
  const own = readRules(file);
  const base =
    override && own.extends === "default"
      ? readRules(DEFAULT_RULES_FILE)
      : null;
  const rules = [
    ...(base?.prose ?? []).map((rule) => ({ rule, from: DEFAULT_RULES_FILE })),
    ...(own.prose ?? []).map((rule) => ({ rule, from: file })),
  ];
  /** @type {Map<string, ProseRule>} */
  const byId = new Map();
  for (const { rule, from } of rules) {
    const compiled = compile(rule, from);
    // a rule of the same id replaces the earlier one, in its place
    byId.set(compiled.id, compiled);
  }
  const markers = [...(base?.markers ?? []), ...(own.markers ?? [])];
  if (!markers.length && !byId.size)
    throw new Error(
      `invalid rules ${file}: markers and prose are both empty, so the check would flag nothing`,
    );
  return { markers, prose: [...byId.values()] };
}
