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
 *     `count` alone, and only while the file wires no panel by hand. A list
 *     that goes on after its bracket (`.map(…)`, `as const`) is reported.
 *
 * Reported and left as written: every other `tabs` and `active`, a tag that
 * already has the new name beside the old one, a tag that spreads props, and
 * selectors on the strip's old slots.
 *
 * A tag whose brackets cannot be followed to its end is reported and left
 * alone.
 *
 * Known gap: an import renamed (`Tabs as Strip`) is not found.
 */

/** From `@aurora/svelte/tabs` or a published `@<scope>/aurora-svelte/tabs`, not an app's own `tabs`. */
const IMPORT =
  /import\s*\{[^}]*\bTabs\b[^}]*\}\s*from\s*["'](?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/tabs["']/;
/** A panel of the caller's own that uses the old ids. */
const WIRED = /\btab(?:Panel)?Id\s*\(|["'`]tab-panel-/;
/** As a selector, or as Tailwind's `data-[slot=…]`. */
const OLD_SLOT =
  /(?:\[data-slot|data-\[slot)([~|^$*]?)=(["']?)(tabs(?:-track|-underline|-soft)?|tabs-)\2\]/g;
/** `on` and `off` on a line that is about tabs; SegmentedControl keeps them. */
const OLD_STATE = /(?:\[data-state|data-\[state)=(["']?)(on|off)\1\]/g;
const ABOUT_TABS = /role=[\\"']*tab\b|slot[~|^$*]?=[\\"']*tabs/;

/**
 * Index after the string or the comment that starts at `k`, or `k` itself
 * where neither does; -1 when it does not end.
 * @returns {number}
 */
function skipped(/** @type {string} */ s, /** @type {number} */ k) {
  const c = s[k];
  if (c === "/" && s[k + 1] === "/") {
    const end = s.indexOf("\n", k);
    return end < 0 ? s.length : end;
  }
  if (c === "/" && s[k + 1] === "*") {
    const end = s.indexOf("*/", k + 2);
    return end < 0 ? -1 : end + 2;
  }
  if (c !== '"' && c !== "'" && c !== "`") return k;
  for (let i = k + 1; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === c) return i + 1;
    else if (c === "`" && s[i] === "$" && s[i + 1] === "{") {
      const end = closing(s, i + 1);
      if (end < 0) return -1;
      i = end - 1;
    } else if (c !== "`" && s[i] === "\n") return -1;
  }
  return -1;
}

/**
 * Index after the bracket that closes the one at `i`, skipping strings and
 * comments; -1 when nothing closes it.
 * @returns {number}
 */
function closing(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const next = skipped(s, k);
    if (next < 0) return -1;
    if (next > k) {
      k = next - 1;
      continue;
    }
    const c = s[k];
    if (c === "{" || c === "[" || c === "(") depth++;
    else if ((c === "}" || c === "]" || c === ")") && --depth === 0)
      return k + 1;
  }
  return -1;
}

/**
 * The parts of `s` between its top-level commas, trimmed, none empty; null
 * when a bracket or a string in it does not end.
 */
function parts(/** @type {string} */ s) {
  /** @type {string[]} */
  const out = [];
  let from = 0;
  for (let k = 0; k <= s.length; k++) {
    const c = s[k];
    const next =
      c === "{" || c === "[" || c === "(" ? closing(s, k) : skipped(s, k);
    if (next < 0) return null;
    if (next > k) k = next - 1;
    else if (c === "," || k === s.length) {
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
  if (!entries) return null;
  for (const entry of entries) {
    if (!entry.startsWith("{") || closing(entry, 0) !== entry.length)
      return null;
    const own = new Set();
    for (const part of parts(entry.slice(1, -1)) ?? [""]) {
      const m = /^(?:"([\w-]+)"|'([\w-]+)'|([\w$]+))\s*(?::|$)/.exec(part);
      if (!m) return null;
      own.add(m[1] ?? m[2] ?? m[3]);
    }
    if (!own.has("id") || !own.has("label")) return null;
    for (const key of own) keys.add(key);
  }
  return entries.length ? keys : null;
}

/** The list a `const <name>` of this file is set to, or null: also when the statement goes on after it. */
function listNamed(/** @type {string} */ text, /** @type {string} */ name) {
  const m = new RegExp(
    `\\bconst\\s+${name.replaceAll("$", "\\$")}\\s*(?::[^=]+)?=\\s*(?=\\[)`,
  ).exec(text);
  if (!m) return null;
  const at = m.index + m[0].length;
  const end = closing(text, at);
  const ends =
    /^[ \t]*(?:;|\/\/|<\/script|$|\r?\n(?!\s*(?:[.?([`+\-*/%,&|=<>]|as\b|satisfies\b)))/;
  return end > 0 && ends.test(text.slice(end)) ? text.slice(at, end) : null;
}

/**
 * The attributes of the opening tag whose name ends at `i`, or null when its
 * end is not found.
 * @returns {{ start: number, end: number, name: string, value: string }[] | null}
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
      if (i < 0) return null;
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
    if (!m) return null;
    i += m[0].length;
    let value = "";
    if (s[i] === "=") {
      const from = ++i;
      if (s[i] === '"' || s[i] === "'") {
        const close = s.indexOf(/** @type {string} */ (s[i]), i + 1);
        i = close + 1;
      } else if (s[i] === "{") i = closing(s, i);
      else while (i < s.length && !/[\s>]/.test(s[i] ?? "")) i++;
      if (i < 1) return null;
      value = s.slice(from, i);
    }
    out.push({ start, end: i, name: m[0], value });
  }
  return null;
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
        m[1] || m[3] === "tabs-"
          ? `${m[0]} finds other parts now: the frame is [data-slot="tabs"], the tablist [data-slot="tabs-list"]`
          : m[3] === "tabs"
            ? '[data-slot="tabs"] is the frame of a Tabs strip now: use [data-slot="tabs-list"] where it means the tablist'
            : `[data-slot="${m[3]}"] is gone: the frame is [data-slot="tabs"], its look is in data-variant`,
      );
    for (const m of text.matchAll(OLD_STATE)) {
      const from = text.lastIndexOf("\n", m.index) + 1;
      const to = text.indexOf("\n", m.index);
      if (ABOUT_TABS.test(text.slice(from, to < 0 ? undefined : to)))
        flag(
          m.index,
          `a tab's data-state is ${m[2] === "on" ? "active" : "inactive"} now, not ${m[2]}`,
        );
    }

    const tags =
      path.endsWith(".svelte") && IMPORT.test(text)
        ? [...text.matchAll(/<Tabs(?=[\s/>])/g)]
        : [];
    for (const [i, tag] of tags.entries()) {
      const say = (/** @type {string} */ note) => flag(tag.index, note);
      const attrs = attributes(text, tag.index + tag[0].length);
      // A quote in a regular expression can still lead past the tag's end.
      const next = tags[i + 1]?.index ?? text.length;
      if (!attrs || attrs.some((a) => a.end > next)) {
        say("Tabs could not be read to the end of its tag: change it by hand");
        continue;
      }
      const find = (/** @type {string} */ name) =>
        attrs.find((a) => a.name === name);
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

      if (find("...")) {
        say(
          "Tabs spreads props: check them for old names, then change the tag",
        );
        continue;
      }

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
