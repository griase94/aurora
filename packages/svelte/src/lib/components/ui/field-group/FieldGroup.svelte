<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { LineOverflow } from './field-line.js';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';

	export interface FieldGroupProps {
		/** Label text. No asterisk: optional fields are the ones that get marked. */
		label: string;
		/** The id of the control this labels. */
		for: string;
		/**
		 * Mirrors the control's own `required`. Draws nothing: in a
		 * form where most fields are required, seven asterisks are noise and the
		 * one optional field is the news (see `optional`).
		 */
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"), of a plain control and of a smart field that has none of its own. Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		/**
		 * Marks the field optional with a quiet word beside the label
		 * (FieldMessages `optional`, default "optional"), inside the label so a
		 * screen reader hears it with the name.
		 */
		optional?: boolean;
		/**
		 * Quiet help under the control. Replaced by `error` while one is present,
		 * and hidden while the control shows an error of its own (DateField).
		 *
		 * A snippet when the help carries markup (a money role's dot and a bold
		 * word: „Wird als **Ausgabe** mit Minus gebucht."). It is the SAME slot
		 * as a string hint: under a smart field it is the line's resting voice
		 * (no second reserved row beside the line), and the control's
		 * `describedBy` reads its text. Keep it phrasing content, one or two
		 * short lines.
		 */
		hint?: string | Snippet;
		/**
		 * The hint stays while the field shows an error, which then stands below
		 * it: for a hint that says how to fill the field in ("Eight characters or
		 * more."), needed most when something was wrong. The field grows by a line
		 * then. Default: what `AuroraRoot keepHint` says, else the error takes the
		 * hint's place.
		 */
		keepHint?: boolean;
		/**
		 * Validation message; replaces the hint (see `keepHint`). Read with the field through
		 * `aria-describedby`, and announced politely when it APPEARS (a blur
		 * check, a returned form action): round 1 dropped every announcement on
		 * the promise of a submit summary, which left a screen-reader user unaware
		 * that a field had just been rejected. An error already present when the
		 * form renders is not announced; focus on the first invalid field reads it.
		 *
		 * Inside a form that holds an ErrorSummary the field stays quiet: the
		 * summary announces a refused submit once, with every gap, and N field
		 * regions speaking over it would be noise.
		 */
		error?: string;
		/**
		 * The identity of the server's answer that carries `error` (with
		 * `use:enhance`, pass `page.form`). With it, a dismissed error comes
		 * back when a NEW answer arrives, even with the same sentence, and a
		 * submit no longer re-arms it while the request is still out (the old
		 * sentence flashed back on every submit). Without it, every
		 * submit that reaches the server re-arms the error.
		 */
		errorKey?: unknown;
		/**
		 * What a smart line does when its sentence does not fit even in its short form. Default `LINE_OVERFLOW`.
		 * @studio
		 */
		lineOverflow?: LineOverflow;
		/**
		 * Keep the smart line, and the rows it reserves, from the first render,
		 * before any smart field claims it. For a plain control that stands in
		 * for a smart field loaded later (a lazy import): the stand-in takes the
		 * room the field will take, and speaks its hint and error in the same
		 * line, so nothing moves when the field lands. Pass the rows the
		 * field reserves (SmartField `lineRows`, default 1). A claiming smart
		 * field's own rows win.
		 */
		lineRows?: number;
		/**
		 * Trailing content of the label row (a source chip like “from environment”, a
		 * reset link). The row keeps one height with or without it, so paired
		 * fields in a grid start their controls on one line.
		 */
		aside?: Snippet;
		/**
		 * The control. Receives the a11y wiring it needs so no callsite has to
		 * rebuild it: `describedBy` (id of the hint/error, or undefined) and
		 * `invalid` (mirror onto aria-invalid).
		 */
		children: Snippet<[{ describedBy: string | undefined; invalid: true | undefined }]>;
		/**
		 * Right after the line (quick chips that belong to the field): they
		 * follow the line in tab order, never between the field and the
		 * sentence that describes it. A smart field may pass its own
		 * `afterLine` instead; the field's wins.
		 */
		afterLine?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * FieldGroup — label + control + hint/error in ONE anatomy.
	 *
	 * Before the field consolidation the app had 37 distinct label class chains, 8+ error
	 * chains across THREE colour families (`severity-critical`,
	 * `destructive`, raw `text-red-600`) and 7 ways of drawing a required
	 * asterisk — including a bare `*` typed into the label text and one that
	 * said „(erforderlich)" in prose. A form could show two different reds for
	 * the same kind of problem on one screen.
	 *
	 * The contract, fixed here so no callsite decides it again:
	 *  - label `text-body` 500 `ink-700`; the value under it is 15/16px, so the
	 *    value leads and the label orients
	 *  - optional ⇒ the word „optional" beside the label in `text-meta`
	 *    `ink-500`; required draws nothing (the control's `required` is what a
	 *    screen reader announces). It used to sit in the hint line, which the
	 *    error replaces, so a field lost its "optional" exactly when it failed.
	 *  - hint  `text-meta` `ink-500` (the text floor; Aurora has no ink-600)
	 *  - error `text-meta` `--sev-critical-text`, wired by `aria-describedby`
	 *    and announced politely when it appears, unless the form's
	 *    ErrorSummary speaks for every field. ONE icon per error: `FIELD_CLASS`
	 *    and the hero shells draw the CircleAlert inside the field, so the
	 *    message drops its own while the control carries one; a control that
	 *    draws none (a checkbox, an option grid) keeps it on the message
	 *  - disabled control ⇒ the label in `ink-500` (from the group, so it holds
	 *    with the label above the control, where `peer-disabled` cannot reach)
	 *  - stack `label` (6 px)
	 *
	 * The error REPLACES the hint rather than stacking under it: two lines of
	 * small print under a red-bordered field is where people stop reading. A
	 * hint that says how to fill the field in is the exception a form names
	 * (`keepHint`): there the second line is the way out.
	 *
	 * WHICH RED: `--sev-critical` is the FILL — it sits behind white on
	 * buttons and badges and is tuned for that job. As 12 px ink on the card it
	 * measured 4.83:1 light and 3.37:1 in the night, i.e. under AA, in every
	 * form in the app. `--sev-critical-text` is the reading tone of the same
	 * family (6.47:1 / 6.52:1) and exists for exactly this. The pairing is
	 * pinned in `tests/unit/aurora-theme-contrast.test.ts`, and a source guard
	 * there refuses `text-severity-critical` as a text utility anywhere in src.
	 */
	import { untrack } from 'svelte';
	import { formHasSummary, getFieldMessages } from '../field-messages/index.js';
	import FieldLine from './FieldLine.svelte';
	import {
		restContent,
		restPlace,
		setFieldLineHost,
		type FieldLineContent
	} from './field-line.js';
	import { createRestRow } from './rest-row.svelte.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import './form-rhythm.css';
	import { PROBLEM_LOOK, problemTone } from '../smart-field/problem-look.js';
	import type { FieldRefuseDetail } from '../smart-field/refusable.js';
	import type { FieldProblemDetail } from '../_shared/guard-problem.svelte.js';

	let {
		label,
		for: forId,
		requiredMessage,
		optional = false,
		hint,
		keepHint,
		error,
		errorKey,
		lineOverflow,
		lineRows,
		aside,
		children,
		afterLine,
		class: className
	}: FieldGroupProps = $props();

	const messages = getFieldMessages();
	const optionalWord = messages.optional ?? 'optional';
	const hintText = $derived(typeof hint === 'string' ? hint : undefined);
	const hintSnippet = $derived(typeof hint === 'function' ? hint : undefined);

	// The control must POINT at whichever line is showing, or a screen reader
	// reads the field and never the reason it was rejected.
	const errorId = $derived(`${forId}-error`);
	const hintId = $derived(`${forId}-hint`);
	const aurora = useAurora();
	const keepsHint = $derived(!!hint && (keepHint ?? aurora.keepHint ?? false));

	// THE LINE PROVIDER: a smart field inside claims the
	// one line under the control and speaks through it (a refusal reason, a
	// chip, a problem, a confirmation). Additive: without a claim, and without
	// a `use:refusable` control, the group renders exactly the anatomy above.
	let smartClaims = $state(0);
	// Counted in a plain variable: while an effect tears down, Svelte reads
	// state as it was before the update, so a field replaced under a kept group
	// (`{#key}`) counted its release from the old number and took the line of
	// the field that had just come.
	let claims = 0;
	let smartLine = $state<FieldLineContent | null>(null);
	let smartHold = $state(false);
	let smartReserve = $state(true);
	let smartRows = $state(1);
	let smartAfter = $state<Snippet | null>(null);
	let smartRest = $state<Snippet | null>(null);
	let smartAside = $state<Snippet | null>(null);
	const after = $derived(smartAfter ?? afterLine ?? null);
	// The server's word about the old value steps back on the next edit of a
	// smart field, which says so through the host, and while a native control
	// answers what the person just did (a refused file).
	let dismissedError = $state<string | undefined>(undefined);
	/** A native control has answered in its place: the word stays away once that answer is settled too. */
	let answered = $state(false);
	/** What a native control answers in the line (see `refusalText` below). */
	let nativeProblem = $state<string | null>(null);
	// The dismissal is about ONE showing of the server's word: it lapses when
	// the error changes (also through undefined) and on every submit that
	// reaches the server, so an action that fails again with the same
	// sentence shows it again.
	// svelte-ignore state_referenced_locally
	let lastError = error;
	$effect(() => {
		const e = error;
		untrack(() => {
			if (e === lastError) return;
			lastError = e;
			dismissedError = undefined;
			answered = false;
		});
	});
	// svelte-ignore state_referenced_locally
	let lastKey = errorKey;
	$effect(() => {
		const k = errorKey;
		untrack(() => {
			if (k === lastKey) return;
			lastKey = k;
			dismissedError = undefined;
			answered = false;
		});
	});
	const errorShown = $derived(
		(smartClaims > 0 || nativeProblem || answered) && error !== undefined && error === dismissedError ? undefined : error
	);

	// A plain control with `use:refusable` refused a character: its reason
	// takes the hint's place until the next keystroke (or 3 s), like a smart
	// field's; a changed number's stands until the next edit (`stays`). A
	// native control the submit guard stopped: its sentence stands in the line
	// until the person changes it.
	let refusalText = $state<string | null>(null);
	let refusalTimer: ReturnType<typeof setTimeout> | undefined;
	/** The control that reason is about: another one in the group takes nothing back. */
	let refusalOf: EventTarget | null = null;
	let problemOf: EventTarget | null = null;
	// A plain control with a refusal registered: the group reserves the line's
	// row from the start and describes the control by it, so a refused key
	// never moves the layout and is always in the description.
	let plainRefusal = $state(false);
	function onFieldRefuse(e: Event) {
		if (smartClaims > 0 || (e.target as Element).closest('[data-slot="field"], [data-slot="field-group"]') !== groupEl) return; // a smart field or an inner Field says it itself
		plainRefusal = true;
		const detail = (e as CustomEvent<Partial<FieldRefuseDetail>>).detail;
		refusalText = detail?.reason ?? null;
		clearTimeout(refusalTimer);
		refusalOf = e.target;
		if (!detail?.stays) refusalTimer = setTimeout(() => (refusalText = null), 3000);
	}
	function onRefusalOver(e: Event) {
		if ((e as CustomEvent<EventTarget>).detail === refusalOf) refusalText = null;
	}
	function onFieldInput(e: Event) { // in the capture phase: a control may refuse part of a text in this very event
		if (refusalText && e.target === refusalOf) refusalText = null;
		if (nativeProblem) nativeProblem = null;
	}
	function onFieldProblem(e: Event) {
		if (smartClaims > 0 || e.defaultPrevented) return;
		e.preventDefault();
		const detail = (e as CustomEvent<Partial<FieldProblemDetail>>).detail;
		const of = detail?.of ?? e.target;
		if (!detail?.message && of !== problemOf) return; // another control of the group is in order
		nativeProblem = detail?.message ?? null;
		if (nativeProblem && detail?.answers) {
			dismissedError = error;
			answered = true;
		} else if (!answered) dismissedError = undefined;
		problemOf = of;
	}
	const onRefusalReady = () => (plainRefusal = true);

	// A function, not a derived: `describedBy` reads it before the control inside
	// has claimed the line, and a derived on the server keeps its first answer,
	// so the server sent the field without its line and the form grew on wake-up.
	const lineOwned = () => smartClaims > 0 || plainRefusal || lineRows !== undefined;
	// A native control the guard stopped carries no aria-invalid of its own, so
	// the line keeps the icon; its tone follows `PROBLEM_LOOK` (a submit is
	// always a moment the field is invalid).
	const nativeTone = problemTone(PROBLEM_LOOK, true);
	// A plain control's hint that stayed beside its problem, in a paragraph of
	// its own. In a line it stands in the line, which one id describes; a server
	// that has not met the smart field yet names the paragraph too, an id that
	// is then not there, and the page corrects it as it wakes up.
	const keptId = $derived(`${forId}-kept-hint`);
	const keptBeside = $derived(keepsHint && !lineOwned() && !!(errorShown || nativeProblem));
	const lineId = $derived(
		errorShown
			? errorId
			: hintText || hintSnippet || lineOwned() || nativeProblem
				? hintId
				: undefined
	);
	const describedBy = $derived(keptBeside ? `${keptId} ${lineId}` : lineId);

	setFieldLineHost({
		get forId() {
			return forId;
		},
		get hintId() {
			// The line wears the error's id while it says the group's error.
			return lineId ?? hintId;
		},
		get errorId() {
			return errorId;
		},
		get requiredMessage() {
			return requiredMessage;
		},
		claim() {
			smartClaims = ++claims;
			return () => {
				smartClaims = --claims;
				if (!claims) {
					smartLine = null;
					smartAfter = null;
					smartRest = null;
					smartAside = null;
				}
			};
		},
		set(content) {
			smartLine = content;
		},
		hold(on) {
			smartHold = on;
		},
		dismissError() {
			dismissedError = error;
		},
		reserve(on) {
			smartReserve = on;
		},
		rows(n) {
			smartRows = n;
		},
		after(content) {
			smartAfter = content;
		},
		atRest(content) {
			smartRest = content;
		},
		get hinted() {
			return !!hint;
		},
		get keptHintId() {
			if (!keepsHint) return undefined;
			if (keptBeside) return keptId;
			// In a line one id covers the hint and what stands below it.
			if (lineOwned()) return lineId;
			return errorShown ? undefined : hintId;
		},
		get aside() {
			return aside
				? undefined
				: (content: Snippet | null) => {
						smartAside = content;
					};
		}
	});

	/** What the line says now; null leaves it to the hint or the field's resting row. */
	const voice = $derived<FieldLineContent | null>(
		errorShown
			? // The control draws the alert itself (the smart shell's status slot,
				// FIELD_CLASS's in-field icon), so the sentence carries none.
				{ key: 'error', tone: 'critical', text: errorShown, grow: true, fieldMark: true }
			: smartClaims > 0
				? smartLine
				: nativeProblem
					? { key: 'problem', tone: nativeTone, text: nativeProblem, grow: true, fieldMark: true }
					: refusalText
						? { key: 'refusal', tone: 'nudge', text: refusalText }
						: null
	);
	const restAt = $derived(restPlace(voice, !!hint, smartRest));
	const restRow = createRestRow(
		() => restAt,
		() => smartHold || !!hint
	);

	// One voice per refusal: a form with an ErrorSummary (its live wrapper is
	// always mounted) announces through the summary, so this field's line is
	// not a live region there. Read once the element is bound, when the whole
	// form's markup exists.
	let groupEl = $state<HTMLElement | null>(null);

	/** Up to this many characters a hint is one or two lines, and balances. */
	const SHORT_HINT = 100;
	const summaryOwned = $derived(formHasSummary(groupEl));

	$effect(() => {
		const el = groupEl;
		if (!el) return;
		el.addEventListener('fieldrefuse', onFieldRefuse);
		el.addEventListener('fieldrefuse-over', onRefusalOver);
		el.addEventListener('fieldrefuse-ready', onRefusalReady);
		el.addEventListener('fieldproblem', onFieldProblem);
		el.addEventListener('change', onFieldInput, true);
		if (el.querySelector('[data-refusable]')) plainRefusal = true;
		// Bubble phase: a submit the smart guard holds (capture, stopped) never
		// reaches the server and re-arms nothing.
		const form = el.closest('form');
		const rearm = () => {
			if (errorKey !== undefined) return;
			dismissedError = undefined;
			answered = false;
		};
		form?.addEventListener('submit', rearm);
		return () => {
			form?.removeEventListener('submit', rearm);
			el.removeEventListener('fieldrefuse', onFieldRefuse);
			el.removeEventListener('fieldrefuse-over', onRefusalOver);
			el.removeEventListener('fieldrefuse-ready', onRefusalReady);
			el.removeEventListener('fieldproblem', onFieldProblem);
			el.removeEventListener('change', onFieldInput, true);
			clearTimeout(refusalTimer);
		};
	});
</script>

{#snippet quietHint(id: string)}
	{#if hintSnippet}
		<!-- A hint with markup: the same slot, the same id, the same quiet type. -->
		<div
			{id}
			data-slot="field-hint"
			class={['text-meta text-balance text-ink-500', !keepsHint && '[display:var(--field-verdict-owned,block)]']}
		>
			{@render hintSnippet()}
		</div>
	{:else if hintText}
		<!-- text-pretty + hyphens-auto: hints are the only running text in a
		     form, and German compounds („Verwendungszweck",
		     „Beitragsjahr-Zuordnung") tear ugly gaps into a 320px column.
		     lang="de" is set in app.html, so hyphenation applies. Only words
		     of 10+ letters break, with 4 on each side („di-rekt" and
		     „Bu-chungsjahr" broke short words); Safari reads the -webkit
		     pair, the rest `hyphenate-limit-chars`. Hidden while
		     the control shows an error of its own (DateField), because an
		     error replaces the hint (round 1 stacked both). A short hint (up
		     to two lines in a field column) balances instead: `pretty` only
		     keeps a single word off the last line, so „… erstattet dir / den
		     Betrag." still broke with two. Both lines stop at
		     60ch, about 80 letters (`--au-field-line-width`): a full-width column
		     at 1440 ran the Beleg hint to 100 letters a line. A short hint takes the field's width instead: under
		     that cap a 95-letter hint balanced into two 290px lines beneath a
		     735px field; at most 100 letters is still one readable
		     line. -->
		<p
			{id}
			data-slot="field-hint"
			class={[
				'text-meta hyphens-auto [hyphenate-limit-chars:10_4_4] [-webkit-hyphenate-limit-before:4] [-webkit-hyphenate-limit-after:4] text-ink-500',
				hintText.length <= SHORT_HINT ? 'text-balance' : 'max-w-(--au-field-line-width,60ch) text-pretty',
				!keepsHint && '[display:var(--field-verdict-owned,block)]'
			]}
		>
			{hintText}
		</p>
	{/if}
{/snippet}

<div
	bind:this={groupEl}
	data-slot="field-group"
	data-required-message={requiredMessage || undefined}
	data-line={lineOwned() || after ? undefined : errorShown || nativeProblem || hint ? 'text' : 'empty'}
	data-hint={hint ? '' : undefined}
	class={[
		'group/field flex flex-col gap-[var(--space-label,0.375rem)]',
		// What the control inside says about the field, handed down as custom
		// properties: each `has-` is on the group itself (a subject :has()).
		// A `group-has-*` on the descendants was `:has() *` and made every DOM
		// insert anywhere on the page restyle the whole document. The values
		// inherit, so a nested group reads the same answer as before.
		'has-[:is(input:not([type=hidden]),select,textarea,[data-slot=combobox-trigger]):disabled]:[--field-label:var(--ink-500)]',
		'has-[[data-slot=date-field-error]]:[--field-verdict-owned:none]',
		'has-[:is(input:not([type=checkbox]):not([type=radio]),select,textarea,[data-slot=combobox-trigger])[aria-invalid=true]]:[--field-icon-owned:none]',
		// A field brought into view by focus (a guard's jump, Tab) keeps its
		// label row above it: the label (1.25rem) and the gap (0.375rem). Under
		// a sticky top bar the label was cut off while the input showed.
		'[&_:is(input:not([type=hidden]),textarea)]:scroll-mt-[1.625rem]',
		className
	]}
	oninputcapture={onFieldInput}
>
	<!-- The label row is a fixed 20px with or without an aside, so two fields
	     side by side start their controls on one line (a 23px chip in one label row pushed its field 5px below its neighbour). -->
	<div class="flex min-h-5 items-center justify-between gap-x-3">
		<label
			for={forId}
			class="flex flex-wrap items-baseline gap-x-1.5 text-body font-medium [color:var(--field-label,var(--ink-700))]"
		>
			<span>{label}</span>{#if optional}<span data-slot="field-optional" class="text-meta font-normal text-ink-500"
					>{optionalWord}</span
				>{/if}
		</label>
		{#if aside ?? smartAside}
			<div data-slot="field-aside" class="flex h-5 flex-none items-center leading-none">
				{@render (aside ?? smartAside)?.()}
			</div>
		{/if}
	</div>

	<!-- A native control the submit guard stopped is invalid too: it then
	     draws the in-field alert (FIELD_CLASS) like a smart field, and the line
	     drops its own, so a refused submit shows ONE icon placement. -->
	{@render children({ describedBy, invalid: errorShown || nativeProblem ? true : undefined })}

	{#if lineOwned()}
		<!-- A smart field (or a refusable plain control) speaks here, in ONE
		     line with one stable id: the hint id for every voice, the error id
		     for the server's word. Not a live region: the smart field announces
		     through its own status region, and a submit guard moves focus
		     to the first problem field, so aria-describedby reads it. -->
		<FieldLine
			overflow={lineOverflow}
			id={errorShown ? errorId : hintId}
			{forId}
			slot={errorShown ? 'field-error' : 'field-hint'}
			content={voice ?? (restAt === 'line' && smartRest && !restRow.open ? restContent(smartRest) : null)}
			hint={hintText}
			{hintSnippet}
			kept={keepsHint ? hint : undefined}
			hold={smartClaims > 0 && smartHold}
			reserve={smartClaims > 0 ? smartReserve && smartRows : (lineRows ?? true)}
			roomBelow={!!smartRest && restRow.open}
		/>
	{:else}

	{#if keptBeside}{@render quietHint(keptId)}{/if}

	<!-- The error line sits inside a live region that is always there, so the
	     sentence is announced (politely) the moment it APPEARS; a region that
	     is mounted together with its text is often not read. Empty, it takes
	     no room: a negative margin gives back the stack gap in front of it. One
	     copy of the text only, so a test or a locator finds it once.
	     Invalid is a red border, an icon and the sentence; never colour
	     alone, and never a halo that a focus outline would fight. The icon
	     here hides while the control draws its own (FIELD_CLASS, the hero
	     shells), so every error shows exactly one. text-balance: an error is
	     one or two short lines, and balanced lines leave no lone word at a
	     line end. While a DateField shows its own verdict (a date it just
	     refused), that sentence is the current one: this line hides, as the
	     hint does, and the field already points only at its own (round 2
	     stacked a server „Ende vor Start" over a client „gibt's nicht"). -->
	<div aria-live={summaryOwned ? 'off' : 'polite'} data-slot="field-error-live" class="empty:mt-[calc(-1*var(--space-label,0.375rem))]">{#if errorShown}<p
				id={errorId}
				data-slot="field-error"
				class="[display:var(--field-verdict-owned,flex)] max-w-(--au-field-line-width,60ch) items-start gap-1.5 text-meta text-severity-critical-text"
			><CircleAlertIcon
					data-slot="field-error-icon"
					class="mt-px size-3.5 flex-none [display:var(--field-icon-owned,inline)]"
					aria-hidden="true"
				/><span class="text-balance">{errorShown}</span></p>{/if}</div>

	{#if !errorShown && nativeProblem}
		<!-- A native control the submit guard stopped, with no refusal
		     registered: its sentence is the field's problem until it changes. -->
		<p
			id={hintId}
			data-slot="field-hint"
			data-tone={nativeTone}
			class={[
				'[display:var(--field-verdict-owned,flex)] max-w-(--au-field-line-width,60ch) items-start gap-1.5 text-meta',
				nativeTone === 'critical' ? 'text-severity-critical-text' : 'text-ink-900'
			]}
		><CircleAlertIcon
				class={[
					'mt-px size-3.5 flex-none [display:var(--field-icon-owned,inline)]',
					nativeTone === 'warn' && 'text-severity-warn-text'
				]}
				aria-hidden="true"
			/><span class="text-balance">{nativeProblem}</span></p>
	{:else if !errorShown && hint}
		{@render quietHint(hintId)}
	{/if}
	{/if}

	<!-- After the line, whatever voice it has: quick chips follow it in tab order. -->
	{#if after}<div data-slot="field-after">{@render after()}</div>{/if}
	{#if smartRest && restRow.open}<div data-slot="field-after" data-rest-row onfocusin={restRow.focusin} onfocusout={restRow.focusout}>
			{#if restAt}{@render smartRest()}{/if}
		</div>{/if}
</div>
