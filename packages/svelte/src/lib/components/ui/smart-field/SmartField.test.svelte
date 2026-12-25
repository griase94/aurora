<script lang="ts">
	// Test harness (not exported from the kit): a one-value form — a smart
	// field of eight digits in groups of four inside a FieldGroup, and a
	// charging submit button fed by the field's progress.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import SmartField, { type SmartFieldApi, type SmartFieldProps, type SmartFieldState, type SmartMark } from './SmartField.svelte';
	import SmartSuggestion from './SmartSuggestion.svelte';
	import { defineMask, groupedDisplay } from './edit-model.js';

	let {
		standalone = false,
		initial = '',
		error,
		errorKey,
		hint = 'Acht Ziffern.',
		echo = false,
		required = true,
		quietProblem = false,
		problemNow = false,
		check = true,
		marks = [],
		stripZeros = false,
		open = false,
		acceptIsRest = true,
		announce,
		confirmationTone,
		validOnTheWay = false,
		onstateSpy,
		answered = false,
		bindCharge = false,
		onready,
		suggest = false,
		blockingSuggestion = false,
		problemAtRest = true,
		oddRule = false,
		softStop = false,
		quick = false,
		problemLook,
		inputProps,
		onkeydown,
		onref,
		onsubmit
	}: {
		standalone?: boolean;
		initial?: string;
		error?: string;
		errorKey?: unknown;
		hint?: string;
		echo?: boolean;
		required?: boolean;
		/** A partial value says nothing itself: its chip explains it. */
		quietProblem?: boolean;
		/** Partial values show their problem at once. */
		problemNow?: boolean;
		check?: boolean;
		marks?: SmartMark[];
		/** settle() strips leading zeros (to prove settle is one undo step). */
		stripZeros?: boolean;
		/** The value is open (an email-like value that may go on): its check waits for a pause. */
		open?: boolean;
		acceptIsRest?: boolean;
		/** Valid values: spoken instead of the confirmation. */
		announce?: string;
		/** Valid values: the confirmation's tone. */
		confirmationTone?: 'success' | 'idle' | 'nudge' | 'warn';
		/** Seven digits are valid, eight are an unusual value at progress .75 (an email's „gmial.co" → „gmial.con"). */
		validOnTheWay?: boolean;
		/** Sees every onstate. */
		onstateSpy?: (s: SmartFieldState) => void;
		/** Eight digits starting with 9 are unusual; `answered` makes their progress 1 (the person said „passt so"). */
		answered?: boolean;
		/** The submit button charges through `chargeFor="code"` instead of a hand-wired number. */
		bindCharge?: boolean;
		/** Hands the field's SmartFieldApi to the test. */
		onready?: (api: SmartFieldApi) => void;
		/** Offer a correction chip while the value is partial. */
		suggest?: boolean;
		/** The partial value carries a chip-only suggestion flagged blocking. */
		blockingSuggestion?: boolean;
		/** Standalone only: `timing.problemAtRest`. */
		problemAtRest?: boolean;
		/** Standalone: a product chargeOf that returns 0 for odd lengths (like a comma), plus a persistent ring. */
		oddRule?: boolean;
		/** An unusual value (9…) carries a confident suggestion and the form soft-stops on it. */
		softStop?: boolean;
		/** A quick-chip row after the line (`afterLine`). */
		quick?: boolean;
		onsubmit?: () => void;
		/** How a shown problem looks; default `PROBLEM_LOOK`. */
		problemLook?: import('./problem-look.js').ProblemLook;
		/** Standalone: more attributes for the input. */
		inputProps?: SmartFieldProps['inputProps'];
		/** Standalone: the composing field's own key handler. */
		onkeydown?: (e: KeyboardEvent) => void;
		/** Standalone: hears what `bind:ref` holds. */
		onref?: (el: HTMLInputElement | null) => void;
	} = $props();

	const mask = defineMask({
		mode: 'structural',
		normalize: (t) => ({ raw: t.replace(/\s/g, ''), notes: [] }),
		accept: (_raw, at, chars) => {
			const bad = [...chars].findIndex((c) => !/\d/.test(c));
			if (bad < 0) return { insert: chars, refused: null };
			return {
				insert: chars.slice(0, bad),
				refused:
					chars[bad] === '-'
						? { key: 'dash', text: 'Ein Strich gehört nicht dazu.', glyph: '-', at }
						: { key: 'digit', text: 'Hier gehen nur Ziffern.', glyph: chars[bad]!, at }
			};
		},
		display: (raw) => groupedDisplay(raw, 4),
		limit: () => ({ max: 8, reason: 'Acht Ziffern, mehr nicht.' }),
		settle: (raw) => (stripZeros ? raw.replace(/^0+(?=\d)/, '') : raw),
		atRest: (raw) => raw.length === 8,
		closure: () => (open ? 'open' : 'closed')
	});

	const validate = (raw: string) => {
		if (!raw) return { verdict: 'empty' as const, progress: 0 };
		if (validOnTheWay && raw.length === 7)
			return { verdict: 'valid' as const, progress: 1, canonical: raw };
		if (validOnTheWay && raw.length === 8)
			return { verdict: 'unusual' as const, progress: 0.75, canonical: raw };
		if (raw.length < 8)
			return {
				verdict: 'partial' as const,
				progress: raw.length / 8,
				problem: quietProblem ? undefined : `Noch ${8 - raw.length} Ziffern.`,
				problemNow,
				progressText: `noch ${8 - raw.length}`,
				suggestion: blockingSuggestion
					? { kind: 'chip' as const, value: '12345678', confident: false, blocking: true }
					: undefined
			};
		if (raw.startsWith('0'))
			return { verdict: 'invalid' as const, progress: 1, problem: 'Die erste Ziffer ist nie 0.' };
		if (raw.startsWith('9'))
			return {
				verdict: 'unusual' as const,
				progress: answered ? 1 : 0.75,
				canonical: raw,
				confirmation: 'Eine 9 vorne – stimmt das?',
				suggestion: softStop ? { kind: 'chip' as const, value: '12345678', confident: true } : undefined
			};
		return { verdict: 'valid' as const, progress: 1, canonical: raw, confirmation: 'Stimmt.', announce, confirmationTone };
	};

	// svelte-ignore state_referenced_locally
	let value = $state(initial);
	let fieldState = $state<SmartFieldState | null>(null);
	let submits = $state(0);
	let api = $state<SmartFieldApi>();
	$effect(() => {
		if (api) onready?.(api);
	});
	let ref = $state<HTMLInputElement | null>(null);
	$effect(() => onref?.(ref));
	const charge = $derived(fieldState ? (fieldState.verdict === 'valid' ? 1 : Number.isNaN(fieldState.progress) ? 0 : fieldState.progress) : 0);
	$effect(() => {
		// A parent that trims and echoes must never reset the field.
		if (echo) value = value.trim();
	});
