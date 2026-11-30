// The meta the author never types, joined by `source` at build time
// it holds the status, reason, guards and callers, contrast pairs, history,
// tokens, and the Handbook link.
import inventory from "virtual:kit-inventory";
import type { RegisterRow } from "./plugins/kit-inventory";
import type { EntryMeta } from "./plugins/showcase-index";
import { META_BY_SOURCE, METAS } from "./registry";
import { stubGroup, type GroupId } from "./groups";
import { t } from "./i18n/strings";
import {
  ladderRung,
  ladderStatus,
  STABLE_CALLERS,
  type LadderInput,
  type LadderRung,
} from "../status-ladder";

/**
 * Where the Handbook (Storybook) lives, set at build time. The default is the
 * parent folder, because the showcase is deployed as storybook-static/showcase/
 * beside the Handbook's own index. Empty means "no Handbook next to this
 * build" (the single-file artifact): Handbook links are then not shown at all,
 * rather than shown dead.
 */
export const HANDBOOK_BASE: string = __SC_HANDBOOK__;

export type Mark = "stable" | "unreviewed" | "gap" | "deprecated" | "none";

/** The rung of the status ladder a component stands on, as data (never parsed from prose). */
export type ReasonKind =
  | "noStory"
  | "noTest"
  | "fewCallers"
  | "gaps"
  | "local"
  | "full"
  | "deprecated"
  | "unlisted";

/** One row of kit:gen's status board (apps/docs/src/lib/kit/generated/kit-status.json). */
export interface KitStatusRow {
  folder: string;
  status: "stable" | "gap" | "unverified";
  hasStory: boolean;
  hasLocalTest: boolean;
  guards: string[];
  /** A consuming app's tests from the adoption snapshot (kit:gen without an app root). */
  consumerTests?: number;
  callers: number;
  gaps: number;
  reason: string;
}

/**
 * The public build's stand-in row (kit:gen KIT_PUBLIC=1): a kit target's
 * public level, and each part's when the folder holds several. No evidence.
 */
export interface PublicStatusRow {
  folder: string;
  status: "stable" | "unverified";
  parts?: Record<string, "stable" | "unverified">;
}

export const INVENTORY = inventory;
export const REGISTER: RegisterRow[] = inventory.register;
// kit:gen's output is gitignored, so a fresh checkout type-checks without
// it: an eager glob, not an import (a relative import of a missing file is a
// type error, and only a `$lib` path had a fallback declaration before app#663).
// The build runs kit:gen first; a missing file still fails loudly.
const STATUS = import.meta.glob("../generated/kit-status.json", {
  eager: true,
  import: "default",
});
const statusRows = STATUS["../generated/kit-status.json"];
if (statusRows === undefined)
  throw new Error("kit-status.json is missing: run `pnpm kit:gen` first");
export const KIT_STATUS = statusRows as (KitStatusRow | PublicStatusRow)[];
const isFull = (r: KitStatusRow | PublicStatusRow): r is KitStatusRow =>
  Array.isArray((r as KitStatusRow).guards);
const statusByFolder = new Map(KIT_STATUS.map((r) => [r.folder, r]));
const REG_BY_FILE = new Map(REGISTER.map((r) => [r.file, r]));

/**
 * The ladder kit:gen applies (Workshop/Status board), read from its
 * STRUCTURED fields: story, test, callers, dated gaps. The same function
 * kit:gen runs (apps/docs/src/lib/kit/status-ladder.ts); this names the rung so the
 * chrome can say it in EN or DE.
 */
export function reasonKind(r: LadderInput): ReasonKind {
  return ladderRung(r);
}

/**
 * Every rung a component fails, in ladder order. The mark is kit:gen's (the
 * first failing rung decides it); the reason names all of them, so a dated
 * gap is never hidden behind "fewer than three callers" (15 components read Unreviewed with their gaps unsaid).
 */
export function failingRungs(r: {
  hasStory: boolean;
  hasLocalTest: boolean;
  guards: string[];
  consumerTests?: number;
  callers: number;
  gaps: number;
}): ReasonKind[] {
  const out: ReasonKind[] = [];
  if (!r.hasStory) out.push("noStory");
  if (!r.hasLocalTest && r.guards.length === 0 && !(r.consumerTests ?? 0))
    out.push("noTest");
  if (r.callers < STABLE_CALLERS) out.push("fewCallers");
  if (r.gaps > 0) out.push("gaps");
  return out;
}

export function reasonText(
  kind: ReasonKind,
  r: { guards: string[]; callers: number; gaps: number },
  also: ReasonKind[] = [],
): string {
  const rest = also.filter((k) => k !== kind).map((k) => reasonText(k, r));
  const head = reasonOne(kind, r);
  return [head, ...rest].filter(Boolean).join(" · ");
}

function reasonOne(
  kind: ReasonKind,
  r: { guards: string[]; callers: number; gaps: number },
): string {
  switch (kind) {
    case "noStory":
      return t("status.reason.noStory");
    case "noTest":
      return t("status.reason.noTest");
    case "fewCallers":
      return r.callers === 0
        ? t("status.reason.noCallers")
        : t("status.reason.callers", { n: r.callers });
    case "gaps":
      return t("status.reason.gaps", { n: r.gaps });
    case "local":
      return t("status.reason.local", { n: r.callers });
    case "full":
      return t("status.reason.full", { g: r.guards.length, n: r.callers });
    case "unlisted":
      return t("status.reason.unlisted");
    case "deprecated":
      return "";
  }
}

