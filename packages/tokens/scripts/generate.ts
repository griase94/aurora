/**
 * `pnpm tokens:gen`: writes every file that is generated from the token
 * list (packages/tokens/src/lib/tokens). `--check` writes nothing and exits 1
 * when a file on disk differs, which is what the staleness test runs.
 *
 *   core.css             roles every brand shares
 *   brands/default.css   the default brand's value per slot
 *   brands/neutral.css   a grey demo brand from `createBrand`
 *   aliases.css          the deprecated unprefixed names
 *   product.css          the product tier, deprecated
 *   aurora.css           all of the above but the demo brand, in one file
 *   tailwind.css         only its marked region: the colour and shadow
 *                        utilities of the Tailwind mapping
 *   tokens.json          the DTCG export (Light; tokens.dark.json: Dark)
 *   deprecated.json      the deprecated names and their successors
 *   custom-properties.json  every custom property the sheets declare
 *   ../../AGENTS.md      the tokens by purpose, for agents
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import {
  renderAliasCss,
  renderCustomPropertiesJson,
  renderDeprecatedJson,
  renderBundleCss,
  renderCoreCss,
  renderDefaultBrandCss,
  renderProductCss,
  replaceThemeRegion,
} from "../src/lib/generate.js";
import {
  AURORA_TOKENS,
  BRAND_SLOTS,
  CORE_TOKENS,
  PRODUCT_TOKENS,
} from "../src/lib/tokens/index.js";
import { renderAgentNotes } from "./agent-notes.js";
import { renderExtraFiles } from "./generate-extra.js";

const LIB = resolve(dirname(fileURLToPath(import.meta.url)), "../src/lib");

/** Every generated file: path relative to src/lib, to its formatted text. */
export async function renderAll(): Promise<Record<string, string>> {
  const raw: Record<string, string> = {
    "core.css": renderCoreCss(CORE_TOKENS),
    "brands/default.css": renderDefaultBrandCss(BRAND_SLOTS),
    "aliases.css": renderAliasCss(AURORA_TOKENS),
    "product.css": renderProductCss(PRODUCT_TOKENS),
    "aurora.css": renderBundleCss({
      core: CORE_TOKENS,
      slots: BRAND_SLOTS,
      product: PRODUCT_TOKENS,
    }),
    "tailwind.css": replaceThemeRegion(
      readFileSync(resolve(LIB, "tailwind.css"), "utf8"),
    ),
    ...renderExtraFiles(),
    "deprecated.json": renderDeprecatedJson(),
  };
  const out: Record<string, string> = {};
  const formatted = async (file: string, text: string) => {
    const path = resolve(LIB, file);
    const config = (await resolveConfig(path)) ?? {};
    return format(text, { ...config, filepath: path });
  };
  for (const [file, text] of Object.entries(raw))
    out[file] = await formatted(file, text);
  // After the sheets: it reads their formatted text.
  out["custom-properties.json"] = await formatted(
    "custom-properties.json",
    renderCustomPropertiesJson(out),
  );
  out["../../AGENTS.md"] = await formatted(
    "../../AGENTS.md",
    renderAgentNotes(out["tailwind.css"] ?? ""),
  );
  return out;
}

/** The generated files whose text on disk differs from the token list. */
export async function staleFiles(): Promise<string[]> {
  const files = await renderAll();
  return Object.entries(files)
    .filter(([file, text]) => {
      const path = resolve(LIB, file);
      return !existsSync(path) || readFileSync(path, "utf8") !== text;
    })
    .map(([file]) => file);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv.includes("--check")) {
    const stale = await staleFiles();
    if (stale.length > 0) {
      console.error(
        `stale generated token files: ${stale.join(", ")}. Run \`pnpm tokens:gen\`.`,
      );
      process.exit(1);
    }
    console.log("generated token files are current");
  } else {
    const files = await renderAll();
    for (const [file, text] of Object.entries(files)) {
      const path = resolve(LIB, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    console.log(
      `wrote ${Object.keys(files).length} files under packages/tokens`,
    );
  }
}
