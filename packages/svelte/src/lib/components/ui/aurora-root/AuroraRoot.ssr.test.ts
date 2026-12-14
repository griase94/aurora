// @vitest-environment node
/** The server's HTML carries every attribute the root stamps: no flash on hydration. */
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import AuroraRoot from "./AuroraRoot.svelte";

const kid = createRawSnippet(() => ({ render: () => `<p>child</p>` }));

describe("AuroraRoot on the server", () => {
  it("renders lang, dir, density, mode, color-scheme and brand into the HTML", () => {
    const { body } = render(AuroraRoot, {
      props: {
        locale: "he-IL",
        density: "kiosk",
        mode: "dark",
        brand: { id: "tenant-a", name: "Tenant A" },
        class: "shell",
        children: kid,
      },
    });
    expect(body).toContain('data-slot="aurora-root"');
    expect(body).toContain('lang="he-IL"');
    expect(body).toContain('dir="rtl"');
    expect(body).toContain('data-aurora-density="kiosk"');
    expect(body).toContain('data-aurora-mode="dark"');
    expect(body).toContain("color-scheme: dark");
    expect(body).toContain('data-aurora-brand="tenant-a"');
    expect(body).toContain('class="shell"');
    expect(body).toContain("<p>child</p>");
  });

  it("renders the defaults, and no brand attribute without a brand id", () => {
    const { body } = render(AuroraRoot, { props: { children: kid } });
    expect(body).toContain('lang="en"');
    expect(body).toContain('dir="ltr"');
    expect(body).toContain('data-aurora-density="comfortable"');
    expect(body).toContain('data-aurora-mode="system"');
    expect(body).toContain("color-scheme: light dark");
    expect(body).not.toContain("data-aurora-brand");
  });
});
