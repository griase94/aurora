<script lang="ts" module>
	export interface ErrorSummaryItem {
		/** Stable key (a field id, or `block:field`). */
		key: string;
		/** What the field is called on screen: “Amount”, “Claim 2 · Receipt”. */
		label: string;
		/** The sentence the field shows: what is wrong and how to fix it. */
		message: string;
		/**
		 * The field forgives its problem while it is being corrected: its edge
		 * is neutral and its line says a neutral word (an IBAN's countdown).
		 * The row says that word and drops the critical ink of its name, so the
		 * summary never flags what the field does not; it keeps its place, because a
		 * row that left and came back would move the form under the caret.
		 */
		quiet?: boolean;
		/**
		 * Where the link leads: an element id (`ext-name`) or a CSS selector
		 * (`[data-block="k1"] [data-testid="beleg-pick"]`). An id also becomes
		 * the link's `href`, so the summary works before hydration.
		 */
		target: string;
	}

	export interface ErrorSummaryProps {
		/** One link per field with an error, in the form's order; each jumps to its field. */
		items: ErrorSummaryItem[];
		/** The heading; defaults to the FieldMessages pack's `summaryTitle`. */
		title?: string;
		/**
		 * Take focus when the summary is first rendered with items: a page that
		 * comes back from a full-page form post (no `enhance`) announces nothing
		 * otherwise, because a live region mounted together with its text is not
		 * read. Leave it off where the form moves focus to the first gap itself.
		 */
		focusOnMount?: boolean;
		/**
		 * Replaces the default jump (focus the target, scroll it to the centre)
		 * for a target that has to be revealed first, e.g. a collapsed block.
		 */
		onjump?: (item: ErrorSummaryItem) => void | Promise<void>;
		/**
		 * Announce the heading again when this changes, e.g. a submit counter.
		 * The summary speaks once when it appears and once per new value here,
		 * never while a gap closes under someone's typing.
		 */
		announceKey?: unknown;
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * ErrorSummary: every gap of a refused submit, in one list of links. The gate line under a form names what is
	 * missing while someone fills it in; after a submit attempt that is not
	 * enough: a long form with gaps in three places sent people through three
	 * submit rounds, one group at a time. This lists every gap at once, each a
	 * link that puts focus on the field, and each field shows its own sentence.
	 *
	 * Announced once per refusal: the list is live-derived, so
	 * a polite region around it re-read its heading every time a gap closed
	 * under someone's typing („Noch 3 Sachen…", „Noch 2 Sachen…"). Instead a
	 * separate status line, always mounted, is written when the list appears
	 * and when `announceKey` changes (the next submit), and nowhere else. A
	 * page rendered with errors from the server sets `focusOnMount`.
	 *
	 * Look: the critical tint with its edge, the tone's octagon once, at the
	 * heading. The heading and the field names wear the critical ink, the
	 * sentences the body ink, as in a Callout: eight red sentences left nothing
	 * to find. Each row is one link, and only its field name is underlined:
	 * underlining the whole sentence too made eight rows a wall of rules. The underline keeps the row reading as a link in forced colours.
	 *
	 * Where: at the TOP of the form, before the first field (placed above the submit row it slid under a phone's fixed dock). The
	 * form still moves focus to the first gap; the summary is read when it
	 * appears, and a field inside a form that holds a summary stays quiet
	 * (FieldGroup), so a refusal is announced once, here.
	 */
	import { onMount, tick, untrack } from 'svelte';
	// The critical tone's own glyph (toneIcon), as in a Callout or a flag.
	import OctagonAlertIcon from '@lucide/svelte/icons/octagon-alert';
	import { openDetailsAround } from '../_shared/open-details.js';
	import { getFieldMessages } from './messages.js';
	import { jumpScrollBehavior } from './jump.js';

	let {
		items,
		title,
		focusOnMount = false,
		onjump,
		announceKey,
		class: className
	}: ErrorSummaryProps = $props();

	const messages = getFieldMessages();
	const heading = $derived(title ?? messages.summaryTitle(items.length));
	const headingId = $props.id();

	let box = $state<HTMLElement | null>(null);

	onMount(() => {
		if (focusOnMount && items.length > 0) box?.focus();
	});

	/** How long the status line keeps the heading before it empties again. */
	const ANNOUNCE_HOLD_MS = 6000;
	/** The status line's text: empty until a refusal, then the heading once. */
	let announcement = $state('');
	let shownBefore = false;
	let lastKey: unknown = undefined;
	let lastCount = 0;
	// Two timers on purpose: the write, and the hold that empties
	// the line again. An effect cleanup that cleared both cancelled the hold
	// whenever a gap closed, so „Noch 8 Sachen…" stayed, with a wrong count.
	let writeTimer: ReturnType<typeof setTimeout> | undefined;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const count = items.length;
		const key = announceKey;
		untrack(() => {
			if (count === 0) {
				clearTimeout(writeTimer);
				clearTimeout(holdTimer);
				announcement = '';
				shownBefore = false;
			} else if (!shownBefore || key !== lastKey) {
				clearTimeout(writeTimer);
				clearTimeout(holdTimer);
				// Clear first, then write on the next task: the same sentence
				// twice in a row is otherwise not read again.
				announcement = '';
				writeTimer = setTimeout(() => {
					announcement = heading;
					// Then empty again: the hidden line stays in the
					// accessibility tree, and browse mode read „Noch 8 Sachen…"
					// long after the gaps had closed. By then it has been spoken.
					holdTimer = setTimeout(() => (announcement = ''), ANNOUNCE_HOLD_MS);
				}, 60);
				shownBefore = true;
			} else if (count !== lastCount && announcement !== '') {
				// A gap closed after the line spoke: its count is stale now, so
				// it empties at once. Emptying a status line is not announced,
				// so closing a gap still says nothing.
				clearTimeout(holdTimer);
				announcement = '';
			}
			lastKey = key;
			lastCount = count;
		});
	});
	onMount(() => () => {
		clearTimeout(writeTimer);
		clearTimeout(holdTimer);
	});

	function isId(target: string): boolean {
		return /^[A-Za-z][\w:.-]*$/.test(target);
	}

	async function jump(event: MouseEvent, item: ErrorSummaryItem) {
		event.preventDefault();
		if (onjump) {
			await onjump(item);
			return;
		}
		await tick();
		const el = isId(item.target)
			? document.getElementById(item.target)
			: document.querySelector<HTMLElement>(item.target);
		if (!el) return;
		openDetailsAround(el);
		el.focus({ preventScroll: true });
		el.scrollIntoView({ block: 'center', behavior: jumpScrollBehavior() });
	}
