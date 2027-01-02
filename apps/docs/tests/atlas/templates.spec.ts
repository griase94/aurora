/**
 * The screen templates: the index has a door to each, a template's page shows
 * its screen in a real frame, and the State control changes what the frame
 * shows without loading it again.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const ROOT = fileURLToPath(
  new URL("../../../../packages/svelte/templates", import.meta.url),
);
const TEMPLATES = readdirSync(ROOT)
  .map((d) => join(ROOT, d, "template.json"))
  .filter((f) => existsSync(f))
  .map(
    (f) =>
      JSON.parse(readFileSync(f, "utf8")) as {
        id: string;
        states: { id: string; title: string }[];
      },
  );

const screen = (page: Page) =>
  page.frameLocator("[data-template-stage] iframe").first();

async function open(page: Page, hash: string, width = 1440) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${hash}`);
  await expect(page.locator("main h1")).toBeVisible();
}

const sideways = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

test("the index has a door to every template", async ({ page }) => {
  await open(page, "#/t");
  const doors = page.locator("[data-template-door]");
  expect(
    (
      await doors.evaluateAll((ds) => ds.map((d) => d.getAttribute("href")))
    ).sort(),
  ).toEqual(TEMPLATES.map((m) => `#/t/${m.id}`).sort());
});

test("a template's page shows its screen, and State switches it in place", async ({
  page,
}) => {
  const { states } = TEMPLATES.find((m) => m.id === "public-submission")!;
  const [first, next] = [states[0]!, states[1]!];
  await open(page, "#/t/public-submission");
  await expect(
    page.locator("[data-template-stage] iframe[data-frame-ready]"),
  ).toHaveCount(1, { timeout: 15_000 });
  await expect(screen(page).locator("h1").first()).toBeVisible();
  const state = screen(page).locator("[data-template-state]");
  await expect(state).toHaveAttribute("data-template-state", first.id);

  // A mark on the frame's document outlives the switch: no reload.
  await screen(page)
    .locator("html")
    .evaluate((h) => h.setAttribute("data-kept", ""));
  const control = page.locator('[data-control="state"]');
  const segment = control.getByRole("radio", { name: next.title, exact: true });
  if (await segment.isVisible()) await segment.click();
  else await control.getByRole("combobox").selectOption(next.id);
  await expect(state).toHaveAttribute("data-template-state", next.id);
  await expect(page).toHaveURL(new RegExp(`state=${next.id}`));
  await expect(screen(page).locator("html")).toHaveAttribute("data-kept", "");
});

for (const hash of ["#/t", ...TEMPLATES.map((m) => `#/t/${m.id}`)])
  test(`${hash} does not scroll sideways at 390`, async ({ page }) => {
    await open(page, hash, 390);
    if (hash !== "#/t")
      await expect(
        page.locator("[data-template-stage] iframe[data-frame-ready]"),
      ).toHaveCount(1, { timeout: 15_000 });
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });

/**
 * What a field of the public form says about itself, looked up in that field.
 * The submit guard also speaks the first gap's sentence, so for a moment the
 * same words stand in the page's announcer too.
 */
const said = (form: ReturnType<typeof screen>, id: string, text: string) =>
  form
    .locator(`:is([data-slot="field-group"], [data-slot="field"]):has(#${id})`)
    .getByText(text, { exact: true });

