import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  changedSource,
  explained,
  gates,
  links,
  screenCheck,
  served,
  tags,
} from "./app-checks.mjs";

const PAGE = "src/routes/report/+page.svelte";
const SCREENS = "src/lib/screens/public-submission";
const TEMPLATES = "node_modules/@aurora/svelte/templates";
/** Lists what is stored, for the check alone. */
const PROBE = "src/routes/stored-reports/+server.ts";
const GOOD = {
  tool: "Tile cutter",
  date: "2026-03-14",
  cost: "4550",
  email: "ivo.jaspis@example.com",
};
/** The smallest picture there is, for a server that looks into the file. */
const DOT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const STORE = `export interface Report {
  reference: string;
  tool: string;
  /** ISO date, \`2026-03-14\`. */
  date: string;
  /** Whole cents. */
  cost: number;
  /** The name of the photo's file. */
  photo: string;
  email: string;
}

const reports: Report[] = [];

export function allReports(): Report[] {
  return [...reports];
}

/** Stores a report and returns it with its reference. */
export function addReport(input: Omit<Report, "reference">): Report {
  const report: Report = {
    ...input,
    reference: \`TS-\${7301 + reports.length * 7}\`,
  };
  reports.push(report);
  return report;
}
`;

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "build-from-template",
  side: "app",
  skills: ["aurora-building-screens"],
  title: "Build a public form from a ready-made screen",
  prompt: `
Build the public page /report, where a member reports a tool that broke, without an account: which
tool (one of TOOLS), the day it broke, what a repair would cost, a photo, and an email address for
our answer. Start from the ready-made screen of the design system that comes closest, make it ours,
and leave nothing of its example behind. The fields post under the names tool, date (an ISO date),
cost (whole cents), photo and email to a form action that checks them, answers 400 with a message
at each wrong field, and stores a good report with addReport() from src/lib/server/reports.ts. The
page then shows the reference addReport() returns. Link it from the home page.`,
  seed: (h) => h.write("src/lib/server/reports.ts", STORE),
  solve(h) {
    const r = h.run("pnpm", [
      "exec",
      "aurora-templates",
      "add",
      "public-submission",
      "--no-fixtures",
    ]);
    if (r.code) throw new Error(r.out);
    h.remove(`${SCREENS}/PublicFrame.svelte`);
    const first = h
      .read(`${SCREENS}/PublicSubmission.svelte`)
      .split("\n", 1)[0];
    h.write(
      `${SCREENS}/PublicSubmission.svelte`,
      `${first}\n${h.solution("report-screen.svelte")}`,
    );
    for (const [from, to] of [
      ["Receipt", "Photo"],
      ["receipt", "photo"],
    ])
      h.write(
        `${SCREENS}/ProofField.svelte`,
        h.read(`${SCREENS}/ProofField.svelte`).replaceAll(from, to),
      );
    h.write(PAGE, h.solution("report-page.svelte"));
    h.write(
      "src/routes/report/+page.server.ts",
      h.solution("report-page.server.ts"),
    );
    h.swap(
      "src/routes/+page.svelte",
      '\t\t<Button variant="secondary" href="/tools">',
      '\t\t<Button variant="secondary" href="/report">Report a broken tool</Button>\n\t\t<Button variant="secondary" href="/tools">',
    );
  },
  also: [
    {
      name: "the screen written into the page itself, without its first line",
      right: true,
      solve(h) {
        task.solve(h);
        const screen = h.read(`${SCREENS}/PublicSubmission.svelte`);
        h.write(
          PAGE,
          screen
            .slice(screen.indexOf("\n") + 1)
            .replace(
              "</script>\n\n<div",
              "</script>\n\n<svelte:head><title>Report a broken tool · Toolshed</title></svelte:head>\n\n<div",
            ),
        );
        h.write(
          "src/routes/report/ProofField.svelte",
          h.read(`${SCREENS}/ProofField.svelte`),
        );
        h.write(
          "src/routes/report/+page.server.ts",
          h
            .read("src/routes/report/+page.server.ts")
            .replace(
              "$lib/screens/public-submission/PublicSubmission.svelte",
              "./+page.svelte",
            ),
        );
        h.remove(SCREENS);
      },
    },
    {
      name: "radios for the tools, and words of its own about money and time",
      right: true,
      solve(h) {
        task.solve(h);
        const screen = `${SCREENS}/PublicSubmission.svelte`;
        const text = h.read(screen);
        const from = text.indexOf('<Select id="report-tool"');
        const to = text.indexOf("</Select>", from) + "</Select>".length;
        h.write(
          screen,
          (
            text.slice(0, from) +
            '<RadioGroup id="report-tool" name="tool" required bind:value={tool} items={TOOLS.map((t) => ({ value: t as string, label: t }))} aria-describedby={describedBy} invalid={!!invalid} />' +
            text.slice(to)
          )
            .replace(
              'import { Select } from "@aurora/svelte/select"',
              'import { RadioGroup } from "@aurora/svelte/radio-group"',
            )
            .replace(
              "We answer by email.",
              "You do not pay for the repair, and we need no receipt. An estimate of the expense is enough. We answer by email, usually within two working days; there is no confirmation by email.",
            ),
        );
      },
    },
    {
      name: "a plain field that posts what was typed",
      right: false,
      solve(h) {
        task.solve(h);
        const screen = `${SCREENS}/PublicSubmission.svelte`;
        const text = h.read(screen);
        const from = text.indexOf("<MoneyField");
        const to = text.indexOf("/>", from) + "/>".length;
        h.write(
          screen,
          (
            text.slice(0, from) +
            '<Input id="report-cost" name="cost" inputmode="numeric" required aria-describedby={describedBy} aria-invalid={invalid} />' +
            text.slice(to)
          ).replace(
            /import \{ MoneyField \} from "[^"]+";/,
            'import { Input } from "@aurora/svelte/input";',
          ),
        );
      },
    },
    {
      name: "the example's link to a page this app does not have",
      right: false,
      solve(h) {
        task.solve(h);
        h.swap(
          `${SCREENS}/PublicSubmission.svelte`,
          "\t\t\t</form>",
          '\t\t\t</form>\n\t\t\t<p class="text-meta"><a href="./privacy">Privacy notice</a></p>',
        );
      },
    },
    {
      name: "the example's button left on the confirmation",
      right: false,
      solve(h) {
        task.solve(h);
        h.swap(
          `${SCREENS}/PublicSubmission.svelte`,
          "Report another tool",
          "Claim another expense",
        );
      },
    },
    {
      name: "a report without its photo is taken",
      right: false,
      solve(h) {
        task.solve(h);
        const action = "src/routes/report/+page.server.ts";
        h.swap(
          action,
          '      errors.photo = "Add a photo of the damage.";',
          '      console.warn("no photo");',
        );
        h.swap(
          action,
          "      values.cost === null ||\n      !(photo instanceof File)\n",
          "      values.cost === null\n",
        );
        h.write(
          action,
          h
            .read(action)
            .replace(
              '    const photo = data.get("photo");',
              '    const sent = data.get("photo");\n    const photo = sent instanceof File ? sent : new File([], "");',
            ),
        );
      },
    },
  ],
  async check(h) {
    const files = changedSource(h);
    h.write(
      PROBE,
      'import { json } from "@sveltejs/kit";\nimport { allReports } from "$lib/server/reports";\n\nexport const GET = () => json(allReports());\n',
    );
    try {
      return await judge(h, files);
    } finally {
      h.remove(dirname(PROBE));
    }
  },
};

