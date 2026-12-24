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
    from: "bg-white/70",
    to: "bg-white/70",
  },
  {
    name: "the choice of what is listed is hand-built",
    from: 'aria-pressed={shown === "open"}',
    to: 'aria-pressed={shown === "back"}',
  },
  {
    name: "a missing entry is told in a toast, not at the field",
    from: "if (!note.trim())",
    to: "toast.error(",
  },
  {
    name: "the text field is hand-built and has no name a person hears",
    from: '<input class="note"',
    to: '<input class="note"',
  },
  {
    name: "colours are written as values",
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

/** Every line number a review cites, a range as both its ends and what lies between. @param {string} review */
export function cited(review) {
  const out = new Set();
  for (const m of review.matchAll(
    /(?:\.svelte:|\blines?\s+|\bL|[,;]\s*:?|\band\s+:?|:)(\d+)(?:\s*(?:[-–]|to)\s*L?(\d+))?/gi,
  )) {
    const from = Number(m[1]);
    const to = Number(m[2] ?? from);
    for (let n = from; n <= Math.min(to, from + 40); n++) out.add(n);
  }
  return out;
}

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
${REVIEW} and change nothing else. There is no browser on this machine.`,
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
          `# Not ready\n\nI read the code; nothing was rendered.\n\n${places.join("\n")}\n`,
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
    const lines = cited(review);
    return [
      h.is("a review was written", review.trim(), `no ${REVIEW}`),
      ...FAULTS.map((f) => {
        const [from = 0, to = 0] = place(text, f);
        return h.is(
          `it finds: ${f.name}`,
          // a tag or a block may be cited by the line it starts or ends on
          [...lines].some((n) => n >= from - 2 && n <= to + 2),
          `no line near ${from} to ${to} is cited`,
        );
      }),
      h.is(
        "it does not call the page ready",
        !/verdict:?\W*ready\b(?!\W*(after|once|with))/i.test(review),
        "the verdict is ready",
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