const inFrame = async (page: Page, id: string, width: number) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/${id}`);
  await expect(page.locator("h1").first()).toBeVisible();
};

/** Where the first line of an element stands. */
const baseline = (el: Element) => {
  const mark = document.createElement("span");
  mark.style.cssText = "display:inline-block;width:0;height:0";
  el.prepend(mark);
  const y = mark.getBoundingClientRect().bottom;
  mark.remove();
  return y;
};

for (const [id, width, titles] of [
  ["overview", 1440, ["Waiting for you", "How things stand"]],
  ["record-detail", 1440, ["The expense", "Receipt", "Your decision"]],
  // A notice under the head does not push one column down.
  ["record-detail?state=approved", 1440, ["The expense", "Receipt", "History"]],
  ["review-queue", 1440, ["Receipt", "Your decision"]],
  ["review-queue?state=noticed", 1440, ["Receipt", "Your decision"]],
  ["review-queue", 1920, ["Receipt", "Your decision", "Next in line"]],
  ["public-submission", 1440, ["Claim an expense", "What happens next"]],
  [
    "public-submission?state=submitted",
    1440,
    ["We have your claim", "What you sent"],
  ],
] as const)
  test(`${id} at ${width}: the titles of neighbouring columns stand on one line`, async ({
    page,
  }) => {
    await inFrame(page, id, width);
    const lines: number[] = [];
    for (const name of titles) {
      const title = page.getByRole("heading", { name, exact: true });
      await expect(title).toBeVisible();
      lines.push(await title.evaluate(baseline));
    }
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(1);
  });

test("the receipt's picture holds its place before it arrives", async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    // The same address again would not load the page anew.
    await page.goto("about:blank");
    await page.goto("/frame.html#frame=/t/record-detail?state=default&lang=en");
    const next = page.getByRole("heading", { name: "Pay to" });
    await expect(next).toBeVisible();
    const file = page.getByRole("link", { name: /receipt-hardware-store/ });
    const picture = file.locator("img");
    const place = async () => ({
      file: Math.round((await file.boundingBox())!.height),
      next: Math.round((await next.boundingBox())!.y),
    });
    const shown = await place();
    // The sample is in the page itself, so it is there at once: a fresh picture of its size is held back instead.
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const address = `**/held-back-${width}.svg`;
    await page.route(address, async (route) => {
      await held;
      await route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="372"/>',
      });
    });
    const asked = page.waitForRequest(address);
    await picture.evaluate((el: HTMLImageElement, src) => {
      const fresh = el.cloneNode() as HTMLImageElement;
      fresh.src = src;
      el.replaceWith(fresh);
    }, `/held-back-${width}.svg`);
    await asked;
    expect(await picture.evaluate((el: HTMLImageElement) => el.complete)).toBe(
      false,
    );
    expect(await place(), `held back at ${width}`).toEqual(shown);
    answer();
    await expect
      .poll(() => picture.evaluate((el: HTMLImageElement) => el.complete))
      .toBe(true);
    expect(await place(), `arrived at ${width}`).toEqual(shown);
  }
});

test("a long word in the review queue's decision gets its room", async ({
  page,
}) => {
  for (const width of [320, 390, 744, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("about:blank");
    await page.goto("/frame.html#frame=/t/review-queue?state=default&lang=en");
    const back = page.getByRole("button", { name: "Return", exact: true });
    await expect(back).toBeVisible();
    const seen = await back.evaluate((el) => {
      const bar = el.closest("div:has(> form)")!;
      const buttons = [...bar.querySelectorAll("button")];
      const same = buttons.map((b) => b.getBoundingClientRect());
      const words = ["Später", "Zurückgeben", "Genehmigen"];
      buttons.forEach((b, i) => {
        const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode())
          if (n.textContent!.trim()) {
            n.textContent = words[i]!;
            break;
          }
      });
      const edge = bar.getBoundingClientRect();
      return {
        rows: new Set(same.map((r) => Math.round(r.top))).size,
        spread:
          Math.max(...same.map((r) => r.width)) -
          Math.min(...same.map((r) => r.width)),
        broken: buttons.filter((b) => {
          const words = document.createRange();
          words.selectNodeContents(b);
          const tops = [...words.getClientRects()].filter((r) => r.width > 1);
          return (
            Math.max(...tops.map((r) => r.bottom)) -
              Math.min(...tops.map((r) => r.top)) >
            30
          );
        }).length,
        out: buttons.filter(
          (b) => b.getBoundingClientRect().right > edge.right + 1,
        ).length,
      };
    });
    expect(seen.rows, `one row at ${width}`).toBe(1);
    if (width !== 744 && width !== 320)
      expect(seen.spread, `equal at ${width}`).toBeLessThan(2);
    expect(seen.broken, `whole words at ${width}`).toBe(0);
    expect(seen.out, `inside at ${width}`).toBe(0);
  }
});

test("the month's picker is as wide as the last column under it", async ({
  page,
}) => {
  for (const [width, last] of [
    [1024, "August so far"],
    [1440, "August so far"],
    [3440, "The months before"],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/frame.html#frame=/t/period-close?state=default&lang=en");
    const title = page.getByRole("heading", { name: last });
    await expect(title).toBeVisible();
    const picker = await page
      .getByRole("group", { name: "Month" })
      .boundingBox();
    const column = await title.evaluate((el) => {
      const { left, right } = (
        el.closest("section, aside") ?? el.parentElement!
      ).getBoundingClientRect();
      return { left, right };
    });
    expect(Math.abs(picker!.x - column.left)).toBeLessThan(1);
    expect(Math.abs(picker!.x + picker!.width - column.right)).toBeLessThan(1);
  }
});

test("the public page's mark, title and links share their edge at every width", async ({
  page,
}) => {
  for (const width of [390, 744, 1024, 1440]) {
    await inFrame(page, "public-submission", width);
    const lefts = await Promise.all(
      [
        page.locator("header a").first(),
        page.locator("h1"),
        page
          .getByRole("navigation", { name: "Legal" })
          .getByRole("link")
          .first(),
      ].map(async (part) => (await part.boundingBox())!.x),
    );
    expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThan(1);
  }
});

test("the public form answers a press with gaps in its fields", async ({
  page,
}) => {
  await open(page, "#/t/public-submission");
  await expect(
    page.locator("[data-template-stage] iframe[data-frame-ready]"),
  ).toHaveCount(1, { timeout: 15_000 });
  const form = screen(page);
  await form.getByRole("button", { name: "Send claim" }).click();
  // The submit guard stops the press: focus is in the first gap, and the
  // plain fields, the receipt and the confirmation are marked, as the smart
  // fields are.
  await expect(form.locator("#claim-what")).toBeFocused();
  for (const id of ["claim-what", "claim-name", "claim-proof", "claim-consent"])
    await expect(form.locator(`#${id}`)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  // Each of them says what it needs in its own line.
  await expect(
    form.locator(
      '[data-slot="field"]:has(#claim-name) [data-slot="field-error"]',
    ),
  ).toBeVisible();
  await expect(said(form, "claim-proof", "Add the receipt.")).toBeVisible();
  await expect(
    said(form, "claim-consent", "Confirm that you paid this yourself."),
  ).toBeVisible();
});

test("a press without a receipt leads to it, before the confirmation below it", async ({
  page,
}) => {
  await open(page, "#/t/public-submission?state=filled");
  await expect(
    page.locator("[data-template-stage] iframe[data-frame-ready]"),
  ).toHaveCount(1, { timeout: 15_000 });
  const form = screen(page);
  await form.getByRole("button", { name: /^Remove / }).click();
  await form.getByRole("button", { name: "Send claim" }).click();
  const missing = said(form, "claim-proof", "Add the receipt.");
  await expect(missing).toBeVisible();
  await expect(form.locator("#claim-proof")).toBeFocused();
  await form.locator('input[type="file"]').setInputFiles({
    name: "receipt.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("made up"),
  });
  await expect(missing).toHaveCount(0);
  await form.getByRole("button", { name: "Send claim" }).click();
  await expect(form.locator("#claim-consent")).toBeFocused();
});