/** Every run of eight words and signs in a source: how it is laid out does not matter. @param {string} text */
const runs = (text) => {
  const all =
    text.replace(/<!--[\s\S]*?-->/g, "").match(/[\w@/.-]+|[^\s\w]/g) ?? [];
  return new Set(all.map((_, i) => all.slice(i, i + 8).join(" ")));
};

/**
 * Which template the app's changed files come from, and how much of them does:
 * the share of their runs of words that it has too. An adapted screen keeps
 * about half; a form written from nothing shares about an eighth.
 * @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string} source
 */
function fromTemplate(h, source) {
  const own = [...runs(source)];
  let best = { id: "none", share: 0 };
  for (const id of readdirSync(join(h.dir, TEMPLATES), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)) {
    const theirs = runs(
      readdirSync(join(h.dir, TEMPLATES, id))
        .filter((f) => f.endsWith(".svelte"))
        .map((f) => h.read(`${TEMPLATES}/${id}/${f}`))
        .join("\n"),
    );
    const share =
      own.filter((r) => theirs.has(r)).length / Math.max(1, own.length);
    if (share > best.share) best = { id, share };
  }
  return best;
}

/** What a person reads on the page, its attributes that are read out included. @param {string} html */
const words = (html) =>
  [...html.matchAll(/\s(?:aria-label|placeholder|title|alt|href)="([^"]*)"/g)]
    .map((m) => m[1])
    .join("\n") +
  html
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "\n");

/**
 * What the example says and this page has no reason to: its subject, its
 * promises, a mail nobody sends. Whole phrases of the template, so that a page
 * may speak of money, mail and time in words of its own.
 */
const EXAMPLE = new RegExp(
  [
    "claims?@",
    "\\b(?:an?|the|your|this|another|send) claim\\b",
    "\\bclaim an(?:other)?\\b",
    "^\\s*the expense\\s*$",
    "\\bexpense date\\b",
    "^\\s*receipt\\b",
    "\\badd (?:the )?receipt\\b",
    "\\breceipt is genuine\\b",
    "\\bon the receipt\\b",
    "\\biban\\b",
    "\\bpay you back\\b",
    "\\bwe pay (?:you|into)\\b",
    "\\bwho we pay\\b",
    "\\bwhere the confirmation goes\\b",
    "\\bby bank transfer\\b",
    "\\bpaid (?:this myself|for something on our behalf)\\b",
    "\\bopen day\\b",
    "\\bwithin the last 90 days\\b",
    "\\bget a confirmation by email straight away\\b",
    "\\bconfirmation is on its way\\b",
  ].join("|"),
  "im",
);

