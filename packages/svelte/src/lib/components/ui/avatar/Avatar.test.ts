// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { render as renderServer } from "svelte/server";
import Avatar from "./Avatar.svelte";
import Host from "./Avatar.test.svelte";
import { AVATAR_HUES, hueOf, initialsOf } from "./identity.js";

const bare = (body: string) => body.replace(/<!--.*?-->/g, "");
/** The server HTML of an Avatar. */
const html = (props: Record<string, unknown>) =>
  bare(renderServer(Avatar, { props: { name: "Anna Huber", ...props } }).body);
const root = (out: string) => /^<span[^>]*>/.exec(out)?.[0] ?? "";
const initials = (out: string) =>
  /data-slot="avatar-initials"[^>]*>([^<]*)</.exec(out)?.[1];
const hue = (out: string) => /--_hue:\s*([\d.-]+)/.exec(root(out))?.[1];

describe("initialsOf", () => {
  it.each([
    ["one word", "Harbour", "H"],
    ["two words", "Anna Huber", "AH"],
    ["three words: the first and the last", "Ana Maria Quill", "AQ"],
    ["a double name", "Kathrin Wimmer-Grasegger", "KW"],
    ["lower case and loose spaces", "  noor   tanaka ", "NT"],
    ["an emoji is no letter", "\u{1F6B2} Rental", "R"],
    ["an emoji inside a word", "\u{1F6B2}Rental Mill", "RM"],
    ["a number is no letter", "Depot 42", "D"],
    ["brackets", "Anna (Huber)", "AH"],
    ["Hebrew, in reading order", "נועה לוי", "נל"],
    ["Georgian, never in capitals", "ნინო ბერიძე", "ნბ"],
    ["letters that join count as one", "क्षितिज शर्मा", "क्षिश"],
  ])("%s", (_, name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });

  it.each(["", "   ", "42", "\u{1F6B2}", "?"])("no letter in %j", (name) => {
    expect(initialsOf(name)).toBe("");
  });

  it("keeps a letter whole with its marks, composed where it can be", () => {
    expect(initialsOf("e\u0301lodie quill")).toBe("\u00c9Q");
    // No composed form exists: the mark stays with its letter.
    expect(initialsOf("m\u0303ari quill")).toBe("M\u0303Q");
  });

  it("keeps two Arabic letters from joining into a word", () => {
    expect(initialsOf("منى عادل")).toBe("م\u200cع");
    expect(initialsOf("منى")).toBe("م");
  });

  it("puts letters in the locale's upper case", () => {
    expect(initialsOf("ilker", "tr")).toBe("\u0130");
    expect(initialsOf("ilker", "en")).toBe("I");
  });

  describe("without Intl.Segmenter", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.resetModules();
    });

    it("comes to the same letters", async () => {
      vi.resetModules();
      vi.stubGlobal(
        "Intl",
        Object.create(Intl, { Segmenter: { value: undefined } }),
      );
      const plain = await import("./identity.js");
      expect(plain.initialsOf("Anna Huber")).toBe("AH");
      expect(plain.initialsOf("m\u0303ari quill")).toBe("M\u0303Q");
    });
  });
});

describe("hueOf", () => {
  it("has twelve steps of 30 degrees from 15", () => {
    expect(AVATAR_HUES).toEqual([
      15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345,
    ]);
  });

  // Pinned: another hash would recolour everyone in every app.
  it.each([
    ["Anna Huber", 135],
    ["Imani Rookwood", 105],
    ["Harbour Bakery", 75],
    ["Noor Tanaka", 15],
  ])("%s keeps its hue", (name, degrees) => {
    expect(hueOf(name)).toBe(degrees);
  });

  it("does not depend on how the name was typed", () => {
    expect(hueOf(" Anna  Huber ")).toBe(hueOf("Anna Huber"));
    expect(hueOf("Zoe\u0308 Quill")).toBe(hueOf("Zo\u00eb Quill"));
  });
});

describe("Avatar on the server", () => {
  it("is hidden decoration with the initials and the hue of the name", () => {
    const out = html({});
    expect(root(out)).toContain('data-slot="avatar"');
    expect(root(out)).toContain('aria-hidden="true"');
    expect(root(out)).not.toContain("role=");
    expect(root(out)).toContain('data-size="md"');
    expect(root(out)).toContain('data-shape="circle"');
    expect(initials(out)).toBe("AH");
    expect(hue(out)).toBe("135");
  });

  it("speaks with alt, and only then", () => {
    const out = root(html({ alt: "Anna Huber" }));
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Anna Huber"');
    expect(out).not.toContain("aria-hidden");
    expect(root(html({ alt: "" }))).toContain('aria-hidden="true"');
  });

  it("shows the person icon for a name without a letter", () => {
    const out = html({ name: "" });
    expect(out).toContain('data-slot="avatar-icon"');
    expect(out).toContain("<svg");
    expect(initials(out)).toBeUndefined();
  });

  it("renders the initials under the picture, which says nothing itself", () => {
    const out = html({ src: "/anna.jpg" });
    expect(root(out)).toContain('data-state="loading"');
    expect(initials(out)).toBe("AH");
    const img = /<img[^>]*>/.exec(out)?.[0] ?? "";
    expect(img).toContain('data-slot="avatar-image"');
    expect(img).toContain('src="/anna.jpg"');
    expect(img).toContain('alt=""');
    expect(root(html({}))).not.toContain("data-state");
  });

  it("takes another hue, or none", () => {
    expect(hue(html({ hue: 200 }))).toBe("200");
    expect(hue(html({ hue: 0 }))).toBe("0");
    const neutral = html({ hue: "neutral" });
    expect(root(neutral)).toContain('data-neutral=""');
    expect(hue(neutral)).toBeUndefined();
    expect(root(html({}))).not.toContain("data-neutral");
  });

  it("keeps its hue beside a caller's style, class and attributes", () => {
    const out = root(
      html({
        style: "--au-avatar-size: 4rem",
        class: "mt-1",
        "data-testid": "face",
        size: "lg",
        shape: "rounded",
      }),
    );
    expect(out).toContain("--au-avatar-size: 4rem");
    expect(hue(out)).toBe("135");
    expect(out).toContain("mt-1");
    expect(out).toContain('data-testid="face"');
    expect(out).toContain('data-size="lg"');
    expect(out).toContain('data-shape="rounded"');
  });

  it("reads the locale from the context", () => {
    const out = bare(
      renderServer(Host, { props: { locale: "tr", name: "ilker" } }).body,
    );
    expect(initials(out)).toBe("\u0130");
  });
});
