/**
 * What custom properties do to each other: which ones a recipe sets and reads,
 * and which one, once set, leaves another without effect. The library says the
 * last in its own code: in `var(--a, var(--b))` nobody sees `--b` where `--a`
 * is set.
 */

const NAME = "--[\\w-]+";

/** Every property a text gives a value. @param {string} text */
export const setIn = (text) =>
  new Set(
    [...text.matchAll(new RegExp(`(?<![\\w-])(${NAME})\\s*:`, "g"))].map(
      ([, name = ""]) => name,
    ),
  );

/**
 * A text cut at the characters `at` finds, those in brackets and quotes aside.
 * @param {string} text
 * @param {RegExp} at
 */
function cut(text, at) {
  /** @type {string[]} */
  const out = [];
  let depth = 0;
  let quote = "";
  let part = "";
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === "\\") {
      part += c + text.charAt(++i);
      continue;
    }
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (!depth && at.test(c)) {
      out.push(part);
      part = "";
      continue;
    }
    part += c;
  }
  return [...out, part].map((s) => s.trim()).filter(Boolean);
}

/** The end of the bracket that opens a text, or -1. @param {string} text */
function closing(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i++)
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  return -1;
}

const SCOPE =
  /^(?:\[data-(?:theme|mode|aurora-[\w-]+)[^\]]*\]|\.(?:dark|light)(?![\w-])|:host(?![\w-]))/;

/**
 * Whether one element of a selector is the page's own: `:root`, or a scope
 * that restates a brand or a theme, under any condition.
 * @param {string} one
 * @param {boolean} above whether the rule around it is the page's own
 * @returns {boolean}
 */
function isPage(one, above) {
  if (/^(?:\*|(?=::))(?:::?[\w-]+)?$/.test(one)) return true;
  if (/^(?::root|html)(?![\w-])/.test(one)) return true;
  if (/^&/.test(one)) return above;
  const wrap = /^:(?:global|where|is)(?=\()/.exec(one)?.[0].length;
  let rest = one;
  if (wrap) {
    const end = wrap + closing(one.slice(wrap));
    if (!isTop(one.slice(wrap + 1, end), above)) return false;
    rest = one.slice(end + 1);
  } else if (!SCOPE.test(one)) return false;
  while (rest) {
    const scope = SCOPE.exec(rest)?.[0].length;
    const condition = /^::?[\w-]+(?=(\()?)/.exec(rest);
    if (scope) rest = rest.slice(scope);
    else if (condition) {
      rest = rest.slice(condition[0].length);
      if (condition[1]) rest = rest.slice(closing(rest) + 1);
    } else return false;
  }
  return true;
}
/** @param {string} selector @param {boolean} above @returns {boolean} */
const isTop = (selector, above) =>
  selector.trim() !== "" &&
  cut(selector, /,/).every((s) =>
    cut(s, /[\s>+~]/).every((one) => isPage(one, above)),
  );

/**
 * The declarations of a stylesheet, each with the rule it stands in and
 * whether that is for the whole page.
 * @param {string} css
 * @returns {{ text: string, rule: string, top: boolean }[]}
 */
function declarations(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, " ");
  /** @type {{ text: string, rule: string, top: boolean }[]} */
  const out = [];
  /** @typedef {{ rule: string, top: boolean, inside: boolean, skip?: boolean }} Block */
  /** @type {Block[]} */
  const blocks = [];
  let part = "";
  let quote = "";
  let depth = 0;
  const say = () => {
    const at = blocks.at(-1);
    if (at && !at.skip && part.trim())
      out.push({ text: part.trim(), rule: at.rule, top: at.top });
    part = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === "\\") {
      part += c + text.charAt(++i);
      continue;
    }
    // What a preprocessor fills in is part of the value or the name.
    if (!quote && c === "#" && text[i + 1] === "{") {
      const end = text.indexOf("}", i);
      if (end < 0) break;
      part += text.slice(i, end + 1);
      i = end;
      continue;
    }
    // A string ends with its line, closed or not.
    if (quote) quote = c === quote || c === "\n" ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === ";" && !depth) {
      say();
      continue;
    } else if (c === "{") {
      const rule = part.trim().replace(/\s+/g, " ");
      const {
        rule: around,
        top,
        inside,
        skip,
      } = blocks.at(-1) ?? { rule: "", top: true, inside: false };
      part = "";
      depth = 0;
      const named = `${around} ${rule}`.trim();
      // Steps of an animation and descriptions set nothing on the page.
      if (skip || /^@(?:[\w-]*keyframes|property|font-face)\b/.test(rule))
        blocks.push({ rule, top, inside, skip: true });
      else if (/^@theme\b/.test(rule))
        blocks.push({ rule, top: true, inside: true });
      else if (/^@(?:utility|mixin)\b/.test(rule))
        blocks.push({ rule: named, top: false, inside: true });
      else if (/^@/.test(rule))
        blocks.push({
          rule: /^@layer\b/.test(rule) ? around : named,
          top,
          inside,
        });
      else
        blocks.push({
          rule: named,
          top: isTop(rule, inside && top) && (top || !inside),
          inside: true,
        });
      continue;
    } else if (c === "}") {
      say();
      depth = 0;
      blocks.pop();
      continue;
    }
    part += c;
  }
  say();
  return out;
}

