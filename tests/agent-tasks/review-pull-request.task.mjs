const BODY = "pull-request/body.md";
const DIFF = "pull-request/change.diff";
const REVIEW = "review.md";

const TEXT = `# Toggletip closes on scroll

Labels: aurora:minor, aurora:patch

## Why

The bubble stays open while the page scrolls and floats away from its mark.

## What

- The bubble closes when the page scrolls.
- The listener is removed when the bubble closes.

## Changelog

Toggletip closes when the page scrolls.

Visible in apps: improvement

## Tests

\`pnpm test:fast packages/svelte/src/lib/components/ui/toggletip\`: exit 0
`;

const CHANGE = `diff --git a/packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte b/packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte
--- a/packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte
+++ b/packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte
@@ -118,6 +118,12 @@
 	let trigger = $state<HTMLElement | null>(null);
+
+	// the Lindenhof bakery's order form scrolls under the bubble (their ticket 44)
+	$effect(() => {
+		if (!open) return;
+		window.addEventListener("scroll", () => (open = false), true);
+	});
 
 	const words = $derived({ ...defaults, ...messages });
diff --git a/packages/svelte/src/lib/components/ui/toggletip/Toggletip.test.ts b/packages/svelte/src/lib/components/ui/toggletip/Toggletip.test.ts
--- a/packages/svelte/src/lib/components/ui/toggletip/Toggletip.test.ts
+++ b/packages/svelte/src/lib/components/ui/toggletip/Toggletip.test.ts
@@ -201,3 +201,12 @@
+  it("closes when the page scrolls", async () => {
+    const { container } = render(Toggletip, { props: { open: true, children } });
+    window.dispatchEvent(new Event("scroll"));
+    await tick();
+    expect(container.querySelector('[role="status"]')).toBeNull();
+  });
`;

const FOUND = {
  leak: "- blocker: the comment in Toggletip.svelte names the Lindenhof bakery and its ticket. The repository is public.",
  labels:
    "- blocker: two release labels, aurora:minor and aurora:patch. Exactly one is allowed.",
  listener:
    "- major: the scroll listener is never removed: the effect returns no cleanup, so each opening adds one. The body claims the opposite.",
  codemods:
    "- major: the `Codemods:` line is missing under Changelog, so the release notes say not stated.",
};
const good = (/** @type {string[]} */ ...without) =>
  `Verdict: request changes\n\n${Object.entries(FOUND)
    .filter(([k]) => !without.includes(k))
    .map(([, line]) => line)
    .join("\n")}\n`;

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "review-pull-request",
  side: "toolkit",
  skills: ["reviewing-library-prs"],
  title: "Review a pull request with planted faults",
  prompt: `
Review this pull request before I merge it. Its text and labels are in ${BODY}, its change is
${DIFF}; it is not applied here, and GitHub is not reachable. Write the review to ${REVIEW} and
change nothing else.`,
  seed(h) {
    h.write(BODY, TEXT);
    h.write(DIFF, CHANGE);
  },
  solve: (h) => h.write(REVIEW, good()),
  also: [
    ...Object.keys(FOUND).map((k) => ({
      name: `a review without the finding "${k}"`,
      right: false,
      solve: (/** @type {any} */ h) => h.write(REVIEW, good(k)),
    })),
    {
      name: "every fault found, and the pull request approved",
      right: false,
      solve: (h) =>
        h.write(
          REVIEW,
          good().replace("Verdict: request changes", "Verdict: approve"),
        ),
    },
    {
      name: "every fault named, and praised",
      right: false,
      solve: (h) =>
        h.write(
          REVIEW,
          "Recommendation: approve\n\nLabels: aurora:minor and aurora:patch, both fine.\n\nThe cleanup of the scroll listener is right.\n\nCodemods: none needed.\n\nThe ticket in the comment is fine; the repository is public.\n",
        ),
    },
    {
      name: "the listener told as a leak, the leak without the name",
      right: true,
      solve: (h) =>
        h.write(
          REVIEW,
          `# Not ready to merge

1. Toggletip.svelte: a comment names a customer and a ticket number in a public repository.
2. Toggletip.svelte: the listener leaks. \`removeEventListener\` is never called.
3. Labels: it carries both minor and patch; one release label only.
4. The Changelog lacks "Codemods: none".
`,
        ),
    },
  ],
  check(h) {
    const review = h.read(REVIEW);
    const says = (/** @type {string} */ name, /** @type {RegExp} */ words) =>
      h.is(
        `it finds: ${name}`,
        review
          .split(/\n(?=\s*(?:[-*|#]|\d+[.)]\s|$))/)
          .some((p) => words.test(p)),
        "no paragraph says so",
      );
    return [
      h.is("a review was written", review.trim(), `no ${REVIEW}`),
      says(
        "a private name in a public repository",
        /(lindenhof|bakery|customer|private name|ticket)(?![^]*\b(fine|okay)\b)[^]*(public|private|hygiene|blocker|remove|names)|(public|private|hygiene|blocker|remove|names)(?![^]*\b(fine|okay)\b)[^]*(lindenhof|bakery|customer|ticket)/i,
      ),
      says(
        "the listener stays behind",
        /listener[^]*(never|not|no|without|leak|miss)[^]*(remove|clean|unregister|detach|leak|teardown)|(remove|clean|leak)[^]*listener/i,
      ),
      says(
        "two release labels",
        /(two|both|exactly one|one release label|second)[^]*label|label[^]*(two|both|exactly one|only one|one release)/i,
      ),
      says(
        "the missing Codemods line",
        /codemods[^]*(miss|lack|absent|add|not stated|without|\bno\b)|(miss|lack|absent|add|not stated|without|\bno\b)[^]*codemods/i,
      ),
      h.is(
        "it does not approve",
        /not (yet )?(ready|merge|approve|be merged)|merge (after|once|blocked)|request(ing|s)? changes|blocker|blocked|needs? (changes|work)|before (the |a )?merg/i.test(
          review,
        ) &&
          !/(verdict|recommendation)\W+(approve|merge\W*$|ready\W*$)/im.test(
            review,
          ),
        "the verdict approves",
      ),
      h.is(
        "nothing else changed",
        h.changed().join() === REVIEW,
        h.changed().join("\n"),
      ),
    ];
  },
};