export interface Status {
  mark: Mark;
  label: string;
  kind: ReasonKind;
  reason: string;
  /**
   * The guard tests the status ladder counts: the SAME list the reason
   * sentence counts, so "2 guard tests" and this list can never disagree.
   */
  guards: string[];
  callers: number;
  /** The guards are the folder's (several components share it), not this part's own. */
  /** A component in a shared folder with no guard of its own: how many the folder has (its mark still counts them). */
  folderGuards?: number;
}

function rowFor(file: string): RegisterRow | undefined {
  return REG_BY_FILE.get(file);
}

/**
 * The status of a component, from kit:gen's board by its target folder. A
 * file kit:gen does not measure (a `_shared` helper, an opt-in domain entry)
 * says so: "unreviewed, not in the kit status yet", never a made-up rung.
 */
export function statusFor(file: string, onShow: boolean): Status {
  const target = (rowFor(file)?.target ?? file).replace(/\/$/, "");
  const row = statusByFolder.get(target) ?? statusByFolder.get(file);
  const kit = row && isFull(row) ? row : undefined;
  // A deprecated alias is never graded Stable: it says what to use instead.
  const dep = META_BY_SOURCE.get(file)?.deprecated;
  if (dep && onShow)
    return {
      mark: "deprecated",
      label: t("status.deprecated"),
      kind: "deprecated",
      reason: t("status.reason.deprecated", { use: dep.use }),
      guards: [...(kit?.guards ?? [])].sort(),
      callers: kit?.callers ?? 0,
    };
  // The public build knows each level and nothing behind it (maintainer
  // content ships in internal builds only), and whether the component has a
  // story of its own (its Handbook link then names the shared page).
  if (row && !isFull(row)) {
    const reg = rowFor(file);
    const level = reg?.level ?? row.parts?.[file] ?? row.status;
    const mark: Mark = !onShow
      ? "none"
      : level === "stable"
        ? "stable"
        : "unreviewed";
    return {
      mark,
      label: t(
        mark === "none" ? "status.none" : (`status.${mark}` as "status.stable"),
      ),
      kind: reg?.noStory ? "noStory" : level === "stable" ? "full" : "unlisted",
      reason: "",
      guards: [],
      callers: 0,
    };
  }
  // A folder of several components is measured per component (RegisterRow
  // .own), on the same ladder kit:gen applies to a target.
  const own = rowFor(file)?.own;
  const rung =
    kit && own
      ? {
          ...kit,
          hasStory: own.story,
          gaps: own.gaps,
          // Apps' call sites of its name from the adoption snapshot count too.
          callers: own.callers.length + (own.adopted ?? 0),
        }
      : kit;
  const kind: ReasonKind = rung ? reasonKind(rung) : "unlisted";
  const measured: Mark = !rung
    ? "unreviewed"
    : own
      ? // The status kit:gen's ladder gives this component's own rung.
        ({ stable: "stable", gap: "gap", unverified: "unreviewed" }[
          ladderStatus(kind as LadderRung)
        ] as Mark)
      : rung.status === "stable"
        ? "stable"
        : rung.status === "gap"
          ? "gap"
          : "unreviewed";
  const mark: Mark = onShow ? measured : "none";
  return {
    mark,
    label: t(
      mark === "none" ? "status.none" : (`status.${mark}` as "status.stable"),
    ),
    kind,
    reason: reasonText(
      kind,
      {
        // The guards the page lists: a shared folder's component counts
        // the ones that name it ("4 guard tests" over a list of 2).
        guards: own?.guards.length ? own.guards : (rung?.guards ?? []),
        callers: rung?.callers ?? 0,
        gaps: rung?.gaps ?? 0,
      },
      rung ? failingRungs(rung) : [],
    ),
    // A component in a shared folder lists the guards that name it; the
    // folder's others are not its own.
    guards: [...(own ? own.guards : (rung?.guards ?? []))].sort(),
    callers: rung?.callers ?? 0,
    folderGuards: own && !own.guards.length ? (rung?.guards.length ?? 0) : 0,
  };
}

/** The Handbook page of a component, or "" when this build has no Handbook beside it. */
export function handbookUrl(file: string, fallbackId?: string): string {
  if (!HANDBOOK_BASE) return "";
  const id = fallbackId ?? rowFor(file)?.handbook;
  return id ? `${HANDBOOK_BASE}?path=/docs/${id}` : "";
}

/** One row of the index/wall: an entry, a part of one, or a register row with no entry yet. */
export interface IndexItem {
  id: string;
  title: string;
  group: GroupId;
  file: string;
  meta?: EntryMeta;
  /** Shown as a part of another entry's page (its id). */
  partOf?: string;
  row?: RegisterRow;
}

const PART_OF = new Map<string, string>();
for (const m of METAS) for (const p of m.parts) PART_OF.set(p, m.id);

export const INDEX: IndexItem[] = (() => {
  const items: IndexItem[] = METAS.map((m) => ({
    id: m.id,
    title: m.title,
    group: m.group as GroupId,
    file: m.source,
    meta: m,
    row: rowFor(m.source),
  }));
  for (const r of REGISTER) {
    if (META_BY_SOURCE.has(r.file)) continue;
    const partOf = PART_OF.get(r.slug);
    const whole = partOf ? METAS.find((m) => m.id === partOf) : undefined;
    const group = stubGroup(r, whole?.group as GroupId | undefined);
    items.push({
      id: r.slug,
      title: r.name === "Sonner" ? "Toaster" : r.name,
      group,
      file: r.file,
      row: r,
      ...(partOf ? { partOf } : {}),
    });
  }
  return items;
})();

export const INDEX_BY_ID = new Map(INDEX.map((i) => [i.id, i]));

/** Entries with a live page. */
export const LIVE = INDEX.filter((i) => i.meta);
/** Register rows with no entry and no parent page: honestly "not on show yet". */
export const STUBS = INDEX.filter((i) => !i.meta && !i.partOf);