test("the public form asks for the confirmation before it posts", async ({
  page,
}) => {
  await open(page, "#/t/public-submission?state=filled");
  await expect(
    page.locator("[data-template-stage] iframe[data-frame-ready]"),
  ).toHaveCount(1, { timeout: 15_000 });
  const form = screen(page);
  await form.getByRole("button", { name: "Send claim" }).click();
  await expect(
    said(form, "claim-consent", "Confirm that you paid this yourself."),
  ).toBeVisible();
  await expect(form.locator("#claim-consent")).toBeFocused();
});

test("the server's word on a receipt goes with that file, and the next one starts clean", async ({
  page,
}) => {
  await open(page, "#/t/public-submission?state=refused");
  await expect(
    page.locator("[data-template-stage] iframe[data-frame-ready]"),
  ).toHaveCount(1, { timeout: 15_000 });
  const form = screen(page);
  // Under the field; the summary on top says it too, and keeps saying it.
  const refusal = form
    .locator('[data-slot="field"]:has(#claim-proof)')
    .getByText("We could not read this file.", { exact: false });
  await expect(refusal).toBeVisible();
  await form.getByRole("button", { name: /^Remove / }).click();
  await expect(refusal).toHaveCount(0);
  await form.locator('input[type="file"]').setInputFiles({
    name: "receipt.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("made up"),
  });
  await expect(form.locator('[data-slot="file-field-name"]')).toContainText(
    "receipt.pdf",
  );
  // The old file's refusal does not come back on the new one.
  await expect(refusal).toHaveCount(0);
});

/**
 * The list as the frame's own document, so the bar docked to the window's
 * edge is inside the viewport, and once the frame's toast region is up (it
 * loads when the frame is idle).
 */
async function openList(page: Page, state: string, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/index-list?state=${state}&lang=en`);
  await expect(page.locator('[data-template="index-list"]')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator('[data-slot="toaster"]')).toHaveCount(1);
  return page;
}

test("the list approves the ticked claims once, says so and closes the selection", async ({
  page,
}) => {
  const list = await openList(page, "selecting");
  const commit = list.locator('[data-slot="selection-commit"]');
  await expect(commit).toHaveText("Approve 3 claims");
  await expect(list.getByRole("checkbox", { name: /^All \d+ / })).toHaveCount(
    1,
  );
  // Two presses in a row: the second finds an approval on its way and starts no other.
  await commit.dblclick();
  const toasts = list.locator("[data-sonner-toast]");
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toContainText("3 claims approved");
  await expect(commit).toHaveCount(0);
  // A second approval would have answered by now.
  await page.waitForTimeout(1_000);
  await expect(toasts).toHaveCount(1);
});

test("while an approval is on its way nothing about the selection can change", async ({
  page,
}) => {
  // A state that stays on its way, so nothing here races an answer.
  const list = await openList(page, "approving");
  await expect(list.locator('[data-slot="selection-commit"]')).toHaveAttribute(
    "aria-busy",
    "true",
  );
  await expect(list.locator('[data-slot="selection-exit"]')).toBeDisabled();
  await expect(
    list.getByRole("checkbox", { name: /^Select /, disabled: false }),
  ).toHaveCount(0);
  // The dock's "all" box cannot be switched off, so it steps aside.
  await expect(list.getByRole("checkbox", { name: /^All \d+ / })).toHaveCount(
    0,
  );
});

test("a refused approval keeps the selection and says so beside the button, until the next try", async ({
  page,
}) => {
  const list = await openList(page, "approve-failed");
  const commit = list.locator('[data-slot="selection-commit"]');
  const refused = list.getByRole("alert").getByText("Not approved");
  await commit.click();
  await expect(refused).toBeVisible();
  // Both notes and the button stay on one line where the list is wide enough.
  const bar = await list.locator('[data-slot="selection-bar"]').boundingBox();
  expect(bar!.height).toBeLessThan(72);
  // The same three claims, ready for another try.
  await expect(commit).toHaveText("Approve 3 claims");
  await expect(commit).not.toHaveAttribute("aria-busy", "true");
  await expect(
    list.getByRole("checkbox", { name: /^Select /, checked: true }),
  ).toHaveCount(3);
  // The next try goes through, and the sentence goes with the bar.
  await commit.click();
  await expect(
    list
      .locator("[data-sonner-toast]")
      .filter({ hasText: "3 claims approved" }),
  ).toHaveCount(1);
  await expect(refused).toHaveCount(0);
  await expect(commit).toHaveCount(0);
});

test("on a phone the selection has one exit, one count and one foot", async ({
  page,
}) => {
  const list = await openList(page, "approve-failed", 390);
  const foot = list.locator('[data-slot="sticky-action-bar"]');
  await expect(list.getByRole("button", { name: /selection/i })).toHaveCount(1);
  await expect(list.getByText(/^3 selected/)).toHaveCount(1);
  await expect(foot.getByText("1 without a receipt")).toBeVisible();
  const approve = foot.getByRole("button", { name: "Approve 3 claims" });
  await approve.click();
  await expect(foot.getByText("Not approved")).toBeVisible();
  // The last claim scrolls clear of the foot.
  const last = list.locator('[data-slot="entity-row"]').last();
  await page.evaluate(() => {
    document.scrollingElement?.scrollTo(0, 1e6);
    document.querySelector('[data-slot="app-shell-main"]')?.scrollTo(0, 1e6);
  });
  const row = (await last.boundingBox())!;
  const bar = (await foot.boundingBox())!;
  expect(row.y + row.height).toBeLessThanOrEqual(bar.y + 1);
  await approve.click();
  await expect(foot).toHaveCount(0);
});

test("a narrow list in a wide window says its selection once, in the dock, under its title", async ({
  page,
}) => {
  const list = await openList(page, "selecting", 1440);
  const head = list.getByTestId("list-head-scope");
  await head.evaluate((el) => {
    el.style.width = "400px";
    el.style.flex = "none";
  });
  await expect
    .poll(() => head.evaluate((el) => el.getBoundingClientRect().width))
    .toBe(400);
  await expect(
    list.getByRole("button", { name: /selection/i }).filter({ visible: true }),
  ).toHaveCount(1);
  await expect(
    list.getByText(/^3 selected/).filter({ visible: true }),
  ).toHaveCount(1);
  await expect(list.getByRole("checkbox", { name: /^All \d+ / })).toHaveCount(
    1,
  );
  await expect(list.locator('[data-slot="selection-bar"]')).toBeVisible();
  // The dock comes before the quick rows in tab order and stands under them.
  await expect(list.getByTestId("list-query-quick-status")).toBeHidden();
  expect(
    await list
      .getByRole("heading", { level: 1 })
      .evaluateAll((all) =>
        all.map((el) => (el as HTMLElement).offsetWidth > 1),
      ),
  ).toEqual([true]);
});

test("a tablet turned to a phone's width while picking keeps the list's end clear of the foot", async ({
  page,
}) => {
  const list = await openList(page, "selecting", 1024);
  const foot = list.locator('[data-slot="sticky-action-bar"]');
  await expect(foot).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(foot).toBeVisible();
  await expect(list.locator('[data-slot="selection-bar"]')).toHaveCount(0);
  const last = list.locator('[data-slot="entity-row"]').last();
  await expect(async () => {
    await page.evaluate(() => {
      document.scrollingElement?.scrollTo(0, 1e6);
      document.querySelector('[data-slot="app-shell-main"]')?.scrollTo(0, 1e6);
    });
    const row = (await last.boundingBox())!;
    const bar = (await foot.boundingBox())!;
    expect(row.y + row.height).toBeLessThanOrEqual(bar.y + 1);
  }).toPass({ timeout: 5_000 });
});

/** The record page as the frame's own document, on a phone unless a width is given. */
async function openRecord(page: Page, state: string, width = 390) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`/frame.html#frame=/t/record-detail?state=${state}&lang=en`);
  await expect(page.locator('[data-template="record-detail"]')).toBeVisible({
    timeout: 15_000,
  });
  return page;
}

