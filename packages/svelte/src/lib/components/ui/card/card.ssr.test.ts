// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Host from "./card.test.svelte";

const html = (props: Record<string, unknown>) =>
  render(Host, { props }).body.replace(/<!--.*?-->/g, "");

describe("Card on the server", () => {
  it("sends every part, with the heading", () => {
    const out = html({ title: "Lease", parts: ["aside", "content", "actions"] });
    for (const part of ["head", "title", "aside", "content", "actions"])
      expect(out).toContain(`data-slot="card-${part}"`);
    expect(out).toMatch(/<h2[^>]*>\s*Lease\s*<\/h2>/);
  });

  it("sends one link that works before the script", () => {
    const out = html({ title: "Lease", href: "/leases/12", parts: ["aside"] });
    expect(out.match(/<a[\s>]/g)).toHaveLength(1);
    expect(out).toMatch(/<a[^>]*href="\/leases\/12"[^>]*>Lease<span/);
  });

  it("sends no empty head", () => {
    expect(html({ parts: ["content"] })).not.toContain("card-head");
  });
});
