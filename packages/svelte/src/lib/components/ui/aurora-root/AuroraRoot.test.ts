import { afterEach, describe, expect, it } from "vitest";
import { createRawSnippet, flushSync } from "svelte";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { useAurora } from "../_shared/aurora-context.js";
import AuroraRoot from "./AuroraRoot.svelte";
import RootHost from "./RootHost.test.svelte";
import NestedRoots from "./NestedRoots.test.svelte";
import ProviderAbove from "./ProviderAbove.test.svelte";
import ReadProbe from "./ReadProbe.test.svelte";

afterEach(() => cleanup());

const kid = createRawSnippet(() => ({ render: () => `<p data-testid="kid">child</p>` }));

describe("AuroraRoot in the browser", () => {
  it("stamps the language on one element and leaves unnamed scopes to the page", () => {
    const { container } = render(AuroraRoot, { props: { children: kid } });
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    expect(root.getAttribute("lang")).toBe("en");
    expect(root.getAttribute("dir")).toBe("ltr");
    expect(root.hasAttribute("data-aurora-density")).toBe(false);
    expect(root.hasAttribute("data-aurora-mode")).toBe(false);
    expect(root.style.colorScheme).toBe("");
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
    expect(root.style.colorScheme).toBe("");
    expect(root.dataset["auroraBrand"]).toBe("tenant-a");
    expect(root.classList.contains("min-h-dvh")).toBe(true);
  });

  it("stamps a mode beside a brand, which starts its colours anew", () => {
    const { container } = render(AuroraRoot, {
      props: { brand: { id: "tenant-a", name: "Tenant A" }, children: kid },
    });
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    expect(root.dataset["auroraMode"]).toBe("system");
    expect(root.hasAttribute("data-aurora-density")).toBe(false);
  });

  it("a nested root restamps the density and mode an outer one names", () => {
    const { container } = render(NestedRoots);
    const inner = container.querySelector<HTMLElement>('[data-testid="inner"]')!;
    expect(inner.dataset["auroraDensity"]).toBe("compact");
    expect(inner.dataset["auroraMode"]).toBe("dark");
    const plain = container.querySelector<HTMLElement>('[data-testid="plain-inner"]')!;
    expect(plain.hasAttribute("data-aurora-density")).toBe(false);
    expect(plain.hasAttribute("data-aurora-mode")).toBe(false);
  });

  it("counts a data-theme of its own as a scope that needs a mode", () => {
    const { container } = render(AuroraRoot, {
      props: { "data-theme": "aurora", children: kid },
    });
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    expect(root.dataset["auroraMode"]).toBe("system");
  });

  it("stamps what a provider without an element names, and a mode for the brand it inherits", () => {
    const { getByTestId } = render(ProviderAbove);
    const below = getByTestId("below");
    expect(below.dataset["auroraDensity"]).toBe("compact");
    expect(below.dataset["auroraBrand"]).toBe("tenant-a");
    expect(below.dataset["auroraMode"]).toBe("system");
  });

  it("stamps a name that arrives after mount and takes it off again", async () => {
    const { container, rerender } = render(AuroraRoot, { props: { children: kid } });
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    await rerender({ density: "compact", mode: "dark" });
    expect(root.dataset["auroraDensity"]).toBe("compact");
    expect(root.dataset["auroraMode"]).toBe("dark");
    await rerender({ density: undefined, mode: undefined });
    expect(root.hasAttribute("data-aurora-density")).toBe(false);
    expect(root.hasAttribute("data-aurora-mode")).toBe(false);
  });

  it("restamps lang, dir, mode and density when the input changes after mount", async () => {
    const { container, getByTestId } = render(RootHost);
    const root = container.querySelector<HTMLElement>('[data-slot="aurora-root"]')!;
    expect(root.getAttribute("lang")).toBe("en");
    await fireEvent.click(getByTestId("flip"));
    expect(root.getAttribute("lang")).toBe("ar-EG");
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.dataset["auroraMode"]).toBe("dark");
    expect(root.dataset["auroraDensity"]).toBe("kiosk");
    await fireEvent.click(getByTestId("flip"));
    expect(root.getAttribute("lang")).toBe("en");
    expect(root.dataset["auroraDensity"]).toBe("comfortable");
  });

  it("provides the context to what it renders", () => {
    let seen: ReturnType<typeof useAurora> | undefined;
    render(ReadProbe, { props: { onContext: (c) => (seen = c) } });
    flushSync();
    expect(seen?.locale).toBe("de-DE");
    expect(seen?.hourCycle).toBe(24);
    expect(seen?.platform).toBe("apple");
    expect(seen?.tabsVariant).toBe("soft");
    expect(seen?.choiceCardVariant).toBe("ring");
    expect(seen?.segmentChip).toBe("plain");
  });
});
