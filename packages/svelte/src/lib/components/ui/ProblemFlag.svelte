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
	import { StatusPill } from './status-pill/index.js';
	import StatusSign from './_shared/StatusSign.svelte';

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
	// pointer (the hit-area recipe), never its drawing.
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
			'hit-area relative inline-flex rounded-full underline-offset-2 focus-visible:focus-ring hover:[&_[data-slot=status-pill-label]]:underline',
			className
		)}
	>
		<StatusPill tone={resolved} size="md" icon={resolved === 'critical' ? octagon : undefined}>{@render children?.()}</StatusPill>
	</a>
{:else}
	<StatusPill tone={resolved} size="md" icon={resolved === 'critical' ? octagon : undefined} class={className} data-testid={testId}>{@render children?.()}</StatusPill>
{/if}
