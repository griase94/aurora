/**
 * Per-browser preferences of the list query layer, and the localStorage store
 * for custom views. Every read is guarded: a private window, a full quota or a
 * server render returns the default instead of throwing.
 *
 * `/` focuses a list's search (WCAG 2.1.4 asks for a way to turn a
 * single-character shortcut off; Einstellungen offers it through
 * `setSlashShortcut`).
 */

import { isAllViewId, isViewId } from "../../../engines/query/codec.js";
import { defaultPageSize, pageSizesOf } from "../../../engines/query/paging.js";
import type { ListQueryDef, ViewDef } from "../../../engines/query/types.js";

const SLASH_KEY = "aurora.listQuery.slashShortcut";
const SIZE_KEY = (listKey: string) => `aurora.listQuery.pageSize.${listKey}`;
const VIEWS_KEY = (listKey: string) => `aurora.listQuery.views.${listKey}`;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Whether `/` focuses the list search. Default on. */
export function slashShortcutEnabled(): boolean {
  try {
    return storage()?.getItem(SLASH_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSlashShortcut(on: boolean): void {
  try {
    if (on) storage()?.removeItem(SLASH_KEY);
    else storage()?.setItem(SLASH_KEY, "off");
  } catch {
    // A refused write keeps the default; nothing to tell the person.
  }
}

/**
 * The page size this browser picked for a list („Einträge pro Seite“), or
 * undefined: none stored, storage refused, or a size the list no longer
 * offers (a stale pick is ignored, never repaired).
 */
export function readPageSize(
  listKey: string,
  def: Pick<ListQueryDef, "pageSize" | "pageSizes">,
): number | undefined {
  try {
    const raw = storage()?.getItem(SIZE_KEY(listKey));
    if (!raw || !/^\d{1,4}$/.test(raw)) return undefined;
    const n = Number(raw);
    return pageSizesOf(def).includes(n) ? n : undefined;
  } catch {
    return undefined;
  }
}

/** Remember a list's page size; the default is stored as no pick at all. */
export function writePageSize(
  listKey: string,
  def: Pick<ListQueryDef, "pageSize" | "pageSizes">,
  size: number,
): void {
  try {
    if (size === defaultPageSize(def)) storage()?.removeItem(SIZE_KEY(listKey));
    else storage()?.setItem(SIZE_KEY(listKey), String(size));
  } catch {
    // A refused write keeps the URL's size for this visit; nothing to tell.
  }
}

/** Who sees a custom view: this browser only, or every admin. */
export type ViewScope = "personal" | "shared";

export interface CustomView extends ViewDef {
  scope: ViewScope;
}

export interface ViewStore {
  list(): CustomView[];
  save(view: CustomView): CustomView[];
  remove(id: string): CustomView[];
}

function isCustomView(v: unknown): v is CustomView {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    isViewId(o.id) &&
    typeof o.label === "string" &&
    typeof o.params === "string"
  );
}

/**
 * The per-browser view store (saved-view-scope option a, and the personal half of c).
 * Built-in view ids are never written here; a stored view that is not
 * well-formed is skipped, never repaired.
 */
export function createLocalViewStore(listKey: string): ViewStore {
  const key = VIEWS_KEY(listKey);
  function list(): CustomView[] {
    try {
      const raw = storage()?.getItem(key);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // A view saved as `all` (allowed before that id was reserved) moves
      // to a free id; the next save writes it back.
      const taken = parsed.flatMap((v) =>
        typeof v === "object" && v !== null && typeof (v as { id?: unknown }).id === "string"
          ? [(v as { id: string }).id]
          : [],
      );
      const views: CustomView[] = [];
      for (const v of parsed) {
        const o = v as { id?: unknown };
        const moved =
          typeof o?.id === "string" && o.id.toLowerCase() === "all"
            ? { ...(v as object), id: viewIdFor(o.id, taken) }
            : v;
        if (!isCustomView(moved)) continue;
        taken.push(moved.id);
        views.push({
          ...moved,
          scope: moved.scope === "shared" ? "shared" : "personal",
        });
      }
      return views;
    } catch {
      return [];
    }
  }
  function write(views: CustomView[]): CustomView[] {
    try {
      storage()?.setItem(key, JSON.stringify(views));
    } catch {
      // Over quota or refused: the list stays what it was.
      return list();
    }
    return views;
  }
  return {
    list,
    save(view) {
      const rest = list().filter((v) => v.id !== view.id);
      return write([...rest, view]);
    },
    remove(id) {
      return write(list().filter((v) => v.id !== id));
    },
  };
}

/**
 * A fresh view id from a name: `beitrag-offen-2026`, made unique against
 * `taken` and never `all` or the older `alle` (the „Alle“ tab's ids): a view
 * named „Alle“ becomes `alle-2`.
 */
export function viewIdFor(label: string, taken: readonly string[]): string {
  const base =
    label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "ansicht";
  let id = base;
  const busy = (x: string) => isAllViewId(x) || taken.includes(x);
  for (let n = 2; busy(id); n++) id = `${base}-${n}`;
  return id;
}
