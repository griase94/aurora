// The pre-paint bootstrap (boot.html: cold-start ground, then theme, language
// and brand decided before the first frame) is one file, written into every
// HTML entry at its `<!--sc-boot-->` marker: index.html and frame.html decide
// the same way, so a frame never paints a different theme than its page.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const HERE = dirname(fileURLToPath(import.meta.url));

export function bootHtml(): Plugin {
  const file = join(HERE, "../boot.html");
  return {
    name: "atlas:boot-html",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace("<!--sc-boot-->", () => readFileSync(file, "utf8"));
      },
    },
  };
}
