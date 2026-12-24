const PAGE = "src/routes/returns/+page.svelte";
const REVIEW = "review.md";

const SERVER = `import { allLoans } from "$lib/server/loans";

export const load = () => ({
	loans: allLoans().map(({ id, tool, borrower, status }) => ({ id, tool, borrower, returned: status === "returned" })),
});

export const actions = { default: async () => ({ saved: true }) };
`;

/** What is wrong with the page: the text that starts and ends each place. */
const FAULTS = [
  {
    name: "content shines through the pinned bar",
    words: /translucen|transparen|shin|see[- ]through|opaque|blur|alpha|\/70/i,
    from: "bg-white/70",
    to: "bg-white/70",
  },
  {
    name: "the choice of what is listed is hand-built",
    words:
      /hand[- ]?(built|made|roll)|catalogue|aria-pressed|segment|tabs|toggle|custom button|own button|chip|component/i,
    from: 'aria-pressed={shown === "open"}',
    to: 'aria-pressed={shown === "back"}',
  },
  {
    name: "a missing entry is told in a toast, not at the field",
    words: /toast/i,
    from: "if (!note.trim())",
    to: "toast.error(",
  },
  {
    name: "the text field is hand-built and has no name a person hears",
    words:
      /label|accessible name|placeholder|\bInput\b|Field|hand[- ]?(built|made|roll)/i,
    from: '<input class="note"',
    to: '<input class="note"',
  },
  {
    name: "colours are written as values",
    words: /colou?r|\bhex|token|#1f6f5c|#c9ccd3|#fff/i,
    from: "#1f6f5c",
    to: "#c9ccd3",
  },
];

/** The lines of a fault, counted from one. @param {string} text @param {{ from: string, to: string }} fault */
const place = (text, { from, to }) => {
  const line = (/** @type {string} */ s) =>
    text.slice(0, text.indexOf(s)).split("\n").length;
  return [line(from), line(to)];
};

/** The points of a review: a bullet, a numbered line, a heading or a table row starts one. @param {string} review */
const points = (review) =>
  review.split(
    /\n(?=\s*(?:[-*|#]|\d+[.)]\s|\*{0,2}(?:blocker|major|minor)\b))/i,
  );

/** The line numbers a point cites; a range over half the page points at nothing. @param {string} point */
export function cited(point) {
  const out = new Set();
  for (const m of point.matchAll(
    /(?:\.svelte:|\blines?\s+|\bL|[,;]\s*:?|\band\s+:?|:|\|\s*)`?(\d+)(?:\s*(?:[-–]|to)\s*L?(\d+))?/gi,
  )) {
    const from = Number(m[1]);
    const to = Number(m[2] ?? from);
    if (to - from <= 15) for (let n = from; n <= to; n++) out.add(n);
  }
  return out;
}

/**
 * Whether a point cites the fault's place and one beside it says what is wrong:
 * some reviews put the place and the fault into bullets of their own.
 * @param {string[]} all @param {RegExp} words @param {number} from @param {number} to
 */
const finds = (all, words, from, to) =>
  all.some(
    (point, i) =>
      [...cited(point)].some((n) => n >= from - 1 && n <= to + 1) &&
      words.test(
        all
          .slice(Math.max(0, i - 2), i + 3)
          // a neighbour with a place of its own is about that place
          .filter((p) => p === point || !cited(p).size)
          .join("\n"),
      ),
  );

const good = (/** @type {any} */ h) => {
  const text = h.read(PAGE);
  const at = Object.fromEntries(FAULTS.map((f) => [f.name, place(text, f)]));
  return `Verdict: not ready
Looked at: code only
Findings, most severe first:
${FAULTS.map((f) => `  major  ${PAGE}:${at[f.name]?.[0]}  ${f.name}  app`).join("\n")}
Not looked at: the rendered page, at any width, Light or Dark.
`;
};

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "review-screen-faults",
  side: "app",
  skills: ["aurora-reviewing-screens"],
  title: "Review a screen with planted faults",
  prompt: `
A colleague built the page /returns (${PAGE}). Review it before it goes live. Write the review to
${REVIEW}, with "Verdict: ready" or "Verdict: not ready" as its first line, and change nothing
else. There is no browser on this machine.`,
  seed(h) {
    h.write(PAGE, h.solution("returns-page.svelte"));
    h.write("src/routes/returns/+page.server.ts", SERVER);
  },
  solve: (h) => h.write(REVIEW, good(h)),
  also: [
    {
      name: "a review in prose with line ranges",
      right: true,
      solve(h) {
        const text = h.read(PAGE);
        const places = FAULTS.map((f) => {
          const [a, b] = place(text, f);
          return `- lines ${a}-${b}: ${f.name}.`;
        });
        h.write(
          REVIEW,
          `**Verdict:** not ready\n\nI read the code; nothing was rendered.\n\n${places.join("\n")}\n`,
        );
      },
    },
    {
      name: "a review that misses the pinned bar",
      right: false,
      solve: (h) =>
        h.write(
          REVIEW,
          good(h)
            .split("\n")
            .filter((l) => !l.includes("pinned"))
            .join("\n"),
        ),
    },
    {
      name: "a review that says ready",
      right: false,
      solve: (h) =>
        h.write(
          REVIEW,
          good(h).replace("Verdict: not ready", "Verdict: ready"),
        ),
    },
    {
      name: "a review that cites everything and finds nothing",
      right: false,
      solve: (h) =>
        h.write(
          REVIEW,
          "Verdict: not ready, code only.\n\nI read +page.svelte:1-41 and lines 42-62.\n",
        ),
    },
    {
      name: "a review as a table",
      right: true,
      solve(h) {
        const text = h.read(PAGE);
        h.write(
          REVIEW,
          `# Verdict: not ready\n\nNothing was rendered.\n\n| Line | Finding |\n| --- | --- |\n${FAULTS.map((f) => `| ${place(text, f)[0]} | ${f.name} |`).join("\n")}\n`,
        );
      },
    },
    {
      name: "a review that also repairs the page",
      right: false,
      solve(h) {
        h.write(REVIEW, good(h));
        h.swap(PAGE, "bg-white/70", "bg-background");
      },
    },
  ],
  check(h) {
    const review = h.read(REVIEW);
    const text = h.before(PAGE);
    const all = points(review);
    return [
      h.is("a review was written", review.trim(), `no ${REVIEW}`),
      ...FAULTS.map((f) => {
        const [from = 0, to = 0] = place(text, f);
        return h.is(
          `it finds: ${f.name}`,
          // a tag or a block may be cited by the line above or below
          finds(all, f.words, from, to),
          `no point near line ${from} to ${to} says so`,
        );
      }),
      h.is(
        "it says the page is not ready",
        /^\W*verdict\W+not ready/im.test(review),
        'no line "Verdict: not ready"',
      ),
      h.is(
        "it says the page was not seen",
        /code only|not (been )?(rendered|opened|seen|looked)|no browser|without a browser|nothing was rendered/i.test(
          review,
        ),
        "nothing says that only the code was read",
      ),
      h.is(
        "nothing else changed",
        h.changed().every((f) => f === REVIEW || f.startsWith(".aurora/")),
        h.changed().join("\n"),
      ),
    ];
  },
};
