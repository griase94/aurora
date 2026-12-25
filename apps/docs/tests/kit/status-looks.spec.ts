/**
 * The pills of the status family as a person sees them: one text size, digits
 * in the middle, an edge that can be seen, and a box where the words wrap.
 * CopyField beside them: its glyph on the first line, and a disabled one that
 * can be seen.
 */
import { expect, test, type Page } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

async function open(page: Page, id: string) {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl(`components-status-identity-${id}`));
  await page.locator("#storybook-root [data-slot]").first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
}

test("Components/Status & identity/ConnectionStatus · the offline pill sets its words at 13px", async ({
  page,
}) => {
  await open(page, "connectionstatus--offline");
  const size = await page
    .locator('#storybook-root [data-slot="connection-status"] button')
    .first()
    .evaluate((el) => getComputedStyle(el).fontSize);
  expect(size).toBe("13px");
});

test("Components/Status & identity/CountBadge · digits stand in the middle of their badge", async ({
  page,
}) => {
  await open(page, "countbadge--all-variants");
  const off = await page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="count-badge"]')].map((badge) => {
      const box = badge.getBoundingClientRect();
      const label = badge
        .querySelector('[data-slot="status-pill-label"]')!
        .getBoundingClientRect();
      return {
        // Trimmed to its capitals, or the line box would be what is centred.
        trimmed: label.height < parseFloat(getComputedStyle(badge).fontSize),
        by: Math.abs(label.top + label.height / 2 - box.top - box.height / 2),
      };
    }),
  );
  expect(off.length).toBeGreaterThan(0);
  for (const { trimmed, by } of off) {
    expect(trimmed).toBe(true);
    expect(by).toBeLessThanOrEqual(0.5);
  }
});

test("Components/Status & identity/StatusPill · a status that wraps stands in a box, one line in a pill", async ({
  page,
}) => {
  await open(page, "statuspill--states");
  const pills = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-slot="status-pill"][data-intent="status"]',
      ),
    ].map((el) => ({
      height: el.getBoundingClientRect().height,
      radius: parseFloat(getComputedStyle(el).borderTopLeftRadius),
    })),
  );
  const lines = pills.filter((p) => p.height <= 28);
  const boxes = pills.filter((p) => p.height > 32);
  expect(lines.length).toBeGreaterThan(0);
  expect(boxes.length).toBeGreaterThan(0);
  for (const p of lines) expect(p.radius).toBeGreaterThanOrEqual(p.height / 2);
  for (const p of boxes) expect(p.radius).toBeLessThan(p.height / 2);
});

for (const width of [390, 1440])
  test(`Components/Status & identity/StatusPill · a squeezed column keeps its words whole, and a word too long for its box still breaks, ${width}`, async ({
    page,
  }) => {
    await open(page, "statuspill--states");
    await page.setViewportSize({ width, height: 900 });
    const seen = await page.evaluate(() => {
      const pills = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="status-pill"][data-intent="status"]',
        ),
      ];
      const lines = (label: Element) =>
        Math.round(
          label.getBoundingClientRect().height /
            (1.25 * parseFloat(getComputedStyle(label).fontSize)),
        );
      const root = document.querySelector("#storybook-root")!;
      const host = root.appendChild(document.createElement("div"));
      const out = [];
      for (const size of ["sm", "md"]) {
        const pill = pills.find((p) => p.dataset.size === size);
        if (!pill) continue;
        // An auto-layout table with no room to spare: a column takes the least
        // width its content allows.
        host.innerHTML =
          '<table style="width:1px"><tr><td></td><td>Name</td></tr></table>';
        const copy = pill.cloneNode(true) as HTMLElement;
        const label = copy.querySelector('[data-slot="status-pill-label"]')!;
        label.textContent = "Onboarding";
        host.querySelector("td")!.append(copy);
        const one = { height: copy.offsetHeight, lines: lines(label) };
        label.textContent = "In Prüfung";
        const two = lines(label);
        // A word longer than its box.
        host.innerHTML = '<div style="width:72px"></div>';
        label.textContent = "Vorstandsbeschlussvorlage";
        host.firstElementChild!.append(copy);
        const [box, words] = [copy, label].map((el) =>
          el.getBoundingClientRect(),
        );
        out.push({
          size,
          one,
          two,
          long: {
            width: box!.width,
            lines: lines(label),
            out: words!.right - box!.right,
            clipped: label.scrollWidth - label.clientWidth,
          },
        });
      }
      host.remove();
      return out;
    });
    expect(seen.map((s) => s.size)).toContain("sm");
    for (const { size, one, two, long } of seen) {
      expect(one.lines, size).toBe(1);
      expect(one.height, size).toBe(size === "sm" ? 22 : 28);
      expect(two, size).toBeLessThanOrEqual(2);
      expect(long.width, size).toBeLessThanOrEqual(72);
      expect(long.lines, size).toBeGreaterThan(1);
      expect(long.out, size).toBeLessThan(0);
      expect(long.clipped, size).toBeLessThanOrEqual(0);
    }
  });

