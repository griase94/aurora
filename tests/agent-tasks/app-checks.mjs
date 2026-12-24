/** What the app tasks' checks share: the app's own gates and its built server. */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** @typedef {import("../../scripts/agent-tasks.mjs").Helpers} Helpers */

/** The app's own gates. @param {Helpers} h */
export const gates = (h) => [
  h.passes("the type check passes", "pnpm", ["check"]),
  h.passes("the app builds", "pnpm", ["build"]),
];

/** The screen check that ships with the package, over these files. @param {Helpers} h @param {string[]} files */
export const screenCheck = (h, files) =>
  h.passes("the screen check passes", "pnpm", [
    "exec",
    "aurora-skills",
    "check-screen",
    ...files,
  ]);

/** @param {Helpers} h @param {RegExp} where */
export const changedSource = (h, where = /./) =>
  h
    .changed()
    .filter((f) => /^src\/.*\.(svelte|ts|css)$/.test(f) && where.test(f));

/** Runs `use` against the built app. @template T @param {Helpers} h @param {(url: string) => Promise<T>} use @returns {Promise<T>} */
export async function served(h, use) {
  const port = await new Promise((done) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = /** @type {import("node:net").AddressInfo} */ (
        s.address()
      );
      s.close(() => done(port));
    });
  });
  const url = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ["build"], {
    cwd: h.dir,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      ORIGIN: url,
    },
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 50; i++) {
      try {
        await fetch(url);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    return await use(url);
  } finally {
    app.kill();
  }
}

/** The opening tags of these elements: an attribute's value may hold a ">". @param {string} html @param {string} names */
export const tags = (html, names) =>
  html.match(new RegExp(`<(?:${names})\\b(?:[^>"]|"[^"]*")*>`, "g")) ?? [];

/** What the element with this id says, its children's words included. @param {string} html @param {string} id */
function says(html, id) {
  const open =
    id && tags(html, "[a-z][\\w-]*").find((t) => t.includes(` id="${id}"`));
  if (!open) return "";
  const name = /^<([\w-]+)/.exec(open)?.[1];
  const from = html.indexOf(open) + open.length;
  let depth = 1;
  for (const m of html
    .slice(from)
    .matchAll(new RegExp(`<(/?)${name}\\b`, "g"))) {
    depth += m[1] ? -1 : 1;
    if (!depth)
      return html
        .slice(from, from + m.index)
        .replace(/<!--[\s\S]*?-->|<[^>]*>/g, "")
        .trim();
  }
  return "";
}

/**
 * How many fields a refused page marks as wrong and explains: elements with
 * aria-invalid whose description says something the page before the post did
 * not say there, so a hint alone is no message. A group of radios and its
 * radios, described by the same ids, count once.
 * @param {string} html the refused page @param {string} before the page as it was first served
 */
export const explained = (html, before) =>
  new Set(
    tags(html, "[a-z][\\w-]*")
      .filter((tag) => /\saria-invalid="true"/.test(tag))
      .map((tag) => /\saria-describedby="([^"]+)"/.exec(tag)?.[1] ?? "")
      .filter((ids) =>
        ids.split(/\s+/).some((id) => {
          const text = says(html, id);
          return text && text !== says(before, id);
        }),
      ),
  ).size;

/** Whether the page at `url` links to `path`, however the link is written. @param {string} html @param {string} url @param {string} path */
export const links = (html, url, path) =>
  tags(html, "a").some((tag) => {
    const href = /\shref="([^"]+)"/.exec(tag)?.[1];
    return (
      href !== undefined && new URL(href, `${url}/`).href === `${url}${path}`
    );
  });

/** The raw control a file's markup draws itself, or "". A hidden input draws nothing. @param {string} source */
export const rawControl = (source) =>
  source
    .replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "")
    .match(
      /<(input(?![^>]*type="hidden")|select|textarea|table|button)\b/,
    )?.[0] ?? "";

/** All CSS the build wrote. @param {Helpers} h */
export function builtCss(h) {
  const dir = join(h.dir, "build/client");
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".css"))
    .map((f) => readFileSync(join(dir, f), "utf8"))
    .join("\n");
}

/** The class names in a file's markup that no rule of the build answers to. @param {string} source @param {string} css */
export function deadClasses(source, css) {
  const markup = source
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "");
  const own = source.match(/<style[\s\S]*?<\/style>/)?.[0] ?? "";
  const names = new Set(
    [...markup.matchAll(/\bclass="([^"{]*)"/g)].flatMap((m) =>
      m[1].split(/\s+/).filter(Boolean),
    ),
  );
  return [...names].filter((n) => {
    const escaped = n.replace(/[^\w-]/g, (c) => `\\${c}`);
    // the whole name: `.text-ink-500` is no rule for `text-ink-50`
    const rule = new RegExp(
      `\\.${escaped.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`,
    );
    return !rule.test(css) && !rule.test(own);
  });
}

/** Custom properties a file reads that neither it nor the build defines. @param {string} source @param {string} css */
export const unknownProperties = (source, css) => [
  ...new Set(
    [...source.matchAll(/(?:var\(|\()(--[\w-]+)/g)]
      .map((m) => m[1])
      .filter((p) => !`${css}\n${source}`.includes(`${p}:`)),
  ),
];
