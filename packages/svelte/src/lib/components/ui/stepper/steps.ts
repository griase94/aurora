/**
 * Where every step of a course stands, and how much width the course needs to
 * lie on its side. Pure, so the server and the browser agree.
 */

/** A step's state, the word its `data-state` carries. */
export type StepState = "done" | "current" | "upcoming" | "blocked" | "failed" | "stopped" | "skipped";

/** Which steps a person may open: back to where the course has been, or every one. */
export type StepReach = "done" | "all";

export interface Step<T, K extends string> {
  item: T;
  key: K;
  index: number;
  state: StepState;
  /** The course stands here, whatever the state is: a blocked step can be the current one. */
  current: boolean;
  /** A person may open it. */
  reachable: boolean;
}

export interface CourseOptions<T, K extends string> {
  getKey: (item: T) => K;
  value: K | null;
  complete?: boolean;
  getState?: (item: T) => StepState | undefined;
  reach?: StepReach;
}

/**
 * The steps before the current one are done, the ones after it upcoming, and
 * with `complete` all of them are done. `getState` wins over the order, except
 * for `current`: only `value` says that, so a course never stands in two places.
 */
export function courseOf<T, K extends string>(items: readonly T[], options: CourseOptions<T, K>): Step<T, K>[] {
  const { getKey, value, complete = false, getState, reach = "done" } = options;
  const at = complete || value === null ? -1 : items.findIndex((item) => getKey(item) === value);
  return items.map((item, index) => {
    const current = index === at;
    const told = getState?.(item);
    const byOrder: StepState = complete || index < at ? "done" : current ? "current" : "upcoming";
    const state = told && told !== "current" ? told : byOrder;
    // An earlier step that is blocked or was skipped is one a person may have
    // to go back to, so everything up to the current step can be opened.
    const reachable = reach === "all" || complete || index <= at || state === "done";
    return { item, key: getKey(item), index, state, current, reachable };
  });
}

const ASKS: ReadonlySet<StepState> = new Set<StepState>(["blocked", "failed", "stopped", "skipped"]);

/** The state shows its word: the mark alone would leave a question open. */
export const saysState = (state: StepState): boolean => ASKS.has(state);

/** The step the one line under a narrow bar speaks about: the current one, the last when all are done, else the first. */
export function summaryIndex(steps: readonly { current: boolean }[], complete: boolean): number {
  const at = steps.findIndex((step) => step.current);
  return at >= 0 ? at : complete ? steps.length - 1 : 0;
}

/** The most steps that lie side by side by themselves; a longer course reads better upright. */
export const MAX_SIDE_BY_SIDE = 4;

/** How many letters a line of a label surely holds, per column width in rem. */
const COLUMNS = [
  { rem: 9, letters: 15 },
  { rem: 12, letters: 21 },
] as const;

/** The lines a text takes when it only breaks between words; `Infinity` when a word is wider than a line. */
function linesOf(text: string, letters: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.trim().split(/\s+/)) {
    if (word.length > letters) return Infinity;
    const next = used ? used + 1 + word.length : word.length;
    if (next > letters) {
      lines += 1;
      used = word.length;
    } else used = next;
  }
  return lines;
}

/**
 * The width rule of a course, `"<steps>-<rem per step>"` (`data-fit` in the
 * styles): the narrowest column that holds every label in two lines. `"never"`
 * for a course that stays upright in any width. Counted, not measured, so the
 * first paint is right.
 */
export function fitOf(labels: readonly string[]): string {
  if (labels.length > MAX_SIDE_BY_SIDE) return "never";
  const column = COLUMNS.find(({ letters }) => labels.every((label) => linesOf(label, letters) <= 2));
  return column ? `${Math.max(2, labels.length)}-${column.rem}` : "never";
}
