// @vitest-environment node
/**
 * The phone layout is in the server's HTML: the stylesheet reads it before
 * any script runs, so no row changes height on hydration. The nearest name
 * wins: the row, its list, the app. What it looks like is measured in a
 * browser (apps/docs/tests/kit/phone-row.spec.ts).
 */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import EntityList from "./EntityList.svelte";
import Skeleton from "../skeleton/Skeleton.svelte";
import Host from "./entity-row.test.svelte";
import type { EntityRowPhoneLayout } from "./phone-layout";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
} from "../_shared/aurora-context.js";

type Layout = EntityRowPhoneLayout | undefined;

const app = (entityRowPhoneLayout: Layout) =>
  new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ entityRowPhoneLayout })]]);

const ofRow = (names: { app?: Layout; list?: Layout; row?: Layout }) =>
  /data-slot="entity-row-grid" data-phone-layout="([\w-]+)"/.exec(
    render(Host, {
      props: {
        title: "Row",
        inList: "ledger",
        phoneLayout: names.row,
        listPhoneLayout: names.list,
      },
      context: app(names.app),
    }).body,
  )?.[1];

describe("the phone layout on the server", () => {
  it("is compact where nothing names one", () => {
    expect(ofRow({})).toBe("compact");
  });

  it("takes the nearest name: row, list, app", () => {
    expect(ofRow({ app: "regular" })).toBe("regular");
    expect(ofRow({ app: "regular", list: "compact" })).toBe("compact");
    expect(ofRow({ list: "compact", row: "regular" })).toBe("regular");
  });

  it("is on the placeholder rows, in a loading list and alone", () => {
    const of = (component: typeof EntityList | typeof Skeleton, props: object, named: Layout) =>
      /data-slot="entity-row-grid" data-phone-layout="([\w-]+)"/.exec(
        render(component as typeof Skeleton, { props, context: app(named) })
          .body,
      )?.[1];
    const list = { label: "List", loading: true };
    expect(of(EntityList, list, undefined)).toBe("compact");
    expect(of(EntityList, list, "regular")).toBe("regular");
    expect(of(EntityList, { ...list, phoneLayout: "compact" }, "regular")).toBe(
      "compact",
    );
    expect(of(Skeleton, { shape: "row" }, undefined)).toBe("compact");
    expect(
      of(EntityList, { ...list, phoneLayout: "status-first" }, undefined),
    ).toBe("status-first");
    expect(of(Skeleton, { shape: "row" }, "regular")).toBe("regular");
  });
});
