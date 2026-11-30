/**
 * The maintainer's chapter: who in the app imports the component, the dated
 * rulings, the tests that guard it and its recent commits.
 *
 * Only the internal build has it. The public
 * build (`KIT_PUBLIC=1`) drops the tag before the page compiles
 * (`remarkPublicElide`, .storybook/public-elide.ts), so its children are in no
 * module, and ships the usage and history datasets empty (`publicDatasets`):
 * no heading, no table-of-contents entry, no app file path reaches the world:
 * the status and title datasets keep package and docs folders only and a Known
 * gap's `where` into the app is stripped (scripts/check-site.ts
 * fails on any quoted path into the app's source folders in the assets). The `PUBLIC_BUILD`
 * test below is only the second belt, for a Handbook that skipped the
 * plugin. Internally it
 * stands closed under one heading, after the reader's chapters, so 95 file
 * chips and a commit list never sit in the reading path.
 */
import React from "react";
import { PUBLIC_BUILD } from "../../src/lib/kit/handbuch/build";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { KitProvenance } from "./Provenance";
import { KitUsage } from "./Usage";
import { useKitPage } from "./use-kit";

const T = STRINGS.maintainer;

/**
 * `children`: the page's own maintainer notes (which guard bites, why a
 * caller count is keyed the way it is), written as MDX between the tags.
 */
export function KitMaintainer({ children }: { children?: React.ReactNode }) {
  if (PUBLIC_BUILD) return null;
  return <Internal>{children}</Internal>;
}

function Internal({ children }: { children?: React.ReactNode }) {
  const { folder } = useKitPage();
  return (
    <section className="kit-maintainer" aria-labelledby="for-maintainers">
      <h2 id="for-maintainers" className="kit-maintainer-heading">
        {T.heading}
      </h2>
      <details className="kit-maintainer-details">
        <summary>{folder ? T.summary : T.summaryNoUsage}</summary>
        {children ? (
          <div className="kit-maintainer-notes">{children}</div>
        ) : null}
        {folder ? (
          <>
            <h3>{T.usage}</h3>
            <KitUsage />
          </>
        ) : null}
        <KitProvenance />
      </details>
    </section>
  );
}

/**
 * Anything else only the internal build shows (the Welcome page's status
 * board): renders its children internally and nothing in public.
 */
export function KitInternalOnly({ children }: { children?: React.ReactNode }) {
  return PUBLIC_BUILD ? null : <>{children}</>;
}
