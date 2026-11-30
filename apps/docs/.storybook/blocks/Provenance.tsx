/** Provenance and guards: the dated rulings, the tests that hold the page, the recent commits. */
import React from "react";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { currentCitation, useChangelog, useCitations } from "./data";
import { Block, CodeText, InlineText } from "./parts";
import { useKitPage } from "./use-kit";

const T = STRINGS.history;

export function KitProvenance() {
  const { kit, folder } = useKitPage();
  const citations = useCitations();
  const changelog = useChangelog();
  const rows = kit.history ?? [];
  const guards = kit.guards ?? [];
  // No folder to look up: no commits, never the whole changelog.
  const row =
    changelog === "loading" || changelog === null || !folder
      ? undefined
      : changelog.find((c) => c.folder === folder);
  const commits =
    changelog === "loading" || changelog === null
      ? changelog
      : (row?.entries ?? []);
  // A build that could not read git history says so; "no commit" would be a lie.
  const unavailable = row?.unavailable === true;

  return (
    <Block name="provenance">
      {folder ? (
        <p className="kit-folder">
          <span className="kit-muted">{T.folder}:</span>{" "}
          <code className="kit-code-plain">
            <CodeText text={folder} />
          </code>
        </p>
      ) : null}

      <h3>{T.rulings}</h3>
      {rows.length === 0 ? (
        <p className="kit-muted">{T.noRulings}</p>
      ) : (
        <ul className="kit-list kit-list-measure">
          {rows.map((row, i) => (
            <li key={row.date + i}>
              <span className="kit-muted kit-num">{row.date}</span>{" "}
              {row.pr ? (
                <>
                  <span className="kit-pr kit-num">{row.pr}</span>{" "}
                </>
              ) : null}
              <InlineText text={row.ruling} />
              {row.ref ? (
                <>
                  {" "}
                  <span className="kit-muted kit-small">
                    ({currentCitation(row.ref, citations)})
                  </span>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <h3>{T.guards}</h3>
      {guards.length === 0 ? (
        <p className="kit-warn">{T.noGuards}</p>
      ) : (
        <ul className="kit-list">
          {guards.map((guard) => (
            <li key={guard}>
              <code className="kit-code-plain">
                <CodeText text={guard} />
              </code>
            </li>
          ))}
        </ul>
      )}

      {/* A page kit-gen does not track (a Patterns page) has no commit list: say nothing. */}
      {folder ? (
        <>
          <h3>{T.recentChanges}</h3>
          {commits === "loading" ? null : commits === null ? (
            <p className="kit-muted">
              {STRINGS.common.notGenerated.before}{" "}
              <code>{STRINGS.common.notGenerated.command}</code>{" "}
              {STRINGS.common.notGenerated.after}
            </p>
          ) : unavailable ? (
            <p className="kit-muted">{T.unavailable}</p>
          ) : commits.length === 0 ? (
            <p className="kit-muted">{T.noCommits}</p>
          ) : (
            <ul className="kit-list kit-list-measure">
              {commits.map((c) => (
                <li key={c.sha}>
                  <span className="kit-muted kit-num">{c.date}</span>{" "}
                  <InlineText text={c.subject} />{" "}
                  <code className="kit-sha">{c.sha}</code>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </Block>
  );
}
