/**
 * Where a compact phone row puts its status and amount, from plain numbers.
 * What the places look like is measured in a browser
 * (apps/docs/tests/kit/phone-row.spec.ts).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import EntityList from "./EntityList.svelte";
import { placePhoneTrail, type PhoneRowInput } from "./phone-row";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
} from "../_shared/aurora-context.js";

const row = (over: Partial<PhoneRowInput>): PhoneRowInput => ({
  avail: 280,
  title: 100,
  meta: true,
  parts: [70, 60],
  gap: 12,
  ...over,
});

describe("placePhoneTrail", () => {
  it("splits: the amount beside the name, the status on the meta's line", () => {
    expect(placePhoneTrail(row({}))).toEqual({ place: "split", reserve: 82 });
  });

  it("never narrows the name: it shares its line only while it fits whole", () => {
    // 280 - 12 - 60 leaves 208 for the name, less half a pixel of rounding.
    expect(placePhoneTrail(row({ title: 207 }))?.place).toBe("split");
    expect(placePhoneTrail(row({ title: 208 }))).toEqual({
      place: "meta",
      reserve: 154,
    });
  });

  it("puts a single part beside the name, else on the meta's line", () => {
    expect(placePhoneTrail(row({ parts: [60] }))?.place).toBe("title");
    expect(placePhoneTrail(row({ parts: [60], title: 260 }))).toEqual({
      place: "meta",
      reserve: 72,
    });
  });

  it("keeps the pair together beside the name when there is no meta", () => {
    expect(placePhoneTrail(row({ meta: false }))?.place).toBe("title");
    expect(placePhoneTrail(row({ meta: false, title: 200 }))).toBeNull();
  });

  it("moves three parts as one", () => {
    expect(placePhoneTrail(row({ parts: [40, 40, 40] }))).toEqual({
      place: "meta",
      reserve: 156,
    });
  });

  it("leaves the third line to a trail wider than the row, and to none", () => {
    expect(placePhoneTrail(row({ parts: [220, 60] }))).toBeNull();
    expect(placePhoneTrail(row({ parts: [] }))).toBeNull();
  });
});

describe("the layout of a loading list", () => {
  afterEach(() => cleanup());
  const layout = (
    phoneLayout?: "compact" | "regular",
    app?: "compact" | "regular",
  ) => {
    render(EntityList, {
      props: { label: "List", loading: true, phoneLayout, "data-testid": "l" },
      context: new Map([
        [
          AURORA_CONTEXT_KEY,
          createAuroraContext({ entityRowPhoneLayout: app }),
        ],
      ]),
    });
    return screen.getByTestId("l").getAttribute("data-phone-layout");
  };

  it("is compact by default", () => expect(layout()).toBe("compact"));
  it("follows the app", () => expect(layout(undefined, "regular")).toBe("regular"));
  it("takes its own prop first", () =>
    expect(layout("compact", "regular")).toBe("compact"));
});
