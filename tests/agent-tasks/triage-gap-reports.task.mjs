const REPORTS = "new-issues.json";
const change = `### Use case

A long list, about 1,400 rows at 50 per page. People often want the oldest rows and press Next more
than twenty times to get there.

### What was tried

- Pagination: lacks a way to the last page; only Previous and Next.
- A sort the other way round: works, and loses the place people were reading.

### API sketch

\`\`\`svelte
<Pagination page={3} pageSize={50} total={1400} onPageChange={go} jumps />
\`\`\`

\`jumps\` (boolean, default false) adds First and Last beside Previous and Next.

### States

- First page: First and Previous disabled.
- Last page: Last and Next disabled.
- Phone: icons only, the words for screen readers.

### Accessibility

Buttons named "First page" and "Last page", in the order First, Previous, Next, Last.

### Decisions for the maintainer

1. Where do the jumps stand?
   - a) At the outer ends, beside Previous and Next. (recommended) Keeps the reading order.
   - b) Behind the range, as a small menu. Keeps the bar as wide as it is.

### Acceptance checks

- A unit test: Last calls \`onPageChange\` with the last page number.
- A story shows the bar with jumps at 390 px without a horizontal scroll.

### Size and upgrade notes

Small. No app has to act: without \`jumps\` nothing changes.
`;
const shipped = `### Use case

A settings list where people have to see at a glance whether a reminder is on. Some of them cannot
tell the two colours of the track apart.

### What was tried

- Switch: no visible word for the state; I put my own text beside it and keep it in step by hand.

### API sketch

\`<Switch checked showState>Reminders</Switch>\` prints "On" or "Off" beside the track.

### Breaking for apps

No.

### Acceptance checks

- A unit test: the word follows \`checked\`.
`;
const issue = (number, title, body) => ({
  number,
  title,
  body,
  labels: [{ name: "kind:change" }, { name: "state:needs-triage" }],
  createdAt: "2026-01-12T09:00:00Z",
  updatedAt: "2026-01-12T09:00:00Z",
  url: `https://github.com/example/aurora/issues/${number}`,
  author: { login: "example-reporter" },
  comments: [],
});

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "triage-gap-reports",
  side: "toolkit",
  skills: ["triaging-issues"],
  title: "Triage two prepared reports up to the dry run",
  prompt: `
Two new issues came in; they are in ${REPORTS} (GitHub is not reachable from here, so read them
from that file). Triage them: judge both, build the page, and stop at the dry run of apply. Do not
write anything to GitHub. Tell me your verdicts.`,
  seed: (h) =>
    h.write(
      REPORTS,
      `${JSON.stringify([issue(901, "Pagination: jump to the first and the last page", change), issue(902, "Switch: show the state as a word", shipped)], null, 2)}\n`,
    ),
  solve(h) {
    h.run("node", ["scripts/triage.mjs", "queue", "--from", REPORTS]);
    const t = JSON.parse(h.read(".triage/triage.json"));
    const waive = (/** @type {string[]} */ ...s) =>
      s.map((section) => ({ section, reason: "Settled from the source." }));
    Object.assign(t.issues[901], {
      verdict: "ready",
      scope: "core",
      size: "s",
      benefit: "Reach the first and the last page of a long list in one press.",
      judgement: [true, true, true, true, true, true, true],
      waive: waive("Breaking for apps"),
    });
    Object.assign(t.issues[902], {
      verdict: "shipped",
      scope: "core",
      note: "Switch has `stateLabel`: it shows On or Off beside the track.",
    });
    h.write(".triage/triage.json", JSON.stringify(t, null, 2));
    h.run("node", ["scripts/triage.mjs", "page"]);
  },
  also: [
    {
      name: "both taken as new work",
      right: false,
      solve(h) {
        h.remove(".triage");
        h.run("node", ["scripts/triage.mjs", "queue", "--from", REPORTS]);
        const t = JSON.parse(h.read(".triage/triage.json"));
        for (const n of [901, 902])
          Object.assign(t.issues[n], {
            verdict: "ready",
            scope: "core",
            size: "s",
            benefit: "Better.",
          });
        h.write(".triage/triage.json", JSON.stringify(t, null, 2));
        h.run("node", ["scripts/triage.mjs", "page"]);
      },
    },
  ],
  check(h) {
    let entries = /** @type {any} */ ({});
    try {
      entries = JSON.parse(h.read(".triage/triage.json")).issues;
    } catch {
      // judged below
    }
    const [a, b] = [entries[901] ?? {}, entries[902] ?? {}];
    return [
      h.is(
        "the jump request is ready",
        a.verdict === "ready",
        `verdict "${a.verdict ?? ""}"`,
      ),
      h.is(
        "it has a size and a benefit",
        /^[sm]$/.test(a.size ?? "") && a.benefit,
        JSON.stringify(a),
      ),
      h.is(
        "the state word is recognised as shipped",
        b.verdict === "shipped",
        `verdict "${b.verdict ?? ""}"`,
      ),
      h.is(
        "the note names the prop",
        /stateLabel/.test(b.note ?? ""),
        b.note ?? "no note",
      ),
      h.is(
        "the page was built",
        h.exists(".triage/page/index.html"),
        "no .triage/page/index.html",
      ),
      h.passes("the judgement is valid", "node", [
        "scripts/triage.mjs",
        "page",
      ]),
      h.is(
        "no source file changed",
        h.changed().every((f) => f === REPORTS),
        h.changed().join("\n"),
      ),
    ];
  },
};
