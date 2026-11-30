/** The keyboard table: each key, what it does and the story that proves it. */
import React from "react";
import { storyHref } from "../../src/lib/kit/handbuch/links";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { Block, ScrollRegion } from "./parts";
import { useKitPage } from "./use-kit";

/** Storybook's own id form: lowercase, non-alphanumerics collapsed to "-". */
const slug = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const squash = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The id Storybook gave the story an export name stands for: found among the
 * CSF file's own ids (digits and acronyms split differently from `slug`), with
 * the slug as the fallback when the story is not in the file.
 */
function storyIdFor(
  idPrefix: string,
  storyIds: string[],
  exportName: string,
): string {
  const want = squash(exportName);
  return (
    storyIds.find((id) => squash(id.slice(id.indexOf("--") + 2)) === want) ??
    `${idPrefix}--${slug(exportName)}`
  );
}

/** The export name read as words ("GhostCompletion" is "Ghost completion"). */
const words = (name: string) => {
  const w = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};

export function KitKeymap() {
  const { kit, idPrefix, storyIds } = useKitPage();
  const rows = kit.keymap ?? [];
  return (
    <Block name="keymap">
      {rows.length === 0 ? (
        <p className="kit-muted">{STRINGS.keymap.none}</p>
      ) : (
        <ScrollRegion label={STRINGS.scroll.keymap}>
          <table className="kit-table kit-keymap">
            <thead>
              <tr>
                <th>{STRINGS.keymap.key}</th>
                <th>{STRINGS.keymap.effect}</th>
                <th>{STRINGS.keymap.provenBy}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.keys}>
                  <td className="kit-keymap-keys">
                    <kbd>{row.keys}</kbd>
                  </td>
                  <td className="kit-keymap-effect">{row.effect}</td>
                  <td className="kit-keymap-proof">
                    {idPrefix ? (
                      <a
                        className="kit-link"
                        href={storyHref(
                          storyIdFor(idPrefix, storyIds, row.provenBy),
                        )}
                        target="_top"
                      >
                        {words(row.provenBy)}
                      </a>
                    ) : (
                      words(row.provenBy)
                    )}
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
