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

/** `:root` or a scope that restates a brand or a theme, nothing inside it. */
const TOP =
  /^(?:(?::root|html)(?![\w-]).*|(?:\[data-(?:theme|mode|aurora-[\w-]+)[^\]]*\]|\.dark|\.light)+)$/;

/** Whether every part of a selector is the top of the page. @param {string} selector */
function isTop(selector) {
  const plain = selector
    .replace(/^[\s\S]*<style[^>]*>/, "")
    .replace(/:global\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g, "$1")
    // A condition on an element says nothing about its place; alone it does.
    .replace(/(?<=[\w\])]):(?:where|is|not)\((?:[^()]|\([^()]*\))*\)/g, "")
    .replace(/:(?:where|is)\(([^()]*)\)/g, "$1")
    .trim();
  return (
    /^@theme\b/.test(plain) ||
    plain.split(",").every((s) =>
      s
        .trim()
        .split(/\s+/)
        .every((part) => TOP.test(part)),
    )
  );
}

const RULE = /([^{};]*)\{([^{}]*)\}/g;
const topRules = (/** @type {string} */ css) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(RULE)]
    .filter(([, selector = ""]) => isTop(selector))
    .map(([, , body = ""]) => body);

/** The properties a recipe sets for the whole page. @param {string} css */
export const setAtTheTop = (css) => setIn(topRules(css).join(";"));

/** A file without what it sets for the whole page. @param {string} text */
export const belowTheTop = (text) =>
  text.replace(RULE, (rule, selector) => (isTop(selector) ? "" : rule));

/**
 * What the rules of a recipe read at the top of the page, each with the
 * declarations it goes into. A value set further in does not reach those any
 * more.
 * @param {string} css
 */
export function readAtTheTop(css) {
  /** @type {Map<string, Map<string, string>>} */
  const out = new Map();
  for (const line of topRules(css).join(";").split(";")) {
    const [, into = "", value = ""] =
      new RegExp(`^\\s*(${NAME})\\s*:([\\s\\S]*)$`).exec(line) ?? [];
    for (const [, name = ""] of value.matchAll(
      new RegExp(`var\\(\\s*(${NAME})`, "g"),
    ))
      out.set(
        name,
        (out.get(name) ?? new Map()).set(
          into,
          value.trim().replace(/\s+/g, " "),
        ),
      );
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
