import { getContext, hasContext, setContext } from "svelte";

const KEY = Symbol.for("aurora.tooltip-provider");

/** Mark that a TooltipProvider is above, so a Tooltip does not mount its own. Call during initialisation. */
export function setTooltipProvided(): void {
  setContext(KEY, true);
}

/** Whether a TooltipProvider is above the caller. Call during initialisation. */
export function hasTooltipProvider(): boolean {
  return hasContext(KEY) && getContext<boolean>(KEY) === true;
}