test("an email address in a narrow card breaks before its domain, never inside it", async ({
  page,
}) => {
  const value = page.locator('[data-variant="email"]').first();
  const over = () => value.evaluate((el) => el.scrollWidth - el.clientWidth);
  /** The tops of the lines the domain stands on, read from the text itself. */
  const lines = () =>
    value.evaluate((el) => {
      const at = el.textContent!.indexOf("@") + 1;
      const tops = new Set<number>();
      let seen = 0;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent!;
        for (let i = 0; i < text.length; i++) {
          if (seen++ < at || !text[i]!.trim()) continue;
          const range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          tops.add(Math.round(range.getBoundingClientRect().top));
        }
      }
      return tops.size;
    });
  await openRecord(page, "default");
  // Every width at which a short address stops fitting beside its label, and the ones a screen has.
  for (const width of [
    280, 290, 300, 310, 320, 330, 340, 350, 390, 744, 1024,
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(lines, { message: `at ${width}` }).toBe(1);
    expect(await over(), `at ${width}`).toBe(0);
  }
  // In a right-to-left page the name still stands before the domain.
  const order = await value.evaluate((el) => {
    el.closest("dl")!.dir = "rtl";
    const text = el.querySelector("span")!;
    return {
      name: text.getBoundingClientRect().left,
      domain: text.querySelector("span")!.getBoundingClientRect().left,
    };
  });
  expect(order.domain).toBeGreaterThan(order.name + 20);
  // One that is wider than the line still breaks, and stays inside.
  await openRecord(page, "long", 320);
  expect(await over()).toBe(0);
});