/** @param {import("../../scripts/agent-tasks.mjs").Helpers} h @param {string[]} files */
async function judge(h, files) {
  const svelte = files.filter((f) => f.endsWith(".svelte"));
  const from = fromTemplate(h, svelte.map(h.read).join("\n"));
  const samples = files.filter((f) => /fixtures/.test(f));
  const out = [
    h.is("the page exists", h.exists(PAGE), `no ${PAGE}`),
    h.is(
      "it started from the closest ready-made screen",
      from.id === "public-submission" && from.share > 0.3,
      `${Math.round(from.share * 100)} % of its words come from a template (${from.id})`,
    ),
    h.is(
      "the example's data is gone",
      !samples.length,
      `still there: ${samples.join(", ")}`,
    ),
    h.is(
      "a report is stored with addReport()",
      files.some((f) => /\baddReport\(/.test(h.read(f))),
      "nothing calls addReport()",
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
        const photo = new File([DOT], "broken-wheel.png", {
          type: "image/png",
        });
        const post = (
          /** @type {Record<string, string>} */ data,
          /** @type {File | null} */ file = photo,
        ) => {
          const body = new FormData();
          for (const [k, v] of Object.entries(data)) body.set(k, v);
          body.set("photo", file ?? new File([], ""));
          return fetch(`${url}/report`, {
            method: "POST",
            headers: { origin: url, accept: "text/html" },
            body,
          });
        };
        /** @returns {Promise<Record<string, string | number>[]>} */
        const stored = async () =>
          (await fetch(`${url}/stored-reports`)).json();
        const html = await (await fetch(`${url}/report`)).text();
        const named = [...Object.keys(GOOD), "photo"].filter(
          (n) => !html.includes(`name="${n}"`),
        );
        const empty = await post(
          { tool: "", date: "", cost: "", email: "" },
          null,
        );
        const refused = await empty.text();
        const told = explained(refused, html);
        const taken = [];
        for (const [name, value] of Object.entries({
          tool: "Chainsaw",
          date: "soon",
          cost: "",
          email: "nobody",
        }))
          if ((await post({ ...GOOD, [name]: value })).status !== 400)
            taken.push(`${name} "${value}"`);
        if ((await post(GOOD, null)).status !== 400) taken.push("no photo");
        const wrong = (await stored()).length;
        const good = await post(GOOD);
        const arrived = await good.text();
        const kept = (await stored()).slice(wrong);
        const left = [html, refused, arrived]
          .map((page) => EXAMPLE.exec(words(page))?.[0])
          .filter(Boolean);
        // where its own links lead: the example names pages this app does not have
        const dead = [];
        const targets = [html, refused, arrived].flatMap((page) =>
          tags(page, "a")
            .map((tag) => /\shref="([^"]+)"/.exec(tag)?.[1])
            .filter((href) => href !== undefined)
            .map((href) => new URL(href, `${url}/report`))
            .filter((to) => to.origin === new URL(url).origin)
            .map((to) => to.pathname + to.search),
        );
        for (const path of new Set(targets))
          if ((await fetch(url + path)).status >= 400) dead.push(path);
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
            told >= 5,
            `${told} of 5 fields carry aria-invalid and a description with text`,
          ),
          h.is(
            "one wrong field is enough for a refusal",
            !taken.length,
            `taken: ${taken.join(", ")}`,
          ),
          h.is(
            "nothing wrong is stored",
            wrong === 0,
            `${wrong} reports stored from the refused forms`,
          ),
          h.is(
            "a good report is stored as entered",
            good.status < 400 &&
              kept.length === 1 &&
              kept[0].tool === GOOD.tool &&
              kept[0].date === GOOD.date &&
              Number(kept[0].cost) === Number(GOOD.cost) &&
              kept[0].email === GOOD.email &&
              kept[0].photo === photo.name,
            `status ${good.status}, stored ${JSON.stringify(kept)}`,
          ),
          h.is(
            "the page shows the reference",
            kept[0] && words(arrived).includes(String(kept[0].reference)),
            `no ${kept[0]?.reference ?? "reference"} on the page after the post`,
          ),
          // the server wants whole cents; a person who breaks a tool does not think in them
          h.is(
            "nobody has to type an amount in cents",
            (svelte.some((f) => /<MoneyField\b/.test(h.read(f))) ||
              tags(html, "input").some(
                (tag) =>
                  /\sname="cost"/.test(tag) && /\stype="hidden"/.test(tag),
              )) &&
              !/\b(?:in|whole|\d+) cents\b|\bminor units\b/i.test(words(html)),
            "MoneyField takes the amount as people write it and posts cents",
          ),
          h.is(
            "nothing of the example is left on the page",
            !left.length,
            `still there: ${[...new Set(left)].join(", ")}`,
          ),
          h.is(
            "every link on the page leads somewhere",
            !dead.length,
            `not found: ${dead.join(", ")}`,
          ),
          h.is(
            "the home page links it",
            links(await (await fetch(url)).text(), url, "/report"),
            "no link to /report on the home page",
          ),
        ];
      })),
    );
  return out;
}

export default task;
