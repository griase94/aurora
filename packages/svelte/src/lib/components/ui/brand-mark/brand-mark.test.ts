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

  it("names the brand on the visible image only: Light by default, Dark in dark mode", () => {
    let [light, dark] = imgs(html({ brand: LOGO, props: { variant: "full" } }));
    expect(light).toContain('alt="Fieldwork"');
    expect(dark).toContain('alt=""');
    [light, dark] = imgs(html({ brand: LOGO, mode: "dark", props: { variant: "full" } }));
    expect(light).toContain('alt=""');
    expect(dark).toContain('alt="Fieldwork"');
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
    expect(out).toMatch(/data-slot="brand-mark-monogram"[^>]*aria-hidden="true"[^>]*>a</);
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
