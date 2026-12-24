/**
 * The facts of a list in columns (`facts="columns"` on EntityList), measured on
 * one story whose arg `columns` shows the same rows with their facts in a line,
 * with the list's status and amount columns, and with a column per fact.
 *
 * - In the one-line band each kind of fact starts on one edge in every row,
 *   also where a row lacks the fact before it, and no fact is cut.
 * - Statuses still start and amounts still end on one edge.
 * - On a phone, and where the columns do not fit, the facts keep their dots.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

const STORY = "components-data-display-entitylist--wide-columns";
const ROWS = 9;

interface Fact {
  /** What the fact is: its name, `number` for the first one, or `flag`. */
  kind: string;
  left: number;
  right: number;
  /** Its text is wider than its box, or takes a second line. */
  cut: boolean;
  /** The width of its separator, and whether that is a dot. */
  strip: number;
  dot: boolean;
}

interface Row {
  title: string;
  /** Where the name's column ends. */
  nameEnd: number;
  facts: Fact[];
  status: { left: number; right: number };
  amount: { left: number; right: number };
}

function list(page: Page) {
  return page.getByTestId("wide-columns");
}

async function open(page: Page, columns: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${storyUrl(STORY)}&args=columns:${columns}`, {
    waitUntil: "load",
  });
  await expect(list(page).locator('[data-slot="entity-row"]')).toHaveCount(
    ROWS,
  );
  await settled(page);
}

/** The list has decided, with the fonts it shows. */
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect(list(page)).toHaveAttribute("data-row-fit", "");
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}

function measure(page: Page): Promise<Row[]> {
  return list(page).evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>('[data-slot="entity-row"]')].map(
      (row) => {
        const slot = (s: string) =>
          row.querySelector<HTMLElement>(`[data-slot="entity-row-${s}"]`)!;
        const edges = (part: Element) => {
          const { left, right } = part.getBoundingClientRect();
          return { left, right };
        };
        const trail = [...slot("trail").children];
        const facts = [...slot("meta").children] as HTMLElement[];
        return {
          title: slot("title").textContent!.trim(),
          nameEnd: slot("title").getBoundingClientRect().right,
          facts: facts.map((fact) => {
            const before = getComputedStyle(fact, "::before");
            const line = Number.parseFloat(getComputedStyle(fact).fontSize) * 2;
            return {
              kind: fact.hasAttribute("data-row-fact-end")
                ? "flag"
                : (fact.getAttribute("data-row-fact") ?? "number"),
              ...edges(fact),
              cut:
                fact.scrollWidth > fact.clientWidth + 1 ||
                fact.getBoundingClientRect().height > line,
              strip: Number.parseFloat(before.width),
              dot: before.content.includes("\u00b7"),
            };
          }),
          status: edges(trail.at(-2)!),
          amount: edges(trail.at(-1)!),
        };
      },
    ),
  );
}

/** How far apart the values stand. */
const spread = (values: number[]) =>
  values.length ? Math.max(...values) - Math.min(...values) : 0;
const starts = (rows: Row[], kind: string) =>
  rows
    .flatMap((r) => r.facts.filter((f) => f.kind === kind))
    .map((f) => f.left);

/** Nothing on the page can be scrolled sideways. */
async function noSidewaysScroll(page: Page) {
  const over = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
}

for (const width of [1440, 3440]) {
  test(`each fact starts on one edge at ${width}`, async ({ page }) => {
    await open(page, "facts", width);
    await expect(list(page)).toHaveAttribute("data-row-band", "on");
    await expect(list(page)).toHaveAttribute("data-row-fact-tracks", "");
    const rows = await measure(page);

    // One row has no date, two have no project, one has a flag.
    const counts = { number: ROWS, date: ROWS - 1, project: ROWS - 2, flag: 1 };
    for (const [kind, count] of Object.entries(counts)) {
      expect(starts(rows, kind), kind).toHaveLength(count);
      expect(spread(starts(rows, kind)), kind).toBeLessThan(0.5);
    }
    // The tracks stand in the order of the facts, apart from each other.
    const track = (kind: string) => ({
      from: Math.min(...starts(rows, kind)),
      to: Math.max(
        ...rows.flatMap((r) =>
          r.facts.filter((f) => f.kind === kind).map((f) => f.right),
        ),
      ),
    });
    const tracks = ["number", "date", "project", "flag"].map(track);
    for (const [i, next] of tracks.slice(1).entries()) {
      expect(next.from - tracks[i]!.to).toBeGreaterThan(23.5);
    }

    for (const row of rows) {
      expect(row.nameEnd, row.title).toBeLessThan(row.facts[0]!.left);
      for (const fact of row.facts) {
        expect(fact.cut, `${row.title}: ${fact.kind}`).toBe(false);
        expect(fact.strip, `${row.title}: ${fact.kind}`).toBe(0);
        expect(fact.right, row.title).toBeLessThan(row.status.left);
      }
      expect(row.status.right, row.title).toBeLessThan(row.amount.left);
    }
    expect(spread(rows.map((r) => r.status.left))).toBeLessThan(0.5);
    expect(spread(rows.map((r) => r.amount.right))).toBeLessThan(0.5);
    await noSidewaysScroll(page);
  });

  test(`the columns of the facts move no status and no amount at ${width}`, async ({
    page,
  }) => {
    await open(page, "status", width);
    await expect(list(page)).not.toHaveAttribute("data-row-fact-tracks");
    const before = await measure(page);
    await open(page, "facts", width);
    const after = await measure(page);
    expect(after.map((r) => r.amount.right)).toEqual(
      before.map((r) => r.amount.right),
    );
    expect(after.map((r) => r.status.left)).toEqual(
      before.map((r) => r.status.left),
    );
  });
}

test("the arg shows the line without any column", async ({ page }) => {
  await open(page, "line", 1440);
  await expect(list(page)).toHaveAttribute("data-row-band", "on");
  await expect(list(page)).not.toHaveAttribute("data-row-trail");
  await expect(list(page)).not.toHaveAttribute("data-row-fact-tracks");
  await open(page, "status", 1440);
  await expect(list(page)).toHaveAttribute("data-row-trail", "both");
});

test("on a phone the facts stand in a line with their dots", async ({
  page,
}) => {
  await open(page, "facts", 390);
  await expect(list(page)).toHaveAttribute("data-row-facts", "columns");
  await expect(list(page)).not.toHaveAttribute("data-row-fact-tracks");
  for (const row of await measure(page)) {
    for (const fact of row.facts) {
      expect(fact.dot, `${row.title}: ${fact.kind}`).toBe(true);
      expect(fact.strip, `${row.title}: ${fact.kind}`).toBeGreaterThan(5);
    }
  }
  await noSidewaysScroll(page);
});

test("one fact too wide for its column puts every row back in a line", async ({
  page,
}) => {
  await open(page, "facts", 1440);
  await expect(list(page)).toHaveAttribute("data-row-fact-tracks", "");
  await list(page)
    .locator('[data-row-fact="project"]')
    .first()
    .evaluate((fact) => {
      fact.textContent = "Community garden and everything around it ".repeat(6);
    });
  await expect(list(page)).not.toHaveAttribute("data-row-fact-tracks");
  for (const row of await measure(page)) {
    for (const fact of row.facts) {
      expect(fact.strip, `${row.title}: ${fact.kind}`).toBeGreaterThan(5);
    }
  }
  await noSidewaysScroll(page);
});
