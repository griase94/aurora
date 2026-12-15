// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NAV_THRESHOLDS, NAV_THRESHOLD_PX, navMode } from "./modes";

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
