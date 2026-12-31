/**
 * What a custom property is on the document's root, without a browser: the
 * pure half of the command `aurora-context` (context.mjs reads the files).
 *
 * It runs the cascade for ONE element that has no ancestors: layers,
 * specificity, source order and `!important`, nested rules, `@property`
 * initial values, `@theme` (with `--x-*: initial`), and the media queries a
 * plain screen answers: colour scheme, width, pointer and hover, and no
 * print, no P3, no forced colours and no preference for contrast, motion or
 * transparency. Then it resolves `var()`, `light-dark()` and `color-mix()`.
 * What it cannot compute is null, never a guess: a property that is declared
 * under a condition this file does not judge (`@supports`, `@variant`, another
 * media feature) is null, and `why` names the condition. `@container` rules
 * never apply: the root has no container above it.
 */

/**
 * @typedef {{ attributes: Record<string, string>, classes: string[] }} Root
 * @typedef {{ dark: boolean, width: number, coarse: boolean }} Screen `width` in px, `coarse`: a finger, not a mouse
 * @typedef {{ prelude: string, body: Item[] | null } | { name: string, value: string }} Item
 * @typedef {{ name: string, value: string, important: boolean, layer: number[], theme: boolean, weight: Weight, order: number }} Declaration
 * @typedef {[number, number, number]} Weight specificity
 * @typedef {[number, number, number]} Triple
 * @typedef {{ index: number, children: Map<string, Layer> }} Layer
 * @typedef {{ srgb?: Triple, oklab?: Triple, hue?: number, alpha: number }} Colour channels 0 to 1; `hue` when it was written
 * @typedef {((name: string) => string | null) & { names: string[], partial: (name: string) => string | null, why: (name: string) => string | null }} Resolver
 *   `names`: every custom property the root declares. `partial`: the value
 *   with what cannot be computed left as it is written, to compare, not to show.
 *   `why`: the condition that is not judged and makes the value null, if one does.
 * @typedef {{ condition: string, value: string }} Unjudged
 */

const STRING = String.raw`"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'`;

/** @param {string} css */
export const stripComments = (css) =>
  css.replace(
    new RegExp(String.raw`(${STRING})|\/\*[\s\S]*?(?:\*\/|$)`, "g"),
    (_, /** @type {string | undefined} */ string) => string ?? " ",
  );

/**
 * The index after the string or the bracket that opens at `i`.
 * @param {string} text
 * @param {number} i
 */
function skip(text, i) {
  const open = text[i];
  if (open === '"' || open === "'") {
    for (let j = i + 1; j < text.length; j++) {
      if (text[j] === "\\") j++;
      else if (text[j] === open) return j + 1;
    }
    return text.length;
  }
  for (let j = i + 1; j < text.length; ) {
    const c = text[j] ?? "";
    if (c === ")" || c === "]" || c === "}") return j + 1;
    j = `"'([{`.includes(c) ? skip(text, j) : j + 1;
  }
  return text.length;
}

/**
 * Splits at a separator outside strings and brackets.
 * @param {string} text
 * @param {RegExp} at one character
 */
export function split(text, at) {
  /** @type {string[]} */
  const out = [];
  let from = 0;
  for (let i = 0; i < text.length; ) {
    const c = text[i] ?? "";
    if (at.test(c)) {
      out.push(text.slice(from, i).trim());
      from = ++i;
    } else i = `"'([{`.includes(c) ? skip(text, i) : i + 1;
  }
  out.push(text.slice(from).trim());
  return out;
}

/** The rules and custom properties of a style sheet. @param {string} css @returns {Item[]} */
function parse(css) {
  /** @type {Item[]} */
  const out = [];
  let from = 0;
  const statement = (/** @type {number} */ to) => {
    const text = css.slice(from, to).trim();
    const m = /^(--[^\s:]+|initial-value)\s*:([\s\S]*)$/.exec(text);
    if (m)
      out.push({
        name: String(m[1]),
        value: String(m[2]).trim().replace(/\s+/g, " "),
      });
    else if (text.startsWith("@")) out.push({ prelude: text, body: null });
  };
  for (let i = 0; i < css.length; ) {
    const c = css[i] ?? "";
    if (c === ";") {
      statement(i);
      from = ++i;
    } else if (c === "{") {
      const end = skip(css, i);
      const prelude = css.slice(from, i).trim();
      if (/^--[^\s:]+\s*:/.test(prelude)) i = end;
      else {
        out.push({ prelude, body: parse(css.slice(i + 1, end - 1)) });
        from = i = end;
      }
    } else i = `"'([`.includes(c) ? skip(css, i) : i + 1;
  }
  statement(css.length);
  return out;
}

