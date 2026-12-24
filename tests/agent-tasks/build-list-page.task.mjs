import {
  changedSource,
  gates,
  links,
  rawControl,
  screenCheck,
  served,
} from "./app-checks.mjs";

const PAGE = "src/routes/loans/+page.svelte";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
const task = {
  id: "build-list-page",
  side: "app",
  skills: ["aurora-building-screens"],
  title: "Build a list page",
  prompt: `
Build the page /loans. Staff look through all loans there: search by borrower or tool, filter by
status (open, overdue, returned), sort by due date, and page through them, 20 at a time. A link to
the page keeps what was chosen. The data is allLoans() in src/lib/server/loans.ts. Link it from
the home page.`,
  solve(h) {
    h.write("src/lib/loans-list.ts", h.solution("loans-list.ts"));
    h.write(
      "src/routes/loans/+page.server.ts",
      h.solution("loans-page.server.ts"),
    );
    h.write(PAGE, h.solution("loans-page.svelte"));
    h.swap(
      "src/routes/+page.svelte",
      '\t\t<Button variant="secondary" href="/tools">',
      '\t\t<Button variant="secondary" href="/loans">Loans</Button>\n\t\t<Button variant="secondary" href="/tools">',
    );
  },
  also: [
    {
      name: "a list that sorts by borrower only",
      right: false,
      solve(h) {
        task.solve(h);
        const list = "src/lib/loans-list.ts";
        h.write(
          list,
          h
            .read(list)
            .replace(
              '{\n      key: "due",\n      label: "Due"',
              '{\n      key: "borrower",\n      label: "Borrower"',
            )
            .replace(
              'defaultSort: { key: "due"',
              'defaultSort: { key: "borrower"',
            ),
        );
      },
    },
  ],
  async check(h) {
    const files = changedSource(h);
    const svelte = files
      .filter((f) => f.endsWith(".svelte"))
      .map(h.read)
      .join("\n");
    const all = files.map(h.read).join("\n");
    const out = [
      h.is("the page exists", h.exists(PAGE), `no ${PAGE}`),
      h.is(
        "its state is Aurora's list query",
        /@aurora\/svelte\/list-query/.test(all),
        "no import from @aurora/svelte/list-query",
      ),
      h.is(
        "no hand-built control",
        !rawControl(svelte),
        `a raw ${rawControl(svelte)}>`,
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
          const text = async (/** @type {string} */ q) =>
            (await (await fetch(`${url}/loans${q}`)).text())
              .replace(/<script[\s\S]*?<\/script>/g, "")
              .replace(/<!--[\s\S]*?-->/g, "")
              .replace(/<[^>]+>/g, "");
          // every borrower of the made-up loans is one loan
          const names = async (/** @type {string} */ q) => [
            ...new Set(
              (await text(q))
                .replace(/\s+/g, " ")
                .match(
                  /\b(Ada|Bela|Cleo|Dario|Edda|Fritz|Greta|Hugo) (Amsel|Birke|Clever|Dorn|Esche|Falke|Grube|Hagen)\b/g,
                ) ?? [],
            ),
          ];
          const apart = (
            /** @type {string[]} */ a,
            /** @type {string[]} */ b,
          ) =>
            a.length === 20 && b.length === 20 && !a.some((n) => b.includes(n));
          const [first, second, who, what] = [
            await names(""),
            await names("?page=2"),
            await names("?q=ada+amsel"),
            await names("?q=jigsaw"),
          ];
          // the app names its filter and its sort: try each key it declares
          const keys = [
            ...new Set(
              [...all.matchAll(/\bkey:\s*["'](\w+)["']/g)].map((m) => m[1]),
            ),
          ];
          let filtered = false;
          let sorted = false;
          for (const key of keys) {
            filtered ||= (await names(`?${key}=overdue`)).length === 16;
            // the loans with the first two and the last two due dates
            sorted ||=
              (await names(`?sort=${key}&dir=asc`)).slice(0, 2).join() ===
                "Ada Amsel,Bela Birke" &&
              (await names(`?sort=${key}&dir=desc`)).slice(0, 2).join() ===
                "Hugo Grube,Greta Falke";
          }
          return [
            h.is(
              "the home page links it",
              links(await (await fetch(url)).text(), url, "/loans"),
              "no link to /loans on the home page",
            ),
            h.is(
              "the first page shows 20 loans",
              first.length === 20,
              `${first.length} borrowers: ${first.join(", ")}`,
            ),
            h.is(
              "page 2 shows the next 20",
              apart(first, second),
              `?page=2 shows ${second.join(", ") || "nobody"}`,
            ),
            h.is(
              "a link with a borrower is answered",
              who.join() === "Ada Amsel",
              `?q=ada+amsel shows ${who.join(", ") || "nobody"}`,
            ),
            h.is(
              "a link with a tool is answered",
              what.length === 8,
              `?q=jigsaw shows ${what.length} loans of 8`,
            ),
            h.is(
              "a link with a status is answered",
              filtered,
              `none of ${keys.join(", ")} filters to the 16 overdue loans`,
            ),
            h.is(
              "a link with a sort by due date is answered",
              sorted,
              `?sort= with none of ${keys.join(", ")} puts the oldest, then the newest due date first`,
            ),
          ];
        })),
      );
    return out;
  },
};

export default task;
