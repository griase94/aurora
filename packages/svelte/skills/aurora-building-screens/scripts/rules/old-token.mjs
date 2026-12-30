/** Where a property is read: var(--x), Tailwind's text-(--x) and text-(color:--x), a script. */
const READS =
  /(?:\bvar\(\s*|-\((?:[a-z-]+:)?|\bgetPropertyValue\(\s*["'`])(--[\w-]+)/g;

/**
 * Whether the text sets the property itself, so that the name is the app's
 * own there: a declaration, an object key, style:--x, a component's --x prop,
 * setProperty or @property.
 */
const sets = (/** @type {string} */ text, /** @type {string} */ name) =>
  new RegExp(
    [
      `(?<![\\w-])${name}["'\`]?\\s*(?::|=(?!=))`,
      `\\bstyle:${name}(?![\\w-])`,
      `\\bsetProperty\\(\\s*["'\`]${name}["'\`]`,
      `@property\\s+${name}(?![\\w-])`,
    ].join("|"),
  ).test(text);

const names = { "--ring": "--au-ring", "--gone": null };

/**
 * One finding for a file: an app that moved over has old names by the hundred.
 * @type {import("../screen-rules.mjs").ScreenRule}
 */
export default {
  id: "old-token",
  level: "review",
  files: "any",
  finds:
    "a token name from before the `--au-` names, which a later release removes; one finding per file, with every name, its successor and the lines",
  todo: "write the new name; keep the old one only where the app sets that property itself",
  from: "`deprecated.json` of the installed tokens package",
  examples: {
    bad: [
      { oldNames: names, text: '<p class="text-(--ring)">x</p>' },
      {
        oldNames: names,
        path: "a.css",
        text: ".a { color: var(--gone); }",
      },
    ],
    good: [
      { oldNames: names, text: '<p class="text-(--au-ring)">x</p>' },
      {
        oldNames: names,
        path: "a.css",
        text: ".a { --ring: red; color: var(--ring); }",
      },
    ],
  },
  check({ code, oldNames }, { waived, lineOf }) {
    if (!oldNames) return [];
    /** @type {Map<string, number[]>} each name with the places that read it */
    const old = new Map();
    for (const m of code.matchAll(READS)) {
      const name = m[1] ?? "";
      if (!Object.hasOwn(oldNames, name) || sets(code, name)) continue;
      const index = m.index + m[0].length - name.length;
      if (!waived(index)) old.set(name, [...(old.get(name) ?? []), index]);
    }
    if (!old.size) return [];
    const parts = [...old].map(([name, at]) => {
      const lines = [...new Set(at.map(lineOf))];
      const next = oldNames[name];
      return `${name} ${next ? `is ${next} now` : "has no successor"} (line ${lines.slice(0, 5).join(", ")}${lines.length > 5 ? " and more" : ""})`;
    });
    return [
      {
        index: Math.min(...[...old.values()].flat()),
        message: `old token names a later release removes (leave one the app sets itself): ${parts.join("; ")}`,
      },
    ];
  },
};