/** @param {number[]} a @param {number[]} b */
function compare(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    // Nothing further down is the parent's own style, which beats its layers.
    const x = a[i] ?? Infinity;
    const y = b[i] ?? Infinity;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

const NAME = /(?:\\.|[\w-]|[\u0080-\uffff])+/y;

/**
 * Whether an attribute selector (without its brackets) holds.
 * @param {string} text
 * @param {Root} root
 */
function attribute(text, { attributes, classes }) {
  const m = new RegExp(
    String.raw`^\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(${STRING}|[^\s"']+)\s*([is])?)?\s*$`,
    "i",
  ).exec(text);
  if (!m) return false;
  const name = String(m[1]);
  const has =
    name === "class" && classes.length ? classes.join(" ") : attributes[name];
  if (has === undefined) return false;
  if (!m[2]) return true;
  const fold = (/** @type {string} */ s) =>
    m[4]?.toLowerCase() === "i" ? s.toLowerCase() : s;
  const is = fold(has);
  const want = fold(String(m[3]).replace(/^(["'])([\s\S]*)\1$/, "$2"));
  switch (m[2]) {
    case "=":
      return is === want;
    case "~=":
      return is.split(/\s+/).includes(want);
    case "|=":
      return is === want || is.startsWith(`${want}-`);
    case "^=":
      return want !== "" && is.startsWith(want);
    case "$=":
      return want !== "" && is.endsWith(want);
    default:
      return want !== "" && is.includes(want);
  }
}

/**
 * One complex selector against the root. A combinator needs an ancestor or a
 * sibling, and the root has none.
 * @param {string} selector
 * @param {Root} root
 * @returns {{ match: boolean, weight: Weight }}
 */
function test(selector, root) {
  let match = selector !== "";
  /** @type {Weight} */
  const weight = [0, 0, 0];
  const name = (/** @type {number} */ at) => {
    NAME.lastIndex = at;
    return NAME.exec(selector)?.[0] ?? "";
  };
  const plain = (/** @type {string} */ s) => s.replace(/\\(.)/g, "$1");
  for (let i = 0; i < selector.length; ) {
    const c = selector[i] ?? "";
    if (c === ".") {
      const n = name(i + 1);
      match &&= root.classes.includes(plain(n));
      weight[1]++;
      i += 1 + n.length;
    } else if (c === "#") {
      const n = name(i + 1);
      match &&= root.attributes.id === plain(n);
      weight[0]++;
      i += 1 + n.length;
    } else if (c === "[") {
      const end = skip(selector, i);
      match &&= attribute(selector.slice(i + 1, end - 1), root);
      weight[1]++;
      i = end;
    } else if (c === ":") {
      const element = selector[i + 1] === ":";
      const n = name(i + (element ? 2 : 1)).toLowerCase();
      i += (element ? 2 : 1) + n.length;
      let inner = "";
      if (selector[i] === "(") {
        const end = skip(selector, i);
        inner = selector.slice(i + 1, end - 1);
        i = end;
      }
      if (element) {
        match = false;
        weight[2]++;
      } else if (n === "is" || n === "where" || n === "not") {
        const list = split(inner, /,/).map((s) => test(s, root));
        const any = list.some((t) => t.match);
        match &&= n === "not" ? !any : any;
        if (n !== "where") {
          const top = list
            .map((t) => t.weight)
            .sort(compare)
            .at(-1);
          top?.forEach((v, at) => {
            weight[/** @type {0 | 1 | 2} */ (at)] += v;
          });
        }
      } else {
        // A state, a place in a tree or a child: not on a root at rest.
        match &&= n === "root" || n === "scope";
        weight[1]++;
      }
    } else if (c === "*") i++;
    else {
      const n = name(i);
      if (n) {
        match &&= n.toLowerCase() === "html";
        weight[2]++;
        i += n.length;
      } else {
        match = false;
        i++;
      }
    }
  }
  return { match, weight };
}

const LENGTH = String.raw`(\d+\.?\d*|\.\d+)(px|r?em)`;

/** A length of a media query in px. @param {string | undefined} n @param {string | undefined} unit */
const px = (n, unit) => Number(n) * (unit === "px" ? 1 : 16);

/** What a plain screen says to the preferences a person can set. */
const PLAIN = new Map([
  ["prefers-contrast", "no-preference"],
  ["prefers-reduced-motion", "no-preference"],
  ["prefers-reduced-transparency", "no-preference"],
  ["forced-colors", "none"],
]);

/**
 * One feature of a media query, null when a plain screen has no answer.
 * @param {string} text what stands in the brackets
 * @param {Screen} screen
 * @returns {boolean | null}
 */
function feature(text, { dark, width, coarse }) {
  const [name = "", value = ""] = text.split(/\s*:\s*/);
  // Without a value: whether the feature is there at all.
  const plainly = PLAIN.get(name);
  if (plainly !== undefined) return value === plainly;
  switch (name) {
    case "prefers-color-scheme":
      return !value || value === (dark ? "dark" : "light");
    case "pointer":
    case "any-pointer":
      return !value || value === (coarse ? "coarse" : "fine");
    case "hover":
    case "any-hover":
      return value ? value === (coarse ? "none" : "hover") : !coarse;
    case "color-gamut":
      return !value || value === "srgb";
  }
  const plain = /^(min-|max-|)width$/.exec(name);
  const length = new RegExp(`^${LENGTH}$`).exec(value);
  if (plain && length) {
    const at = px(length[1], length[2]);
    return plain[1] === "min-"
      ? width >= at
      : plain[1] === "max-"
        ? width <= at
        : width === at;
  }
  const range = new RegExp(
    `^(?:${LENGTH}\\s*([<>]=?|=)\\s*)?width(?:\\s*([<>]=?|=)\\s*${LENGTH})?$`,
  ).exec(text);
  if (!range || !(range[3] ?? range[4])) return null;
  /** @param {number} a @param {string} sign @param {number} b */
  const holds = (a, sign, b) =>
    sign === "=" || (sign.endsWith("=") && a === b)
      ? a === b
      : sign.startsWith("<")
        ? a < b
        : a > b;
  return (
    (!range[3] || holds(px(range[1], range[2]), range[3], width)) &&
    (!range[4] || holds(width, range[4], px(range[5], range[6])))
  );
}

/** @param {(boolean | null)[]} list null: not judged */
const all = (list) =>
  list.includes(false) ? false : list.includes(null) ? null : true;
/** @param {(boolean | null)[]} list */
const any = (list) =>
  list.includes(true) ? true : list.includes(null) ? null : false;

/**
 * Whether a media query holds, null when a part that decides it is unknown.
 * @param {string} query
 * @param {Screen} screen
 */
const applies = (query, screen) =>
  any(
    split(query.toLowerCase().replace(/\s+/g, " "), /,/).map((one) => {
      const not = /^not /.test(one);
      const rest = one.replace(/^(?:not|only) /, "");
      const either = rest.split(" or ");
      const both = rest.split(" and ");
      if (either.length > 1 && (both.length > 1 || not)) return null;
      const holds = (either.length > 1 ? any : all)(
        (either.length > 1 ? either : both).map((part) =>
          /^\([^()]*\)$/.test(part)
            ? feature(part.slice(1, -1).trim(), screen)
            : part === "all" || part === "screen"
              ? true
              : part === "print"
                ? false
                : null,
        ),
      );
      return holds === null ? null : holds !== not;
    }),
  );

/** @type {WeakMap<string[], Item[][]>} */
const parsed = new WeakMap();
/** The sheets, read once however many screens they are asked for. @param {string[]} css */
function sheets(css) {
  const known = parsed.get(css);
  if (known) return known;
  const items = css.map((sheet) => parse(stripComments(sheet)));
  parsed.set(css, items);
  return items;
}

/** The widths in px at which a media query of the sheets changes, ascending. @param {string[]} css */
export function breakpoints(css) {
  /** @type {Set<number>} */
  const out = new Set();
  /** @param {Item[]} items */
  const walk = (items) => {
    for (const item of items) {
      if (!("prelude" in item) || !item.body) continue;
      if (/^@media\b/i.test(item.prelude) && /width/i.test(item.prelude))
        for (const m of item.prelude
          .toLowerCase()
          .matchAll(new RegExp(LENGTH, "g")))
          out.add(px(m[1], m[2]));
      walk(item.body);
    }
  };
  sheets(css).forEach(walk);
  return [...out].sort((a, b) => a - b);
}

/** Another line break or space is no other text. @param {string} text */
const tidy = (text) => text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");

/**
 * Whether a selector asks for a brand that no root has. An alternative of
 * `:is()` and `:where()` that asks for none, or for a root's, is enough.
 * @param {string} selector
 * @param {Root[]} roots
 * @returns {boolean}
 */
function foreign(selector, roots) {
  for (let i = 0; i < selector.length; ) {
    const c = selector[i] ?? "";
    if (c === "[") {
      const end = skip(selector, i);
      const inner = selector.slice(i + 1, end - 1);
      if (
        /^\s*data-(?:aurora-brand|theme)\s*[~|^$*]?=/.test(inner) &&
        !roots.some((root) => attribute(inner, root))
      )
        return true;
      i = end;
    } else if (c === ":") {
      NAME.lastIndex = i + 1;
      const n = NAME.exec(selector)?.[0].toLowerCase() ?? "";
      i += 1 + n.length;
      if (selector[i] !== "(") continue;
      const end = skip(selector, i);
      if (
        (n === "is" || n === "where") &&
        split(selector.slice(i + 1, end - 1), /,/).every((s) =>
          foreign(s, roots),
        )
      )
        return true;
      i = end;
    } else i = `"'(`.includes(c) ? skip(selector, i) : i + 1;
  }
  return false;
}

/**
 * What the sheets set on a part of the page and not on its root: a dialog, a
 * denser scope, a utility. Per name each value as written, with its media and
 * container conditions, and the selector it stands under, which tells two
 * parts with one value apart. A rule for a brand the roots do not have does
 * not count.
 * @param {string[]} css
 * @param {Root[]} roots
 * @returns {Map<string, { value: string, selector: string }[]>}
 */
export function inParts(css, roots) {
  /** @type {Map<string, { value: string, selector: string }[]>} */
  const out = new Map();
  const branded = roots.some(
    ({ attributes: a }) => a["data-aurora-brand"] ?? a["data-theme"],
  );
  // A brand is written on either attribute, and both are its root.
  const carriers = roots.flatMap(({ attributes, classes }) => {
    const id = attributes["data-aurora-brand"] ?? attributes["data-theme"];
    const both = id !== undefined && {
      "data-aurora-brand": id,
      "data-theme": id,
      ...attributes,
    };
    return [
      { attributes, classes },
      ...(both ? [{ attributes: both, classes }] : []),
    ];
  });
  /**
   * @param {Item[]} items
   * @param {string | null} selector
   * @param {string | null} part the selectors that leave every root out
   * @param {string[]} conditions
   */
  const walk = (items, selector, part, conditions) => {
    for (const item of items) {
      if ("name" in item) {
        if (part === null || !/^--[^*]+$/.test(item.name)) continue;
        out.set(item.name, [
          ...(out.get(item.name) ?? []),
          {
            value: tidy([...conditions, item.value].join(" ")),
            selector: tidy(part),
          },
        ]);
        continue;
      }
      const { prelude, body } = item;
      if (!body) continue;
      const at = /^@([\w-]+)/.exec(prelude)?.[1];
      if (at === "utility" || at === "scope")
        walk(body, prelude, prelude, conditions);
      else if (at === "media" || at === "container" || at === "supports")
        walk(body, selector, part, [...conditions, prelude]);
      else if (at) {
        if (!DEFINES.test(at) && at !== "theme" && at !== "property")
          walk(body, selector, part, conditions);
      } else {
        const own = nested(selector, prelude);
        const list = split(own, /,/).filter(
          (s) => !branded || !foreign(s, carriers),
        );
        const parts = list.filter(
          (s) => !carriers.some((root) => test(s, root).match),
        );
        if (list.length)
          walk(body, own, parts.length ? parts.join(", ") : null, conditions);
      }
    }
  };
  for (const items of sheets(css)) walk(items, null, null, []);
  return out;
}

/**
 * The selector of a rule inside another. `&` is the parent; without one a
 * nested rule is about descendants.
 * @param {string | null} parent
 * @param {string} prelude
 */
const nested = (parent, prelude) =>
  parent === null
    ? prelude
    : split(prelude, /,/)
        .map((s) =>
          s.includes("&")
            ? s.replaceAll("&", () => `:is(${parent})`)
            : `:is(${parent}) ${s}`,
        )
        .join(", ");

/** At-rules that define something and set nothing on the root at rest. */
const DEFINES =
  /^(?:(?:-\w+-)?keyframes|utility|custom-variant|font-face|font-feature-values|font-palette-values|page|counter-style|view-transition|position-try|function|starting-style|container)$/;

/** The namespaces `--x-*: initial` leaves alone, as Tailwind 4 does. */
const KEPT = new Map([
  ["--font", ["--font-weight", "--font-size"]],
  ["--inset", ["--inset-shadow", "--inset-ring"]],
  [
    "--text",
    [
      "--text-color",
      "--text-decoration-color",
      "--text-decoration-thickness",
      "--text-indent",
      "--text-shadow",
      "--text-underline-offset",
    ],
  ],
  ["--grid-column", ["--grid-column-start", "--grid-column-end"]],
  ["--grid-row", ["--grid-row-start", "--grid-row-end"]],
]);

/**
 * What the root declares, the strongest last; what it declares under a
 * condition that is not judged; and the registered initial values.
 * @param {string[]} css
 * @param {Root} root
 * @param {Screen} screen
 */
function cascade(css, root, screen) {
  /** @type {Declaration[]} */
  const found = [];
  /** @type {Map<string, Unjudged[]>} */
  const unjudged = new Map();
  /** @type {Map<string, string>} */
  const registered = new Map();
  /** @param {string} name @param {string} condition @param {string} value */
  const doubt = (name, condition, value) =>
    unjudged.set(name, [...(unjudged.get(name) ?? []), { condition, value }]);
  let order = 0;
  /** `--color-*: initial` takes the theme's colours declared so far. @param {string} name */
  const clear = (name) => {
    const space = name === "--*" ? "--" : name.slice(0, -2);
    for (let i = found.length - 1; i >= 0; i--) {
      const d = /** @type {Declaration} */ (found[i]);
      if (
        d.theme &&
        d.name.startsWith(space) &&
        !KEPT.get(space)?.some((kept) => d.name.startsWith(kept))
      )
        found.splice(i, 1);
    }
  };
  /** @type {number[] | undefined} */
  let themeLayer;
  let anonymous = 0;
  /** @type {Layer} */
  const top = { index: 0, children: new Map() };
  /** @param {string[]} path @param {string} name */
  const enter = (path, name) => {
    const full = [...path, ...name.split(".")];
    /** @type {number[]} */
    const order = [];
    let at = top;
    for (const n of full) {
      const next = at.children.get(n) ?? {
        index: at.children.size,
        children: new Map(),
      };
      at.children.set(n, next);
      order.push(next.index);
      at = next;
    }
    return { path: full, order };
  };
  /**
   * @param {Item[]} items
   * @param {{ path: string[], order: number[] }} layer
   * @param {string | null} selector
   * @param {{ match: boolean, weight: Weight }[]} hits
   * @param {boolean} theme
   * @param {string | null} unless the condition that is not judged, if any
   */
  const walk = (items, layer, selector, hits, theme, unless) => {
    for (const item of items) {
      if ("name" in item) {
        if (!item.name.startsWith("--")) continue;
        const best = hits
          .filter((h) => h.match)
          .map((h) => h.weight)
          .sort(compare)
          .at(-1);
        if (!best) continue;
        if (item.name.includes("*")) {
          if (theme && item.name.endsWith("-*") && item.value === "initial")
            clear(item.name);
          else if (theme)
            throw new Error(
              `@theme ${item.name}: ${item.value} is not understood`,
            );
          continue;
        }
        if (unless !== null) {
          doubt(item.name, unless, item.value);
          continue;
        }
        const important = /\s*!\s*important$/i;
        found.push({
          name: item.name,
          value: item.value.replace(important, ""),
          important: important.test(item.value),
          layer: layer.order,
          theme,
          weight: best,
          order: order++,
        });
        continue;
      }
      const { prelude, body } = item;
      const at = /^@([\w-]+)\s*([\s\S]*)$/.exec(prelude);
      if (!at) {
        if (!body) continue;
        const own = nested(selector, prelude);
        const list = split(own, /,/).map((s) => test(s, root));
        walk(body, layer, own, list, false, unless);
        continue;
      }
      const rest = String(at[2]).trim();
      switch (at[1]) {
        case "layer":
          if (!body) for (const n of split(rest, /,/)) enter(layer.path, n);
          else
            walk(
              body,
              enter(layer.path, rest || `(${anonymous++})`),
              selector,
              hits,
              theme,
              unless,
            );
          break;
        case "media": {
          const holds = applies(rest, screen);
          if (body && holds !== false)
            walk(
              body,
              layer,
              selector,
              hits,
              theme,
              holds ? unless : (unless ?? prelude),
            );
          break;
        }
        case "property": {
          const initial = body?.find(
            (i) => "name" in i && i.name === "initial-value",
          );
          if (!initial || !("value" in initial)) break;
          if (unless === null) registered.set(rest, initial.value);
          else doubt(rest, unless, initial.value);
          break;
        }
        case "theme": {
          // Tailwind writes every theme variable where the first `@theme`
          // stands; a `default` one yields to any other.
          themeLayer ??= layer.order;
          const words = rest.split(/\s+/);
          if (body && !words.includes("reference"))
            walk(
              body,
              layer,
              ":root",
              [
                {
                  match: true,
                  weight: words.includes("default") ? [-1, 0, 0] : [0, 1, 0],
                },
              ],
              true,
              unless,
            );
          break;
        }
        default:
          if (body && !DEFINES.test(String(at[1])))
            walk(body, layer, selector, hits, theme, unless ?? prelude);
      }
    }
  };
  for (const items of sheets(css))
    walk(items, { path: [], order: [] }, null, [], false, null);
  const layerOf = (/** @type {Declaration} */ d) =>
    d.theme ? (themeLayer ?? []) : d.layer;
  found.sort(
    (a, b) =>
      Number(a.important) - Number(b.important) ||
      compare(layerOf(a), layerOf(b)) * (a.important ? -1 : 1) ||
      compare(a.weight, b.weight) ||
      a.order - b.order,
  );
  return { found, unjudged, registered };
}

/** @param {number} n @param {number} digits */
const round = (n, digits) => String(Number(n.toFixed(digits)) + 0);

const linear = (/** @type {number} */ c) =>
  Math.abs(c) <= 0.04045
    ? c / 12.92
    : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4;
const gamma = (/** @type {number} */ c) =>
  Math.abs(c) <= 0.0031308
    ? c * 12.92
    : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055);

/** @param {Triple} rgb @returns {Triple} */
function toOklab(rgb) {
  const [r, g, b] = /** @type {Triple} */ (rgb.map(linear));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** @param {Triple} lab @returns {Triple} */
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const srgbOf = (/** @type {Colour} */ c) =>
  c.srgb ?? fromOklab(/** @type {Triple} */ (c.oklab));
const oklabOf = (/** @type {Colour} */ c) =>
  c.oklab ?? toOklab(/** @type {Triple} */ (c.srgb));

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

/** A number or a percentage of `whole`, else NaN. @param {string} text @param {number} whole */
const amount = (text, whole) =>
  text.endsWith("%")
    ? NUMBER.test(text.slice(0, -1))
      ? (Number(text.slice(0, -1)) / 100) * whole
      : NaN
    : NUMBER.test(text)
      ? Number(text)
      : NaN;

/** A hex, rgb, oklab or oklch colour, or `transparent`. @param {string} text @returns {Colour | null} */
function colour(text) {
  if (/^transparent$/i.test(text)) return { srgb: [0, 0, 0], alpha: 0 };
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(text)?.[1];
  if (hex) {
    const long = hex.length < 5 ? hex.replace(/./g, "$&$&") : hex;
    const [r, g, b, a = 1] = (long.match(/../g) ?? []).map(
      (x) => parseInt(x, 16) / 255,
    );
    return { srgb: /** @type {Triple} */ ([r, g, b]), alpha: a };
  }
  const m = /^(rgba?|oklab|oklch)\(([^()]*)\)$/i.exec(text);
  if (!m) return null;
  const kind = String(m[1]).toLowerCase().replace("rgba", "rgb");
  const [body = "", slash, ...more] = String(m[2]).split("/");
  const parts = body.trim().split(/\s*,\s*|\s+/);
  const alphaText = slash?.trim() ?? (parts.length === 4 ? parts.pop() : "1");
  if (more.length || parts.length !== 3) return null;
  const alpha = Math.min(1, Math.max(0, amount(alphaText ?? "", 1)));
  const [x = "", y = "", z = ""] = parts;
  /** @type {Colour} */
  let out;
  if (kind === "rgb") {
    const channel = (/** @type {string} */ c) =>
      Math.min(1, Math.max(0, amount(c, 255) / 255));
    out = { srgb: [channel(x), channel(y), channel(z)], alpha };
  } else if (kind === "oklab")
    out = { oklab: [amount(x, 1), amount(y, 0.4), amount(z, 0.4)], alpha };
  else {
    const chroma = amount(y, 0.4);
    const hue = z.endsWith("%") ? NaN : amount(z.replace(/deg$/i, ""), 1);
    const angle = (hue * Math.PI) / 180;
    out = {
      oklab: [amount(x, 1), chroma * Math.cos(angle), chroma * Math.sin(angle)],
      hue,
      alpha,
    };
  }
  return [...(out.srgb ?? out.oklab ?? []), alpha].some(Number.isNaN)
    ? null
    : out;
}

/** @param {string} body @param {string} fn @param {number} alpha */
const written = (fn, body, alpha) =>
  `${fn}(${body}${alpha < 1 ? ` / ${round(alpha, 4)}` : ""})`;

/** @param {Triple} rgb @param {number} digits */
const channels = (rgb, digits) =>
  rgb.map((c) => round(c * 255, digits)).join(" ");

/**
 * A colour as sRGB, clipped the way a screen paints it: a hex, or `rgb()`
 * when it is translucent. Null when the text is no colour this file reads.
 * @param {string} text
 */
export function toSrgb(text) {
  const c = colour(text.trim());
  if (!c) return null;
  const rgb = /** @type {Triple} */ (
    srgbOf(c).map((v) => Math.min(1, Math.max(0, v)))
  );
  return c.alpha < 1
    ? written("rgb", channels(rgb, 0), c.alpha)
    : `#${rgb
        .map((v) =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
}

/** `calc(30% * 0.5)`: a share of a percentage, as a role takes half of a knob. */
const SHARE_OF = /^calc\(\s*([\d.]+%)\s*\*\s*([\d.]+)\s*\)$/i;

/** @param {string} text */
function shareOf(text) {
  const [, whole, part] = SHARE_OF.exec(text) ?? [];
  return whole ? amount(whole, 1) * Number(part) : amount(text, 1);
}

/** The colour of a `color-mix()`, by what stands in its brackets; null when it cannot be computed. @param {string} inner */
function mix(inner) {
  const [space, ...sides] = split(inner, /,/);
  const how = /^in\s+(srgb|oklab|oklch)$/i
    .exec(space ?? "")?.[1]
    ?.toLowerCase();
  if (!how || sides.length !== 2) return null;
  const [a, b] = sides.map((side) => {
    const words = split(side, /\s/).filter(Boolean);
    const share = words.find((w) => w.endsWith("%") || SHARE_OF.test(w));
    const text = words.filter((w) => w !== share).join(" ");
    return {
      text,
      colour: colour(text),
      share: share === undefined ? undefined : shareOf(share),
    };
  });
  if (!a?.colour || !b?.colour) return null;
  let p = a.share ?? (b.share === undefined ? 0.5 : 1 - b.share);
  let q = b.share ?? 1 - p;
  const sum = p + q;
  if (!(p >= 0 && q >= 0 && p <= 1 && q <= 1 && sum > 0)) return null;
  const thin = Math.min(1, sum);
  p /= sum;
  q /= sum;
  const clear = (/** @type {string} */ t) => /^transparent$/i.test(t);
  if (clear(a.text) && clear(b.text)) return "transparent";
  if (clear(a.text) || clear(b.text)) {
    // Mixed premultiplied, transparent only thins the other colour.
    const [solid, share] = clear(a.text) ? [b, q] : [a, p];
    const c = /** @type {Colour} */ (solid.colour);
    if (share * thin === 1) return solid.text;
    const alpha = c.alpha * share * thin;
    const m = /^(ok\w+)\(([^/)]*)/i.exec(solid.text);
    return m
      ? written(String(m[1]), String(m[2]).trim(), alpha)
      : written("rgb", channels(srgbOf(c), 3), alpha);
  }
  const [x, y] = [a.colour, b.colour];
  const alpha = x.alpha * p + y.alpha * q;
  if (alpha === 0) return "transparent";
  const blend = (/** @type {number} */ u, /** @type {number} */ v) =>
    (u * x.alpha * p + v * y.alpha * q) / alpha;
  const each = (/** @type {Triple} */ u, /** @type {Triple} */ v) =>
    /** @type {Triple} */ (u.map((n, i) => blend(n, v[i] ?? 0)));
  if (how === "srgb")
    return written(
      "rgb",
      channels(each(srgbOf(x), srgbOf(y)), 3),
      alpha * thin,
    );
  const digits = (/** @type {number[]} */ t) =>
    t.map((n) => round(n, 5)).join(" ");
  if (how === "oklab")
    return written("oklab", digits(each(oklabOf(x), oklabOf(y))), alpha * thin);
  const polar = (/** @type {Colour} */ c) => {
    const [L, A, B] = oklabOf(c);
    const chroma = Math.hypot(A, B);
    // A grey that was converted has no hue and takes the other side's.
    const hue =
      c.hue ?? (chroma < 1e-5 ? undefined : (Math.atan2(B, A) * 180) / Math.PI);
    return { L, chroma, hue };
  };
  const [u, v] = [polar(x), polar(y)];
  const from = u.hue ?? v.hue ?? 0;
  const turn = ((((v.hue ?? from) - from) % 360) + 540) % 360;
  const hue = (((from + (turn - 180) * q) % 360) + 360) % 360;
  return written(
    "oklch",
    digits([blend(u.L, v.L), blend(u.chroma, v.chroma), hue]),
    alpha * thin,
  );
}

/** A reference to nothing: the property counts as not set. */
class Invalid extends Error {}
/** A value only a browser can compute. */
class Unknown extends Error {
  /** @param {string} message @param {string} [condition] */
  constructor(message, condition) {
    super(message);
    this.condition = condition;
  }
}

/**
 * @param {{ css: string[], root: Root, dark: boolean, width?: number, coarse?: boolean }} of
 *   `css` in the order it loads, imports already in place. The root carries
 *   what puts it in Dark (a class, an attribute); `dark` is the scheme
 *   `light-dark()` and the media query see. The screen is a phone's width
 *   under a mouse unless `width` and `coarse` say otherwise.
 * @returns {Resolver}
 */
export function resolver({ css, root, dark, width = 390, coarse = false }) {
  const { found, unjudged, registered } = cascade(css, root, {
    dark,
    width,
    coarse,
  });
  const declared = new Map(found.map((d) => [d.name, d.value]));

  /** @param {boolean} lenient */
  const make = (lenient) => {
    /** @type {Map<string, string | Invalid | Unknown>} */
    const done = new Map();
    /** @type {Set<string>} */
    const open = new Set();
    /** @param {string} name @returns {string} */
    const property = (name) => {
      const known = done.get(name);
      if (typeof known === "string") return known;
      if (known) throw known;
      const doubts = unjudged.get(name);
      if (doubts) {
        if (!lenient) throw new Unknown(name, doubts[0]?.condition);
        if (open.has(name)) throw new Invalid(name);
        open.add(name);
        // Expanded, so that what a part refers to shows in a comparison.
        const part = (/** @type {string} */ value) => {
          try {
            return expand(value);
          } catch (e) {
            if (e instanceof Invalid || e instanceof Unknown) return value;
            throw e;
          }
        };
        try {
          const usual = declared.get(name);
          return [
            usual === undefined ? "" : part(usual),
            ...doubts.map((d) => `${d.condition} ${part(d.value)}`),
          ].join(" | ");
        } finally {
          open.delete(name);
        }
      }
      // A registered property is never unset: it has its initial value.
      const initial = registered.get(name);
      let value = declared.get(name);
      if (value === undefined || /^(initial|inherit|unset)$/i.test(value))
        value = initial;
      if (value === undefined) throw new Invalid(name);
      if (/^revert(-layer)?$/i.test(value)) throw new Unknown(name);
      if (open.has(name)) {
        if (initial !== undefined) return initial;
        throw new Invalid(name);
      }
      open.add(name);
      try {
        const out = expand(value);
        done.set(name, out);
        return out;
      } catch (e) {
        if (e instanceof Invalid && initial !== undefined) {
          done.set(name, initial);
          return initial;
        }
        if (e instanceof Invalid || e instanceof Unknown) done.set(name, e);
        throw e;
      } finally {
        open.delete(name);
      }
    };
    /** @param {string} text @returns {string} */
    const expand = (text) => {
      let out = "";
      for (let i = 0; i < text.length; ) {
        const c = text[i] ?? "";
        if (c === '"' || c === "'") {
          const end = skip(text, i);
          out += text.slice(i, end);
          i = end;
          continue;
        }
        NAME.lastIndex = i;
        const word = NAME.exec(text)?.[0];
        if (!word) {
          out += c;
          i++;
          continue;
        }
        i += word.length;
        if (text[i] !== "(") {
          out += word;
          continue;
        }
        const end = skip(text, i);
        const inner = text.slice(i + 1, end - 1);
        i = end;
        switch (word.toLowerCase()) {
          case "url":
            out += `${word}(${inner})`;
            break;
          case "var": {
            const comma = inner.indexOf(",");
            const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
            try {
              out += property(name);
            } catch (e) {
              if (!(e instanceof Invalid) || comma < 0) throw e;
              out += expand(inner.slice(comma + 1).trim());
            }
            break;
          }
          case "light-dark": {
            const side = split(inner, /,/)[dark ? 1 : 0];
            if (side === undefined) throw new Invalid(text);
            out += expand(side);
            break;
          }
          case "color-mix": {
            const full = expand(inner);
            const mixed = mix(full);
            if (mixed === null && !lenient) throw new Unknown(text);
            out += mixed ?? `color-mix(${full})`;
            break;
          }
          default:
            out += `${word}(${expand(inner)})`;
        }
      }
      return out.trim();
    };
    /** @param {string} name @returns {{ value: string | null, condition?: string }} */
    return (name) => {
      try {
        return { value: property(name) };
      } catch (e) {
        if (e instanceof Unknown)
          return { value: null, condition: e.condition };
        if (e instanceof Invalid) return { value: null };
        throw e;
      }
    };
  };

  const strict = make(false);
  const lenient = make(true);
  const names = new Set(
    [declared, unjudged, registered].flatMap((m) => [...m.keys()]),
  );
  return Object.assign((/** @type {string} */ name) => strict(name).value, {
    names: [...names].sort(),
    partial: (/** @type {string} */ name) => lenient(name).value,
    why: (/** @type {string} */ name) => strict(name).condition ?? null,
  });
}
