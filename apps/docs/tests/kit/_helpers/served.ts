/**
 * Which Storybook a kit run serves, and whether a story belongs to it (app#663).
 *
 * Since the Handbuch moved into Aurora's docs app, two Storybooks hold what
 * one held before: the Handbuch (apps/docs, Aurora's stories and pages) and
 * the app's product workshop (`.storybook` at the repo root, the stories
 * beside the product components in src/lib). The kit suite runs against
 * the Handbuch (`pnpm kit:test`, CI's kit shards). A kit spec names only
 * stories that move with the kit (tests/unit/kit-spec-story-ids.test.ts);
 * the product stories have their own specs in the app's own tests.
 * This stays as the safety net: a case whose story the served build does
 * not hold is skipped, with the reason, rather than failing on a "Couldn't
 * find story" page. KIT_STORYBOOK=workshop marks a run against the
 * workshop, where the kit's story cases skip because the workshop does not
 * serve the Handbuch. Without the app's src/lib (the Aurora repository) there
 * is no workshop, so the switch throws there instead of skipping every story
 * case without a word. Which build holds a story is read from the source,
 * not from the served index: a product story is one whose stories file sits
 * in the app's src/lib, so a Handbuch story that a rename lost still fails
 * its spec instead of skipping quietly.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sanitize } from "storybook/internal/csf";

export type KitStorybook = "handbuch" | "workshop";

const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));

/**
 * The build this run serves. KIT_STORYBOOK=workshop in a checkout without the
 * app's src/lib throws: no workshop exists there, and the switch would skip
 * every story case silently.
 */
export function servedStorybook(
  env: NodeJS.ProcessEnv = process.env,
  repo = REPO,
): KitStorybook {
  if (env["KIT_STORYBOOK"] !== "workshop") return "handbuch";
  if (!existsSync(join(repo, "src", "lib")))
    throw new Error(
      "KIT_STORYBOOK=workshop names the application's product workshop, and this checkout has none (no src/lib): unset it to run the kit suite against the Handbook",
    );
  return "workshop";
}

/** The `defineMeta` title of a stories file, or null. */
export function metaTitle(source: string): string | null {
  return /defineMeta\(\{[\s\S]*?\btitle:\s*"([^"]+)"/.exec(source)?.[1] ?? null;
}

let product: Set<string> | null = null;

/** The title part of every product story id (the part before `--`). */
export function productTitleIds(repo = REPO): Set<string> {
  if (product && repo === REPO) return product;
  // A walk of the folder, not `git ls-files`: the visual step runs these
  // specs in a container where the checkout belongs to another user and git
  // refuses to read it ("dubious ownership").
  const lib = join(repo, "src", "lib");
  // The Aurora repository has no application and so no product stories.
  if (!existsSync(lib)) return new Set();
  const files = readdirSync(lib, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".stories.svelte"))
    .map((f) => join(lib, f));
  const out = new Set<string>();
  for (const file of files) {
    const title = metaTitle(readFileSync(file, "utf8"));
    if (title) out.add(sanitize(title));
  }
  if (repo === REPO) product = out;
  return out;
}

/** The build a story id belongs to. */
export function storybookOf(
  id: string,
  products: Set<string> = productTitleIds(),
): KitStorybook {
  return products.has(id.split("--")[0] ?? "") ? "workshop" : "handbuch";
}

/** Whether this run's build holds the story. */
export function servedHere(id: string): boolean {
  return storybookOf(id) === servedStorybook();
}

/** Why a case is skipped in a build that does not hold its story. */
export function notServedReason(id: string): string {
  return storybookOf(id) === "workshop"
    ? `${id} is a product story: the app's workshop holds it (pnpm workshop)`
    : `${id} is a Handbuch story: apps/docs serves it (pnpm kit:test)`;
}