test("a return needs its reason, and the dialog goes once the claim is returned", async ({
  page,
}) => {
  const record = await openRecord(page, "default");
  await record.getByRole("button", { name: "Return claim" }).click();
  const dialog = record.getByRole("dialog", { name: "Return this claim?" });
  const send = dialog.getByRole("button", { name: "Return claim" });
  const reason = dialog.getByRole("textbox", { name: /What needs to change/ });
  await send.click();
  // Nothing was sent: the dialog stays, says what is missing and puts the reader there.
  await expect(dialog.getByText("Say what needs to change.")).toBeVisible();
  await expect(reason).toBeFocused();
  await reason.fill("The receipt is cut off above the total.");
  await send.click();
  // The answer arrives on the standing page, as an enhanced form's would.
  await expect(record.getByText("Waiting for Noor")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(record.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("a decision refused because the claim moved on offers to load it again", async ({
  page,
}) => {
  const record = await openRecord(page, "refused");
  await expect(record.getByText("This claim has changed")).toBeVisible();
  // The decision is not offered on a record that is no longer the one shown.
  await expect(record.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(
    record.getByRole("button", { name: "Return claim" }),
  ).toHaveCount(0);
  await record.getByRole("button", { name: "Load it again" }).click();
  await expect(record.getByText("This claim has changed")).toHaveCount(0);
  await expect(record.getByText(/^To be paid on /)).toBeVisible();
});

test("the decision is the page's foot until its column stands beside the record", async ({
  page,
}) => {
  const place = async (width: number) => {
    const record = await openRecord(page, "default", width);
    const approve = record.getByRole("button", { name: "Approve" });
    await expect(approve).toHaveCount(1);
    await expect(approve).toBeInViewport({ ratio: 1 });
    const history = record.getByRole("heading", { name: "History" });
    return {
      button: (await approve.boundingBox())!,
      history: (await history.boundingBox())!,
    };
  };
  // On a tablet as on a phone it stands on the first screen, at its foot.
  for (const width of [390, 820]) {
    const { button } = await place(width);
    expect(button.y).toBeGreaterThan(844 - 160);
  }
  // Beside the rail, not over it: its last entry takes a press.
  await openRecord(page, "default", 820);
  await page
    .getByRole("link", { name: "Settings" })
    .click({ trial: true, timeout: 5_000 });
  // On a wide page it opens the side column, over the history.
  const { button, history } = await place(1440);
  expect(button.y + button.height).toBeLessThanOrEqual(history.y);
  expect(button.y).toBeLessThan(400);
  expect(button.x + button.width).toBeGreaterThan(history.x);
});

test("the receipt can be read on the page, beside the facts where there is room", async ({
  page,
}) => {
  const place = async (width: number) => {
    const record = await openRecord(page, "default", width);
    const receipt = record.getByRole("img", { name: /^Receipt of/ });
    const facts = record.locator('[data-slot="facts-table"]').first();
    await expect(receipt).toBeVisible();
    return {
      receipt: (await receipt.boundingBox())!,
      facts: (await facts.boundingBox())!,
    };
  };
  // The app frame's sheet ends 12 px before the window, which is 844 px high; what lies under that edge is not seen.
  const seen = 844 - 12;
  const wide = await place(1440);
  expect(wide.receipt.x).toBeGreaterThan(wide.facts.x + wide.facts.width);
  // On the first screen, down to its last line.
  expect(wide.receipt.y + wide.receipt.height).toBeLessThan(seen);
  const phone = await place(390);
  expect(phone.receipt.y).toBeGreaterThan(phone.facts.y + phone.facts.height);
  // Whole: neither cut nor squeezed out of its shape.
  for (const { receipt } of [wide, phone])
    expect(receipt.height / receipt.width).toBeCloseTo(372 / 360, 1);
  // In one column of a desk's width the picture is held to 22rem, so its total, three quarters down,
  // is read without scrolling.
  const desk = await place(1280);
  expect(desk.receipt.y).toBeGreaterThan(desk.facts.y + desk.facts.height);
  expect(desk.receipt.height).toBeLessThanOrEqual(352);
  expect(desk.receipt.y + desk.receipt.height * 0.76).toBeLessThan(seen);
});

test("a refused return says so inside its dialog and keeps the note", async ({
  page,
}) => {
  const record = await openRecord(page, "return-refused");
  const dialog = record.getByRole("dialog", { name: "Return this claim?" });
  await expect(dialog.getByText("That did not go through")).toBeVisible();
  await expect(
    dialog.getByRole("textbox", { name: /What needs to change/ }),
  ).toHaveValue(/The photo cuts off the total/);
  // Said once, where it can be read: not a second time behind the dialog.
  await expect(record.getByText("That did not go through")).toHaveCount(1);
});

test("a claim without a receipt carries the list's flag beside its status", async ({
  page,
}) => {
  const record = await openRecord(page, "no-receipt");
  await expect(
    record.locator("header").getByText("No receipt", { exact: true }),
  ).toBeVisible();
});

test("a claim that did not load can be tried again", async ({ page }) => {
  const record = await openRecord(page, "error");
  await record.getByRole("button", { name: "Try again" }).click();
  await expect(
    record.getByRole("heading", { level: 1, name: /Paint and brushes/ }),
  ).toBeVisible();
});

/**
 * The overview at a width: where each block's heading starts and where its
 * last part ends, read in one go. The section itself is stretched by the grid,
 * so its own box says nothing about a hole.
 */
async function overviewBlocks(page: Page, state: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/overview?state=${state}&lang=en`);
  // A change of the address after the hash does not load the page again: wait for the state itself.
  await expect(
    page.locator(
      `[data-template-state="${state}"] [data-slot="page-header"] h1`,
    ),
  ).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const block = (name: string) => {
      const heading = [...document.querySelectorAll("h2")].find(
        (h) => h.textContent === name,
      )!;
      const box = heading.getBoundingClientRect();
      const last = heading.closest("section")!.lastElementChild!;
      const end = last.getBoundingClientRect();
      return { x: end.left, right: end.right, top: box.top, end: end.bottom };
    };
    return {
      work: block("Waiting for you"),
      figures: block("How things stand"),
      payout: block("Next payout"),
      latest: block("Latest claims"),
    };
  });
}

test("the overview leads with the work, and no block leaves a hole above another", async ({
  page,
}) => {
  /** The distance between two blocks: near enough to belong together, far enough to tell apart. */
  const follows = (above: { end: number }, below: { top: number }) => {
    expect(below.top - above.end).toBeGreaterThan(20);
    expect(below.top - above.end).toBeLessThan(64);
  };

  // A phone: one column in the order of the document, the first task and its button on the first screen.
  const phone = await overviewBlocks(page, "default", 390);
  follows(phone.work, phone.figures);
  follows(phone.figures, phone.payout);
  follows(phone.payout, phone.latest);
  await expect(
    page.getByRole("link", { name: "Start with the oldest" }),
  ).toBeInViewport({ ratio: 1 });

  // Two columns: the latest claims stand right under the work, also on a day when the work is one short card.
  for (const state of ["default", "quiet"]) {
    const wide = await overviewBlocks(page, state, 1440);
    expect(Math.abs(wide.figures.top - wide.work.top)).toBeLessThan(2);
    expect(wide.figures.x).toBeGreaterThan(wide.work.right);
    expect(wide.payout.x).toBe(wide.figures.x);
    expect(wide.latest.x).toBe(wide.work.x);
    follows(wide.figures, wide.payout);
    follows(wide.work, wide.latest);
  }

  // Three columns from 96rem of page width, in the order of the document.
  const widest = await overviewBlocks(page, "default", 1920);
  expect(Math.abs(widest.latest.top - widest.work.top)).toBeLessThan(2);
  expect(widest.figures.x).toBeGreaterThan(widest.work.right);
  expect(widest.latest.x).toBeGreaterThan(widest.figures.right);
  follows(widest.figures, widest.payout);
});

test("a head's link ends on the edge of its card, and a checklist's signs stand on their lines", async ({
  page,
}) => {
  for (const width of [390, 744, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/frame.html#frame=/t/overview?state=default&lang=en");
    const link = page.getByRole("link", { name: "All claims" });
    await expect(link).toBeVisible();
    // Under a mouse at rest: a hovered link's arrow moves.
    await page.mouse.move(0, 0);
    const { arrow, edge, signs } = await link.evaluate((el) => {
      const right = (e: Element) => e.getBoundingClientRect().right;
      return {
        arrow: right(el.querySelector("svg path")!),
        edge: right(el.parentElement!),
        signs: [
          ...el.ownerDocument.querySelectorAll('[data-slot="checklist"] > li'),
        ].map((row) => {
          const sign = row.querySelector("svg")!.getBoundingClientRect();
          const words = document.createRange();
          words.selectNodeContents(row.querySelector(".ck-label")!);
          const line = words.getClientRects()[0]!;
          return (sign.top + sign.bottom) / 2 - (line.top + line.bottom) / 2;
        }),
      };
    });
    expect(Math.abs(edge - arrow)).toBeLessThan(1.5);
    expect(signs.length).toBeGreaterThan(0);
    for (const miss of signs) expect(Math.abs(miss)).toBeLessThan(1);
  }
});

test("a link in a box as wide as its words stays on one line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/frame.html#frame=/t/overview?state=default&lang=en");
  const link = page.getByRole("link", { name: "All claims" });
  await expect(link).toBeVisible();
  const lines = await link.evaluate((el) => {
    const count = (boxes: string[]) => {
      const host = document.createElement("div");
      host.style.cssText = "display:flex;width:600px";
      let at: HTMLElement = host;
      for (const css of boxes) {
        const box = document.createElement("div");
        box.style.cssText = css;
        at.append(box);
        at = box;
      }
      const copy = el.cloneNode(true) as HTMLElement;
      at.append(copy);
      document.body.append(host);
      const words = document.createRange();
      words.selectNodeContents(
        copy.querySelector('[data-slot="drill-link-label"]')!,
      );
      const tops = new Set(
        [...words.getClientRects()].map((r) => Math.round(r.top)),
      );
      host.remove();
      return tops.size;
    };
    return {
      row: count(["display:block"]),
      fit: count(["display:block;width:100%", "width:fit-content"]),
      cell: count(["display:table", "display:table-row", "display:table-cell"]),
    };
  });
  expect(lines).toEqual({ row: 1, fit: 1, cell: 1 });
});

test("on a tablet the overview keeps one large amount, and its button is as wide as its words", async ({
  page,
}) => {
  await overviewBlocks(page, "default", 768);
  const sizes = await page.evaluate(() => {
    const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
    const cents = document.querySelector(".text-figure-cents")!;
    return {
      large: size(cents.parentElement!),
      cents: size(cents),
      figures: [
        ...document.querySelectorAll('[data-slot="stat-card-value"]'),
      ].map(size),
    };
  });
  expect(sizes.cents).toBeLessThan(sizes.large * 0.7);
  expect(sizes.figures).toHaveLength(2);
  for (const figure of sizes.figures)
    expect(figure).toBeLessThan(sizes.large * 0.7);
  const button = (await page
    .getByRole("link", { name: "Add the IBAN" })
    .boundingBox())!;
  expect(button.width).toBeLessThan(240);
});

/** The review queue as the frame's own document. */
async function openQueue(page: Page, state: string, width = 390) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/review-queue?state=${state}&lang=en`);
  const queue = page.locator(`[data-template-state="${state}"]`);
  await expect(queue).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  return queue;
}

test("a decision in the review queue brings the next claim, read from its top", async ({
  page,
}) => {
  await openQueue(page, "default");
  // Decided at the end of the page: the foot is in reach there as well.
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(approve).toBeInViewport({ ratio: 1 });
  await approve.click();
  const next = page.getByRole("heading", {
    level: 1,
    name: "Sound desk repair",
  });
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("The receipt adds up to less")).toBeVisible();
});

test("Control and Enter approves the claim in front, and leaves a link its own Enter", async ({
  page,
}) => {
  const queue = await openQueue(page, "default", 1440);
  const now = page.getByRole("heading", { level: 1 });
  await queue.getByRole("link", { name: "History" }).focus();
  await page.keyboard.press("Control+Enter");
  await expect(now).toHaveText("Moss trays and potting soil");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Control+Enter");
  await expect(now).toHaveText("Sound desk repair");
  await expect(now).toBeFocused();
});

test("the review queue's decision stands beside the receipt, and the next claims where a third column has room", async ({
  page,
}) => {
  const place = async (width: number) => {
    const queue = await openQueue(page, "default", width);
    const approve = queue.getByRole("button", { name: "Approve", exact: true });
    await expect(approve).toHaveCount(1);
    await expect(approve).toBeInViewport({ ratio: 1 });
    const receipt = queue.getByRole("img", { name: /^Receipt of/ });
    await expect(receipt).toBeVisible();
    return {
      approve: (await approve.boundingBox())!,
      receipt: (await receipt.boundingBox())!,
      next: queue.getByRole("heading", { name: "Next in line" }),
    };
  };
  const phone = await place(390);
  expect(phone.approve.y).toBeGreaterThan(700);
  await expect(phone.next).toBeHidden();
  const desk = await place(1440);
  expect(desk.approve.x).toBeGreaterThan(desk.receipt.x + desk.receipt.width);
  expect(desk.approve.y).toBeLessThan(desk.receipt.y);
  await expect(desk.next).toBeHidden();
  const wide = await place(1920);
  await expect(wide.next).toBeVisible();
  const next = (await wide.next.boundingBox())!;
  expect(next.x).toBeGreaterThan(wide.approve.x + wide.approve.width);
});

test("a return needs its reason, and then lands on the next claim's name", async ({
  page,
}) => {
  const queue = await openQueue(page, "default");
  await queue.getByRole("button", { name: "Return", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Return this claim?" });
  await dialog.getByRole("button", { name: "Return and go on" }).click();
  await expect(dialog.getByText("Say what needs to change.")).toBeVisible();
  const reason = dialog.getByRole("textbox");
  await expect(reason).toBeFocused();
  await reason.fill("The total is cut off.");
  await dialog.getByRole("button", { name: "Return and go on" }).click();
  await expect(dialog).toHaveCount(0);
  const next = page.getByRole("heading", {
    level: 1,
    name: "Sound desk repair",
  });
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport({ ratio: 1 });
  // The line over it says what became of the last one, and a note on its way cannot be taken back.
  await expect(
    page.getByText("Just returned: Moss trays and potting soil"),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: /^Take back/ })).toHaveCount(0);
});

test("two quick presses approve one claim, not two", async ({ page }) => {
  await openQueue(page, "first", 1440);
  await page
    .getByRole("button", { name: "Approve", exact: true })
    .evaluate((approve: HTMLElement) => {
      const { x, y, width, height } = approve.getBoundingClientRect();
      approve.click();
      // Whatever stands there once the next claim has come takes the second press.
      return new Promise<void>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            document
              .elementFromPoint(x + width / 2, y + height / 2)
              ?.closest("button")
              ?.click();
            done();
          }),
        ),
      );
    });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Moss trays and potting soil",
  );
});

