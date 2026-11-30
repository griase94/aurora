/**
 * The page header: the name, one purpose line, a meta row (status, origin,
 * the component's Atlas page) and the copyable import line.
 * Reads `parameters.kit`; no ruling date, PR or source path stands here.
 * The public build shows the public status word only; the internal build
 * also says when the page's claim and the measured rung disagree.
 */
import React, { useRef } from "react";
import { PUBLIC_BUILD } from "../../src/lib/kit/handbuch/build";
import { atlasHref } from "../../src/lib/kit/handbuch/links";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import type { KitStatus } from "../../src/lib/kit/kit-parameters";
import { publicStatus } from "../../src/lib/kit/status-ladder";
import { useAtlasPages, useStatus } from "./data";
import { Block, CodeText, CopyButton } from "./parts";
import { KitAgentLinks } from "./AgentLinks";
import { useKitPage } from "./use-kit";

const T = STRINGS.pageHeader;

/** The public status word; internally also what the generator measured when the page claims otherwise. */
function StatusBadge({
  claimed,
  folder,
  deprecated,
}: {
  claimed: KitStatus;
  folder: string | undefined;
  deprecated: boolean;
}) {
  const rows = useStatus();
  const row =
    folder && rows && rows !== "loading"
      ? (rows.find((s) => s.folder === folder) ?? null)
      : null;
  const effective = row?.status ?? claimed;
  const disputed = !PUBLIC_BUILD && row !== null && row.status !== claimed;
  // The measured status can differ from the claimed one, so until the small
  // dataset settles the badge holds its place without saying either: no word
  // that changes under the reader.
  const settling = folder !== undefined && rows === "loading";
  const word = publicStatus(effective, deprecated);
  return (
    <span className="kit-status-wrap">
      <span
        className="kit-badge"
        data-status={word.toLowerCase()}
        style={settling ? { visibility: "hidden" } : undefined}
      >
        <span className="kit-sr-only">{T.statusLabel}: </span>
        {word}
      </span>
      {disputed ? (
        <span className="kit-status-note">
          {STRINGS.statusBadge.disputed(
            STRINGS.status[claimed],
            row?.reason ?? "",
          )}
        </span>
      ) : null}
    </span>
  );
}

export function KitHeader() {
  const { kit, title, name, folder } = useKitPage();
  const atlasPages = useAtlasPages();
  const importEl = useRef<HTMLElement>(null);
  const selectImport = () => {
    const node = importEl.current;
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  };
  // Only a page the Atlas really has (kit-atlas.json); a pattern, a concept
  // page or a component without a specimen links nothing.
  const atlasId =
    atlasPages && atlasPages !== "loading"
      ? atlasPages.pages[title]
      : undefined;
  const atlas = atlasId ? atlasHref(atlasId) : null;
  return (
    <Block name="header">
      <div className="kit-header">
        <h1>{name}</h1>
        <p className="kit-header-purpose">{kit.purpose}</p>
        {kit.deprecated ? (
          <p className="kit-header-deprecated">
            {T.deprecatedUse(kit.deprecated.use)}
          </p>
        ) : null}
        <ul className="kit-header-meta" aria-label={T.metaLabel}>
          <li>
            <StatusBadge
              claimed={kit.status}
              folder={folder}
              deprecated={Boolean(kit.deprecated)}
            />
          </li>
          <li title={T.lineageTitle[kit.lineage]}>
            <span className="kit-sr-only">{T.lineageLabel}: </span>
            {T.lineage[kit.lineage]}
          </li>
          {atlas ? (
            <li>
              <a
                className="kit-header-link"
                href={atlas}
                target="_top"
                title={T.atlasTitle(name)}
              >
                {T.atlas}
                <span className="kit-header-arrow" aria-hidden="true">
                  ↗
                </span>
              </a>
            </li>
          ) : null}
        </ul>
        {kit.importLine ? (
          <div className="kit-header-import">
            <code ref={importEl} className="kit-code kit-code-block">
              <CodeText text={kit.importLine} />
            </code>
            <CopyButton
              text={kit.importLine}
              label={T.copyImport}
              onFail={selectImport}
            />
          </div>
        ) : null}
        <KitAgentLinks />
      </div>
    </Block>
  );
}
