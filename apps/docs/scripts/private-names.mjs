// @ts-check
/**
 * Names no public file may carry: the maintainers' own. The kit's code and
 * tests know stand-ins only (`STAND_IN_NAMES`). A repository that knows the
 * real names lists them in `kit.private.json` at its root, a file that is
 * never published:
 *
 *   { "names": ["…"], "denylist": "<path of a denylist file>", "denylistRules": ["…"] }
 *
 * `denylist` names a file of `<rule-id> TAB /<regex>/<flags>` lines; only the
 * rules in `denylistRules` are read (the ones that name people, places or
 * products, which no built page may carry). Without the file the detectors
 * run on the stand-ins alone. Every detector takes its list from here.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The repository: this file sits in apps/docs/scripts. */
export const REPO = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

/** The names the kit's own tests plant and its detectors always look for. */
export const STAND_IN_NAMES = ["Alex"];

/** @typedef {{ names: string[], denylist: { id: string, re: RegExp }[] }} PrivateConfig */

/**
 * The repository's private configuration, or the stand-ins alone.
 * @param {string} [root]
 * @returns {PrivateConfig}
 */
export function privateConfig(root = REPO) {
  const file = resolve(root, "kit.private.json");
  if (!existsSync(file)) return { names: [...STAND_IN_NAMES], denylist: [] };
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const names = [...STAND_IN_NAMES, ...(raw.names ?? [])];
  const rules = new Set(raw.denylistRules ?? []);
  const denylist = [];
  if (raw.denylist) {
    for (const line of readFileSync(resolve(root, raw.denylist), "utf8").split(
      "\n",
    )) {
      if (!line.trim() || line.startsWith("#")) continue;
      const [id, pat] = line.split("\t");
      if (!rules.has(id.trim())) continue;
      const m = /^\/(.*)\/([a-z]*)$/.exec(pat.trim());
      if (m)
        denylist.push({
          id: id.trim(),
          re: new RegExp(m[1], m[2].replace("g", "")),
        });
    }
  }
  return { names, denylist };
}

/** @param {string} s */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The names as one pattern source: a whole word, with its genitive.
 * @param {readonly string[]} names
 */
export function namesSource(names) {
  return `\\b(?:${names.map(escape).join("|")})(?:['’]s)?\\b`;
}
