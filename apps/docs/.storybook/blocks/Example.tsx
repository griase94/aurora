/**
 * The page's minimal example: the component's example file
 * (`apps/docs/examples/<slug>.svelte`), the same text kit-gen prints into
 * `c/<slug>.md` and kit.json, so a person copies what an agent reads.
 *
 * Each file is its own lazy chunk (`?raw`), so a page loads the one it shows
 * and nothing else. A component with no example file renders nothing.
 */
import React, { useEffect, useState } from "react";
import { kebab } from "../../src/lib/kit/slug";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { Block, CopyButton } from "./parts";
import { useKitPage } from "./use-kit";
import "./blocks.css";
import "./example.css";

const T = STRINGS.example;

const files = import.meta.glob<string>("../../examples/*.svelte", {
  query: "?raw",
  import: "default",
});

/** The example text for a component name, "loading" until it settles, null when it has none. */
function useExample(slug: string): string | null | "loading" {
  const key = `../../examples/${slug}.svelte`;
  const load = (files as Record<string, (() => Promise<string>) | undefined>)[
    key
  ];
  const [text, setText] = useState<string | null | "loading">(
    load ? "loading" : null,
  );
  useEffect(() => {
    let live = true;
    if (!load) return;
    load().then(
      (t) => live && setText(t.trimEnd()),
      () => live && setText(null),
    );
    return () => {
      live = false;
    };
  }, [load]);
  return text;
}

export function KitExample() {
  const { kit, name } = useKitPage();
  const text = useExample(kit.slug ?? kebab(name));
  if (text === null) return null;
  return (
    <Block name="example">
      <h3>{T.heading}</h3>
      <p className="kit-muted">{T.lead}</p>
      {text === "loading" ? (
        <div
          className="kit-example-code"
          aria-busy="true"
          style={{ minHeight: "8rem" }}
        />
      ) : (
        <div className="kit-example-code">
          <pre tabIndex={0} aria-label={T.codeLabel(name)}>
            <code>{text}</code>
          </pre>
          <CopyButton text={text} label={T.copy} />
        </div>
      )}
    </Block>
  );
}
