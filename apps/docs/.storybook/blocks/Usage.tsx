/** Usage: who in the app imports this folder, and which kit siblings do. */
import React from "react";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { useUsage } from "./data";
import { Block, CodeText } from "./parts";
import { useKitPage } from "./use-kit";

const T = STRINGS.usage;

function Chips({ paths }: { paths: string[] }) {
  return (
    <ul className="kit-chips">
      {paths.map((p) => (
        <li key={p}>
          <code className="kit-code-plain">
            <CodeText text={p} />
          </code>
        </li>
      ))}
    </ul>
  );
}

export function KitUsage() {
  const { kit, name } = useKitPage();
  const component = kit.usage ?? name;
  const planned = kit.usagePlanned;
  const rows = useUsage();

  // The chip lists are long: the block holds its height while they load, so
  // the chapters below do not jump when they arrive.
  if (rows === "loading")
    return (
      <Block name="usage">
        <div className="kit-usage-pending" aria-busy="true" />
      </Block>
    );
  if (rows === null) {
    return (
      <Block name="usage">
        <p className="kit-muted">
          {STRINGS.common.notGenerated.before}{" "}
          <code>{STRINGS.common.notGenerated.command}</code>{" "}
          {STRINGS.common.notGenerated.after}
        </p>
      </Block>
    );
  }
  // A name the generator does not know yields an empty row, not "missing":
  // "nobody imports this" is a finding, "the file is absent" is not.
  const row = rows.find((u) => u.component === component);
  const callers = row?.callers ?? [];
  const siblings = row?.siblings ?? [];

  return (
    <Block name="usage">
      {callers.length === 0 && planned ? (
        <p className="kit-prose">
          {T.planned} {planned}
        </p>
      ) : callers.length === 0 && siblings.length === 0 ? (
        // Only when NOTHING imports the folder: a folder only its kit siblings
        // use is plumbing, not a deletion candidate.
        <div className="kit-gap" data-kind="gap">
          <p className="kit-gap-body">{T.none}</p>
        </div>
      ) : (
        <>
          <p className="kit-muted kit-num kit-count">
            {T.appCallers(callers.length)}
          </p>
          {callers.length > 0 ? <Chips paths={callers} /> : null}
        </>
      )}
      {siblings.length > 0 ? (
        <>
          <p className="kit-muted kit-num kit-count kit-count-sibling">
            {T.siblings(siblings.length)}
          </p>
          <Chips paths={siblings} />
        </>
      ) : null}
    </Block>
  );
}