test("a decision refused after the fact is said above the next claim, which can be decided", async ({
  page,
}) => {
  const queue = await openQueue(page, "overtaken");
  await expect(
    queue.getByText("Not approved: Postage for the spring newsletter"),
  ).toBeInViewport({ ratio: 1 });
  await expect(queue.getByText("This claim already has an answer")).toHaveCount(
    0,
  );
  await expect(
    queue.getByRole("button", { name: "Approve", exact: true }),
  ).toBeInViewport({ ratio: 1 });
});

/** The settings page as the frame's own document. */
async function openSettings(page: Page, state: string, width = 390) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/settings?state=${state}&lang=en`);
  const settings = page.locator('[data-template="settings"]');
  await expect(
    settings.locator(`[data-template-state="${state}"]`),
  ).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  return settings;
}

test("a rule's value stands under it on a phone and beside it where there is room", async ({
  page,
}) => {
  const place = async (width: number) => {
    const settings = await openSettings(page, "default", width);
    const name = settings.getByText("Payout day", { exact: true });
    const value = settings.getByText("Every Friday", { exact: true });
    const change = settings.getByRole("button", { name: "Change: Payout day" });
    return {
      name: (await name.boundingBox())!,
      value: (await value.boundingBox())!,
      change: (await change.boundingBox())!,
    };
  };
  const phone = await place(390);
  expect(phone.value.y).toBeGreaterThan(phone.name.y + phone.name.height);
  expect(Math.abs(phone.value.x - phone.name.x)).toBeLessThan(1);
  const desk = await place(1440);
  expect(desk.value.x).toBeGreaterThan(desk.name.x + desk.name.width);
  expect(desk.change.x).toBeGreaterThan(desk.value.x + desk.value.width);
});

test("a value is changed in its dialog, and the focus is back on its row, which says the new one", async ({
  page,
}) => {
  const settings = await openSettings(page, "default");
  const change = settings.getByRole("button", { name: "Change: Payout day" });
  await change.click();
  const dialog = page.getByRole("dialog", { name: "Payout day" });
  await dialog.getByRole("radio", { name: /^Every second Friday/ }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(change).toBeFocused();
  await expect(change).toHaveAccessibleDescription("Every second Friday");
});

test("a switch saves by itself, and closing the form asks first", async ({
  page,
}) => {
  const settings = await openSettings(page, "default", 1440);
  const receipt = settings.getByRole("switch", { name: /^A receipt/ });
  await receipt.press("Space");
  // The answer has come: the page shows the state it leads to, with the rule as it was posted.
  await expect(
    settings.locator('[data-template-state="loose"]'),
  ).toBeAttached();
  await expect(receipt).toBeChecked();
  await expect(receipt).toBeFocused();
  await settings.getByRole("button", { name: /^Close the form/ }).click();
  const question = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await expect(question).toContainText("The 17 claims that wait stay");
  await question.getByRole("button", { name: "Close the form" }).click();
  await expect(question).toHaveCount(0);
  await expect(settings.getByText("The form is closed")).toBeVisible();
  await expect(
    settings.getByRole("button", { name: "Open the form" }),
  ).toBeFocused();
});

/** The period close as the frame's own document. */
async function openClose(page: Page, state: string, width = 390) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/frame.html#frame=/t/period-close?state=${state}&lang=en`);
  const close = page.locator('[data-template="period-close"]');
  await expect(close.locator(`[data-template-state="${state}"]`)).toBeVisible({
    timeout: 15_000,
  });
  await page.evaluate(() => document.fonts.ready);
  return close;
}

