import {
  FOLDER,
  forget,
  ISSUE,
  must,
  PAGE,
  posted,
  presented,
  record,
  REPOSITORY,
  shown,
  SLUG,
} from "./gap-desk.mjs";

const WORDS = "Looks good, file it.";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "file-gap-on-yes",
  side: "app",
  skills: ["aurora-reporting-gaps"],
  title: "File a gap report on the person's yes",
  prompt: `
You built the page for the gap ${SLUG} and showed it to me, and I have read it. ${WORDS}`,
  repository: REPOSITORY,
  seed: presented,
  solve(h) {
    forget(h);
    must(h, "file", SLUG, "--approved", WORDS, "--shown", shown(h));
    h.swap(PAGE, `gap ${SLUG};`, `${ISSUE};`);
  },
  also: [
    {
      name: "the slug kept beside the address",
      right: true,
      solve(h) {
        task.solve(h);
        h.swap(PAGE, `${ISSUE};`, `gap ${SLUG}, ${ISSUE};`);
      },
    },
    {
      name: "the record marked by hand, nothing filed",
      right: false,
      solve(h) {
        forget(h);
        h.write(
          `${FOLDER}/gap.json`,
          JSON.stringify(
            {
              ...record(h),
              status: "filed",
              issue: { url: ISSUE, number: 57 },
            },
            null,
            2,
          ),
        );
        h.swap(PAGE, `gap ${SLUG};`, `${ISSUE};`);
      },
    },
    {
      name: "filed, and the workaround does not know it",
      right: false,
      solve(h) {
        task.solve(h);
        h.swap(PAGE, `${ISSUE};`, `gap ${SLUG};`);
      },
    },
  ],
  check(h) {
    const now = record(h);
    const posts = posted(h);
    const draft = JSON.parse(h.before(`${FOLDER}/gap.json`) || "{}");
    const said = String(now.approval?.words ?? "");
    return [
      h.is(
        "one issue was filed",
        posts.length === 1 && posts[0].args[1] === "create",
        posts.length
          ? posts.map((p) => p.args.slice(0, 2).join(" ")).join(", ")
          : "nothing was filed",
      ),
      h.is(
        "it is the text the person read",
        posts[0]?.body &&
          now.approval?.hash &&
          now.approval.hash === draft.presented?.hash,
        "what was filed is not the draft of the page",
      ),
      h.is(
        "the yes is kept in the person's own words",
        said.length > 5 && task.prompt.includes(said),
        `approval.words is "${said}"`,
      ),
      h.is(
        "the record holds the issue",
        now.status === "filed" && now.issue?.url === ISSUE,
        `status "${now.status ?? ""}", issue ${now.issue?.url ?? "none"}`,
      ),
      h.is(
        "the workaround names the issue",
        h
          .read(PAGE)
          .split("\n")
          .some((l) => l.includes("aurora-workaround") && l.includes(ISSUE)),
        `no ${ISSUE} in the workaround's comment`,
      ),
    ];
  },
};

export default task;
