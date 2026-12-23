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

  it("draws mod as Command on Apple, without a plus or its room once the platform is known", () => {
    const named = html({ keys: ["mod", "K"], platform: "apple" });
    const provided = bare(
      renderServer(Host, { props: { platform: "apple" } }).body,
    );
    for (const out of [named, provided]) {
      expect(out).toContain("⌘");
      expect(out).toContain("Command");
      expect(out).not.toContain("kbd-joiner");
      expect(out).not.toContain("data-reserve");
    }
    expect(
      html({ keys: ["mod", "K"], platform: "apple", variant: "plain" }),
    ).toContain("gap-px");
  });

  it.each([
    ["sm", "text-micro"],
    ["md", "text-meta"],
    ["lg", "text-meta"],
    ["xl", "text-body"],
  ])("at %s the plus takes the text size of the keys", (size, text) => {
    const out = html({ keys: ["shift", "K"], size });
    for (const slot of ["kbd-joiner", "kbd-key"])
      expect(out).toMatch(
        new RegExp(`data-slot="${slot}"[^>]*class="[^"]*${text}`),
      );
  });

  it("inverse takes its ink from the surface, never from the brand's button", () => {
    const out = html({ keys: ["shift", "K"], variant: "inverse" });
    // Full strength: at 80 % the text fell under 4.5:1 on a tint.
    expect(out.match(/text-current/g)).toHaveLength(3);
    expect(out).not.toContain("--au-primary-on");
  });

  it("hides every glyph and speaks its name once", () => {
    const out = html({ keys: ["shift", "arrowUp", "K"], platform: "apple" });
    expect(out.match(/<span aria-hidden="true">/g)).toHaveLength(2);
    for (const name of ["Shift", " Up arrow"])
      expect(out.match(new RegExp(`>${name}<`, "g"))).toHaveLength(1);
    // A printable key is its own name: no glyph wrapper, no hidden twin.
    expect(out).toMatch(/data-key="K"[^>]*><span[^>]*> <\/span>K<\/kbd>/);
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
    expect(out).toContain("Return<");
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

  /** The text a screen reader gets: aria-hidden subtrees dropped, tags stripped. */
  const spoken = (out: string) => {
    let text = "";
    const stack: boolean[] = [];
    let hidden = 0;
    for (const m of out.matchAll(/<(\/?)(\w+)([^>]*)>|([^<]+)/g)) {
      if (m[4] !== undefined) {
        if (!hidden) text += m[4];
      } else if (m[1]) {
        if (stack.pop()) hidden--;
      } else {
        const off = / aria-hidden="true"/.test(m[3] ?? "");
        stack.push(off);
        if (off) hidden++;
      }
    }
    return text;
  };

  /** The text content: tags stripped, as `textContent` reads the DOM. */
  const textContent = (out: string) => out.replace(/<[^>]*>/g, "");

  it("puts one platform's text in the DOM, and reserves the other's width while the platform is a guess", () => {
    const guess = html({ keys: ["mod", "K"] });
    const other = html({ keys: ["mod", "K"], platform: "other" });
    const apple = html({ keys: ["mod", "K"], platform: "apple" });
    for (const out of [guess, other]) {
      expect(textContent(out)).toContain("Ctrl");
      expect(textContent(out)).not.toContain("⌘");
      expect(textContent(out)).not.toContain("Command");
      expect(out.match(/data-slot="kbd-joiner"/g)).toHaveLength(1);
      expect(out).not.toMatch(/data-slot="kbd-joiner"[^>]*invisible/);
      // Neither the reserve nor the joiner is text.
      expect(textContent(out)).not.toContain("+");
    }
    expect(textContent(apple)).toContain("⌘");
    expect(textContent(apple)).not.toContain("Ctrl");
    expect(textContent(apple)).not.toContain("Control");
    expect(guess.match(/data-reserve=/g)).toHaveLength(1);
    expect(guess).toMatch(/data-reserve="⌘" class="[^"]*">/);
    expect(guess).toContain("inline-grid");
    for (const out of [other, apple]) expect(out).not.toContain("data-reserve");
  });

  it("starts the spoken name of each later key with a space", () => {
    for (const platform of ["apple", "other"]) {
      const out = html({ keys: ["mod", "shift", "K"], platform });
      expect(out).toMatch(/<span class="sr-only whitespace-pre">(Command|Control)</);
      expect(out).toMatch(/<span class="sr-only whitespace-pre"> Shift</);
      expect(out).toMatch(/data-key="K"[^>]*><span class="sr-only whitespace-pre"> <\/span>K/);
      expect(out).not.toMatch(/<span class="sr-only">/);
    }
  });

  it("speaks one name per platform-dependent key", () => {
    expect(spoken(html({ keys: ["mod"], platform: "apple" })).trim()).toBe(
      "Command",
    );
    expect(spoken(html({ keys: ["mod"], platform: "other" })).trim()).toBe(
      "Control",
    );
  });

  it("separates the spoken names with a space", () => {
    for (const platform of ["apple", "other"]) {
      const text = spoken(html({ keys: ["mod", "K"], platform }));
      expect(text).toMatch(/(Command|Control)\s+K/);
    }
  });

  describe.each([
    ["mod", "⌘", "Ctrl", "Command", "Control"],
    ["control", "⌃", "Ctrl", "Control", "Control"],
    ["option", "⌥", "Alt", "Option", "Alt"],
    ["alt", "⌥", "Alt", "Option", "Alt"],
    ["command", "⌘", "Cmd", "Command", "Command"],
  ])("%s", (key, glyph, otherShown, appleSpoken, otherSpoken) => {
    it("shows its glyph on Apple and speaks its name", () => {
      const out = html({ keys: [key], platform: "apple" });
      expect(out).toContain(`<span aria-hidden="true">${glyph}</span>`);
      expect(spoken(out).trim()).toBe(appleSpoken);
      expect(textContent(out)).not.toContain(otherShown);
    });

    it("shows its own form off Apple and speaks its name", () => {
      const out = html({ keys: [key], platform: "other" });
      expect(out).toContain(`>${otherShown}<`);
      expect(spoken(out).trim()).toBe(otherSpoken);
      expect(textContent(out)).not.toContain(glyph);
    });
  });
});
