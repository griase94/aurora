/**
 * Where focus goes when the control that had it disappears: after
 * „Zurücksetzen“ (the ResultLine's reset unmounts with the narrowing) or
 * „Ohne Suche“ (NoResults gives way to the rows), focus would otherwise drop
 * to `<body>` and the next Tab start at „Zum Inhalt springen“ (WCAG 2.4.3).
 *
 * It lands on the list's search: the field where it is drawn (the query row
 * in the wide form, the title bar's SearchMode in the phone form), else the title bar's
 * search button that opens it. Searched inside the list head's scope, so a
 * screen with two lists keeps focus on the one that was reset.
 */
function shown(el: HTMLElement): boolean {
  return el.getClientRects().length > 0 && !el.closest("[inert]");
}

export function focusListSearch(from: Element | null): void {
  if (typeof document === "undefined") return;
  const scope =
    from?.closest<HTMLElement>('[data-testid="list-head-scope"]') ??
    from?.closest<HTMLElement>('[data-slot="query-row"]') ??
    document.body;
  const candidates = [
    ...scope.querySelectorAll<HTMLElement>('input[data-slot="search-input"]'),
    ...scope.querySelectorAll<HTMLElement>('[data-testid="list-head-search"]'),
  ];
  const target = candidates.find(shown);
  target?.focus({ preventScroll: true });
}
