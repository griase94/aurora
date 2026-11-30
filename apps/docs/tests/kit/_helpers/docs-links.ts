/**
 * The links-and-citations check of one docs page (links.spec.ts explains what
 * it checks and why), shared by links.spec.ts and, under KIT_MECHANICS, by
 * docs-pages.spec.ts, so both arms run the identical check.
 */
import { expect, type Page, type TestInfo } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const STATIC_DIR = process.env["KIT_STATIC_DIR"] ?? "storybook-static";
// The repository root, whatever the cwd: cited paths are repo-relative.
const REPO_ROOT = fileURLToPath(new URL("../../../../../", import.meta.url));
const EXTERNAL_TIMEOUT_MS = 4000;

type IndexEntry = { id: string; title: string; name: string; type: string };

function readIndex(): Record<string, IndexEntry> {
  const raw = JSON.parse(
    readFileSync(resolve(STATIC_DIR, "index.json"), "utf8"),
  ) as { entries: Record<string, IndexEntry> };
  return raw.entries;
}

const ENTRIES = readIndex();
const ALL_IDS = new Set(Object.keys(ENTRIES));
/** Every docs page of the build. */
export const DOCS = Object.values(ENTRIES).filter((e) => e.type === "docs");

/**
 * Top-level directories a citation may start with, and the handful of
 * top-level FILES the docs legitimately cite by name. Anchoring here is what
 * separates `packages/svelte/src/lib/components/ui/button/button.svelte:58` from a sentence
 * that merely contains a slash.
 */
const CITED_DIRS = [
  // Aurora's packages (app#659) and its docs app (app#663). First, so a package
  // or docs path is read whole and not from its inner `src/`.
  "packages",
  "apps",
  "src",
  "tests",
  "scripts",
  "docs",
  "drizzle",
  "static",
  "\\.storybook",
  "\\.github",
];
const CITED_FILES = [
  "package.json",
  "pnpm-lock.yaml",
  "svelte.config.js",
  "vite.config.ts",
  "vitest.config.ts",
  "playwright.config.ts",
  "eslint.config.js",
  "vercel.json",
  "CLAUDE.md",
  "README.md",
];

/**
 * The path body carries NO dot, and the extension is then one or more `.x`
 * groups taken greedily. That shape is load-bearing twice over:
 *
 *  - A lazy body with a single `\.[A-Za-z0-9]+` tail stops at the FIRST dot, so
 *    `aurora-theme-contrast.test.ts` matched as `aurora-theme-contrast.test`
 *    and every double-extension file in the repo was reported missing
 *    (measured 2026-09-15 — eight false findings on two pages).
 *  - Requiring at least one alphanumeric after each dot means a sentence that
 *    ends "… in src/lib/foo.ts." backtracks off the full stop instead of
 *    swallowing it.
 */
const CITATION = new RegExp(
  "(?:" +
    `(?:${CITED_DIRS.join("|")})\\/[A-Za-z0-9_\\-\\/@\\[\\]]+(?:\\.[A-Za-z0-9]+)+` +
    "|" +
    `(?:${CITED_FILES.map((f) => f.replaceAll(".", "\\.")).join("|")})` +
    ")" +
    "(?::(\\d+))?",
  "g",
);

type Citation = { path: string; line: number | null };

function findCitations(text: string): Citation[] {
  const found = new Map<string, Citation>();
  for (const match of text.matchAll(CITATION)) {
    const whole = match[0];
    // A placeholder path (`ui/<name>/index.ts`) is documentation, not a claim.
    if (whole.includes("<") || whole.includes(">")) continue;
    const line = match[1] ? Number(match[1]) : null;
    const path = line === null ? whole : whole.slice(0, -`:${match[1]}`.length);
    found.set(whole, { path, line });
  }
  return [...found.values()];
}

/** How many lines the file has — so `foo.ts:999` on a 40-line file goes red. */
function lineCount(path: string): number {
  return readFileSync(resolve(REPO_ROOT, path), "utf8").split("\n").length;
}

