// @vitest-environment node
/**
 * How the composed site reaches a reader (the first pass of the Atlas and Handbook audit).
 *
 * Aurora Atlas is deployed at `/`, the Handbook at `/handbook/`. Every older
 * test served one of them alone at its own root, so what only breaks in the
 * composition shipped green: a root-absolute `/?path=` link that left the
 * Handbook for the Atlas, agent files that 404ed at the root,
 * and no cache header at all, so a warm visit made about 60 revalidation
 * requests (HP-1). These cases hold the pieces that need no build:
 * apps/docs/vercel.json, the link helpers, the compose step and the smoke check
 * (apps/docs/scripts/check-site.ts). The built site is checked by that script
 * itself, in the Vercel build.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import { AGENT_FILES } from "../../apps/docs/scripts/agent-files.mjs";
import {
  docsHref,
  folderOf,
  isHandbookAddress,
  storyHref,
} from "../../apps/docs/src/lib/kit/handbuch/links";
import {
  atlasHtml,
  handbookHtml,
  managerFonts,
  previewTags,
  robotsTxt,
  sitemapXml,
} from "../../apps/docs/scripts/site-compose";
import {
  checkHandbookBuild,
  checkIndexTags,
  checkPublicAssets,
  checkSite,
  HASHED,
  linkTargets,
} from "../../apps/docs/scripts/check-site";

const vercel = JSON.parse(
  readFileSync(resolve("apps/docs/vercel.json"), "utf8"),
) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const headerOf = (source: string, key: string) =>
  vercel.headers
    .find((h) => h.source === source)
    ?.headers.find((h) => h.key === key)?.value;

describe("apps/docs/vercel.json headers", () => {
  it("caches the content-hashed asset folders for a year, immutable (HP-1)", () => {
    for (const source of ["/assets/(.*)", "/handbook/assets/(.*)"])
      expect(headerOf(source, "Cache-Control"), source).toBe(
        "public, max-age=31536000, immutable",
      );
  });

  it("caches nothing else by rule: the manager, index.json and the HTML stay revalidated", () => {
    const cached = vercel.headers.filter((h) =>
      h.headers.some((x) => x.key === "Cache-Control"),
    );
    expect(cached.map((h) => h.source).sort()).toEqual([
      "/assets/(.*)",
      "/handbook/assets/(.*)",
    ]);
  });

  it("sets the security headers on every path", () => {
    expect(headerOf("/(.*)", "X-Content-Type-Options")).toBe("nosniff");
    expect(headerOf("/(.*)", "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    // The Atlas frames its own specimens and the Handbook its own Stages: same origin.
    expect(headerOf("/(.*)", "Content-Security-Policy")).toBe(
      "frame-ancestors 'self'",
    );
  });
});

describe("Handbook links stay inside the Handbook", () => {
  it("finds the Handbook's folder from the preview document", () => {
    expect(folderOf("https://x.test/handbook/iframe.html?id=a")).toBe(
      "/handbook/",
    );
    expect(folderOf("http://127.0.0.1:6007/iframe.html?id=a")).toBe("/");
  });

  it("builds a manager URL under that folder, never under the site root", () => {
    expect(docsHref("start-welcome--docs", "/handbook/")).toBe(
      "/handbook/?path=/docs/start-welcome--docs",
    );
    expect(storyHref("components-actions-button--states", "/handbook/")).toBe(
      "/handbook/?path=/story/components-actions-button--states",
    );
    // A Storybook served alone (the kit specs) is its own root.
    expect(docsHref("start-welcome--docs", "/")).toBe(
      "/?path=/docs/start-welcome--docs",
    );
  });

  it("treats only the Handbook's folder as the manager, and the root for the agent files alone", () => {
    const base = "/handbook/";
    // The composed site's root is the Atlas: no manager, no preview, no c/ there.
    for (const stray of [
      "/?path=/docs/a--docs",
      "/iframe.html",
      "/c/button.md",
    ])
      expect(isHandbookAddress(stray, base), stray).toBe(false);
    // A Storybook served alone is its own root.
    for (const own of ["/?path=/docs/a--docs", "/iframe.html?id=a", "/c/a.md"])
      expect(isHandbookAddress(own, "/"), own).toBe(true);
  });

  it("follows the Handbook's own addresses under the root and under its folder, and no product link", () => {
    const base = "/handbook/";
    for (const own of [
      "/handbook/?path=/docs/x--docs",
      "/handbook/kit.json",
      "/handbook/catalog.json",
      "/handbook/c/button.md",
      "/kit.json",
      "/catalog.json",
      "/llms.txt",
      "/llms-full.txt",
    ])
      expect(isHandbookAddress(own, base), own).toBe(true);
    for (const other of [
      "/mitglieder/42",
      "/handbook/api/files/1/blob",
      "/assets/x.js",
    ])
      expect(isHandbookAddress(other, base), other).toBe(false);
  });
});

describe("the compose step", () => {
  const storybookIndex = `<!DOCTYPE html><html><head><title>storybook - Storybook</title><link rel="icon" href="./favicon.svg" /></head><body class="x"><div id="root"></div></body></html>`;
  const atlasIndex = `<!doctype html><html><head><title>Aurora Atlas · on show</title></head><body></body></html>`;

  it("titles the Handbook and tells a visitor without JavaScript where the text is", () => {
    const html = handbookHtml(storybookIndex);
    expect(html).toContain("<title>Aurora Handbook</title>");
    expect(html).not.toContain("storybook - Storybook");
    expect(html).toContain("<noscript>");
    expect(html).toContain('href="./llms.txt"');
    expect(html).toContain('property="og:title" content="Aurora Handbook"');
  });

  it("gives the Atlas a favicon and a link preview", () => {
    const html = atlasHtml(atlasIndex);
    expect(html).toContain(
      'rel="icon" type="image/svg+xml" href="/favicon.svg"',
    );
    expect(html).toContain('property="og:title" content="Aurora Atlas"');
    expect(html).toContain('href="/llms.txt"');
  });

  it("fails loudly when a marker moved, instead of dropping a tag", () => {
    expect(() => handbookHtml("<html><body></body></html>")).toThrow(/<title>/);
    expect(() =>
      atlasHtml(`<html><head><link rel="icon" href="x"></head></html>`),
    ).toThrow(/own icon/);
  });

  it("rewrites the Atlas's own text alternate instead of adding a second", () => {
    const html = atlasHtml(
      `<html><head><link rel="alternate" type="text/plain" href="/handbook/llms.txt" title="Aurora for language models"></head></html>`,
    );
    expect(html.match(/rel="alternate"/g)).toHaveLength(1);
    expect(html).toContain('href="/llms.txt"');
    expect(html).not.toContain("/handbook/llms.txt");
  });

  it("points the manager at the preview's hashed Inter files (one download, immutable)", () => {
    const head = `<link rel="preload" href="./fonts/inter-latin.woff2"><style>@font-face{src:url("./fonts/inter-latin.woff2")}@font-face{src:url("./fonts/inter-latin-ext.woff2")}</style>`;
    const out = managerFonts(head, [
      "inter-latin-ext-Zx9_kLm2.woff2",
      "inter-latin-DMRwpGxs.woff2",
      "inter-cyrillic-AbCdEfGh.woff2",
    ]);
    expect(out).not.toContain("./fonts/");
    expect(out.match(/\.\/assets\/inter-latin-DMRwpGxs\.woff2/g)).toHaveLength(
      2,
    );
    expect(out).toContain("./assets/inter-latin-ext-Zx9_kLm2.woff2");
    expect(() => managerFonts(head, [])).toThrow(/no assets\/inter-latin/);
  });

  it("escapes what it writes into an attribute", () => {
    expect(previewTags('A "b"', "c < d")).toContain(
      'content="A &quot;b&quot;"',
    );
  });

  it("writes a sitemap only with an address", () => {
    expect(robotsTxt(null)).not.toContain("Sitemap");
    for (const f of ["llms.txt", "llms-full.txt", "kit.json", "catalog.json"])
      expect(robotsTxt(null), f).toContain(`/${f}`);
    expect(robotsTxt("https://a.test")).toContain(
      "Sitemap: https://a.test/sitemap.xml",
    );
    expect(sitemapXml("https://a.test", ["/", "/handbook/c/x.md"])).toContain(
      "<loc>https://a.test/handbook/c/x.md</loc>",
    );
  });
});

describe("the composed-site smoke check", () => {
  const dir = fileTempRoot("site-check");
  const config = JSON.parse(
    readFileSync(resolve("apps/docs/vercel.json"), "utf8"),
  );

  /** A minimal composed site that passes; each case breaks one thing. */
  function site(
    name: string,
    tweak: (put: (rel: string, text: string) => void) => void = () => {},
  ) {
    const root = join(dir, name);
    const put = (rel: string, text: string) => {
      mkdirSync(join(root, rel, ".."), { recursive: true });
      writeFileSync(join(root, rel), text);
    };
    const llms =
      "# Aurora\n\n- [Aurora Atlas](/)\n- [Aurora Handbook](/handbook/)\n- [Button](/handbook/c/button.md) [docs](/handbook/?path=/docs/components-actions-button--docs)\n";
    put(
      "index.html",
      `<title>Aurora Atlas · on show</title><link rel="icon" href="/favicon.svg"><meta property="og:title" content="x"><link rel="alternate" type="text/plain" href="/llms.txt" title="Aurora for language models">`,
    );
    put(
      "handbook/index.html",
      `<title>Aurora Handbook</title><link rel="icon" href="./favicon.svg"><meta property="og:title" content="x"><noscript><a href="./llms.txt">llms.txt</a></noscript>`,
    );
    put("favicon.svg", "<svg/>");
    put("robots.txt", "User-agent: *\n");
    put(
      "handbook/index.json",
      JSON.stringify({
        entries: {
          "components-actions-button--docs": {
            id: "components-actions-button--docs",
            type: "docs",
          },
        },
      }),
    );
    for (const f of AGENT_FILES)
      for (const at of [f, `handbook/${f}`])
        put(at, f === "llms.txt" ? llms : "{}");
    put("handbook/c/button.md", "# Button");
    put(
      "assets/index-AbCd1234.js",
      'export default ["components-actions-button--docs"]',
    );
    put("handbook/assets/iframe-AbCd1234.js", "export default 1");
    tweak(put);
    return root;
  }
  const opts = { docs: dir, vercel: config };

  it("passes a site that holds every rule", () => {
    expect(checkSite(site("ok"), opts)).toEqual([]);
  });

  it("reads the Welcome and Choose pages' relative ?path= links against the Handbook's index", () => {
    const start = join(dir, "src/lib/kit/start");
    mkdirSync(start, { recursive: true });
    const mdx = join(start, "Start.mdx");
    try {
      writeFileSync(
        mdx,
        "[Button](?path=/docs/components-actions-button--docs) [site](https://example.org/x)\n",
      );
      expect(checkSite(site("relative-ok"), opts)).toEqual([]);
      writeFileSync(mdx, "[Gone](?path=/docs/start-renamed--docs)\n");
      expect(checkSite(site("relative-bad"), opts).join("\n")).toMatch(
        /Start\.mdx: \/handbook\/iframe\.html\?path=\/docs\/start-renamed--docs names no entry/,
      );
    } finally {
      rmSync(start, { recursive: true, force: true });
    }
  });

  it("catches a root-absolute ?path= link in an llms.txt", () => {
    const root = site("rootlink", (put) =>
      put(
        "llms.txt",
        "# Aurora\n\n- [Button](/handbook/c/button.md) [docs](/?path=/docs/components-actions-button--docs)\n",
      ),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(/leaves the Handbook/);
  });

  it("catches a root-absolute ?path= link in a bundle", () => {
    const root = site("bundle", (put) =>
      put(
        "handbook/assets/page-AbCd1234.js",
        'const href = "/?path=/docs/x--docs";',
      ),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(
      /root-absolute "\/\?path="/,
    );
  });

  it("catches a root-absolute ?path= link built as a template or a concatenation", () => {
    for (const [name, code] of [
      ["template", 'const h = `${"/"}?path=/docs/a--docs`;'],
      ["concat", 'const h = "/" + "?path=/docs/a--docs";'],
    ] as const) {
      const root = site(`bundle-${name}`, (put) =>
        put("handbook/assets/page-AbCd1234.js", code),
      );
      expect(checkSite(root, opts).join("\n"), name).toMatch(
        /root-absolute "\/\?path="/,
      );
    }
  });

  it("catches an Atlas link to a Handbook page that does not exist", () => {
    const root = site("atlasdead", (put) =>
      put("assets/index-AbCd1234.js", 'export default ["gone--docs"]'),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(
      /Atlas links to \/handbook\/\?path=\/docs\/gone--docs/,
    );
  });

  it("catches a dead link in the no-JavaScript notice", () => {
    const root = site("noscript", (put) =>
      put(
        "handbook/index.html",
        `<title>Aurora Handbook</title><link rel="icon" href="x"><meta property="og:title" content="x"><noscript><a href="./c/">c/</a></noscript>`,
      ),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(
      /noscript.*resolves to no file/,
    );
  });

  it("catches a second text alternate in the Atlas head", () => {
    const root = site("twoalternates", (put) =>
      put(
        "index.html",
        `<title>Aurora Atlas</title><link rel="icon" href="/f.svg"><meta property="og:title" content="x"><link rel="alternate" type="text/plain" href="/llms.txt" title="a"><link rel="alternate" type="text/plain" href="/handbook/llms.txt" title="b">`,
      ),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(/2 text\/plain alternate/);
  });

  it("catches an agent file that is missing at the root", () => {
    const root = site("noroot", (put) =>
      put("llms.txt", "# Aurora\n\n- [x](/missing.txt)\n"),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(/resolves to no file/);
  });

  it("catches a docs id the Handbook does not have", () => {
    const root = site("deadid", (put) =>
      put("llms.txt", "# Aurora\n\n- [x](/handbook/?path=/docs/nope--docs)\n"),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(/names no entry/);
  });

  it("catches Storybook's own title", () => {
    const root = site("title", (put) =>
      put(
        "handbook/index.html",
        `<title>storybook - Storybook</title><link rel="icon" href="x"><meta property="og:title" content="x">`,
      ),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(
      /expected "Aurora Handbook"/,
    );
  });

  it("catches an unhashed file in an immutable folder", () => {
    const root = site("unhashed", (put) =>
      put("handbook/assets/manager.js", "x"),
    );
    expect(checkSite(root, opts).join("\n")).toMatch(/no content hash/);
  });

  it("catches a cache rule that pins an unhashed folder", () => {
    const pinned = {
      headers: [
        ...config.headers,
        {
          source: "/handbook/sb-manager/(.*)",
          headers: [
            {
              key: "Cache-Control",
              value: "public, max-age=31536000, immutable",
            },
          ],
        },
      ],
    };
    expect(
      checkSite(site("pinned"), { docs: dir, vercel: pinned }).join("\n"),
    ).toMatch(/not content-hashed/);
  });

  it("catches a missing security header", () => {
    const none = {
      headers: config.headers.filter(
        (h: { source: string }) => h.source !== "/(.*)",
      ),
    };
    expect(
      checkSite(site("nosec"), { docs: dir, vercel: none }).join("\n"),
    ).toMatch(/sets no X-Content-Type-Options/);
  });

  it("reads markdown link targets and recognises a content hash", () => {
    expect(linkTargets("a [b](/x) and [c](/y?z=1)")).toEqual(["/x", "/y?z=1"]);
    expect(HASHED.test("assets/iframe-BpWpBSqV.js")).toBe(true);
    // The bundler's number for a second chunk of one name stands after the hash.
    expect(HASHED.test("assets/messages-zc5l4I4_2.js")).toBe(true);
    expect(HASHED.test("sb-manager/runtime.js")).toBe(false);
    expect(HASHED.test("assets/inter-latin-ext.woff2")).toBe(false);
    // The one word of a hash's shape the build ships.
    expect(HASHED.test("assets/inter-cyrillic.woff2")).toBe(false);
    expect(HASHED.test("assets/inter-latin-DMRwpGxs.woff2")).toBe(true);
  });

  it("checks a Handbook build alone, as the kit-build job has it (no composition)", () => {
    const hb = join(dir, "standalone");
    const put = (rel: string, text: string) => {
      mkdirSync(join(hb, rel, ".."), { recursive: true });
      writeFileSync(join(hb, rel), text);
    };
    put("index.html", "<title>x</title>");
    put("assets/iframe-AbCd1234.js", "export default 1");
    expect(checkHandbookBuild(hb, opts)).toEqual([]);
    put("assets/page-AbCd1234.js", 'a = "/" + "?path=/docs/x--docs"');
    put("assets/manager.js", "x");
    const found = checkHandbookBuild(hb, opts).join("\n");
    expect(found).toMatch(/root-absolute/);
    expect(found).toMatch(/no content hash/);
    expect(checkHandbookBuild(join(dir, "none"), opts)[0]).toMatch(
      /no Handbook build/,
    );
  });
});

describe("the preview", () => {
  it("opens the a11y addon in manual mode for a reader (HP-5)", () => {
    const src = readFileSync(
      resolve("apps/docs/.storybook/preview.ts"),
      "utf8",
    );
    expect(src).toMatch(
      /initialGlobals:\s*\{\s*a11y:\s*\{\s*manual:\s*true\s*\}/,
    );
  });

  it("loads the locale packs only for a German story, never in the preview entry", () => {
    const src = readFileSync(
      resolve("apps/docs/.storybook/preview.ts"),
      "utf8",
    );
    // A static import put both packs (about 70 KB) into the entry every
    // reader loads; the Language toolbar's German loads them on demand.
    expect(src).not.toMatch(/^import\s[^;]*(Speaks\.svelte|\/locales\/)/m);
    expect(src).toMatch(/await import\("[^"]*Speaks\.svelte"\)/);
  });

  it("starts in the reader's system mode as an INITIAL global, never a user global", () => {
    const src = readFileSync(
      resolve("apps/docs/.storybook/preview.ts"),
      "utf8",
    );
    // An initial global leaves the URL clean: only a toolbar choice writes
    // `globals=theme:`.
    expect(src).toMatch(
      /initialGlobals:\s*\{\s*a11y:\s*\{\s*manual:\s*true\s*\},\s*theme:\s*systemTheme\(\)/,
    );
    const manager = readFileSync(
      resolve("apps/docs/.storybook/manager.ts"),
      "utf8",
    );
    expect(manager).not.toMatch(/updateGlobals/);
  });

  it("never reloads the Handbook on an OS appearance change", () => {
    const manager = readFileSync(
      resolve("apps/docs/.storybook/manager.ts"),
      "utf8",
    );
    // A reload at dusk loses the scroll position and the Playground knobs.
    expect(manager).not.toMatch(/location\.reload|media\.addEventListener/);
  });
});

describe("the public Handbook's assets", () => {
  const dir = fileTempRoot("kit-private");
  const asset = (name: string, text: string) => {
    mkdirSync(join(dir, "handbook/assets"), { recursive: true });
    writeFileSync(join(dir, "handbook/assets", name), text);
  };

  it("passes Aurora's own paths and fails a caller list, a history list and the maintainer block", () => {
    asset(
      "ok-AbCd1234.js",
      'const a="packages/svelte/src/lib/components/ui/button/button.svelte";const g={guard:`tests/unit/control-height-canon.test.ts`};',
    );
    expect(checkPublicAssets(dir, ["handbook/assets"])).toEqual([]);
    // An object-shaped row, not a back-to-back list, is caught too.
    asset(
      "obj-AbCd1234.js",
      "export default [{folder:`src/lib/components/admin/members/BeitragCellDialog.svelte`,status:`unverified`}]",
    );
    expect(checkPublicAssets(dir, ["handbook/assets"]).join("\n")).toMatch(
      /a path into the app's own tree/,
    );
    rmSync(join(dir, "handbook/assets/obj-AbCd1234.js"));
    asset(
      "bad-AbCd1234.js",
      'x=["src/lib/components/admin/customers/AddCustomerDialog.svelte","src/routes/(app)/x"],{history:[{date:`2026-10-26`,pr:`app#331`}],guards:[`tests/unit/a.test.ts`]},"for-maintainers"',
    );
    asset("kit-data-usage-AbCd1234.js", `export default [${"x,".repeat(200)}]`);
    const problems = checkPublicAssets(dir, ["handbook/assets"]).join("\n");
    expect(problems).toMatch(/a list of app files/);
    expect(problems).toMatch(/a path into the app's own tree/);
    expect(problems).toMatch(/a kit history list/);
    expect(problems).toMatch(/a kit guards list/);
    expect(problems).toMatch(/the maintainer block/);
    expect(problems).toMatch(/maintainer dataset of/);
  });
});

describe("the public index's tags (the Tag filters menu)", () => {
  it("allows the public status words and fails a coverage rung or a tooling tag", () => {
    expect(
      checkIndexTags({
        a: { id: "a", tags: ["autodocs", "status:stable", "status:beta"] },
        b: { id: "b", tags: ["status:deprecated"] },
      }),
    ).toEqual([]);
    const problems = checkIndexTags({
      a: { id: "a", tags: ["status:gap", "visual"] },
      b: {
        id: "b",
        tags: ["status:gap", "status:unverified", "svelte-csf-v5"],
      },
    }).join("\n");
    expect(problems).toMatch(/2 entries carry the tag "status:gap"/);
    expect(problems).toMatch(/"status:unverified"/);
    expect(problems).toMatch(/"visual"/);
    expect(problems).toMatch(/"svelte-csf-v5"/);
  });
});
