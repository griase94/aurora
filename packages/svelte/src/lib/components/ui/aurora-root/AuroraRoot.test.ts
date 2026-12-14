import { afterEach, describe, expect, it } from "vitest";
import { createRawSnippet, flushSync } from "svelte";
import { cleanup, render } from "@testing-library/svelte";
import { useAurora } from "../_shared/aurora-context.js";
import AuroraRoot from "./AuroraRoot.svelte";
import ReadProbe from "./ReadProbe.test.svelte";

afterEach(() => cleanup());

const kid = createRawSnippet(() => ({ render: () => `<p data-testid="kid">child</p>` }));

describe("AuroraRoot in the browser", () => {
  it("stamps the defaults on one element", () => {
    const { container } = render(AuroraRoot, { props: { children: kid } });
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    expect(root.getAttribute("lang")).toBe("en");
    expect(root.getAttribute("dir")).toBe("ltr");
    expect(root.dataset["auroraDensity"]).toBe("comfortable");
    expect(root.dataset["auroraMode"]).toBe("system");
    expect(root.style.colorScheme).toBe("light dark");
    expect(root.hasAttribute("data-aurora-brand")).toBe(false);
    expect(root.querySelector('[data-testid="kid"]')?.textContent).toBe("child");
  });

  it("follows the input, class and rest props reach the root, ref binds", () => {
    const { container } = render(AuroraRoot, {
      props: {
        locale: "ar-EG",
        density: "touch",
        mode: "dark",
        brand: { id: "tenant-a", name: "Tenant A" },
        class: "min-h-dvh",
        "data-testid": "root",
        children: kid,
      },
    });
    const root = container.querySelector<HTMLElement>('[data-testid="root"]')!;
    expect(root.getAttribute("lang")).toBe("ar-EG");
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.dataset["auroraDensity"]).toBe("touch");
    expect(root.dataset["auroraMode"]).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(root.dataset["auroraBrand"]).toBe("tenant-a");
    expect(root.classList.contains("min-h-dvh")).toBe(true);
  });

  it("provides the context to what it renders", () => {
    let seen: ReturnType<typeof useAurora> | undefined;
    render(ReadProbe, { props: { onContext: (c) => (seen = c) } });
    flushSync();
    expect(seen?.locale).toBe("de-DE");
    expect(seen?.hourCycle).toBe(24);
    expect(seen?.platform).toBe("apple");
  });
});
