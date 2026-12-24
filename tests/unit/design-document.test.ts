// @vitest-environment node
/**
 * DESIGN.md describes what ships. Its generated blocks are the shipped values,
 * and a section somebody has read is asked for again once a value it speaks of
 * has changed: correct the sentence, then record the reading with the command
 * the failure prints, in the same commit.
 */
import { expect, it } from "vitest";
import { main } from "../../packages/svelte/upgrade/context.mjs";

const CSS = [
  "packages/tokens/src/lib/tailwind.css",
  "packages/svelte/src/lib/styles/foundations.css",
  "packages/svelte/src/lib/styles/motion.css",
  "packages/svelte/src/lib/styles/form-fields.css",
].flatMap((file) => ["--css", file]);

it("DESIGN.md says what the tokens say", () => {
  const out: string[] = [];
  const code = main(["check", ...CSS], { log: (l: string) => out.push(l) });
  const help = `Read the section against the new value and correct it, then:\nnode packages/svelte/upgrade/context.mjs read <section> ${CSS.join(" ")}`;
  expect(code, `${out.join("\n")}\n${help}`).toBe(0);
  // Without a recorded reading a changed value would not show.
  expect(out.join("\n")).not.toContain("No values recorded");
});
