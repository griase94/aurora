/**
 * `narrowBy`: a head hands its answer to its parts, and a part's own value wins.
 * What each value draws is measured in a browser
 * (apps/docs/tests/kit/list-head-width.spec.ts).
 */
import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./ListHead.narrow-by.test.svelte";

afterEach(cleanup);

function read(props: Record<string, unknown>) {
  const { container } = render(Harness, { props });
  const by = (root: ParentNode, selector: string) =>
    root.querySelector<HTMLElement>(selector)!;
  const [head, inner] = container.querySelectorAll<HTMLElement>(
    '[data-testid="list-head-scope"]',
  );
  return {
    head: head!.dataset["narrowBy"],
    strip: by(container, ".kpi-cq").dataset["kpisNarrowBy"],
    line: by(container, '[data-slot="list-state-frame"]').dataset["narrowBy"],
    inner: inner!.dataset["narrowBy"],
    innerLine: by(
      screen.getByTestId("inner"),
      '[data-slot="list-state-frame"]',
    ).dataset["narrowBy"],
    alone: by(screen.getByTestId("alone"), '[data-slot="list-state-frame"]')
      .dataset["narrowBy"],
  };
}

describe("ListHead narrowBy", () => {
  it("is either for everything where nothing is set", () => {
    expect(new Set(Object.values(read({})))).toEqual(new Set(["either"]));
  });

  it("reaches the parts inside the head, and no head inside its rows", () => {
    expect(read({ head: "self" })).toEqual({
      head: "self",
      strip: "self",
      line: "self",
      inner: "either",
      innerLine: "either",
      alone: "either",
    });
  });

  it("gives way to a part's own value", () => {
    expect(
      read({ head: "self", strip: "either", inner: "self" }),
    ).toMatchObject({ strip: "either", innerLine: "self" });
    cleanup();
    expect(read({ head: "window", strip: "self" })).toMatchObject({
      head: "window",
      strip: "self",
      line: "window",
      inner: "either",
    });
    cleanup();
    expect(read({ strip: "self" })).toMatchObject({
      head: "either",
      strip: "self",
    });
  });
});
