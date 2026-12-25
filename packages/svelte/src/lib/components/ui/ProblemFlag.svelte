<!--
	ProblemFlag — a blocking gap, named and (usually) navigable
	(kit `.flag.flag-crit` / `.flag-warn`).

	Two rules the acceptance review was explicit about:
	  1. A blocker is NEVER neutral grey. Grey reads as "inactive"; this is
	     "you cannot finish until you fix it".
	  2. `critical` for a hard block (no IBAN ⇒ no reimbursement), `warn`
	     for something that needs attention but does not stop the flow.

	With an `href` it renders as a link and takes the admin to the place the gap
	can actually be closed — the Ausgabe for an extern payer, the Mitglied for a
	member. Naming a problem without offering the fix is what the Werkstatt did
	before, and it left the admin hunting.
-->
<script lang="ts" module>
	import { cn } from '../../utils.js';

	/**
	 * `critical` for a hard block, `warn` for a gap that does not stop the
	 * flow (core Tone words). `crit` is the deprecated name of
	 * `critical`.
	 */
	export type ProblemTone = 'critical' | 'warn' | 'crit';

	export interface ProblemFlagProps {
		/** What is wrong, in the admin's words. */
		children?: import('svelte').Snippet;
		/** How serious the problem is: `critical` blocks the work, `warn` needs a look; `crit` is the old name of `critical`. */
		tone?: ProblemTone;
		/** Where the gap can be closed. Omit for a non-actionable statement. */
		href?: string | null;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { StatusPill } from './status-pill/index.js';
	import StatusSign from './_shared/StatusSign.svelte';
	import { HYPHENATE } from './_shared/hyphenate.js';

	let {
		children,
		tone = 'critical',
		href = null,
		class: className,
		'data-testid': testId = 'problem-flag'
	}: ProblemFlagProps = $props();

	const resolved = $derived(tone === 'crit' ? 'critical' : tone);

	// The pill IS a StatusPill md (28 tall, text-body), so a flag stands as
	// tall as the chips beside it and its label is their type step. The
	// triangle of `warn` is the pill's own; `critical` brings the octagon,
	// because the cross a critical pill draws says refused, and a gap is not
	// a refusal. A link wraps the pill and grows its TARGET to 44 on a coarse
	// pointer (the hit-area recipe), never its drawing, and ends in the
	// chevron a Checklist's fix link has: a finger sees no hover.

	/**
	 * Half the md pill's 28px: a pill at one line and a card's corner at two,
	 * where a full round left a hole at its end. A length of its own, not
	 * `rounded-surface`: a brand may change that one, and a chip stays a chip.
	 */
	const CORNER = 'rounded-[0.875rem]';
	const PILL = `${CORNER} py-1 ${HYPHENATE}`;
</script>

{#snippet octagon()}<StatusSign tone="critical" framed />{/snippet}

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied in-app route -->
	<!-- The pill is an inline-flex box, which a parent's underline does not
	     reach: hover underlines the pill's own label. -->
	<a
		{href}
		data-testid={testId}
		data-tone={resolved}
		class={cn(
			'hit-area relative inline-flex underline-offset-2 focus-visible:focus-ring hover:[&_[data-slot=status-pill-label]]:underline',
			CORNER,
			className
		)}
	>
		<StatusPill tone={resolved} size="md" icon={resolved === 'critical' ? octagon : undefined} class={cn(PILL, 'pe-2')}
			><span class="flex items-center gap-0.5"
				><!-- Not balanced as the pill's own label: the first of two lines
				     fills the pill, so the chevron follows the words. --><span class="min-w-0 text-wrap">{@render children?.()}</span><ChevronRight class="shrink-0 rtl:-scale-x-100" aria-hidden="true" /></span
			></StatusPill
		>
	</a>
{:else}
	<StatusPill tone={resolved} size="md" icon={resolved === 'critical' ? octagon : undefined} class={cn(PILL, className)} data-testid={testId}>{@render children?.()}</StatusPill>
{/if}
