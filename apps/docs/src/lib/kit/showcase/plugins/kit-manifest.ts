// The static semantic summary, injected into index.html's #app so
// a fetch without JavaScript returns real text; mount() replaces it. The agent
// index (kit.json, llms.txt, c/<slug>.md) is NOT written here: kit:gen writes
// it once for the Handbuch root, and this page links there (`handbook`).
//
// The data comes from the page's own registry and meta, loaded through a
// second Vite server in SSR mode after the bundle is written — one source,
// no parallel hand-kept list. Loading every entry also proves the index the
// page reads at build time agrees with the entries (checkIndex).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import type { Mark } from "../meta";
import { inPackage } from "../public";
import { publicStatus } from "../status-vocab";

type Data = ReturnType<typeof import("../manifest-data").collect>;

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const STATUS: Record<string, string> = {
  stable: "Stable",
  unreviewed: "Unreviewed",
  gap: "Gap",
  none: "Not on show yet",
};
/** The public words come from the one function the rendered pages call. */
const publicWord = (mark: Mark): string => {
  const w = publicStatus(mark) ?? "beta";
  return w[0]!.toUpperCase() + w.slice(1);
};

function summaryHtml(d: Data, handbook: string, isPublic: boolean): string {
  const out: string[] = [];
  out.push(
    `<main id="sc-static" style="max-width:62rem;margin:0 auto;padding:2rem 1rem;font-family:system-ui,sans-serif;line-height:1.5">`,
  );
  out.push(`<h1>Atlas: Aurora, on show</h1>`);
  out.push(
    `<p>${esc(d.description)} This is the text summary; the live gallery needs JavaScript.` +
      (handbook
        ? ` Machine-readable: <a href="${handbook}kit.json">kit.json</a>, <a href="${handbook}llms.txt">llms.txt</a>.`
        : "") +
      `</p>`,
  );
  for (const g of d.groups) {
    const cs = d.components.filter((c) => c.group === g.id);
    const ns = d.notOnShow.filter((c) => c.group === g.id);
    if (!cs.length && !ns.length) continue;
    out.push(`<section><h2>${esc(g.title)}</h2><p>${esc(g.job)}</p><dl>`);
    for (const c of cs) {
      const variants = Object.entries(c.controls)
        .filter(([, v]) => (v as { options?: string[] }).options)
        .map(
          ([k, v]) =>
            `${k}: ${(v as { options: string[] }).options.join(", ")}`,
        )
        .join("; ");
      out.push(
        `<dt><a href="${c.page}">${esc(c.title)}</a> — ${isPublic ? publicWord(c.status as Mark) : STATUS[c.status]}</dt><dd><p>${esc(c.summary.en)}</p>` +
          (isPublic && !inPackage(c.source, c.importFrom)
            ? `<p>Reference app only, not in the package.</p>`
            : `<p><code>${esc(c.import)}</code></p>`) +
          (variants ? `<p>Variants: ${esc(variants)}</p>` : "") +
          (c.a11y && (c.a11y.role || c.a11y.focus)
            ? `<p>Accessibility: ${esc([c.a11y.role, c.a11y.focus].filter(Boolean).join(". "))}</p>`
            : "") +
          `</dd>`,
      );
    }
    // The public summary lists no page that has nothing on show yet.
    for (const c of isPublic ? [] : ns)
      out.push(
        `<dt><a href="${c.page}">${esc(c.title)}</a> — Not on show yet</dt><dd><p><code>${esc(c.source)}</code> (${esc(c.statusReason)})</p></dd>`,
      );
    out.push(`</dl></section>`);
  }
  out.push(`</main>`);
  return out.join("\n");
}

/** The `<link rel="alternate">` pair for the Handbuch's agent index, or nothing without a Handbuch. */
function agentLinks(handbook: string): string {
  if (!handbook) return "";
  return [
    `<link rel="alternate" type="application/json" href="${handbook}kit.json" title="Aurora kit index" />`,
    `<link rel="alternate" type="text/plain" href="${handbook}llms.txt" title="Aurora for language models" />`,
  ].join("\n    ");
}

export function kitManifest(opts: {
  repo: string;
  configFile: string;
  /** The Handbuch's base URL ("" when no Handbuch sits beside this build). */
  handbook: string;
  /** The public build: the summary speaks the public vocabulary and names no maintainer path. */
  public?: boolean;
}): Plugin {
  let config: ResolvedConfig;
  return {
    name: "kit-manifest",
    configResolved(c) {
      config = c;
    },
    transformIndexHtml(html) {
      return html.replace("<!--sc-agent-links-->", agentLinks(opts.handbook));
    },
    async closeBundle() {
      if (config.command !== "build") return;
      const { createServer } = await import("vite");
      process.env["SHOWCASE_MANIFEST_PASS"] = "1";
      const server = await createServer({
        configFile: opts.configFile,
        logLevel: "error",
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
        optimizeDeps: { noDiscovery: true, include: [] },
      });
      let data: Data;
      try {
        const mod = (await server.ssrLoadModule(
          join(opts.configFile, "../manifest-data.ts"),
        )) as typeof import("../manifest-data");
        data = mod.collect();
      } finally {
        await server.close();
        delete process.env["SHOWCASE_MANIFEST_PASS"];
      }
      const index = join(config.build.outDir, "index.html");
      if (existsSync(index)) {
        const html = readFileSync(index, "utf8").replace(
          "<!--sc-static-summary-->",
          summaryHtml(data, opts.handbook, !!opts.public),
        );
        writeFileSync(index, html);
      }
      config.logger.info(
        `kit-manifest: static summary of ${data.components.length} entries`,
      );
    },
  };
}
