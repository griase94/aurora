/**
 * Moves `<Tabs>` callers to `items`. Plain Node, no dependencies.
 *
 * Rewritten, in a file that imports Tabs from the `tabs` entry:
 *   `variant="pill"` becomes `variant="segmented"`.
 *   `ariaLabel` becomes `aria-label`.
 *   `active={x}` becomes `value={x}` when the strip's callback only writes
 *     `x` back (`onSelect={(id) => (x = id)}`): then both mean the same.
 *   `onSelect` becomes `onValueChange`.
 *   `tabs={…}` becomes `items={…}` with `getKey`, `getLabel` and, where an
 *     entry has a count, `getCount`: only for a list written out in the tag or
 *     in a `const` of the same file, whose entries hold `id`, `label` and
 *     `count` alone, and only while the file wires no panel by hand.
 *
 * Reported and left as written: every other `tabs` and `active`, a tag that
 * already has the new name beside the old one, a tag that spreads props, and
 * selectors on the strip's old slots.
 *
 * Known gap: an import renamed (`Tabs as Strip`) is not found.
 */

const IMPORT =
  /import\s*\{[^}]*\bTabs\b[^}]*\}\s*from\s*["'][^"']*\/tabs(?:\/index\.js)?["']/;
/** A panel of the caller's own that uses the old ids. */
const WIRED = /\btab(?:Panel)?Id\s*\(|["'`]tab-panel-/;
const OLD_SLOT =
  /\[data-slot=(["']?)(tabs|tabs-track|tabs-underline|tabs-soft)\1\]/g;

/** Index after the bracket that closes the one at `i`, skipping strings. */
function closing(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === "`") {
      k++;
      while (k < s.length && s[k] !== c) k += s[k] === "\\" ? 2 : 1;
    } else if (c === "{" || c === "[" || c === "(") depth++;
    else if ((c === "}" || c === "]" || c === ")") && --depth === 0)
      return k + 1;
  }
  return s.length;
}

/** The parts of `s` between its top-level commas, trimmed, none empty. */
function parts(/** @type {string} */ s) {
  /** @type {string[]} */
  const out = [];
  let from = 0;
  for (let k = 0; k <= s.length; k++) {
    const c = s[k];
    if (c === "{" || c === "[" || c === "(") k = closing(s, k) - 1;
    else if (c === '"' || c === "'" || c === "`") {
      k++;
      while (k < s.length && s[k] !== c) k += s[k] === "\\" ? 2 : 1;
    } else if (c === "," || k === s.length) {
      out.push(s.slice(from, k).trim());
      from = k + 1;
    }
  }
  return out.filter(Boolean);
}

/**
 * The keys the entries of a written-out list use, or null when `list` is no
 * plain array of plain objects (a spread, a call, a comment, a method).
 */
function entryKeys(/** @type {string} */ list) {
  if (!list.startsWith("[") || !list.endsWith("]")) return null;
  /** @type {Set<string>} */
  const keys = new Set();
  const entries = parts(list.slice(1, -1));
  for (const entry of entries) {
    if (!entry.startsWith("{") || closing(entry, 0) !== entry.length)
      return null;
    const own = new Set();
    for (const part of parts(entry.slice(1, -1))) {
      const m = /^(?:"([\w-]+)"|'([\w-]+)'|([\w$]+))\s*(?::|$)/.exec(part);
      if (!m) return null;
      own.add(m[1] ?? m[2] ?? m[3]);
    }
    if (!own.has("id") || !own.has("label")) return null;
    for (const key of own) keys.add(key);
  }
  return entries.length ? keys : null;
}

/** The list a `const <name>` of this file is set to, or null. */
function listNamed(/** @type {string} */ text, /** @type {string} */ name) {
  const m = new RegExp(
    `\\bconst\\s+${name.replaceAll("$", "\\$")}\\s*(?::[^=]+)?=\\s*(?=\\[)`,
  ).exec(text);
  if (!m) return null;
  const at = m.index + m[0].length;
  return text.slice(at, closing(text, at));
}

/**
 * The attributes of the opening tag whose name ends at `i`.
 * @returns {{ start: number, end: number, name: string, value: string }[]}
 *   A shorthand `{x}` has the name `x` and the value `{x}`, a spread the name `...`.
 */
function attributes(/** @type {string} */ s, /** @type {number} */ i) {
  const out = [];
  while (i < s.length) {
    while (/\s/.test(s[i] ?? "")) i++;
    if (s[i] === ">" || s[i] === "/") return out;
    const start = i;
    if (s[i] === "{") {
      i = closing(s, i);
      const value = s.slice(start, i);
      const inner = value.slice(1, -1).trim();
      out.push({
        start,
        end: i,
        name: inner.startsWith("...") ? "..." : inner,
        value,
      });
      continue;
    }
    const m = /^[^\s=>/{]+/.exec(s.slice(i));
    if (!m) return out;
    i += m[0].length;
    let value = "";
    if (s[i] === "=") {
      const from = ++i;
      if (s[i] === '"' || s[i] === "'") {
        const close = s.indexOf(/** @type {string} */ (s[i]), i + 1);
        i = close < 0 ? s.length : close + 1;
      } else if (s[i] === "{") i = closing(s, i);
      else while (i < s.length && !/[\s>]/.test(s[i] ?? "")) i++;
      value = s.slice(from, i);
    }
    out.push({ start, end: i, name: m[0], value });
  }
  return out;
}

/** Whether `callback` does nothing but write its argument to `name`. */
function writesBack(
  /** @type {string} */ callback,
  /** @type {string} */ name,
) {
  const m =
    /^\{\s*\(?\s*([\w$]+)\s*(?::[^)]*)?\)?\s*=>\s*[({]?\s*([\w$.]+)\s*=\s*([\w$]+)\s*;?\s*[)}]?\s*\}$/.exec(
      callback,
    );
  return !!m && m[1] === m[3] && m[2] === name;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "tabs-items",
  description:
    "Moves Tabs callers to items, getKey, getLabel and getCount, value, onValueChange, aria-label and variant segmented where the list is written out in the file; reports every other strip, panels wired by hand and selectors on the old slots.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path = "") {
    /** @type {{ line: number, note: string }[]} */
    const notes = [];
    const flag = (/** @type {number} */ at, /** @type {string} */ note) =>
      notes.push({ line: text.slice(0, at).split("\n").length, note });
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];

    for (const m of text.matchAll(OLD_SLOT))
      flag(
        m.index,
        m[2] === "tabs"
          ? '[data-slot="tabs"] is the frame of a Tabs strip now: use [data-slot="tabs-list"] where it means the tablist'
          : `[data-slot="${m[2]}"] is gone: the frame is [data-slot="tabs"], its look is in data-variant`,
      );

    const tags =
      path.endsWith(".svelte") && IMPORT.test(text)
        ? text.matchAll(/<Tabs(?=[\s/>])/g)
        : [];
    for (const tag of tags) {
      const attrs = attributes(text, tag.index + tag[0].length);
      const find = (/** @type {string} */ name) =>
        attrs.find((a) => a.name === name);
      const say = (/** @type {string} */ note) => flag(tag.index, note);
      /** Renames an attribute; the shorthand gets its value written out. */
      const rename = (
        /** @type {(typeof attrs)[number]} */ a,
        /** @type {string} */ to,
      ) =>
        edits.push({
          start: a.start,
          end: a.end,
          to: a.value ? `${to}=${a.value}` : to,
        });

      if (find("...")) say("Tabs spreads props: check them for old names");

      const variant = find("variant");
      if (variant && /^["']pill["']$/.test(variant.value))
        rename({ ...variant, value: '"segmented"' }, "variant");

      const ariaLabel = find("ariaLabel");
      if (ariaLabel && find("aria-label"))
        say("Tabs has ariaLabel beside aria-label: remove ariaLabel");
      else if (ariaLabel) rename(ariaLabel, "aria-label");

      const active = find("active");
      const onSelect = find("onSelect");
      const callback = onSelect ?? find("onValueChange");
      const doubled = !!onSelect && !!find("onValueChange");
      if (active) {
        const name = active.value.slice(1, -1).trim();
        if (
          !doubled &&
          !find("value") &&
          !find("bind:value") &&
          active.value.startsWith("{") &&
          callback &&
          writesBack(callback.value, name)
        )
          rename(active, "value");
        else
          say(
            "Tabs active is held by the caller: use bind:value, or bind:value={() => x, (next) => …} where a change can be refused",
          );
      }
      if (doubled)
        say("Tabs has onSelect beside onValueChange: keep onValueChange");
      else if (onSelect) rename(onSelect, "onValueChange");

      const tabs = find("tabs");
      if (!tabs) continue;
      const given = tabs.value.slice(1, -1).trim();
      const list = /^[\w$]+$/.test(given) ? listNamed(text, given) : given;
      const keys = list === null ? null : entryKeys(list);
      const other =
        keys && [...keys].filter((k) => !["id", "label", "count"].includes(k));
      if (!keys || !other)
        say(
          "Tabs tabs is no list written out in this file: use items with getKey, getLabel and getCount",
        );
      else if (keys.has("href"))
        say(
          'Tabs with href opens pages: use links in a nav with aria-current="page"',
        );
      else if (other.length)
        say(
          `Tabs tabs has ${other.join(", ")} beside id, label and count: use items with getKey, getLabel and getCount, and itemProps for attributes`,
        );
      else if (WIRED.test(text))
        say(
          "Tabs has a panel wired with tabId and tabPanelId: move its content into the panel snippet or a TabPanel, then tabs to items with getKey, getLabel and getCount",
        );
      else
        edits.push({
          start: tabs.start,
          end: tabs.end,
          to:
            `items=${tabs.value} getKey={(tab) => tab.id} getLabel={(tab) => tab.label}` +
            (keys.has("count") ? " getCount={(tab) => tab.count}" : ""),
        });
    }

    edits.sort((a, b) => a.start - b.start);
    let out = "";
    let from = 0;
    for (const e of edits) {
      out += text.slice(from, e.start) + e.to;
      from = e.end;
    }
    out += text.slice(from);
    notes.sort((a, b) => a.line - b.line);
    return { text: out, manual: notes.map((n) => `line ${n.line}: ${n.note}`) };
  },
};

export default rule;
