// virtual:kit-icons: the icons the kit draws (kit:gen's kit-icons.json, every
// `@lucide/svelte/icons/<name>` import outside the Atlas), each as its real
// Lucide component, for the Icons chapter. Only these icons enter the
// bundle, and only the Icons page's chunk imports the module.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const ID = "virtual:kit-icons";
const RESOLVED = "\0" + ID;

export interface KitIcon {
  name: string;
  callers: number;
}

export function kitIcons(opts: {
  repo: string;
  /** kit:gen's output folder (absolute); default this repository's. */
  factsDir?: string;
}): Plugin {
  const file = join(
    opts.factsDir ?? join(opts.repo, "apps/docs/src/lib/kit/generated"),
    "kit-icons.json",
  );
  return {
    name: "atlas:kit-icons",
    resolveId(id) {
      return id === ID ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return undefined;
      this.addWatchFile(file);
      const icons: KitIcon[] = existsSync(file)
        ? JSON.parse(readFileSync(file, "utf8"))
        : [];
      const safe = icons.filter((i) => /^[a-z0-9-]+$/.test(i.name));
      return [
        ...safe.map(
          (i, k) => `import I${k} from "@lucide/svelte/icons/${i.name}";`,
        ),
        `export default [${safe.map((i, k) => `{ name: ${JSON.stringify(i.name)}, callers: ${i.callers}, icon: I${k} }`).join(",\n")}];`,
      ].join("\n");
    },
  };
}
