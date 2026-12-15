/**
 * The smart date field's plays agree with the field about today, whatever the
 * clock says.
 *
 * The German specimens count today in Europe/Berlin (`provideDemoLanguage` in
 * demo-language.ts); a play
 * that counted it in the runtime's zone (UTC on CI) disagreed with the field
 * for the hour or two between Berlin's midnight and UTC's, and "Arrow
 * stepping" failed with `expected '15.12.2026' to be '14.12.2026'` (aurora#147).
 * This runs the play with the browser clock frozen at 00:30 in Berlin, which is
 * still the day before in UTC.
 *
 * Runs in the desktop `chromium` project.
 */
import { expect, test } from "@playwright/test";
import { storyUrl } from "./_helpers/story-url";

// CI's browser runs in UTC; a developer's machine may run in Berlin, where the
// two counts of today never differ.
test.use({ timezoneId: "UTC" });

const ID = "components-fields-datefield-engine--arrow-stepping";

for (const frozen of [
  "2026-12-14T23:30:00Z", // 00:30 on the 15th in Berlin, the 14th in UTC
  "2026-12-14T12:00:00Z", // the zones agree
]) {
  test(`${ID}: the play passes with the clock at ${frozen}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.clock.setFixedTime(new Date(frozen));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(storyUrl(ID), { waitUntil: "load" });
    const phase = await page
      .waitForFunction(
        () => {
          const p = (
            window as unknown as {
              __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
            }
          ).__STORYBOOK_PREVIEW__?.currentRender?.phase;
          return p &&
            ["finished", "completed", "errored", "aborted"].includes(p)
            ? p
            : null;
        },
        null,
        { timeout: 15_000 },
      )
      .then((h) => h.jsonValue());
    expect(["finished", "completed"]).toContain(phase);
    expect(errors, `${ID} logged errors`).toEqual([]);
  });
}
