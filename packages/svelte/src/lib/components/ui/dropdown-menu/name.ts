/** The name a menu's sheet wears as its title. Internal. */

const said = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

function byIds(ids: string | null | undefined): string {
  if (!ids || typeof document === "undefined") return "";
  return ids
    .split(/\s+/)
    .map((id) => said(document.getElementById(id)))
    .filter(Boolean)
    .join(" ");
}

/**
 * The menu's own name (`aria-labelledby`, `aria-label`), else the one its
 * trigger is read out with: "Actions for Anna Huber" on a row's three dots.
 */
export function nameOf(
  label: string | null | undefined,
  labelledby: string | null | undefined,
  trigger: HTMLElement | null | undefined,
): string {
  return (
    byIds(labelledby) ||
    label?.trim() ||
    byIds(trigger?.getAttribute("aria-labelledby")) ||
    trigger?.getAttribute("aria-label")?.trim() ||
    said(trigger)
  );
}
