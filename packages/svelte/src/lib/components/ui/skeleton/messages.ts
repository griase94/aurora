/**
 * The status family: loading and connection words (Skeleton, StatCard,
 * EntityList, ConnectionStatus), and the whole of a StatCard's ratio. English defaults; packs come through
 * AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface StatusMessages {
  /** What a loading frame announces when it names nothing. */
  loading: string;
  /** A loading figure: "Loading Revenue…". */
  loadingValue: (label: string) => string;
  /** A loading list: "Loading Members…". */
  loadingList: (label: string) => string;
  /** ConnectionStatus: the pill while offline. */
  offline: string;
  /** ConnectionStatus: the pill's accessible name, "Offline, Details": it opens the sentence. */
  offlineDetails: (label: string) => string;
  /** ConnectionStatus: the sentence while offline. */
  offlineMessage: string;
  /** ConnectionStatus: said once when the connection is back. */
  backOnline: string;
  /** StatCard: the quieter part after a ratio's figure, "of 20" in "17 of 20". */
  ratioTotal: (total: string) => string;
}

export const statusMessagesEn: StatusMessages = {
  loading: "Loading…",
  loadingValue: (label) => `Loading ${label}…`,
  loadingList: (label) => `Loading ${label}…`,
  offline: "Offline",
  offlineDetails: (label) => `${label}, Details`,
  offlineMessage:
    "You’re offline. Some things won’t load until you’re connected again.",
  backOnline: "Back online",
  ratioTotal: (total) => `of ${total}`,
};

/** The status family: its name and English defaults. */
export const statusMessages = /* @__PURE__ */ defineFamily("status", statusMessagesEn);
