<!--
	Checklist — a Pflichtangaben precondition list (a booking form's
	Zuwendungsbestätigung). Each row is either a satisfied precondition (a
	check, the label in ink-500: done, nothing to do) or a missing one (the
	critical tone's warn icon on its tint, the label in its ink, a fix link).
	A missing row is NEVER neutral-grey: red = blocker. Done is
	said by the check and the quieter ink, never by opacity, and a screen
	reader hears the checklist family's `done` or `missing` word before the label. The fix link
	(`fixHref`) points exactly where the gap is closed. Purely read-only; the
	server stays the source of truth (it independently refuses an incomplete
	issue) — this list is the honest client-side preview of that gate.
-->
<script lang="ts" module>
  import { cn } from "../../../utils.js";
  import { toneStyle } from "../_shared/tone.js";
  import { useMessages } from "../_shared/aurora-context.js";
  import { checklistMessages, type ChecklistMessages } from "./messages.js";
  import Check from "@lucide/svelte/icons/check";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  // The critical tone's own glyph (toneIcon), as in a Callout or a flag.
  import OctagonAlert from "@lucide/svelte/icons/octagon-alert";

  export interface ChecklistRow {
    /** Satisfied? false renders the red `.miss` blocker row. */
    ok: boolean;
    label: string;
    /** Secondary line — the concrete value, or why it's missing. */
    sub?: string;
    /** When missing: link to where the gap is closed. */
    fixHref?: string;
    /** Fix-link label (a chevron is appended). Default: the checklist family's `fix`. */
    fixLabel?: string;
  }

  export interface ChecklistProps {
    /** The steps, in order, each with its state. */
    items: ChecklistRow[];
    /** Overrides of this instance's words (the checklist family). */
    messages?: Partial<ChecklistMessages>;
    class?: string;
    "data-testid"?: string;
  }
</script>

<script lang="ts">
  let {
    items,
    class: className,
    "data-testid": testId = "checklist",
    messages,
  }: ChecklistProps = $props();
  const uid = $props.id();
  const t = useMessages(checklistMessages, () => messages);
</script>

<!-- Long German compounds (Zuwendungsbestätigung) hyphenate at a syllable
     only where even the whole row is too narrow, never break mid-syllable.
     The text and the fix link share a wrapping row. In a row under 25rem (a
     phone, a narrow card, a tile) the text's basis is more than the row, so
     every link stands under its text, whatever its length. From 25rem the text
     keeps at least 14rem and the link at most the rest (14.8rem is the text
     and the gap), so every link stands beside its text and a long one wraps
     there. Without this the rows of one list switched each by its own link.
     Intrinsic, so no query at all: `@container`'s inline-size containment
     collapsed the list to zero width wherever it is sized by its content (a
     table cell, an auto flex item), and a viewport query missed narrow cards
     on wide screens. -->
<!-- `role="list"`: Safari drops the list semantics of a `<ul>` without
     markers. Keyed by place: two rows may carry one label. -->
<ul role="list" class={cn("checklist flex flex-col", className)} data-testid={testId} data-slot="checklist">
  {#each items as row, i (i)}
    <li
      class={cn(
        "ck-item grid grid-cols-[1.375rem_minmax(0,1fr)] items-start gap-x-3 py-2.5 not-first:shadow-[inset_0_1px_0_var(--hairline)]",
        row.ok ? "ok" : "miss",
      )}
      style={toneStyle(row.ok ? "success" : "critical")}
      data-state={row.ok ? "done" : "missing"}
    >
      <span
        class={cn(
          // On the middle of the label's first line, whatever the size of the text.
          "ck-ic mt-[calc((1lh-1.375rem)/2)] grid size-5.5 text-body place-items-center rounded-full [&_svg]:size-3.5",
          row.ok ? "text-(--tone-text)" : "bg-(--tone-tint) text-(--tone-on-tint)",
        )}
      >
        {#if row.ok}
          <Check aria-hidden="true" />
          <span class="sr-only">{t.done}</span>
        {:else}
          <OctagonAlert aria-hidden="true" />
          <span class="sr-only">{t.missing}</span>
        {/if}
      </span>
      <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div class="ck-body min-w-0 flex-[1_1_max(14rem,calc((25rem_-_100%)*999))]">
          <span
            id="{uid}-{i}"
            class={cn(
              "ck-label block text-body text-pretty hyphens-auto",
              // On the card, not on a tint: the tone's text ink.
              row.ok ? "font-medium text-ink-500" : "font-semibold text-(--tone-text)",
            )}>{row.label}</span
          >
          {#if row.sub}<span class="ck-sub mt-0.5 block text-meta text-pretty text-ink-500 hyphens-auto">{row.sub}</span>{/if}
        </div>
        {#if !row.ok && row.fixHref}
          <!-- The arrow's box ends in 4px of air; cut off, the arrow ends on the row's edge and nothing reaches past it. -->
          <!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied fix href -->
          <a
            class="ck-fix hit-area inline-flex min-h-6 max-w-[max(calc(100%_-_14.8rem),min(100%,calc((25rem_-_100%)*999)))] shrink-0 items-center gap-0.5 rounded-inner text-meta font-semibold [overflow-wrap:anywhere] text-primary-text underline-offset-2 hover:underline focus-visible:focus-ring"
            href={row.fixHref}
            aria-describedby="{uid}-{i}"
            >{row.fixLabel ?? t.fix}<span class="w-2.5 shrink-0 overflow-clip"><ChevronRight class="size-3.5 rtl:-scale-x-100" aria-hidden="true" /></span></a
          >
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        {/if}
      </div>
    </li>
  {/each}
</ul>
