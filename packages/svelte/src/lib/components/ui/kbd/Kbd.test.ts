// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render as renderServer } from "svelte/server";
import Kbd from "./Kbd.svelte";
import Host from "./Kbd.test.svelte";
import { de } from "../../../locales/de/index.js";

/** The server HTML of a Kbd. */
const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
const html = (props: Record<string, unknown>) =>
  bare(renderServer(Kbd, { props }).body);

describe("Kbd on the server", () => {
  it("renders the resting combination: a nested kbd per key, the root slot", () => {
    const out = html({ keys: ["shift", "K"] });
    expect(out).toContain('<kbd data-slot="kbd"');
    expect(out.match(/data-slot="kbd-key"/g)).toHaveLength(2);
  });

  it("draws mod as Ctrl with a joiner by default (non-Apple on the server)", () => {
    const out = html({ keys: ["mod", "K"] });
    expect(out).toContain('data-platform="other"');
    expect(out).toContain(">Ctrl<");
    expect(out).toContain('data-slot="kbd-joiner"');
  });

  it("draws mod as Command with no joiner on Apple", () => {
    const out = html({ keys: ["mod", "K"], platform: "apple" });
    expect(out).toContain("⌘");
    expect(out).toContain("Command");
    expect(out).not.toContain("kbd-joiner");
  });

  it("hides every glyph and speaks its name once", () => {
    const out = html({ keys: ["shift", "arrowUp", "K"], platform: "apple" });
    expect(out.match(/<span aria-hidden="true">/g)).toHaveLength(2);
    for (const name of ["Shift", "Up arrow"])
      expect(out.match(new RegExp(`>${name}<`, "g"))).toHaveLength(1);
    // A printable key is its own name: no glyph wrapper, no hidden twin.
    expect(out).toMatch(/data-key="K"[^>]*>K<\/kbd>/);
  });

  it("shows a key without a symbol as its name, not hidden", () => {
    const out = html({ keys: ["escape"] });
    expect(out).toMatch(/data-key="escape"[^>]*>Escape<\/kbd>/);
    expect(out).not.toContain("sr-only");
  });

  it("the joiner is hidden from assistive technology", () => {
    expect(html({ keys: ["control", "K"] })).toMatch(
      /data-slot="kbd-joiner" aria-hidden="true"/,
    );
  });

  it("takes names from the messages prop", () => {
    const out = html({
      keys: ["mod", "enter"],
      messages: { mod: "Cmd/Ctrl", enter: "Return" },
    });
    expect(out).toContain(">Cmd/Ctrl<");
    expect(out).toContain(">Return<");
  });

  it("takes names from the context's pack", () => {
    const german = bare(
      renderServer(Host, { props: { platform: "other", german: true } }).body,
    );
    expect(german).toContain(">Strg<");
    expect(german).toContain(">Steuerung<");
    expect(de.kbd.mod).toBe("Strg");
  });

  it("follows the context's platform and lets the prop override it", () => {
    const fromContext = bare(
      renderServer(Host, { props: { platform: "apple" } }).body,
    );
    expect(fromContext).toContain('data-platform="apple"');
    expect(html({ keys: ["mod"], platform: "other" })).toContain(
      'data-platform="other"',
    );
  });

  it("draws one literal key from children", () => {
    const out = html({ children: (() => "") as never });
    expect(out.match(/data-slot="kbd-key"/g)).toHaveLength(1);
  });

  it("resolves a size, and an unknown variant lands on the prop as given", () => {
    expect(html({ keys: ["K"], size: "xl" })).toContain('data-size="xl"');
    expect(html({ keys: ["K"] })).toContain('data-size="md"');
    expect(html({ keys: ["K"], variant: "plain" })).toContain(
      'data-variant="plain"',
    );
  });

  it("merges class and spreads rest on the root", () => {
    const out = html({ keys: ["K"], class: "extra", "data-testid": "k" });
    expect(out).toMatch(/<kbd data-slot="kbd"[^>]*class="[^"]*extra"/);
    expect(out).toContain('data-testid="k"');
  });
});
