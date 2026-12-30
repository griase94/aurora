import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHELL_CSS, withTwins, withoutTwins } from "./rail-from-twins.mjs";

const css = readFileSync(SHELL_CSS, "utf8");
const block = (query: string, rule = ".a {\n    color: red;\n  }") =>
  `x {\n}\n\n@container app-shell-sm ${query} {\n  ${rule}\n}\n\ny {\n}\n`;

describe("the twins of AppShell's phone rules", () => {
  it("in app-shell.css are what their originals say", () => {
    // Red: run `node scripts/rail-from-twins.mjs`.
    expect(css === withTwins(css)).toBe(true);
    expect(withoutTwins(css)).not.toBe(css);
  });

  it("stand right behind the block, once however often they are written", () => {
    const once = withTwins(
      block("(18rem <= width < 40rem)", "/* why */\n  .a {\n  }"),
    );
    expect(once).toBe(
      [
        "x {\n}\n",
        "@container app-shell-sm (18rem <= width < 40rem) {\n  /* why */\n  .a {\n  }\n}\n",
        "/* twins: scripts/rail-from-twins.mjs */",
        "@container app-shell-md (18rem <= width < 48rem) {\n  .a {\n  }\n}",
        "@container app-shell-phone (width >= 18rem) {\n  .a {\n  }\n}",
        "/* end of twins */\n",
        "y {\n}\n",
      ].join("\n"),
    );
    expect(withTwins(once)).toBe(once);
  });

  it("have none for a length where the block starts at 40rem", () => {
    for (const query of ["(min-width: 40rem)", "(40rem <= width < 64rem)"])
      expect(withTwins(block(query))).not.toContain("app-shell-phone");
    expect(withTwins(block("(width < 40rem)"))).toContain(
      "@container app-shell-phone (width >= 0px) {",
    );
  });

  it("follow a changed original", () => {
    const old = withTwins(block("(width < 40rem)"));
    const edited = old.replace("color: red", "color: blue");
    expect(edited).toContain("color: red");
    expect(withTwins(edited)).toBe(old.replaceAll("color: red", "color: blue"));
  });

  it("refuse a block they cannot read, and half a marker", () => {
    expect(() => withTwins(block("(width < 30rem)"))).toThrow(/40rem/);
    expect(() =>
      withTwins("@container app-shell-sm (width < 40rem) { .a { top: 0 } }"),
    ).toThrow(/not written/);
    expect(() =>
      withTwins(
        withTwins(block("(width < 40rem)")).replace("/* end of twins */", ""),
      ),
    ).toThrow(/marker/);
  });
});