/** Pull the story/docs id out of every shape a link to another page can take. */
function storybookTargetId(href: string): string | null {
  const path = href.match(/[?&]path=\/(?:docs|story)\/([^&#]+)/);
  if (path?.[1]) return decodeURIComponent(path[1]);
  const iframe = href.match(/iframe\.html\?(?:[^#]*&)?id=([^&#]+)/);
  if (iframe?.[1]) return decodeURIComponent(iframe[1]);
  return null;
}

export type PageLinks = { hrefs: string[]; text: string; anchorIds: string[] };

/** Open a docs page the way the links check always has, then harvest it. */
export async function openDocs(page: Page, id: string): Promise<PageLinks> {
  await page.goto(
    `/iframe.html?id=${encodeURIComponent(id)}&viewMode=docs&globals=theme:Light`,
    { waitUntil: "load" },
  );
  await page.waitForFunction(
    `(() => {
      const docs = document.querySelector("#storybook-docs");
      return document.body.classList.contains("sb-show-errordisplay") || (docs && docs.childElementCount > 0);
    })()`,
    undefined,
    { timeout: 20_000 },
  );

  const state = (await page.evaluate(`(() => ({
    failed: document.body.classList.contains("sb-show-errordisplay"),
    message: ((document.querySelector("#error-message") || {}).textContent || "").trim().slice(0, 300),
  }))()`)) as { failed: boolean; message: string };
  expect(state.failed, `docs page ${id} did not render: ${state.message}`).toBe(
    false,
  );

  return harvestLinks(page);
}

/**
 * Every link, the text and the anchor ids of the docs page now open.
 *
 * Harvest TEXT NODES joined by newlines, never `scope.textContent`.
 * textContent concatenates without separators, so two adjacent `<code>`
 * spans become one string and the citation pattern reads straight across the
 * boundary: `…/nope.svelte` followed by `src/lib/…` matched as the single
 * nonexistent path `…/nope.sveltesrc`, which both invented a broken citation
 * and SWALLOWED the real one behind it. Caught by planting four bad
 * references and getting three findings back (2026-09-15).
 */
export async function harvestLinks(page: Page): Promise<PageLinks> {
  return (await page.evaluate(`(() => {
    const scope = document.querySelector("#storybook-docs") || document.body;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    const chunks = [];
    while (walker.nextNode()) chunks.push(walker.currentNode.nodeValue || "");
    return {
      hrefs: [...scope.querySelectorAll("a[href]")]
        .filter((a) => {
          const href = a.getAttribute("href") || "";
          // A SPECIMEN's own link is product data, not a claim of the page:
          // EntityRow links to "/app/mitglieder/m-01", a checklist item to
          // "#mitglied-bearbeiten", a list's pager to "?page=2". Inside a
          // rendered story (.docs-story) an app-relative path, a bare query or
          // a bare fragment is therefore skipped. Every other link there — a
          // storybook id, an external URL — is still checked, and so is every
          // link in the prose around it.
          if (!a.closest(".docs-story")) return true;
          const appPath = href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/iframe") && !href.startsWith("/?");
          return !(appPath || href.startsWith("?") || href.startsWith("#"));
        })
        .map((a) => a.getAttribute("href"))
        .filter(Boolean),
      text: chunks.join("\\n"),
      anchorIds: [...scope.querySelectorAll("[id]")].map((el) => el.id),
    };
  })()`)) as PageLinks;
}

/**
 * One probe per URL per worker. Storybook's own docs blocks put the same
 * handful of storybook.js.org links on every page, and probing them once per
 * page would spend most of this spec's runtime on somebody else's server.
 */
const EXTERNAL_CACHE = new Map<
  string,
  Promise<{ url: string; status: number | string }>
>();

function probeExternal(
  url: string,
): Promise<{ url: string; status: number | string }> {
  const cached = EXTERNAL_CACHE.get(url);
  if (cached) return cached;
  const probe = probeExternalOnce(url);
  EXTERNAL_CACHE.set(url, probe);
  return probe;
}

/** HEAD, then GET for the servers that answer 405 to HEAD. Never throws. */
async function probeExternalOnce(
  url: string,
): Promise<{ url: string; status: number | string }> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), EXTERNAL_TIMEOUT_MS);
      const res = await fetch(url, { method, signal: controller.signal });
      clearTimeout(timer);
      if (res.status !== 405 || method === "GET") {
        return { url, status: res.status };
      }
    } catch (error) {
      if (method === "GET") {
        return { url, status: error instanceof Error ? error.name : "error" };
      }
    }
  }
  return { url, status: "unreachable" };
}

/**
 * What is broken on one docs page: anchors, Storybook targets, published
 * files and repo citations. External links are probed and reported as an
 * annotation, never returned: a third party must not redden the gate.
 */
export async function checkDocLinks(
  links: PageLinks,
  info: TestInfo,
): Promise<string[]> {
  const { hrefs, text, anchorIds } = links;
  const ids = new Set(anchorIds);
  const broken: string[] = [];
  const external: string[] = [];

  for (const href of hrefs) {
    if (href.startsWith("#")) {
      const anchor = decodeURIComponent(href.slice(1));
      if (anchor !== "" && !ids.has(anchor)) {
        broken.push(
          `anchor "${href}" has no element with that id on this page`,
        );
      }
      continue;
    }
    if (/^(https?:)?\/\//.test(href)) {
      external.push(href.startsWith("//") ? `https:${href}` : href);
      continue;
    }
    if (/^(mailto:|tel:)/.test(href)) continue;

    const target = storybookTargetId(href);
    if (target !== null) {
      if (!ALL_IDS.has(target)) {
        broken.push(
          `link "${href}" points at story id "${target}", which is not in index.json`,
        );
      }
      continue;
    }
    // A file the site itself publishes: root-relative (/llms.txt, /kit.json,
    // /llms-full.txt), or a page's Markdown twin, relative to the docs
    // iframe at the build's root (`./c/button.md`, `./p/foundations-color.md`,
    // the "Markdown for agents" row). It must exist in the built directory.
    const published = /^(?:\/|\.\/)((?:[cp]\/)?[\w.-]+\.(?:txt|json|md))$/.exec(
      href,
    );
    if (published) {
      if (!existsSync(resolve(STATIC_DIR, published[1]!))) {
        broken.push(
          `link "${href}" names a file the build does not contain (did kit:gen write it?)`,
        );
      }
      continue;
    }
    broken.push(
      `link "${href}" is neither an anchor, a storybook id nor an absolute URL — nothing can verify it`,
    );
  }

  // Source citations in the rendered text.
  for (const { path, line } of findCitations(text)) {
    if (!existsSync(resolve(REPO_ROOT, path))) {
      broken.push(`cites "${path}", which does not exist in the repo`);
      continue;
    }
    if (line !== null) {
      const lines = lineCount(path);
      if (line > lines) {
        broken.push(
          `cites "${path}:${line}", but that file has ${lines} lines — the citation moved`,
        );
      }
    }
  }

  // External links are reported, never blocking.
  const probes = await Promise.all(external.map(probeExternal));
  const suspect = probes.filter(
    (p) => typeof p.status !== "number" || p.status >= 400,
  );
  if (suspect.length > 0) {
    info.annotations.push({
      type: "external-link",
      description: suspect.map((p) => `${p.status} ${p.url}`).join("\n"),
    });
  }

  return broken;
}
