/** The size canon: each size, its class chain and the test that holds it. */
import React from "react";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { currentCitation, useCitations } from "./data";
import { Block, CodeText, ScrollRegion } from "./parts";
import { useKitPage } from "./use-kit";

/**
 * A canon row can name two guards in one sentence ("control-height-canon.test.ts:
 * … kit-adoption-guard.test.ts: …"). One guard per line, its file as code.
 */
function guardsOf(text: string): { file: string | null; rest: string }[] {
  return text
    .split(/(?<=[.;])\s+(?=[\w-]+\.test\.(?:ts|svelte)\b)/)
    .map((g) => {
      const m = /^([\w./-]+\.test\.(?:ts|svelte))(.*)$/.exec(g);
      return m ? { file: m[1]!, rest: m[2]! } : { file: null, rest: g };
    });
}

export function KitCanon() {
  const { kit } = useKitPage();
  const citations = useCitations();
  const rows = kit.canon ?? [];
  // A public build strips each row's guard (a test path, maintainer content):
  // with no guard on any row the Guard column goes too.
  const guarded = rows.some((row) => Boolean(row.guard));
  return (
    <Block name="canon">
      {rows.length === 0 ? (
        <p className="kit-muted">{STRINGS.sizes.none}</p>
      ) : (
        <ScrollRegion label={STRINGS.scroll.sizes}>
          <table className="kit-table">
            <thead>
              <tr>
                <th>{STRINGS.sizes.size}</th>
                <th>{STRINGS.sizes.classes}</th>
                {guarded ? <th>{STRINGS.sizes.guard}</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.size}>
                  <td>
                    <code className="kit-code-plain">{row.size}</code>
                  </td>
                  <td>
                    <code className="kit-code-plain">{row.classes}</code>
                  </td>
                  {guarded ? (
                    <td className="kit-guard">
                      {guardsOf(
                        currentCitation(row.guard ?? "", citations),
                      ).map((g, i) => (
                        <span key={i} className="kit-guard-line">
                          {g.file ? (
                            <code className="kit-code-plain kit-ink">
                              <CodeText text={g.file} />
                            </code>
                          ) : null}
                          {g.rest}
                        </span>
                      ))}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </Block>
  );
}
