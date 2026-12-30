/**
 * `formBy`: a head hands its answer to its parts, and a part's own value wins.
 * What each value draws is measured in a browser
 * (apps/docs/tests/kit/list-head-width.spec.ts).
 */
import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./ListHead.form-by.test.svelte";

afterEach(cleanup);

function read(props: Record<string, unknown>) {
  const { container } = render(Harness, { props });
  const by = (root: ParentNode, selector: string) =>
    root.querySelector<HTMLElement>(selector)!;
  const [head, inner] = container.querySelectorAll<HTMLElement>(
    '[data-testid="list-head-scope"]',
  );
  return {
    head: head!.dataset["formBy"],
    strip: by(container, ".kpi-cq").dataset["kpisBy"],
    line: by(container, '[data-slot="list-state-frame"]').dataset["formBy"],
    inner: inner!.dataset["formBy"],
    innerLine: by(
      screen.getByTestId("inner"),
      '[data-slot="list-state-frame"]',
    ).dataset["formBy"],
    alone: by(screen.getByTestId("alone"), '[data-slot="list-state-frame"]')
      .dataset["formBy"],
  };
}

describe("ListHead formBy", () => {
  it("is the window for everything where nothing is set", () => {
    expect(new Set(Object.values(read({})))).toEqual(new Set(["window"]));
  });

  it("reaches the parts inside the head, and no head inside its rows", () => {
    expect(read({ head: "width" })).toEqual({
      head: "width",
      strip: "width",
      line: "width",
      inner: "window",
      innerLine: "window",
      alone: "window",
    });
  });

  it("gives way to a part's own value", () => {
    expect(
      read({ head: "width", strip: "window", inner: "width" }),
    ).toMatchObject({ strip: "window", innerLine: "width" });
    cleanup();
    expect(read({ strip: "width" })).toMatchObject({
      head: "window",
      strip: "width",
    });
  });
});
