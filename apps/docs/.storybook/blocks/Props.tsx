/**
 * The API chapter's one props table, and the knobs of the Playground.
 *
 * Storybook's own `<ArgTypes>` lists every row in one flat table: the props
 * a story passes as args but the component never declares (`disabled`,
 * `children`, `href` on a Button, which are inherited HTML) sit on top, and
 * Aurora's own props come second, folded under a "properties" category. A
 * reader asked what the component takes sees the platform first.
 *
 * `KitProps` splits the same rows (rows.ts): Aurora's declared props first,
 * with no category row over them, the rest collapsed in a closed <details>
 * below, then the deprecated aliases from `parameters.kit.aliases`. It is the
 * one props table of the page. It sits in the page's own prose, not in
 * `Unstyled`: the table's `code` spans take their dark-theme colours from the
 * docs rules.
 *
 * `KitControls` is the Playground's knobs: Storybook's Controls with name and
 * control only, because the description and default stand in the table once.
 * Own props first, then the inherited ones under a caption, as two Controls tables.
 *
 * Why `PureArgsTable` and not `<ArgTypes include>`: the documented block
 * reads the category off the story's argTypes and always draws the category
 * row, and the split needs rows without it. `PureArgsTable` is the component
 * `ArgTypes` itself renders; it is exported from addon-docs/blocks, and
 * Storybook stays pinned to one exact version (apps/docs/package.json), so a
 * change in it is a deliberate bump with `tests/kit/docs-blocks.spec.ts` red
 * in the same PR.
 */
import React, { useMemo } from "react";
import { Controls, PureArgsTable, useOf } from "@storybook/addon-docs/blocks";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { kitOf } from "../../src/lib/kit/kit-parameters";
import { usePropsData, type PropsEntry } from "./data";
import { Deferred, ScrollRegion } from "./parts";
import { useKitPage } from "./use-kit";
import {
  partRows,
  splitRows,
  withDefaults,
  withoutCategory,
  type Rows,
} from "./rows";
import "./blocks.css";

const T = STRINGS.props;

type Of = Parameters<typeof useOf>[0];

/**
 * What kit-gen read for the page's component source (`kit-props`): the names the
 * source declares, the knobs the public build hides, a family's parts. Null
 * until the dataset loads, and for a page kit-gen does not track.
 */
function usePropsEntry(): {
  declared: ReadonlySet<string> | null;
  defaults: PropsEntry["defaults"] | null;
  hidden: ReadonlySet<string> | null;
  parts: PropsEntry["parts"];
} {
  const { kit } = useKitPage();
  const all = usePropsData();
  const entry: PropsEntry | null =
    kit.source && all && all !== "loading" ? (all[kit.source] ?? null) : null;
  return useMemo(
    () => ({
      declared: entry?.declared.length ? new Set(entry.declared) : null,
      defaults: entry?.defaults ?? null,
      hidden: entry?.hidden?.length ? new Set(entry.hidden) : null,
      parts: entry?.parts,
    }),
    [entry],
  );
}

function argTypesOf(resolved: ReturnType<typeof useOf>): Rows {
  if (resolved.type === "meta") return resolved.preparedMeta.argTypes as Rows;
  return resolved.type === "story" ? (resolved.story.argTypes as Rows) : {};
}

/** The root part of a family, or undefined for a page that is not one. */
const rootOf = (parts: PropsEntry["parts"]) =>
  parts?.find((p) => p.name.endsWith(".Root"));

/**
 * A family's other parts, each with the props it declares. The docgen
 * knows only the page's Root, so these come from kit-gen's `parts`: one table
 * per part that has props of its own, and one short table for the parts that
 * only pass a primitive's props through.
 */