</script>

{#snippet quickRow()}
	<button type="button" data-testid="quick">Heute</button>
{/snippet}

{#snippet chip()}
	<SmartSuggestion kind="correction" for="code" value="12345678" onaccept={() => {}} />
{/snippet}

<form
	onsubmit={(e) => {
		e.preventDefault();
		submits++;
		onsubmit?.();
	}}
>
	{#if standalone}
		<SmartField
			id="code"
			name="code"
			{problemLook}
			{mask}
			{validate}
			bind:value
			{required}
			{error}
			{errorKey}
			{hint}
			label="Code"
			numeric
			timing={{ problemAtRest }}
			chargeOf={oddRule ? (st) => (st.canonical.length % 2 ? 0 : st.canonical.length / 8) : undefined}
			ringAtRest={oddRule}
			fieldCharge={oddRule ? 'ring' : undefined}
			check={oddRule ? false : check}
			afterLine={quick ? quickRow : undefined}
			bind:ref
			{inputProps}
			{onkeydown}
			onstate={(s) => (fieldState = s)}
		/>
	{:else}
		<FieldGroup label="Code" for="code" {hint} {required} {error} {errorKey}>
			{#snippet children({ describedBy, invalid })}
				<SmartField
					{problemLook}
					bind:this={api}
					id="code"
					name="code"
					{mask}
					{validate}
					bind:value
					{required}
					{describedBy}
					{invalid}
					suggestion={suggest || softStop ? chip : undefined}
					suggestionAnnounce={softStop ? 'Vorschlag: 12345678.' : undefined}
					{softStop}
					afterLine={quick ? quickRow : undefined}
					{check}
					{marks}
					timing={{ acceptIsRest }}
					numeric
					onstate={(s) => {
						fieldState = s;
						onstateSpy?.(s);
					}}
				/>
			{/snippet}
		</FieldGroup>
	{/if}
	{#if bindCharge}
		<Button type="submit" size="cta" chargeFor="code">Weiter</Button>
	{:else}
		<Button type="submit" size="cta" {charge}>Weiter</Button>
	{/if}
	<button type="submit" formnovalidate data-testid="draft">Entwurf</button>
	<button type="button" data-testid="reset" onclick={() => (value = initial)}>Zurücksetzen</button>
</form>
<output data-testid="value">{value}</output>
<output data-testid="verdict">{fieldState?.verdict ?? ''}</output>
<output data-testid="progress">{fieldState?.progress ?? ''}</output>
<output data-testid="submits">{submits}</output>
