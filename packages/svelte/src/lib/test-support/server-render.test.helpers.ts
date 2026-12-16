/**
 * A component's server HTML inside a DOM test: the DOM environment compiles
 * for the client only, so the server half is built here with Vite. Hydrate the
 * result with the client build of the same component.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface ServerBuild {
  render: (props: Record<string, unknown>) => string;
  dispose: () => void;
}

export async function buildServer(component: string): Promise<ServerBuild> {
  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  // Under the workspace's ignored cache, so the test runner resolves the import.
  const cache = join(process.cwd(), "node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, "server-render-"));
  const entry = join(dir, "entry.js");
  writeFileSync(
    entry,
    `import { render } from "svelte/server";
import Component from ${JSON.stringify(component)};
export default (props) => render(Component, { props }).body;`,
  );
  const out = (await build({
    configFile: false,
    logLevel: "silent",
    mode: "development",
    plugins: [
      svelte({
        configFile: false,
        compilerOptions: { runes: true },
        emitCss: false,
      }),
    ],
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      write: false,
      minify: false,
      rollupOptions: { output: { format: "es" } },
    },
  })) as { output: { type: string; code?: string }[] };
  const file = join(dir, "server.mjs");
  writeFileSync(file, out.output.find((c) => c.type === "chunk")!.code!);
  return {
    render: (await import(/* @vite-ignore */ file)).default,
    dispose: () => rmSync(dir, { recursive: true, force: true }),
  };
}