function KitParts({ parts }: { parts: NonNullable<PropsEntry["parts"]> }) {
  const rest = parts.filter((p) => !p.name.endsWith(".Root"));
  const own = rest.filter((p) => p.props.length > 0);
  const passthrough = rest.filter((p) => p.props.length === 0);
  const family = parts[0]?.name.split(".")[0] ?? "";
  if (rest.length === 0) return null;
  return (
    <section className="kit-parts" data-kit-block="parts">
      <h3>{T.partsHeading}</h3>
      <p className="kit-muted">{T.partsLead(family, rootOf(parts)?.name)}</p>
      {own.map((part) => (
        <div className="kit-part" data-kit-part={part.name} key={part.name}>
          <div className="kit-part-name">
            <code className="kit-code-plain">{part.name}</code>
          </div>
          <ScrollRegion label={T.scrollPart(part.name)}>
            <PureArgsTable rows={partRows(part.props) as never} sort="none" />
          </ScrollRegion>
        </div>
      ))}
      {passthrough.length > 0 ? (
        <div className="kit-part" data-kit-part="passthrough">
          <p className="kit-muted">{T.partsPassthrough}</p>
          <ScrollRegion label={T.scrollPassthrough}>
            <table className="kit-table">
              <thead>
                <tr>
                  <th>{T.partName}</th>
                  <th>{T.partType}</th>
                </tr>
              </thead>
              <tbody>
                {passthrough.map((part) => (
                  <tr key={part.name}>
                    <td>
                      <code className="kit-code-plain">{part.name}</code>
                    </td>
                    <td>
                      {part.propsType ? (
                        <code className="kit-code-plain">{part.propsType}</code>
                      ) : (
                        <span className="kit-muted">{T.partsRest}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </div>
      ) : null}
    </section>
  );
}

export function KitProps({ of }: { of?: Of }) {
  const resolved = useOf(of ?? "meta", ["meta", "story"]);
  const meta = useOf("meta", ["meta"]);
  const aliases = kitOf(meta.preparedMeta.parameters)?.aliases ?? [];
  const { declared, defaults, hidden, parts } = usePropsEntry();
  const split = splitRows(argTypesOf(resolved), declared, hidden);
  const own = withDefaults(split.own, defaults);
  const inherited = split.inherited;
  const inheritedCount = Object.keys(inherited).length;
  const ownCount = Object.keys(own).length;
  return (
    <div className="kit-props" data-kit-block="props">
      <Deferred minHeight={`${ownCount * 3.5 + 2.5}rem`}>
        {rootOf(parts) ? (
          <div className="kit-part-name">
            <code className="kit-code-plain">{rootOf(parts)!.name}</code>
          </div>
        ) : null}
        <ScrollRegion label={T.scrollOwn}>
          <PureArgsTable rows={withoutCategory(own) as never} sort="none" />
        </ScrollRegion>
        {inheritedCount > 0 ? (
          <details className="kit-props-inherited">
            <summary>{T.inherited(inheritedCount)}</summary>
            <ScrollRegion label={T.scrollInherited}>
              <PureArgsTable
                rows={withoutCategory(inherited) as never}
                sort="none"
              />
            </ScrollRegion>
          </details>
        ) : null}
        {parts?.length ? <KitParts parts={parts} /> : null}
        {aliases.length > 0 ? (
          <details className="kit-props-aliases" data-kit-block="aliases">
            <summary>{T.aliases(aliases.length)}</summary>
            <ScrollRegion label={T.scrollAliases}>
              <table className="kit-table">
                <thead>
                  <tr>
                    <th>{T.aliasProp}</th>
                    <th>{T.aliasOld}</th>
                    <th>{T.aliasNew}</th>
                  </tr>
                </thead>
                <tbody>
                  {aliases.map((row) => (
                    <tr key={row.kind + row.from}>
                      <td className="kit-muted">{row.kind}</td>
                      <td>
                        <code className="kit-code-plain">{row.from}</code>
                      </td>
                      <td>
                        <code className="kit-code-plain">{row.to}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </details>
        ) : null}
      </Deferred>
    </div>
  );
}

/** The Playground's knobs. `children` is markup, not a value a control can set. */
export function KitControls({
  of,
  include,
  exclude,
}: {
  of?: Of;
  include?: string[];
  exclude?: string[];
}) {
  const resolved = useOf(of ?? "story", ["story"]);
  const skip = new Set(exclude ?? ["children"]);
  const { declared, hidden } = usePropsEntry();
  const { own, inherited } = splitRows(argTypesOf(resolved), declared, hidden);
  // Storybook lists the rows in the story's argTypes order and `include` only
  // filters, so the order comes from two tables: own props, then the rest.
  const pick = (rows: Rows) =>
    Object.keys(rows).filter(
      (name) => !skip.has(name) && (!include || include.includes(name)),
    );
  const ownNames = pick(own);
  const otherNames = pick(inherited);
  return (
    <div className="kit-controls">
      <Deferred
        minHeight={`${(ownNames.length + otherNames.length) * 3.5 + 2.5}rem`}
      >
        {ownNames.length > 0 ? (
          <Controls of={of as never} include={ownNames} sort="none" />
        ) : null}
        {otherNames.length > 0 ? (
          <div className="kit-controls-rest">
            <div className="kit-controls-caption">{T.otherArgs}</div>
            <Controls of={of as never} include={otherNames} sort="none" />
          </div>
        ) : null}
      </Deferred>
    </div>
  );
}