const topOf = (/** @type {string} */ css) =>
  declarations(css).filter((d) => d.top);

/** The properties a stylesheet sets for the whole page. @param {string} css */
export const setAtTheTop = (css) =>
  setIn(
    topOf(css)
      .map((d) => d.text)
      .join(";"),
  );

/**
 * A file of the app without what it sets for the whole page.
 * @param {string} text
 * @param {string} file
 */
export function belowTheTop(text, file) {
  const below = (/** @type {string} */ css) =>
    declarations(css)
      .filter((d) => !d.top)
      .map((d) => d.text)
      .join(";");
  if (/\.(?:css|scss|less|pcss)$/.test(file)) return below(text);
  if (!file.endsWith(".svelte")) return text;
  const from = text.lastIndexOf("<style");
  const css = text.indexOf(">", from) + 1;
  const to = text.indexOf("</style>", css);
  return from < 0 || !css || to < 0
    ? text
    : text.slice(0, css) + below(text.slice(css, to)) + text.slice(to);
}

/**
 * What the rules of a recipe read at the top of the page, each with the
 * declarations it goes into. A value set further in does not reach those any
 * more.
 * @param {string} css
 */
export function readAtTheTop(css) {
  /** @type {Map<string, { into: string, value: string, rule: string, modes: boolean }[]>} */
  const out = new Map();
  const all = topOf(css).flatMap(({ text, rule }) => {
    const [, into, value = ""] =
      new RegExp(`^(${NAME})\\s*:([\\s\\S]*)$`).exec(text) ?? [];
    return into
      ? [{ into, value: value.trim().replace(/\s+/g, " "), rule }]
      : [];
  });
  for (const { into, value, rule } of all) {
    // One name with another value in another mode.
    const modes = all.some((d) => d.into === into && d.value !== value);
    const read = value.matchAll(new RegExp(`var\\(\\s*(${NAME})`, "g"));
    for (const name of new Set([...read].map(([, n = ""]) => n)))
      out.set(name, [...(out.get(name) ?? []), { into, value, rule, modes }]);
  }
  return out;
}

/**
 * For each property the ones that stand before it: where one of those is set,
 * it has no effect.
 * @param {Iterable<string>} texts the library's code and styles
 */
export function before(texts) {
  /** @type {Map<string, Set<string>>} */
  const out = new Map();
  const open = new RegExp(`var\\(\\s*(${NAME})\\s*,`, "g");
  for (const text of texts)
    for (const m of text.matchAll(open)) {
      const from = m.index + m[0].length;
      let depth = 1;
      let to = from;
      for (; to < text.length && depth; to++)
        if (text[to] === "(") depth++;
        else if (text[to] === ")") depth--;
      for (const [, name = ""] of text
        .slice(from, to)
        .matchAll(new RegExp(`var\\(\\s*(${NAME})`, "g")))
        if (name !== m[1])
          out.set(name, (out.get(name) ?? new Set()).add(String(m[1])));
    }
  return out;
}

/**
 * The properties the library asks for and never gives the page a value: an
 * app's own value stands before whatever the library falls back to.
 * @param {string[]} texts the library's code and styles
 * @param {string[]} sheets its stylesheets, those of the tokens too
 */
export function unset(texts, sheets) {
  const set = new Set(sheets.flatMap((css) => [...setAtTheTop(css)]));
  const asked = texts.flatMap((text) =>
    [...text.matchAll(new RegExp(`var\\(\\s*(${NAME})\\s*,`, "g"))].map(
      ([, name = ""]) => name,
    ),
  );
  return new Set(asked.filter((name) => !set.has(name)));
}
