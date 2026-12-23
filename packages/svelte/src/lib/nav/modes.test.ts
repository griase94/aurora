// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  NAV_THRESHOLDS,
  NAV_THRESHOLD_PX,
  NAV_WIDTHS,
  NAV_WIDTH_PX,
  actionsMax,
  barLabelsVisible,
  navMode,
} from "./modes";

describe("thresholds", () => {
  it("derives pixels at 16px per rem", () => {
    expect(NAV_THRESHOLDS).toEqual({ rail: "40rem", sidebar: "75rem" });
    expect(NAV_THRESHOLD_PX).toEqual({ rail: 640, sidebar: 1200 });
  });
});

describe("navMode", () => {
  it("follows the width with auto", () => {
    expect(navMode(320)).toBe("drawer");
    expect(navMode(639)).toBe("drawer");
    expect(navMode(640)).toBe("rail");
    expect(navMode(1199)).toBe("rail");
    expect(navMode(1200)).toBe("sidebar");
  });

  it("uses a bottom bar below the rail threshold when bottom items exist", () => {
    expect(navMode(320, { bottomItems: true })).toBe("bottom");
    expect(navMode(639, { bottomItems: true })).toBe("bottom");
    expect(navMode(640, { bottomItems: true })).toBe("rail");
  });

  it("shows a rail for a collapsed sidebar", () => {
    expect(navMode(1200, { sidebarCollapsed: true })).toBe("rail");
    expect(navMode(1600, { sidebarCollapsed: true })).toBe("rail");
  });

  it("pins the sidebar with navigation=sidebar", () => {
    const o = { navigation: "sidebar", bottomItems: true } as const;
    expect(navMode(320, o)).toBe("rail");
    expect(navMode(639, o)).toBe("rail");
    expect(navMode(640, o)).toBe("sidebar");
    expect(navMode(1199, o)).toBe("sidebar");
    expect(navMode(1200, { ...o, sidebarCollapsed: true })).toBe("rail");
  });

  it("pins the drawer with navigation=drawer", () => {
    expect(navMode(320, { navigation: "drawer" })).toBe("drawer");
    expect(navMode(1200, { navigation: "drawer" })).toBe("drawer");
    expect(navMode(320, { navigation: "drawer", bottomItems: true })).toBe(
      "bottom",
    );
    expect(navMode(640, { navigation: "drawer", bottomItems: true })).toBe(
      "drawer",
    );
  });

  it("pins the top bar with navigation=top", () => {
    for (const w of [320, 639, 640, 1199, 1200]) {
      expect(navMode(w, { navigation: "top", bottomItems: true })).toBe("top");
    }
  });

  it("scales the thresholds with the root font size", () => {
    expect(navMode(700, { rootFontPx: 20 })).toBe("drawer");
    expect(navMode(800, { rootFontPx: 20 })).toBe("rail");
  });
});

describe("navMode with sidebarFrom", () => {
  it("starts the sidebar at a preset or at a length in rem or px", () => {
    expect(navMode(1023, { sidebarFrom: "lg" })).toBe("rail");
    expect(navMode(1024, { sidebarFrom: "lg" })).toBe("sidebar");
    expect(navMode(1199, { sidebarFrom: "xl" })).toBe("rail");
    expect(navMode(1120, { sidebarFrom: "70rem" })).toBe("sidebar");
    expect(navMode(1119, { sidebarFrom: "70rem" })).toBe("rail");
    expect(navMode(1000, { sidebarFrom: "1000px" })).toBe("sidebar");
    expect(navMode(1200, { sidebarFrom: "70rem", rootFontPx: 20 })).toBe(
      "rail",
    );
    expect(navMode(1024, { sidebarFrom: "lg", sidebarCollapsed: true })).toBe(
      "rail",
    );
  });

  it("reads anything else as the default", () => {
    expect(navMode(1199, { sidebarFrom: "wide" })).toBe("rail");
    expect(navMode(1200, { sidebarFrom: "50%" })).toBe("sidebar");
  });
});

describe("NAV_WIDTHS", () => {
  it("lists every width with its pixel equivalent at 16px", () => {
    for (const key of Object.keys(NAV_WIDTHS) as (keyof typeof NAV_WIDTHS)[])
      expect(NAV_WIDTH_PX[key]).toBe(parseFloat(NAV_WIDTHS[key]) * 16);
  });

  it("limits trailing actions and bottom-bar labels by width", () => {
    expect(actionsMax(415)).toBe(1);
    expect(actionsMax(416)).toBe(2);
    expect(actionsMax(415, 18)).toBe(1);
    expect(barLabelsVisible(303)).toBe(false);
    expect(barLabelsVisible(304)).toBe(true);
  });
});
