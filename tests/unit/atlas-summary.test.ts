// @vitest-environment node
/**
 * A component page leads with its purpose's first sentence and folds the
 * rest under it (ComponentPage `cut`). The lead stays one sentence a reader
 * takes in at once: at most 32 words (headers ran to 47 words, six lines
 * at 320 px, before the first control).
 */
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
// The same split ComponentPage applies (not after "e.g." or a single letter).
const LEAD = /^(.+?(?<!\b[A-Za-z]|\be\.g|\bi\.e)[.!?])\s+(\S[\s\S]*)$/;

describe("component summaries", () => {
  it("lead with one sentence of at most 32 words", () => {
    const long = buildIndex(REPO)
      .entries.map((e) => {
        const lead = LEAD.exec(e.summary.en)?.[1] ?? e.summary.en;
        return [e.id, lead.split(/\s+/).length] as const;
      })
      .filter(([, n]) => n > 32)
      .map(([id, n]) => `${id}: ${n} words`);
    expect(long).toEqual([]);
  });
});
