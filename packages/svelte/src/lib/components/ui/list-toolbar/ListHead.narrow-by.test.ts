/**
 * The deprecated `narrowBy="window"`: a head hands it to what stands inside it.
 * What it draws is measured in a browser
 * (apps/docs/tests/kit/list-head-width.spec.ts).
 */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./ListHead.narrow-by.test.svelte";

afterEach(cleanup);

function read(props: Record<string, unknown>) {
  const { container } = render(Harness, { props });
  const heads = [
    ...container.querySelectorAll<HTMLElement>(
      '[data-testid="list-head-scope"]',
    ),
  ].map((el) => el.dataset["narrowBy"]);
  /** The strips of the head, the inner head and the one alone. */
  const strips = [
    ...container.querySelectorAll<HTMLElement>('[data-slot="stat-card-strip"]'),
  ].map(
    (el) =>
      el.closest<HTMLElement>("[data-kpis-narrow-by]")?.dataset["kpisNarrowBy"],
  );
  return { heads, strips };
}

describe('narrowBy="window"', () => {
  it("is nowhere where nothing is set", () => {
    expect(read({})).toEqual({
      heads: [undefined, undefined],
      strips: [undefined, undefined, undefined],
    });
  });

  it("reaches everything inside the head, and nothing beside it", () => {
    expect(read({ head: "window" })).toEqual({
      heads: ["window", "window"],
      strips: ["window", "window", undefined],
    });
  });

  it("on a part inside stays with that part", () => {
    expect(read({ strip: "window" })).toEqual({
      heads: [undefined, undefined],
      strips: ["window", undefined, undefined],
    });
    cleanup();
    expect(read({ inner: "window" })).toEqual({
      heads: [undefined, "window"],
      strips: [undefined, "window", undefined],
    });
  });
});
