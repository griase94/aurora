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
  /data-slot="entity-row-grid" data-phone-layout="(\w+)"/.exec(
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

  it("is on a loading list, whose placeholder rows follow it", () => {
    const list = (phoneLayout: Layout, named: Layout) =>
      /data-loading="" data-phone-layout="(\w+)"/.exec(
        render(EntityList, {
          props: { label: "List", loading: true, phoneLayout },
          context: app(named),
        }).body,
      )?.[1];
    expect(list(undefined, undefined)).toBe("compact");
    expect(list(undefined, "regular")).toBe("regular");
    expect(list("compact", "regular")).toBe("compact");
  });
});
