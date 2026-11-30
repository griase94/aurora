/** Known gaps: what is open, dated and cited, or a note on record. */
import React from "react";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { currentCitation, useCitations } from "./data";
import { Block, InlineText } from "./parts";
import { useKitPage } from "./use-kit";

function Icon({ note }: { note: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="kit-gap-icon"
    >
      {note ? (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </>
      ) : (
        <>
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4M12 17h.01" />
        </>
      )}
    </svg>
  );
}

export function KitKnownGaps() {
  const { kit } = useKitPage();
  const citations = useCitations();
  const issues = kit.knownIssues ?? [];
  return (
    <Block name="known-gaps">
      {issues.every((issue) => issue.kind === "note") ? (
        <p className="kit-ok">{STRINGS.knownIssues.none}</p>
      ) : null}
      {issues.length > 0 ? (
        <ul className="kit-gaps">
          {issues.map((issue) => (
            <li
              key={issue.what}
              className="kit-gap"
              data-kind={issue.kind === "note" ? "note" : "gap"}
            >
              <Icon note={issue.kind === "note"} />
              <div className="kit-gap-body">
                {/* The spaces are text, not margins: a screen reader and a copy
                    read "2026-10-26 Note No read-only state…". */}
                <time className="kit-gap-date">{issue.date}</time>{" "}
                {issue.kind === "note" ? (
                  <>
                    <span className="kit-gap-tag">
                      {STRINGS.knownIssues.note}
                    </span>{" "}
                  </>
                ) : null}
                <InlineText text={issue.what} />
                <span className="kit-gap-where">
                  {/* A public build drops a `where` that names the app's own file (public-elide.ts). */}
                  {currentCitation(issue.where ?? "", citations)}
                  {issue.axeRule
                    ? STRINGS.knownIssues.axeRule(
                        issue.axeRule,
                        issue.axeScope?.target,
                      )
                    : null}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Block>
  );
}
