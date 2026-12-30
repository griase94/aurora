<!--
  IdChip — a Kennung (B-JJJJ-NNN, AUS-JJJJ-NNNN, R-JJJJ-NNN) as plain text:
StatusPill's `identifier` intent, `text-id` at 12/500 in ink-500,
  tabular, tracking 0, no fill and no border, never wrapping. The Kennung is
  a FACT, never a state, and it labels an amount: the pill fill and 700
  weight it used to wear outranked the number beside it.

  `pending` = not yet assigned: render the placeholder („B-2026-…“), never
  a fake number. It reads as a placeholder by its dashed underline, not by a
  paler colour (a paler grey would fail 4.5:1). The optional leading icon
  sits in ink-500.
-->
<script lang="ts" module>
  import type { Snippet } from "svelte";

  export interface IdChipProps {
    /** The identifier to show. For `pending`, pass the placeholder. */
    value: string;
    /** Not yet assigned: the placeholder with a dashed underline. */
    pending?: boolean;
    /** Optional leading icon snippet (rendered in ink-500). */
    icon?: Snippet;
    class?: string;
    "data-testid"?: string;
  }
</script>

<script lang="ts">
  import { cn } from "../../../utils.js";
  import { StatusPill } from "../status-pill/index.js";

  let {
    value,
    pending = false,
    icon,
    class: className,
    "data-testid": testId = "id-chip",
  }: IdChipProps = $props();
</script>

<StatusPill
  intent="identifier"
  {icon}
  class={cn(
    "id-chip",
    // On the LABEL, not the root: the label is the truncating block, and a
    // decoration on its parent never reaches it (and an offset deeper than
    // the label's line box would be clipped by its overflow). py-0.5 gives
    // the dashed line room inside the clip, on both sides, and -my-0.5 takes it
    // off the height again: the text stays on the line of an assigned id beside
    // it, and a row does not move when the number arrives.
    pending &&
      "pending [&_[data-slot=status-pill-label]]:py-0.5 [&_[data-slot=status-pill-label]]:-my-0.5 [&_[data-slot=status-pill-label]]:underline [&_[data-slot=status-pill-label]]:decoration-ink-300 [&_[data-slot=status-pill-label]]:decoration-dashed [&_[data-slot=status-pill-label]]:underline-offset-2",
    className,
  )}
  data-testid={testId}
  data-slot="id-chip"
  data-pending={pending ? "" : undefined}>{value}</StatusPill
>
