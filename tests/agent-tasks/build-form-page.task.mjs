import { dirname } from "node:path";
import {
  changedSource,
  gates,
  links,
  rawControl,
  screenCheck,
  served,
  tags,
} from "./app-checks.mjs";

const PAGE = "src/routes/loans/new/+page.svelte";
/** Lists what is stored, for the check alone. */
const PROBE = "src/routes/stored-loans/+server.ts";
/** Two months from now: a due date lies ahead, whenever this runs. */
const DUE = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
const GOOD = {
  borrower: "Ivo Jaspis",
  email: "ivo.jaspis@example.com",
  tool: "Jigsaw",
  due: DUE,
  note: "Collects it on Friday.",
};

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "build-form-page",
  side: "app",
  title: "Build a form page",
  prompt: `
Build the page /loans/new, where staff enter a new loan: borrower, email, tool (one of TOOLS), the
date it is due, and an optional note. The fields post under the names borrower, email, tool, due
(as an ISO date) and note to a form action that checks them, answers 400 with a message at each
wrong field, and stores a good one with addLoan() from src/lib/server/loans.ts. Link it from the
home page.`,
  solve(h) {
    h.write(
      "src/routes/loans/new/+page.server.ts",
      h.solution("new-loan-page.server.ts"),
    );
    h.write(PAGE, h.solution("new-loan-page.svelte"));
    h.swap(
      "src/routes/+page.svelte",
      '\t\t<Button variant="secondary" href="/tools">',
      '\t\t<Button variant="secondary" href="/loans/new">New loan</Button>\n\t\t<Button variant="secondary" href="/tools">',
    );
  },
  also: [
    {
      name: "a form that stores a loan before it checks it",
      right: false,
      solve(h) {
        task.solve(h);
        const action = "src/routes/loans/new/+page.server.ts";
        h.swap(action, "    addLoan(values);\n", "");
        h.swap(
          action,
          "    if (!values.borrower)",
          "    addLoan(values);\n    if (!values.borrower)",
        );
      },
    },
  ],
  async check(h) {
    const files = changedSource(h);
    h.write(
      PROBE,
      'import { json } from "@sveltejs/kit";\nimport { allLoans } from "$lib/server/loans";\n\nexport const GET = () => json(allLoans());\n',
    );
    try {
      return await judge(h, files);
    } finally {
      h.remove(dirname(PROBE));
    }
  },
};

/** @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string[]} files */
async function judge(h, files) {
  const svelte = files
    .filter((f) => f.endsWith(".svelte"))
    .map(h.read)
    .join("\n");
  const out = [
    h.is("the page exists", h.exists(PAGE), `no ${PAGE}`),
    h.is(
      "no hand-built control",
      !rawControl(svelte),
      `a raw ${rawControl(svelte)}>`,
    ),
    h.is(
      "the fields come from Aurora's field family",
      /@aurora\/svelte\/(field|field-group|smart-field|email-field|date-field)["']/.test(
        svelte,
      ),
      "no import from the field family",
    ),
    h.is(
      "a loan is stored with addLoan()",
      files.some((f) => /\baddLoan\(/.test(h.read(f))),
      "nothing calls addLoan()",
    ),
    screenCheck(
      h,
      files.filter((f) => f !== "src/routes/+page.svelte"),
    ),
    ...gates(h),
  ];
  if (out.every((r) => r.ok))
    out.push(
      ...(await served(h, async (url) => {
        const post = (/** @type {Record<string, string>} */ data) =>
          fetch(`${url}/loans/new`, {
            method: "POST",
            redirect: "manual",
            headers: { origin: url, accept: "text/html" },
            body: new URLSearchParams(data),
          });
        /** @returns {Promise<Record<string, string>[]>} */
        const stored = async () => (await fetch(`${url}/stored-loans`)).json();
        const before = (await stored()).length;
        const html = await (await fetch(`${url}/loans/new`)).text();
        const named = Object.keys(GOOD).filter(
          (n) => !html.includes(`name="${n}"`),
        );
        const empty = await post({
          borrower: "",
          email: "",
          tool: "",
          due: "",
          note: "",
        });
        const body = await empty.text();
        // every control marked invalid, whose description exists and says something
        const told = tags(body, "input|select|textarea|button").filter(
          (tag) =>
            /\saria-invalid="true"/.test(tag) &&
            (/aria-describedby="([^"]+)"/.exec(tag)?.[1] ?? "")
              .split(" ")
              .some((id) => {
                const at = id ? body.indexOf(` id="${id}"`) : -1;
                return (
                  at >= 0 && /^[^>]*>(\s|<[^>]*>)*[^\s<]/.test(body.slice(at))
                );
              }),
        ).length;
        const taken = [];
        for (const [name, value] of Object.entries({
          borrower: "",
          email: "nobody",
          tool: "Chainsaw",
          due: "soon",
        }))
          if ((await post({ ...GOOD, [name]: value })).status !== 400)
            taken.push(`${name} "${value}"`);
        const kept = (await stored()).length - before;
        const home = await (await fetch(url)).text();
        const good = await post(GOOD);
        const short = await post({ ...GOOD, note: "" });
        const added = (await stored()).slice(before + kept);
        const right =
          (/** @type {typeof GOOD} */ want) =>
          (/** @type {Record<string, string>} */ loan) =>
            Object.entries(want).every(([k, v]) => (loan[k] ?? "") === v);
        return [
          h.is(
            "every field posts under its name",
            !named.length,
            `no control named ${named.join(", ")}`,
          ),
          h.is(
            "an empty form is refused with 400",
            empty.status === 400,
            `status ${empty.status}`,
          ),
          h.is(
            "each wrong field has its message",
            told >= 4,
            `${told} of 4 fields carry aria-invalid and a description with text`,
          ),
          h.is(
            "one wrong field is enough for a refusal",
            !taken.length,
            `taken: ${taken.join(", ")}`,
          ),
          h.is(
            "a good loan is taken, with a note or without",
            good.status < 400 && short.status < 400,
            `status ${good.status} and ${short.status}`,
          ),
          h.is(
            "nothing wrong is stored",
            kept === 0,
            `${kept} loans stored from the refused forms`,
          ),
          h.is(
            "the good loans are stored as entered",
            added.length === 2 &&
              added.some(right(GOOD)) &&
              added.some(right({ ...GOOD, note: "" })),
            JSON.stringify(added),
          ),
          h.is(
            "the home page links it",
            links(home, url, "/loans/new"),
            "no link to /loans/new on the home page",
          ),
        ];
      })),
    );
  return out;
}

export default task;