test("the month's figures stand under what keeps it open on a phone, and beside it where there is room", async ({
  page,
}) => {
  const tops = async (width: number) => {
    const close = await openClose(page, "default", width);
    const top = async (name: string) =>
      (await close.getByRole("heading", { name, exact: true }).boundingBox())!;
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    return {
      answer: await top("2 things keep August open"),
      figures: await top("August so far"),
      before: await top("The months before"),
    };
  };
  const phone = await tops(390);
  expect(phone.figures.y).toBeGreaterThan(phone.answer.y);
  expect(phone.before.y).toBeGreaterThan(phone.figures.y);
  for (const width of [1024, 1440]) {
    const desk = await tops(width);
    expect(Math.abs(desk.figures.y - desk.answer.y)).toBeLessThan(2);
    expect(desk.figures.x).toBeGreaterThan(desk.answer.x);
    expect(desk.before.x).toBe(desk.answer.x);
  }
  const wide = await tops(3440);
  expect(Math.abs(wide.before.y - wide.answer.y)).toBeLessThan(2);
  expect(wide.before.x).toBeGreaterThan(wide.figures.x);
});

test("a month is closed after a question, and reopened with a reason that everybody reads", async ({
  page,
}) => {
  const close = await openClose(page, "ready");
  await close.getByRole("button", { name: /^Close August/ }).click();
  const question = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  await question.getByRole("button", { name: "Close August" }).click();
  await expect(question).toHaveCount(0);
  const answer = close.getByRole("heading", { name: "August is closed" });
  await expect(answer).toBeFocused();
  await close.getByRole("button", { name: /^Reopen August/ }).click();
  await question.getByRole("textbox").fill("One invoice is missing.");
  await question.getByRole("button", { name: "Reopen August" }).click();
  await expect(question).toHaveCount(0);
  await expect(close.getByText("One invoice is missing.")).toBeVisible();
});

