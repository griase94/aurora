/**
 * The progress family: how a job stands, in words. English defaults; packs
 * come through AuroraContext (`useMessages(progressMessages, () => messages)`).
 * Every figure arrives formatted.
 */
import { defineFamily } from "../../../locales/types.js";

export interface ProgressMessages {
  /** What is done, and of how much: "3 of 12". */
  jobAmount: (p: { value: string; max: string }) => string;
  /** The job runs and its share is not known yet. */
  jobRunning: string;
  /** Everything is counted, but the job has not said that it is done. */
  jobFinishing: string;
  /** The job is done. */
  jobDone: string;
  /** The job has stopped on an error. */
  jobFailed: string;
  /** A failed job and where it stopped, for a screen reader: "Failed, 40%". */
  jobStoppedAt: (p: { state: string; readout: string }) => string;
  /** What is announced: the job and its words. */
  jobAnnounced: (p: { label: string; words: string }) => string;
}

export const progressMessagesEn: ProgressMessages = {
  jobAmount: ({ value, max }) => `${value} of ${max}`,
  jobRunning: "Running",
  jobFinishing: "Finishing",
  jobDone: "Done",
  jobFailed: "Failed",
  jobStoppedAt: ({ state, readout }) => `${state}, ${readout}`,
  jobAnnounced: ({ label, words }) => `${label}, ${words}`,
};

/** The progress family: its name and English defaults. */
export const progressMessages = /* @__PURE__ */ defineFamily(
  "progress",
  progressMessagesEn,
);
