/**
 * A ListQueryDef label may be a getter: a getter backed by `$state` is
 * re-read when the language switches.
 */
import { flushSync } from "svelte";
import { render, screen, cleanup } from "@testing-library/svelte";
import { describe, it, expect, afterEach } from "vitest";
import SearchField from "./SearchField.svelte";
import { placeholderHint } from "./tier.js";
import type { ListQueryDef } from "../../../engines/query/types.js";

afterEach(cleanup);

function defWith(label: () => string): ListQueryDef {
  return {
    key: "people",
    mode: "client",
    noun: { one: "person", other: "people" },
    search: {
      fields: [
        {
          key: "name",
          get label() {
            return label();
          },
          kind: "text",
        },
      ],
    },
    facets: [],
  } satisfies ListQueryDef;
}

describe("ListQueryDef label as a getter", () => {
  it("placeholderHint reads the label when called", () => {
    let name = "name";
    const def = defWith(() => name);
    expect(placeholderHint(def)).toBe("name");
    name = "Name";
    expect(placeholderHint(def)).toBe("Name");
  });

  it("a getter backed by $state follows a language switch in a rendered SearchField", () => {
    let lang = $state<"en" | "de">("en");
    const def = defWith(() => (lang === "en" ? "name" : "Name"));
    render(SearchField, { props: { def, value: "", onValueChange: () => {} } });
    const input = screen.getByTestId<HTMLInputElement>("list-query-search");
    expect(input.placeholder).toBe("name");
    lang = "de";
    flushSync();
    expect(input.placeholder).toBe("Name");
  });
});
