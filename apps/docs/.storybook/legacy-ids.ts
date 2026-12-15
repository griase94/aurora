/**
 * Story ids the Handbook used before its sidebar became one tree (2026-11): old title prefix → new title prefix. A story id is
 * `<title prefix>--<story>`, so one row moves the docs page and every story
 * of that title. The manager rewrites an old `?path=` before Storybook reads
 * it (manager.ts), so a bookmark, an agent cache or an old Atlas link still
 * lands on its page. Rows never change; a later move adds rows.
 */
export const LEGACY_ID_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ["components-actions-formfooter", "components-page-frames-formfooter"],
  ["components-actions-iconswap", "components-feedback-iconswap"],
  [
    "components-actions-stickyactionbar",
    "components-page-frames-stickyactionbar",
  ],
  ["components-amountfield", "components-fields-amountfield"],
  ["components-badge", "components-status-identity-badge"],
  ["components-callout", "components-feedback-callout"],
  ["components-checkbox", "components-choice-checkbox"],
  ["components-checklist", "components-feedback-checklist"],
  ["components-combobox", "components-fields-combobox"],
  ["components-copyfield", "components-actions-copyfield"],
  ["components-countbadge", "components-status-identity-countbadge"],
  ["components-datefield-smart-engine", "components-fields-datefield-engine"],
  ["components-datefield", "components-fields-datefield"],
  ["components-docsheet", "components-data-display-docsheet"],
  ["components-emailfield", "components-fields-emailfield"],
  ["components-emptystate", "components-feedback-emptystate"],
  ["components-errorsummary", "components-feedback-errorsummary"],
  ["components-fieldgroup", "components-fields-fieldgroup"],
  ["components-ibanfield", "components-fields-ibanfield"],
  ["components-idchip", "components-status-identity-idchip"],
  ["components-input", "components-fields-input"],
  ["components-inputs-formgateline", "components-feedback-formgateline"],
  ["components-inputs-gateline", "components-fields-gateline"],
  ["components-label", "components-fields-label"],
  ["components-money", "components-data-display-money"],
  ["components-moneyfield", "components-fields-moneyfield"],
  ["components-multiselectchip", "components-choice-multiselectchip"],
  ["components-navigation-drilllink", "components-actions-drilllink"],
  ["components-optiongrid", "components-choice-optiongrid"],
  ["components-overlays-overlaymotion", "foundations-overlay-motion"],
  ["components-pagination", "components-data-display-pagination"],
  ["components-postcodecity", "components-fields-postcodecity"],
  ["components-problemflag", "components-feedback-problemflag"],
  ["components-resultbalance", "components-feedback-resultbalance"],
  ["components-segmentedcontrol", "components-choice-segmentedcontrol"],
  ["components-select", "components-fields-select"],
  ["components-skeleton", "components-feedback-skeleton"],
  ["components-smartfield", "components-fields-smartfield"],
  ["components-sonner", "components-feedback-toast"],
  ["components-tabs", "components-choice-tabs"],
  ["components-textarea", "components-fields-textarea"],
  ["components-timeline", "components-data-display-timeline"],
  ["components-togglepill", "components-choice-togglepill"],
  ["composites-entitylist", "components-data-display-entitylist"],
  ["composites-entityrow", "components-data-display-entityrow"],
  ["composites-factstable", "components-data-display-factstable"],
  ["composites-filterchips", "components-choice-filterchips"],
  ["composites-listhead", "components-data-display-listhead"],
  ["composites-rowactionsmenu", "components-overlays-rowactionsmenu"],
  ["composites-statcard", "components-data-display-statcard"],
  ["composites-statcardstrip", "components-data-display-statcardstrip"],
  ["composites-statuspill", "components-status-identity-statuspill"],
  ["feedback-connectionstatus", "components-status-identity-connectionstatus"],
  ["lists-selectionbar", "components-actions-selectionbar"],
  ["workshop-accessibility", "foundations-accessibility"],
  ["workshop-voice-and-tone", "foundations-voice-and-tone"],
  ["workshop-do-and-don-t", "start-do-and-don-t"],
  [
    "components-lists-data-list-query-activefilters",
    "components-data-display-list-query-activefilters",
  ],
  [
    "components-lists-data-list-query-facet-bodies",
    "components-data-display-list-query-facet-bodies",
  ],
  [
    "components-lists-data-list-query-facetrail",
    "components-data-display-list-query-facetrail",
  ],
  [
    "components-lists-data-list-query-facettrigger",
    "components-data-display-list-query-facettrigger",
  ],
  [
    "components-lists-data-list-query-filtersheet",
    "components-data-display-list-query-filtersheet",
  ],
  [
    "components-lists-data-list-query-highlight",
    "components-data-display-list-query-highlight",
  ],
  [
    "components-lists-data-list-query-listcontinuation",
    "components-data-display-list-query-listcontinuation",
  ],
  [
    "components-lists-data-list-query-noresults",
    "components-data-display-list-query-noresults",
  ],
  [
    "components-lists-data-list-query-overview",
    "components-data-display-list-query-overview",
  ],
  [
    "components-lists-data-list-query-queryrow",
    "components-data-display-list-query-queryrow",
  ],
  [
    "components-lists-data-list-query-resultline",
    "components-data-display-list-query-resultline",
  ],
  [
    "components-lists-data-list-query-searchfield",
    "components-data-display-list-query-searchfield",
  ],
  [
    "components-lists-data-list-query-viewtabs",
    "components-data-display-list-query-viewtabs",
  ],
  ["components-feedback-sonner", "components-feedback-toast"],
];

/** The current `?path=` value for an old one, or null when it is current. */
export function currentPath(
  path: string,
  rows: ReadonlyArray<readonly [string, string]> = LEGACY_ID_PREFIXES,
): string | null {
  const m = /^\/(docs|story)\/([a-z0-9-]+)--(.+)$/.exec(path);
  if (!m) return null;
  // Follow the rows until none matches, so a page that moves again only adds a
  // row and the older rows stay frozen (an old id still reaches the newest).
  let prefix = m[2]!;
  const seen = new Set<string>();
  for (;;) {
    const hit = rows.find(([from]) => from === prefix);
    if (!hit || seen.has(prefix)) break;
    seen.add(prefix);
    prefix = hit[1];
  }
  return seen.size ? `/${m[1]}/${prefix}--${m[3]}` : null;
}
