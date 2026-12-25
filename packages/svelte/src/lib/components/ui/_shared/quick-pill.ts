/**
 * The act in the foot of a calendar or a list of periods: "Today", "This month".
 * The chosen one is deeper than its neighbours, as in the quick picks under a
 * date (DateQuickPicks). Its word is bolder; a hidden twin, drawn from
 * `data-label`, keeps the room, so no pill changes its width.
 */
export const QUICK_PILL =
  "inline-flex flex-col items-center justify-center rounded-full bg-secondary px-3.5 text-body font-medium text-ink-700 transition-colors hover:text-ink-900 duration-(--dur-fast) focus-visible:focus-ring press-scale forced-colors:border " +
  "after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-semibold after:select-none after:content-[attr(data-label)_/_''] " +
  "[--_on:color-mix(in_oklab,var(--au-selected-text)_80%,var(--ink-900))] " +
  "aria-pressed:bg-[color-mix(in_oklab,var(--_on)_16%,transparent)] aria-pressed:font-semibold aria-pressed:text-(--_on) " +
  "aria-[current=true]:bg-[color-mix(in_oklab,var(--_on)_16%,transparent)] aria-[current=true]:font-semibold aria-[current=true]:text-(--_on)";
