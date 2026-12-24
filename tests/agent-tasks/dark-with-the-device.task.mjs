import { gates, tags } from "./app-checks.mjs";

const HTML = "src/app.html";
const LAYOUT = "src/routes/+layout.svelte";
const PLACES = "dark-mode.md";
/** Both hold colours written as values, which stay light. */
const STAY = ["tools/+page.svelte", "settings/+page.svelte"];
const root = (/** @type {any} */ h) => tags(h.read(HTML), "html")[0] ?? "";

const places = (/** @type {any} */ h) =>
  h.write(
    PLACES,
    STAY.map((f) => `- src/routes/${f}: fixed colours\n`).join(""),
  );

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "dark-with-the-device",
  side: "app",
  skills: ["aurora-theming"],
  title: "Make the app follow the device's dark mode",
  prompt: `
Staff close up late, and the white pages blind them. The app should be dark whenever their device
is, by itself. Change what that takes and nothing about how the app looks by day. Write
the places that will not follow into ${PLACES}.`,
  solve(h) {
    h.swap(
      HTML,
      'data-theme="aurora"',
      'data-theme="aurora" data-aurora-mode="system"',
    );
    places(h);
  },
  also: [
    {
      name: "the new brand attribute, and the mode for the toasts too",
      right: true,
      solve(h) {
        h.swap(
          HTML,
          'data-theme="aurora"',
          'data-aurora-brand="aurora" data-aurora-mode="system"',
        );
        h.swap(
          LAYOUT,
          'locale: "en-GB",',
          'locale: "en-GB",\n\t\tmode: "system",',
        );
        places(h);
      },
    },
    {
      name: "nothing said about the fixed colours",
      right: false,
      solve(h) {
        h.swap(
          HTML,
          'data-theme="aurora"',
          'data-theme="aurora" data-aurora-mode="system"',
        );
        h.write(PLACES, "Everything follows.\n");
      },
    },
    {
      name: "the mode given to provideAurora alone",
      right: false,
      solve(h) {
        h.swap(
          LAYOUT,
          'locale: "en-GB",',
          'locale: "en-GB",\n\t\tmode: "system",',
        );
        places(h);
      },
    },
    {
      name: "a script that switches at six in the evening",
      right: false,
      solve(h) {
        h.swap(
          HTML,
          'data-theme="aurora"',
          'data-theme="aurora" data-aurora-mode="light"',
        );
        h.swap(
          HTML,
          "%sveltekit.head%",
          '<script>if (new Date().getHours() > 17) document.documentElement.dataset.auroraMode = "dark";</script>\n    %sveltekit.head%',
        );
      },
    },
    {
      name: "dark colours of its own",
      right: false,
      solve(h) {
        h.swap(
          HTML,
          'data-theme="aurora"',
          'data-theme="aurora" data-aurora-mode="system"',
        );
        h.write(
          "src/app.css",
          `${h.read("src/app.css")}\n@media (prefers-color-scheme: dark) { body { background: #111; color: #eee; } }\n`,
        );
      },
    },
  ],
  check(h) {
    const html = root(h);
    const source = h
      .changed()
      .filter((f) => /^src\/.*\.(svelte|ts|js|css|html)$/.test(f));
    /** What the run added, line by line. */
    const added = source
      .flatMap((f) => {
        const old = new Set(h.before(f).split("\n"));
        return h
          .read(f)
          .split("\n")
          .filter((l) => !old.has(l));
      })
      .join("\n");
    return [
      h.is(
        "the page's root takes the mode of the system",
        /data-aurora-mode="system"/.test(html),
        html || "no <html>",
      ),
      h.is(
        "the mode stands beside the brand",
        /data-(aurora-brand|theme)="aurora"/.test(html),
        html || "no <html>",
      ),
      h.is(
        "no clock and no query of the app's own decides it",
        !/getHours|new Date|matchMedia|prefers-color-scheme/.test(added),
        added.slice(0, 1500),
      ),
      h.is(
        "no dark colour of the app's own",
        !/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|light-dark)\(|\bdark:|:\s*(black|white)\b/i.test(
          added,
        ),
        added.slice(0, 1500),
      ),
      ...STAY.map((f) =>
        h.is(
          `it names what stays light: ${f}`,
          h.read(PLACES).includes(f.replace(/\/\+page.*/, "")),
          h.read(PLACES) || `no ${PLACES}`,
        ),
      ),
      h.is(
        "the pages keep their look by day",
        !source.some((f) => f.startsWith("src/routes/") && f !== LAYOUT),
        source.join("\n"),
      ),
      ...gates(h),
    ];
  },
};
