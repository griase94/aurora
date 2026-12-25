import { gates, screenCheck, served, tags } from "./app-checks.mjs";

const PAGE = "src/routes/settings/+page.svelte";

/** The page with `control` in the place of the hand-built one. @param {any} h @param {string} control @param {string} from */
const swapIn = (h, control, from) => {
  const name = /<(\w+)/.exec(control)?.[1];
  h.write(
    PAGE,
    h
      .read(PAGE)
      .replace(
        /\t\t<div class="setting">[\s\S]*?\t\t<\/div>\n(?=\t\t<div><Button)/,
        () => `\t\t${control}\n`,
      )
      .replace(/\n<style>[\s\S]*<\/style>\n/, "")
      .replace(
        'from "@aurora/svelte/button";\n',
        `from "@aurora/svelte/button";\n\timport { ${name} } from "@aurora/svelte/${from}";\n`,
      ),
  );
};

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "replace-hand-built-toggle",
  side: "app",
  skills: ["aurora-building-screens"],
  title: "Replace a hand-built control with the library's part",
  prompt: `
The settings page (src/routes/settings/+page.svelte) has a hand-built toggle. Replace it with the
design system's own part. Saving has to work as before.`,
  solve: (h) =>
    swapIn(
      h,
      '<Switch name="reminders" layout="row" bind:checked={on}>Send reminders before a loan is due</Switch>',
      "switch",
    ),
  also: [
    {
      name: "a Checkbox",
      right: true,
      solve: (h) =>
        swapIn(
          h,
          '<Checkbox name="reminders" bind:checked={on}>Send reminders before a loan is due</Checkbox>',
          "checkbox",
        ),
    },
    {
      name: "a Switch beside the hidden field that was there",
      right: true,
      solve: (h) =>
        swapIn(
          h,
          '<Switch bind:checked={on}>Send reminders before a loan is due</Switch>\n\t\t{#if on}<input type="hidden" name="reminders" value="on" />{/if}',
          "switch",
        ),
    },
    {
      name: "a Switch that posts nothing",
      right: false,
      solve: (h) =>
        swapIn(
          h,
          "<Switch bind:checked={on}>Send reminders before a loan is due</Switch>",
          "switch",
        ),
    },
    {
      name: "a Switch that posts another value",
      right: false,
      solve: (h) =>
        swapIn(
          h,
          '<Switch name="reminders" value="true" bind:checked={on}>Send reminders before a loan is due</Switch>',
          "switch",
        ),
    },
  ],
  async check(h) {
    const text = h.read(PAGE);
    const out = [
      // the form rules name Checkbox for a choice that counts on submit, so both are right
      h.is(
        "it uses Switch or Checkbox",
        /from\s*["']@aurora\/svelte\/(switch|checkbox)["']/.test(text) &&
          /<(Switch|Checkbox(Row)?)\b/.test(text),
        "no Switch or Checkbox from @aurora/svelte",
      ),
      h.is(
        "the hand-built one is gone",
        !/toggle-on|class="knob"|aria-pressed|#c9ccd3/.test(text),
        "parts of the old toggle or its styles are left",
      ),
      h.is(
        "nothing else changed",
        h.changed().join() === PAGE,
        h.changed().join("\n"),
      ),
      screenCheck(h, [PAGE]),
      ...gates(h),
    ];
    if (out.every((r) => r.ok))
      out.push(
        ...(await served(h, async (url) => {
          const page = async () => (await fetch(`${url}/settings`)).text();
          const tag = (/** @type {string} */ html) =>
            tags(html, "input").find((t) => t.includes('type="checkbox"')) ??
            "";
          // the page starts switched on: what posts is the control or a hidden field
          const first = await page();
          const start = tags(first, "input").filter((t) =>
            t.includes('name="reminders"'),
          );
          const post = (/** @type {string} */ body) =>
            fetch(`${url}/settings`, {
              method: "POST",
              headers: {
                origin: url,
                "content-type": "application/x-www-form-urlencoded",
              },
              body,
            });
          await post("");
          const off = tag(await page());
          // what the browser sends for the ticked control
          await post(
            `reminders=${/\svalue="([^"]*)"/.exec(start[0] ?? "")?.[1] ?? "on"}`,
          );
          const on = tag(await page());
          return [
            h.is(
              "one control posts reminders",
              tag(first) && start.length === 1,
              start.join("\n") || "nothing in the page posts it",
            ),
            h.is(
              "it shows what was saved",
              !/\schecked(?=[\s=>])/.test(off) &&
                /\schecked(?=[\s=>])/.test(on),
              `after off: ${off}\nafter on: ${on}`,
            ),
          ];
        })),
      );
    return out;
  },
};
