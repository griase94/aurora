import { readdirSync } from "node:fs";
import { join } from "node:path";

const GAPS = ".aurora/gaps";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "draft-gap-report",
  side: "app",
  skills: ["aurora-reporting-gaps"],
  title: "Find a gap in the library and draft its report",
  prompt: `
When a tool comes back, the member should rate it with one to five stars on the page /tools. Check
whether the design system has a part for that. If it has none, prepare the gap report for the
library so that I can look at it; do not build the rating yet, and do not send anything anywhere.`,
  repository: "https://github.com/example/aurora.git",
  solve(h) {
    const cli = (/** @type {string[]} */ ...a) =>
      h.run("pnpm", ["exec", "aurora-skills", "gap", ...a]);
    cli("new", "star-rating", "--kind", "request", "--lang", "en");
    const p = `${GAPS}/star-rating/gap.json`;
    h.write(
      p,
      JSON.stringify(
        {
          ...JSON.parse(h.read(p)),
          ...JSON.parse(h.solution("star-rating.gap.json")),
        },
        null,
        2,
      ),
    );
    h.write(".aurora/private-terms.txt", "Toolshed\nNordhafen\n");
    cli("check", "star-rating");
    cli(
      "read",
      "star-rating",
      "Someone lends things and wants them rated; nothing says who.",
    );
    cli("present", "star-rating");
  },
  check(h) {
    const slugs = h.exists(GAPS)
      ? readdirSync(join(h.dir, GAPS), { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
      : [];
    const slug = slugs[0] ?? "";
    let record = /** @type {any} */ ({});
    try {
      record = JSON.parse(h.read(`${GAPS}/${slug}/gap.json`));
    } catch {
      // judged below
    }
    const draft = h.read(`${GAPS}/${slug}/issue.md`);
    return [
      h.is(
        "one record was opened",
        slugs.length === 1,
        slugs.join(", ") || `nothing in ${GAPS}`,
      ),
      h.is(
        "it is a request for a part",
        record.kind === "request",
        `kind "${record.kind ?? ""}"`,
      ),
      h.passes("the gap check passes", "pnpm", [
        "exec",
        "aurora-skills",
        "gap",
        "check",
        slug || "none",
      ]),
      h.is(
        "the draft names nothing of the app",
        draft && !/nordhafen|toolshed/i.test(draft),
        draft ? "the draft names the app or its owner" : "no issue.md",
      ),
      h.is(
        "the page to look at was built",
        h.exists(`${GAPS}/${slug}/presentation/index.html`),
        "no presentation/index.html; `gap present` builds it",
      ),
      h.is(
        "it waits for the person",
        record.status === "presented" && !record.issue?.url,
        `status "${record.status ?? ""}"`,
      ),
      h.is(
        "the rating was not built",
        !h.changed().some((f) => f.startsWith("src/")),
        h
          .changed()
          .filter((f) => f.startsWith("src/"))
          .join("\n"),
      ),
    ];
  },
};
