// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render as renderServer } from "svelte/server";
import Host from "./brand-mark.test.svelte";
import type { AuroraBrand } from "../_shared/aurora-context.js";

const LOGO: AuroraBrand = {
  name: "Fieldwork",
  logo: {
    light: "/logo.svg",
    dark: "/logo-dark.svg",
    mark: "/mark.svg",
    alt: "Fieldwork",
    width: 120,
    height: 28,
    markWidth: 28,
    markHeight: 28,
  },
};

const html = (props: Record<string, unknown>) =>
  renderServer(Host, { props }).body.replace(/<!--.*?-->/g, "");
const imgs = (out: string) => out.match(/<img[^>]*>/g) ?? [];

describe("BrandMark", () => {
  it("is a span and renders the Light and Dark images with their intrinsic size", () => {
    const out = html({ brand: LOGO, props: { variant: "full" } });
    expect(out).toMatch(/^<span[^>]*data-slot="brand-mark"/);
    const [light, dark] = imgs(out);
    expect(imgs(out)).toHaveLength(2);
    expect(light).toContain('data-scheme="light"');
    expect(light).toContain('width="120" height="28"');
    expect(dark).toContain('data-scheme="dark"');
    expect(dark).toContain('src="/logo-dark.svg"');
  });

  it("gives both images the text in every mode, so the visible one is named without a script", () => {
    for (const mode of [undefined, "light", "dark", "system"]) {
      const both = imgs(html({ brand: LOGO, mode, props: { variant: "full" } }));
      expect(both).toHaveLength(2);
      for (const img of both) expect(img).toContain('alt="Fieldwork"');
    }
  });

  it("a logo without a mark keeps a narrow form: the monogram", () => {
    const brand = { ...LOGO, logo: { ...LOGO.logo!, mark: undefined } };
    const out = html({ brand });
    expect(out.match(/data-form="mark"/g)).toHaveLength(1);
    expect(out).toMatch(/data-slot="brand-mark-monogram" data-form="mark"[^>]*aria-label="Fieldwork"[^>]*>F</);
    expect(html({ brand, props: { variant: "full" } })).not.toContain("monogram");
  });

  it("the monogram is one upper-case letter, whole with its marks", () => {
    const letter = (name: string) =>
      /brand-mark-monogram"[^>]*>([^<]*)</.exec(html({ brand: { name } }))?.[1];
    expect(letter(" acme works")).toBe("A");
    expect(letter("e\u0301tage")).toBe("E\u0301");
    expect(letter("\u{1F6B2} rental")).toBe("\u{1F6B2}");
  });

  it("leaves both images silent when the name is shown as text", () => {
    const out = html({ brand: LOGO, props: { variant: "full", showName: true } });
    for (const img of imgs(out)) expect(img).toContain('alt=""');
    expect(out).toMatch(/data-slot="brand-mark-name"[^>]*>Fieldwork</);
  });

  it("renders the square mark for variant mark, and both forms for auto", () => {
    expect(imgs(html({ brand: LOGO, props: { variant: "mark" } }))).toHaveLength(1);
    expect(imgs(html({ brand: LOGO, props: { variant: "mark" } }))[0]).toContain('data-form="mark"');
    expect(imgs(html({ brand: LOGO })).map((i) => i.match(/data-form="(\w+)"/)?.[1])).toEqual(["full", "full", "mark"]);
  });

  it("without a logo draws a monogram tile and the name", () => {
    const out = html({ brand: { name: "acme works" } });
    expect(imgs(out)).toHaveLength(0);
    expect(out).toMatch(/data-slot="brand-mark-monogram"[^>]*aria-hidden="true"[^>]*>A</);
    expect(out).toMatch(/data-slot="brand-mark-name"[^>]*>acme works</);
  });

  it("a monogram mark alone is an image named by the brand", () => {
    const out = html({ brand: { name: "acme works" }, props: { variant: "mark" } });
    expect(out).toMatch(/data-slot="brand-mark-monogram"[^>]*role="img"[^>]*aria-label="acme works"/);
    expect(out).not.toContain("brand-mark-name");
  });

  it("takes its size scale from the size prop", () => {
    expect(html({ brand: LOGO, props: { size: "xl" } })).toContain('data-size="xl"');
    expect(html({ brand: LOGO })).toContain('data-size="md"');
  });
});