</script>

<!-- The wrapper stays mounted so the status line can speak. While it holds no
     summary it leaves the flow: an empty block would still take a row gap of
     a `gap` form. `display: none` or `visibility: hidden` would silence the
     status line. The caller's `class` applies once the summary shows. -->
<div data-slot="error-summary-live" class={items.length > 0 ? className : 'pointer-events-none absolute'}>
	<p role="status" class="sr-only" data-slot="error-summary-status">{announcement}</p>
	{#if items.length > 0}
		<!-- A named group, not a <section>: a named section is a region
		     landmark, and two forms on one page (or the Handbuch's variants)
		     gave two landmarks the same name. -->
		<div
			bind:this={box}
			role="group"
			tabindex="-1"
			aria-labelledby={headingId}
			data-slot="error-summary"
			class="scroll-mt-4 rounded-control border border-severity-critical-edge bg-severity-critical-tint px-4 py-3 text-severity-critical-on-tint focus-visible:focus-ring forced-colors:border-[CanvasText]"
		>
			<h2 id={headingId} class="flex items-start gap-2 text-body font-semibold">
				<OctagonAlertIcon class="mt-0.5 size-4 flex-none" aria-hidden="true" />
				<span class="min-w-0 text-balance">{heading}</span>
			</h2>
			<!-- Each row is a BLOCK link holding two inline spans: an
			     inline-flex wrap kept a short row on one line and stacked a long
			     one's sentence under its name, so rows read in two shapes. Now
			     every row flows like a sentence. Rows sit 24px tall and 4px apart
			     for a mouse; under a coarse pointer each grows to 44px, and a
			     hairline of the box's edge between two rows says that the height
			     is the row's. The rows' own padding then stands in for the list's
			     gap to the heading and for most of the box's lower padding. -->
			<!-- `role="list"`: Safari drops the list semantics of a `<ul>` without markers. -->
			<ul role="list" class="mt-2 flex flex-col gap-1 ps-6 pointer-coarse:mt-0 pointer-coarse:-mb-2 pointer-coarse:gap-0">
				{#each items as item (item.key)}
					<li class="border-severity-critical-edge pointer-coarse:not-first:border-t">
						<a
							href={isId(item.target) ? `#${item.target}` : '#'}
							data-slot="error-summary-link"
							data-target={item.target}
							onclick={(e) => jump(e, item)}
							class="group/link block min-h-6 rounded-sm py-0.5 text-body text-pretty text-ink-700 focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:py-3"
							><span
								class={[
									'font-medium underline decoration-1 underline-offset-2 group-hover/link:decoration-2',
									!item.quiet && 'text-severity-critical-on-tint'
								]}>{item.label}</span
							>:&#32;<span data-quiet={item.quiet || undefined}>{item.message}</span
							></a
						>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
