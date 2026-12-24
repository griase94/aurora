/**
 * The stepper family: the word of every state and the line that says how far a
 * course is. English defaults; packs come through AuroraContext
 * (`useMessages(stepperMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { plural } from "../../../locales/plural.js";

export interface StepperMessages {
  /** A finished step (screen readers only: the check says it). */
  done: string;
  /** The step the course stands at (screen readers only). */
  current: string;
  /** A step still to come (screen readers only). */
  upcoming: string;
  /** Shown under a step that cannot go on until someone acts. */
  blocked: string;
  /** Shown under a step that ended in an error. */
  failed: string;
  /** Shown under a step that was ended early. */
  stopped: string;
  /** Shown under a step that was left out. */
  skipped: string;
  /** The line under a narrow bar: "Step 2 of 4". The figures come formatted. */
  position: (a: { step: string; count: string }) => string;
  /** The same line while no step is the current one: "4 steps". */
  notStarted: (a: { count: number; figure: string }) => string;
  /** The same line when every step is done. */
  complete: string;
}

export const stepperMessagesEn: StepperMessages = {
  done: "done",
  current: "current",
  upcoming: "still to come",
  blocked: "Blocked",
  failed: "Failed",
  stopped: "Stopped",
  skipped: "Skipped",
  position: ({ step, count }) => `Step ${step} of ${count}`,
  notStarted: ({ count, figure }) => plural("en", count, { one: "1 step", other: `${figure} steps` }),
  complete: "All steps done",
};

/** The stepper family: its name and English defaults. */
export const stepperMessages = /* @__PURE__ */ defineFamily("stepper", stepperMessagesEn);