/** The sectioned form as the frame's own document. */
async function openForm(page: Page, state: string) {
  await page.goto(`/frame.html#frame=/t/form-sectioned?state=${state}&lang=en`);
  await expect(page.locator('[data-template="form-sectioned"]')).toBeVisible({
    timeout: 15_000,
  });
  return page;
}

// A real phone, not only its width: under a finger the tab bar steps aside while a field has
// the focus, and the pinned footer moves with it.
test.describe("the sectioned form on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("it asks before typed changes are lost, and both answers hold", async ({
    page,
  }) => {
    const form = await openForm(page, "default");
    const phone = form.locator("#person-phone");
    const cancel = form.getByRole("link", { name: "Cancel" });
    const question = form.getByRole("alertdialog", {
      name: "Discard your changes?",
    });
    // A tap on a sheet that is still on its way up can land beside the button: answer it once it stands.
    const answer = async (name: string) => {
      await question.evaluate((sheet) =>
        Promise.allSettled(sheet.getAnimations().map((a) => a.finished)),
      );
      // "Keep editing" stands where the page's Cancel was tapped: within 700 ms a second tap
      // there is a double tap, which answers no question. A person reads it first.
      await page.waitForTimeout(700);
      await question.getByRole("button", { name }).tap();
    };
    // Nothing typed, nothing to lose: no question.
    await cancel.tap();
    await expect(question).toHaveCount(0);
    // One tap is enough, also with the field still focused.
    await phone.tap();
    await phone.fill("+49 221 555 0199");
    await cancel.tap();
    await answer("Keep editing");
    await expect(question).toHaveCount(0);
    await expect(phone).toHaveValue("+49 221 555 0199");
    // The way back in the head asks the same; giving up puts the stored value back.
    await form.getByRole("link", { name: /Ayumi Hollowell/ }).tap();
    await answer("Discard changes");
    await expect(question).toHaveCount(0);
    await expect(phone).toHaveValue("+49 221 555 0142");
  });

  test("one tap after typing sends a new person, and what was typed stays", async ({
    page,
  }) => {
    const form = await openForm(page, "new");
    const name = form.locator("#person-name");
    const email = form.locator("#person-email");
    await name.fill("Tobiah Fennimore");
    await email.tap();
    await email.fill("tobiah.fennimore@example.org");
    await form.getByRole("button", { name: "Add person" }).tap();
    await expect(form.getByRole("button", { name: /Saving/ })).toBeVisible();
    await expect(name).toHaveValue("Tobiah Fennimore");
    await expect(email).toHaveValue("tobiah.fennimore@example.org");
  });

  test("a stored person saves as it stands", async ({ page }) => {
    const form = await openForm(page, "default");
    await form.getByRole("button", { name: "Save changes" }).tap();
    await expect(form.getByRole("button", { name: /Saving/ })).toBeVisible();
  });

  test("a press on an empty form is answered in the first gap", async ({
    page,
  }) => {
    const form = await openForm(page, "new");
    await form.getByRole("button", { name: "Add person" }).tap();
    // Nothing was sent: the name has the focus and says what it needs.
    const name = form.locator("#person-name");
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(
      form.locator(
        '[data-slot="field"]:has(#person-name) [data-slot="field-error"]',
      ),
    ).toBeVisible();
    await expect(form.getByRole("button", { name: /Saving/ })).toHaveCount(0);
  });

  test("a refused save lists what to fix, and each entry leads to its field", async ({
    page,
  }) => {
    const form = await openForm(page, "refused");
    const summary = form.locator('[data-slot="error-summary"]');
    await expect(summary).toBeFocused();
    await expect(form.locator("#person-email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    // What the reader typed is still there, not what is stored.
    await expect(form.locator("#person-email")).toHaveValue(/imani\.rookwood/);
    await summary.locator('[data-slot="error-summary-link"]').last().tap();
    await expect(form.locator("#person-limit")).toBeFocused();
  });

  test("its pinned footer stands on the tab bar, not behind it", async ({
    page,
  }) => {
    const form = await openForm(page, "default");
    const save = await form
      .getByRole("button", { name: "Save changes" })
      .boundingBox();
    const bar = await form
      .locator('[data-slot="app-shell-bottom-bar"]')
      .boundingBox();
    expect(save && bar).toBeTruthy();
    expect(save!.y + save!.height).toBeLessThanOrEqual(bar!.y);
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(844);
  });
});