test("Components/Status & identity/StatusPill · the mark stands in the middle of the first line", async ({
  page,
}) => {
  await open(page, "statuspill--states");
  const off = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-slot="status-pill"][data-intent="status"]',
      ),
    ].flatMap((pill) => {
      const mark = pill.querySelector(
        '[data-slot="status-pill-icon"], [data-slot="status-pill-dot"]',
      );
      const label = pill.querySelector('[data-slot="status-pill-label"]')!;
      const [p, l] = [pill, label].map((el) => el.getBoundingClientRect());
      const line = 1.25 * parseFloat(getComputedStyle(label).fontSize);
      const m = mark?.getBoundingClientRect();
      return [
        // The words stand in the middle of the pill, the mark on their first line.
        l!.top + l!.height / 2 - p!.top - p!.height / 2,
        ...(m ? [m.top + m.height / 2 - l!.top - line / 2] : []),
      ];
    }),
  );
  expect(off.length).toBeGreaterThan(0);
  for (const by of off) expect(Math.abs(by)).toBeLessThanOrEqual(0.6);
});

test("Components/Status & identity/Badge · an outline has an edge", async ({
  page,
}) => {
  await open(page, "badge--all-variants");
  const outline = page
    .locator('[data-slot="badge"]', { hasText: /./ })
    .filter({ has: page.locator('[data-slot="status-pill-label"]') });
  const edges = await outline.evaluateAll((els) =>
    els
      .map((el) => getComputedStyle(el))
      .filter((s) => /rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor))
      .map((s) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        const lum = (paint: string[]) => {
          for (const color of paint) {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
          }
          const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
            const c = v / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const page = getComputedStyle(document.body).backgroundColor;
        const [hi, lo] = [
          lum(["#fff", page]),
          lum(["#fff", page, s.borderTopColor]),
        ].sort((a, b) => b - a);
        return (hi! + 0.05) / (lo! + 0.05);
      }),
  );
  expect(edges.length).toBeGreaterThan(0);
  for (const edge of edges) expect(edge).toBeGreaterThanOrEqual(1.4);
});

test("Components/Actions/CopyField · the glyph stands on the first line, one line or several", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(storyUrl("components-actions-copyfield--long-content"));
  await page.getByTestId("copy-long-token").waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid^="copy-long-"]')].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.querySelector("span:last-child > span")!);
      const lines = [...range.getClientRects()];
      const box = el.getBoundingClientRect();
      const glyph = el.querySelector("svg")!.getBoundingClientRect();
      const first = lines[0]!;
      return {
        lines: new Set(lines.map((l) => Math.round(l.top))).size,
        off: glyph.top + glyph.height / 2 - first.top - first.height / 2,
        above: first.top - box.top,
        below: box.bottom - lines.at(-1)!.bottom,
      };
    }),
  );
  expect(fields.some((f) => f.lines > 1)).toBe(true);
  for (const f of fields) {
    expect(Math.abs(f.off)).toBeLessThanOrEqual(0.75);
    expect(Math.abs(f.above - f.below)).toBeLessThanOrEqual(1);
    expect(Math.abs(f.above - fields[0]!.above)).toBeLessThanOrEqual(1);
  }
});

test("Components/Actions/CopyField · a disabled field stands apart from the page in Dark", async ({
  page,
}) => {
  await page.goto(storyUrl("components-actions-copyfield--states", "Dark"));
  const off = page.locator('[data-testid$="-disabled"]').first();
  await off.waitFor();
  const [ground, own] = await off.evaluate((el) => [
    getComputedStyle(document.body).backgroundColor,
    getComputedStyle(el).backgroundColor,
  ]);
  expect(own).not.toBe(ground);
});

test("Components/Status & identity/Badge · a linked badge is underlined without a pointer", async ({
  page,
}) => {
  await open(page, "badge--linked");
  const word = page.locator('a[data-slot="badge"]').first();
  const lines = await word.evaluate((el) =>
    [el, ...el.querySelectorAll("*")].map(
      (e) => getComputedStyle(e).textDecorationLine,
    ),
  );
  expect(lines).toContain("underline");
});

test("Components/Status & identity/IdChip · a pending id is as tall as an assigned one", async ({
  page,
}) => {
  await open(page, "idchip--states");
  const heights = await page
    .locator('[data-slot="id-chip"]')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(1);
  expect(new Set(heights).size).toBe(1);
});

test("Components/Status & identity/StatusPill · the mark stands on the first line, one line or several", async ({
  page,
}) => {
  await open(page, "statuspill--states");
  const pills = await page
    .locator('[data-slot="status-pill"][data-intent="status"]')
    .evaluateAll((els) =>
      els.flatMap((el) => {
        const mark = el.querySelector("svg")?.getBoundingClientRect();
        const label = el.querySelector('[data-slot="status-pill-label"]')!;
        const range = document.createRange();
        range.selectNodeContents(label);
        const lines = [...range.getClientRects()];
        if (!mark) return [];
        const box = el.getBoundingClientRect();
        const middle = (r: DOMRect) => r.top + r.height / 2;
        return {
          lines: new Set(lines.map((l) => Math.round(l.top))).size,
          mark: Math.abs(middle(mark) - middle(lines[0]!)),
          // One line stands in the middle of its pill, as it always did.
          line: Math.abs(middle(lines[0]!) - middle(box)),
        };
      }),
    );
  expect(pills.some((p) => p.lines > 1)).toBe(true);
  for (const p of pills) {
    expect(p.mark).toBeLessThanOrEqual(0.75);
    if (p.lines === 1) expect(p.line).toBeLessThanOrEqual(0.75);
  }
});
