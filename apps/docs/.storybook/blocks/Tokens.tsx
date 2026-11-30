/** Tokens: each custom property the component reaches for, resolved in both themes. */
import React, { useLayoutEffect, useRef, useState } from "react";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { useTokens } from "./data";
import { Block, ScrollRegion } from "./parts";
import { useKitPage } from "./use-kit";

type Row = { name: string; light: string; dark: string };
type Kind = "paint" | "radius" | "none";

/**
 * What a value can be previewed as. A swatch is only honest for a colour or a
 * gradient; a radius gets its corner; a shadow, a duration or a percentage has
 * no honest 16 px picture, so the value stands alone.
 */
function kindOf(name: string, value: string): Kind {
  if (typeof CSS === "undefined" || value === STRINGS.common.empty)
    return "none";
  if (CSS.supports("color", value)) return "paint";
  if (/gradient\(/.test(value) && CSS.supports("background-image", value))
    return "paint";
  if (/radius|^--r-/.test(name) && CSS.supports("border-radius", value))
    return "radius";
  return "none";
}

function Value({ name, value }: { name: string; value: string }) {
  const kind = kindOf(name, value);
  return (
    <span className="kit-token-value">
      <span className="kit-token-preview" aria-hidden="true">
        {kind === "paint" ? (
          <span
            data-kit-swatch
            className="kit-swatch"
            style={{ background: value }}
          />
        ) : kind === "radius" ? (
          <span className="kit-radius" style={{ borderTopLeftRadius: value }} />
        ) : null}
      </span>
      <span>{value}</span>
    </span>
  );
}

export function KitTokens() {
  const { kit } = useKitPage();
  const names = kit.tokens ?? [];
  const generated = useTokens();
  const lightProbe = useRef<HTMLDivElement>(null);
  const darkProbe = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Row[]>([]);

  // Two probes, one per palette: `[data-theme="aurora"].dark` on a DIV sets the
  // dark values for that subtree, so one document resolves both without
  // touching <html> and without a second frame. Resolved rather than parsed:
  // half these tokens are var() chains or color-mix().
  useLayoutEffect(() => {
    if (!lightProbe.current || !darkProbe.current) return;
    const l = getComputedStyle(lightProbe.current);
    const d = getComputedStyle(darkProbe.current);
    setRows(
      names.map((name) => ({
        name,
        light: l.getPropertyValue(name).trim() || STRINGS.common.empty,
        dark: d.getPropertyValue(name).trim() || STRINGS.common.empty,
      })),
    );
  }, [names.join("|")]);

  const lineOf = (name: string) =>
    generated && generated !== "loading"
      ? (generated.find((t) => t.name === name)?.line ?? null)
      : null;

  return (
    <Block name="tokens">
      <div ref={lightProbe} data-theme="aurora" hidden aria-hidden="true" />
      <div
        ref={darkProbe}
        data-theme="aurora"
        className="dark"
        hidden
        aria-hidden="true"
      />
      {names.length === 0 ? (
        <p className="kit-muted">{STRINGS.tokensTable.none}</p>
      ) : (
        <ScrollRegion label={STRINGS.scroll.tokens}>
          <table className="kit-table">
            <thead>
              <tr>
                <th>{STRINGS.tokensTable.token}</th>
                <th>{STRINGS.themes.Light}</th>
                <th>{STRINGS.themes.Dark}</th>
                <th>{STRINGS.tokensTable.source}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <td>
                    <code className="kit-code-plain kit-nowrap">
                      {row.name}
                    </code>
                  </td>
                  <td>
                    <Value name={row.name} value={row.light} />
                  </td>
                  <td>
                    <Value name={row.name} value={row.dark} />
                  </td>
                  <td className="kit-muted kit-num kit-small">
                    {lineOf(row.name)
                      ? `:${lineOf(row.name)}`
                      : STRINGS.common.empty}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </Block>
  );
}
