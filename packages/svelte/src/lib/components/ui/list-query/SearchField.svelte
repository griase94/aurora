<script lang="ts" module>
	import { nounForms, type ListMessages } from './messages.js';
	import type { ActiveFilterItem, FacetOptionsByKey } from './labels.js';
	import type { Suggestion } from './suggest.js';
	import type { QueryToken } from '../../../engines/query/tokens.js';
	import type { ListQueryContext, ListQueryDef } from '../../../engines/query/types.js';

	export interface SearchFieldProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The list's query definition: its facets, noun and sum. */
		def: ListQueryDef;
		/** What the field shows (the controller's draft). */
		value: string;
		/** Every keystroke (`controller.setDraft`). */
		onValueChange: (value: string) => void;
		/** Enter with no suggestion chosen (`controller.flushSearch`). */
		onSubmit?: () => void;
		/** A suggestion was accepted (the row applies it; see `acceptSuggestion`). */
		onAccept?: (s: Suggestion) => void;
		/** Runtime option labels and the ID resolver for suggestions. */
		suggestOptions?: {
			options?: FacetOptionsByKey;
			resolveId?: (token: QueryToken) => { label: string; href: string } | null;
			/** Facets that offer nothing here (dead in the scope, no choice). */
			exclude?: ReadonlySet<string>;
			/** The quick row's scope counts: an option that holds nothing there is not offered. */
			scopeCounts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
		};
		/** The list query's context: the scope year and today's date. */
		ctx?: ListQueryContext;
		/** The current committed state's filters, so a picked option is not offered again. */
		queryState?: import('../../../engines/query/types.js').ListQueryState;
		/** A query is on its way: the busy dot appears after 400 ms. */
		pending?: boolean;
		/** The match count as a trailing figure inside the field. */
		trailingCount?: string;
		/**
		 * The active filters as tokens inside the field. Backspace at
		 * the start of an empty field removes the last one.
		 */
		tokens?: readonly ActiveFilterItem[];
		/** Called with a token's key to remove it from the query. */
		onRemoveToken?: (key: string) => void;
		/**
		 * `/` focuses the field. Off by default: WCAG 2.1.4 wants a way to turn
		 * a one-key shortcut off, and that switch (a setting,
		 * `setSlashShortcut`) ships with the first route that turns it on.
		 */
		shortcut?: boolean;
		/** At most this many suggestions (6 desktop, 5 phone). */
		maxSuggestions?: number;
		/**
		 * What the typed words find as plain search (the list's live total), or
		 * `'pending'` while a server list is still answering. With it, an open
		 * suggestion list ends in its own row („61 Treffer für „Mueller““,
		 * Enter): the plain path stays in sight, and so does the count the
		 * list covers while it is open.
		 */
		matches?: number | 'pending';
		/**
		 * The list answers what the field says (or the answer failed): the
		 * suggestions step aside a moment later unless the pointer or the
		 * arrow keys are in them, so they never sit over the first rows of a
		 * settled answer, nor over a failed one's line.
		 */
		settled?: boolean;
		/** The input's testid; a list keeps its old one (`member-search`). */
		inputTestId?: string;
		/** The input element, for a host that focuses it (SearchMode, `/`). */
		ref?: HTMLInputElement | null;
		/**
		 * The search landmark's and the field's name; default: the list family's
		 * `searchList` ("Search expenses" in English); a screen with two searches
		 * names them apart.
		 */
		label?: string;
		/** The clear button's testid (ListHead's phone mode keeps `list-head-search-clear`). */
		clearTestId?: string;
		/**
		 * The last rung of the Esc ladder on an empty field. A host mode
		 * (ListHead's phone search) leaves itself here; without it Esc blurs.
		 */
		onEscapeEmpty?: () => void;
		disabled?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * SearchField: „ask in your own words“.
	 *
	 * - A `role="search"` landmark around a `type="search"` field in the one
	 *   field anatomy (FIELD_CLASS), with a 44px clear button and a trailing
	 *   slot for the busy dot (after 400 ms, so a fast answer never flashes).
	 * - The scope hint is built from the def's search fields only („Name,
	 *   E-Mail, Telefon“): the placeholder cannot promise a field the search
	 *   does not look in (a unit test holds every def to it).
	 * - Query understanding: a recognised token (an amount, a range, a date,
	 *   an ID, an option label, a member's name) offers a suggestion; accepted,
	 *   it becomes a visible, removable filter. APG combobox with list
	 *   autocomplete: DOM focus stays in the field, `aria-activedescendant`
	 *   points at the option, ArrowDown enters the list, Enter accepts.
	 *   Plain text only filters: no dropdown noise.
	 * - Esc ladder: close the suggestions, then clear the text, then blur.
	 * - `/` (opt-in, `shortcut`) focuses the field from anywhere that is not
	 *   itself editable and not inside a dialog or a sheet.
	 * - The active option wears the one focus ring, inset over its well,
	 *   while the keyboard moves it: DOM focus stays in the input, so that
	 *   ring is the only cursor (WCAG 2.4.7). The pointer gets the well alone.
	 * - The whole field box is the target: a press on the magnifier or the
	 *   padding focuses the input.
	 */
	import { onMount, untrack } from 'svelte';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { FIELD_SURFACE } from '../field-class/index.js';
	import { cn } from '../../../utils.js';
	import { inPinnedSight } from '../_shared/sticky-line.js';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import { fitPlaceholder, hintLabels, placeholderHint, scopeHint } from './tier.js';
	import { isFigure } from './figure.js';
	import { formatCount, hitsLabel } from './labels.js';
	import { useListFormat } from './use-list-format.js';
	import { lastWord, suggest, SUGGEST_MAX_DESKTOP } from './suggest.js';
	import { readToken } from '../../../engines/query/tokens.js';
	import { searchNarrows } from './row-model.js';
	import { slashShortcutEnabled } from './prefs.js';


	let {
		def,
		value,
		onValueChange,
		onSubmit,
		onAccept,
		suggestOptions = {},
		ctx,
		queryState,
		pending = false,
		trailingCount,
		tokens,
		onRemoveToken,
		shortcut = false,
		maxSuggestions = SUGGEST_MAX_DESKTOP,
		matches,
		inputTestId = 'list-query-search',
		ref = $bindable(null),
		label: labelProp,
		clearTestId = 'list-query-search-clear',
		onEscapeEmpty,
		settled = false,
		disabled = false,
		class: className,
		messages: ownMessages,
	}: SearchFieldProps = $props();
	const lf = useListFormat(() => ownMessages);
	const m = lf.messages;

	const uid = $props.id();
	const listId = `${uid}-suggestions`;
	const hintId = `${uid}-hint`;
	const hint = $derived(scopeHint(def));
	/**
	 * The placeholder names as many searched fields as the rendered field
	 * holds, measured with the input's own font: never truncated, never a
	 * stub beside idle space. Before the first measure (the server render)
	 * the 32-character budget of the narrowest field.
	 */
	let fitted = $state<string | null>(null);
	const shortHint = $derived(fitted ?? placeholderHint(def));
	$effect(() => {
		const input = ref;
		if (!input || typeof ResizeObserver === 'undefined') return;
		const labels = hintLabels(def, { short: true });
		const pen = document.createElement('canvas').getContext('2d');
		if (!pen) return;
		let alive = true;
		const measure = () => {
			if (!alive) return;
			const cs = getComputedStyle(input);
			pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
			const room = input.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 2;
			if (room <= 0) return;
			fitted = fitPlaceholder(labels, (t) => pen.measureText(t).width <= room);
		};
		const ro = new ResizeObserver(measure);
		ro.observe(input);
		void document.fonts?.ready.then(measure);
		return () => {
			alive = false;
			ro.disconnect();
		};
	});
	const label = $derived(labelProp ?? m.searchList(nounForms(def.noun)));

	// ── suggestions ────────────────────────────────────────────────────────
	let open = $state(false);
	let active = $state(-1);
	/** Who moved the cursor: the keyboard shows the ring, the pointer the well. */
	let activeVia = $state<'key' | 'pointer'>('pointer');
	const items = $derived(
		value.trim()
			? suggest(def, value, {
					ctx,
					options: suggestOptions.options,
					resolveId: suggestOptions.resolveId,
					exclude: suggestOptions.exclude,
					scopeCounts: suggestOptions.scopeCounts,
					state: queryState,
					max: maxSuggestions,
					format: lf
				})
			: []
	);
	const expanded = $derived(open && items.length > 0);
	/**
	 * The last word is an amount range (`>100`, `50-100`): it searches no
	 * text, so its offer to become the Betrag filter IS the answer. Enter
	 * takes it, and the list stays open while it is offered (the range offer closed after a second and Enter left a no-op `?q=>100`).
	 */
	const rangeOffer = $derived.by(() => {
		const word = lastWord(value);
		if (!word || !readToken(word, ctx).range) return undefined;
		return items.find((s) => s.kind === 'facet' && s.value.kind === 'money-range');
	});
	/** Whether the typed words search anything: else no „N Treffer für …“ row. */
	const searches = $derived(searchNarrows(def, value, ctx));
	/**
	 * The plain-search row closes the list (it is an option, so the arrows
	 * reach it and Enter on it does what Enter on the field does). It comes
	 * only with suggestions: plain text alone still opens no list. Words that
	 * search nothing get no row: „65 Treffer für „>100““ counted a search
	 * the list does not run.
	 */
	const withAll = $derived(matches !== undefined && searches);
	/** Options the arrows move over: the suggestions, then the plain-search row. */
	const optionCount = $derived(items.length + (withAll ? 1 : 0));
	const typed = $derived(value.trim());

	const optionId = (i: number) => `${uid}-opt-${i}`;
	let announced = $state('');
	$effect(() => {
		// „3 Vorschläge“ once when the list opens, never per keystroke: the
		// count is read untracked, so a list that grows or shrinks while open
		// says nothing new.
		if (expanded) {
			const n = untrack(() => items.length);
			announced = m.suggestionCount({ n, count: formatCount(n, lf.locale) });
		} else announced = '';
	});
	$effect(() => {
		if (active > optionCount - 1) active = optionCount - 1;
	});

	/** The pointer rests in the suggestions: they stay while it reads them. */
	let pointerInside = $state(false);
	/** How long a settled answer leaves the suggestions in place. */
	const SETTLE_CLOSE_MS = 1200;
	$effect(() => {
		// A range offer is the answer, not a hint: it stays (see `rangeOffer`).
		if (!settled || !open || rangeOffer) return;
		const t = setTimeout(() => {
			if (active < 0 && !pointerInside) open = false;
		}, SETTLE_CLOSE_MS);
		return () => clearTimeout(t);
	});

	function accept(s: Suggestion) {
		open = false;
		active = -1;
		onAccept?.(s);
	}

	function onInput(e: Event) {
		const v = (e.currentTarget as HTMLInputElement).value;
		onValueChange(v);
		open = true;
		active = -1;
	}

	/** The plain-search row: the typed words stay a search, the list closes. */
	function acceptAll() {
		open = false;
		active = -1;
		onSubmit?.();
	}

	function clear() {
		onValueChange('');
		onSubmit?.();
		open = false;
		ref?.focus({ preventScroll: inPinnedSight(ref) });
	}

	function onKeydown(e: KeyboardEvent) {
		switch (e.key) {
			case 'ArrowDown':
				if (!items.length) return;
				e.preventDefault();
				open = true;
				activeVia = 'key';
				active = (active + 1) % optionCount;
				break;
			case 'ArrowUp':
				if (!expanded) return;
				e.preventDefault();
				activeVia = 'key';
				active = active <= 0 ? optionCount - 1 : active - 1;
				break;
			case 'Enter': {
				e.preventDefault();
				// No option chosen and the last word is a range: Enter makes it
				// the Betrag filter, never a text search the list ignores.
				const s = expanded && active >= 0 ? items[active] : rangeOffer;
				if (s) accept(s);
				else acceptAll();
				break;
			}
			case 'Escape':
				if (expanded) {
					e.preventDefault();
					e.stopPropagation();
					open = false;
					active = -1;
				} else if (value) {
					e.preventDefault();
					e.stopPropagation();
					clear();
				} else if (onEscapeEmpty) {
					e.preventDefault();
					onEscapeEmpty();
				} else {
					ref?.blur();
				}
				break;
			case 'Backspace':
				if (tokens?.length && onRemoveToken && ref?.selectionStart === 0 && ref.selectionEnd === 0) {
					e.preventDefault();
					onRemoveToken(tokens[tokens.length - 1]!.key);
				}
				break;
		}
	}

	// ── busy dot ───────────────────────────────────────────────────────────
	let busy = $state(false);
	$effect(() => {
		busy = false;
		if (!pending) return;
		const t = setTimeout(() => (busy = true), 400);
		return () => clearTimeout(t);
	});

	// ── `/` shortcut ───────────────────────────────────────────────────────
	function isEditable(el: Element | null): boolean {
		if (!el || !(el instanceof HTMLElement)) return false;
		if (el.isContentEditable) return true;
		const tag = el.tagName;
		return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
	}
	let shortcutOn = $state(false);
	onMount(() => {
		shortcutOn = shortcut && slashShortcutEnabled();
	});
	function onWindowKeydown(e: KeyboardEvent) {
		if (!shortcutOn || disabled || e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
		const at = document.activeElement;
		if (isEditable(at)) return;
		// A dialog or a sheet owns its keys: `/` never pulls focus out of one.
		if (at?.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return;
		e.preventDefault();
		ref?.focus();
		ref?.select();
	}

	const tokenMode = $derived(tokens !== undefined);

	/** A press anywhere in the box but on a button focuses the input. */
	function onBoxPointerDown(e: PointerEvent) {
		if (disabled || e.button !== 0) return;
		const t = e.target as HTMLElement;
		if (t === ref || t.closest('button')) return;
		e.preventDefault();
		ref?.focus();
	}
</script>

<svelte:window onkeydown={onWindowKeydown} />

<form
	role="search"
	aria-label={label}
	class={cn('@container/sf relative min-w-0', className)}
	data-slot="search-field"
	onsubmit={(e) => {
		e.preventDefault();
		onSubmit?.();
	}}
>
	<!-- The box is the target (pointer only: the input is the keyboard's). -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={cn(
			FIELD_SURFACE,
			'flex min-h-11 cursor-text items-center gap-1.5 pe-1 ps-3 has-[input:focus-visible]:focus-ring pointer-fine:min-h-10',
			// 44 on touch, 40 with a fine pointer: the row's one box
			// height, the same as its switch, sort and tools.
			tokenMode ? 'flex-wrap py-1' : 'h-11 pointer-fine:h-10',
			disabled && 'cursor-not-allowed border-hairline bg-(--au-field-disabled-ground)'
		)}
		onpointerdown={onBoxPointerDown}
	>
		<Search class="size-4 shrink-0 text-ink-500" aria-hidden="true" strokeWidth={2} />
		{#if tokenMode && tokens}
			{#each tokens as t (t.key)}
				<span
					class="inline-flex min-h-7 max-w-full min-w-0 items-center gap-1 rounded-full bg-brand-tint ps-2.5 pe-0.5 text-body text-(--au-selected-text)"
					data-testid="list-query-token-{t.key}"
					title={t.full}
				>
					{#if t.flag}
						<!-- A flag is its statement („Beleg fehlt“), never „Beleg fehlt: ja“. -->
						<span class="min-w-0 truncate font-semibold">{t.label}</span>
					{:else}
						<span class="shrink-0">{t.label}:</span>
						<span class={['min-w-0 font-semibold', isFigure(t.value) ? 'leading-tight' : 'truncate']}>{t.value}</span>
					{/if}
					<button
						type="button"
						class="hit-area grid size-6 shrink-0 place-items-center rounded-full hover:bg-[color-mix(in_oklab,currentColor_14%,transparent)] focus-visible:focus-ring"
						aria-label={m.removeFilter(t.label)}
						onclick={() => onRemoveToken?.(t.key)}
					>
						<X class="size-3.5" aria-hidden="true" strokeWidth={2.25} />
					</button>
				</span>
			{/each}
		{/if}
		<!-- Without tokens the input may shrink to 3ch, so at 200 % text on a
		     320 phone the clear button stays inside the box; with
		     tokens it keeps 8ch to type the next one into. -->
		<!-- The field box around the icon, the tokens and this input draws the
		     focus-ring (has-[input:focus-visible]); the input's own outline
		     would be a second ring inside it. In forced colours the base
		     layer's `:focus-visible` outline is `!important` in a layer, which
		     only an element-attached `!important` outranks: hence the inline
		     `outline-style`. -->
		<input
			bind:this={ref}
			type="search"
			role="combobox"
			aria-label={label}
			aria-describedby={hintId}
			aria-autocomplete="list"
			aria-expanded={expanded}
			aria-controls={listId}
			aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
			autocomplete="off"
			spellcheck="false"
			enterkeyhint="search"
			maxlength={200}
			{disabled}
			{value}
			placeholder={tokenMode && tokens?.length ? m.searchMorePlaceholder : shortHint || m.searchPlaceholder}
			title={hint ? m.searchesIn(hint) : undefined}
			class="{tokenMode ? 'h-8.5 min-w-[8ch] pointer-fine:h-7.5' : 'h-full min-w-[3ch]'} flex-1 truncate bg-transparent text-base text-foreground focus-visible:[outline:none] placeholder:text-placeholder disabled:cursor-not-allowed pointer-fine:text-lead [&::-webkit-search-cancel-button]:hidden"
			style:outline-style|important="none"
			data-testid={inputTestId}
			data-slot="search-input"
			oninput={onInput}
			onkeydown={onKeydown}
			onfocus={() => (open = true)}
			onblur={() => (open = false)}
		/>
		{#if busy}
			<span class="lq-dot mx-1 size-1.5 shrink-0 rounded-full bg-ink-500" aria-hidden="true" data-testid="list-query-busy"></span>
		{/if}
		{#if trailingCount !== undefined}
			<!-- Below 18rem of field the count steps out of the box to the line
			     under it: in the box it pushed the clear button off the screen
			     (200 % at 390). 18rem is a 320 phone's whole field at
			     100 % text, so at normal text the count stays in the box on
			     every phone, and from about 125 % on a 390 one it steps out
			     (22rem moved it on 360 and 375 at 100 %). -->
			<span class="shrink-0 px-1 text-meta font-medium text-placeholder tabular-nums @max-[18rem]/sf:hidden" data-testid="list-query-field-count">{trailingCount}</span>
		{/if}
		{#if value}
			<button
				type="button"
				class="{tokenMode ? 'size-8.5 pointer-fine:size-7.5' : 'size-9'} hit-area grid shrink-0 place-items-center rounded-control text-ink-500 hover:bg-(--_field-plate) hover:text-ink-900 focus-visible:focus-ring"
				aria-label={m.clearSearch}
				data-testid={clearTestId}
				data-slot="search-clear"
				onclick={clear}
			>
				<X class="size-4" aria-hidden="true" strokeWidth={2} />
			</button>
		{/if}
	</div>
	{#if trailingCount !== undefined}
		<!-- The same count, for a narrow field only: the two never show at
		     once, so a reader meets exactly one. -->
		<p class="hidden px-1 pt-1 text-meta font-medium text-ink-500 tabular-nums @max-[18rem]/sf:block" data-testid="list-query-field-count-below">{trailingCount}</p>
	{/if}
	<p id={hintId} class="sr-only">{hint ? m.searchesInSentence(hint) : ''}{items.length ? ` ${m.arrowToSuggestions}` : ''}</p>
	<p class="sr-only" aria-live="polite">{announced}</p>

	<ul
		id={listId}
		role="listbox"
		aria-label={m.suggestionsLabel}
		hidden={!expanded}
		onpointerenter={() => (pointerInside = true)}
		onpointerleave={() => (pointerInside = false)}
		class="absolute inset-x-0 top-[calc(100%+4px)] z-50 flex flex-col rounded-surface bg-popover p-1 shadow-elev-3 forced-colors:border forced-colors:border-[CanvasText]"
		data-aurora-plane="overlay"
		data-testid="list-query-suggestions"
	>
		{#each items as s, i (s.id)}
			<!-- Keys arrive through the input (aria-activedescendant); a row is pointer-only. -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li
				id={optionId(i)}
				role="option"
				aria-selected={i === active}
				data-active={i === active ? activeVia : undefined}
				data-testid="list-query-suggestion-{i}"
				class="group flex min-h-11 cursor-default items-center gap-2 rounded-inner px-3 py-1.5 text-body text-ink-900 select-none data-active:bg-muted data-[active=key]:outline-2 data-[active=key]:-outline-offset-2 data-[active=key]:outline-(--ring) pointer-fine:min-h-10 forced-colors:data-active:forced-color-adjust-none forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText] forced-colors:data-[active=key]:outline-[HighlightText]"
				onpointerdown={(e) => e.preventDefault()}
				onclick={() => accept(s)}
				onmousemove={() => {
					activeVia = 'pointer';
					active = i;
				}}
				onmouseleave={() => {
					// A pointer that leaves takes its cursor along: Enter then
					// submits the typed words, never a suggestion it hovered.
					if (activeVia === 'pointer') active = -1;
				}}
			>
				<!-- Not marked: a suggestion's news is what it adds, not what was typed (Baymard). -->
				<!-- The detail line tells namesakes apart (two „Anna Mueller“: one
				     e-mail, one without): a person is picked, never guessed. -->
				<!-- The hint stands on the label's line, so the detail below runs
				     the row's whole width. It holds one line and its end truncates:
				     the short fact leads („seit 2019“), a long e-mail trails. -->
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="flex min-w-0 items-baseline gap-2">
						<span class="line-clamp-2 min-w-0 flex-1 font-medium break-words tabular-nums">{s.label}</span>
						<!-- On the forced Highlight fill the hint follows HighlightText (the
						     row opts out of forcing, so a grey would stay grey). -->
						<span class="shrink-0 text-meta text-ink-500 forced-colors:group-data-active:text-[HighlightText]">{s.hint}</span>
					</span>
					{#if s.detail}<span class="truncate text-meta text-ink-500 forced-colors:group-data-active:text-[HighlightText]" data-testid="list-query-suggestion-detail">{s.detail}</span>{/if}
				</span>
			</li>
		{/each}
		{#if withAll}
			{@const i = items.length}
			<!-- The plain path, last and apart: what Enter does with no
			     suggestion chosen, and the live count the open list covers. -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li
				id={optionId(i)}
				role="option"
				aria-selected={i === active}
				data-active={i === active ? activeVia : undefined}
				data-testid="list-query-suggestion-all"
				class="group relative mt-1 flex min-h-11 cursor-default items-center gap-2 rounded-inner px-3 py-1.5 text-body text-ink-700 select-none before:pointer-events-none before:absolute before:inset-x-3 before:-top-[3px] before:h-px before:bg-hairline data-active:bg-muted data-active:text-ink-900 data-[active=key]:outline-2 data-[active=key]:-outline-offset-2 data-[active=key]:outline-(--ring) pointer-fine:min-h-10 forced-colors:before:bg-[CanvasText] forced-colors:data-active:forced-color-adjust-none forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText] forced-colors:data-[active=key]:outline-[HighlightText]"
				onpointerdown={(e) => e.preventDefault()}
				onclick={acceptAll}
				onmousemove={() => {
					activeVia = 'pointer';
					active = i;
				}}
				onmouseleave={() => {
					if (activeVia === 'pointer') active = -1;
				}}
			>
				<span class="min-w-0 flex-1 truncate">
					{#if matches === 'pending'}
						{m.searchingFor(typed)}
					{:else}
						<span class="font-semibold text-ink-900 tabular-nums forced-colors:group-data-active:text-[HighlightText]">{hitsLabel(matches ?? 0, lf)}</span>
						{m.forQuery(typed)}<span class="sr-only">{m.showInList}</span>
					{/if}
				</span>
				<!-- The key it answers to, for a keyboard; a finger just taps the row
				     (a phone, or any coarse pointer). -->
				<kbd
					class="pointer-events-none flex h-5 shrink-0 items-center gap-1 rounded-inner bg-secondary px-1.5 font-sans text-micro font-medium text-ink-500 shadow-[inset_0_-1px_0_var(--hairline)] max-md:hidden pointer-coarse:hidden forced-colors:border forced-colors:border-[CanvasText]"
					aria-hidden="true"
					><CornerDownLeft class="size-3" strokeWidth={2} />Enter</kbd
				>
			</li>
		{/if}
	</ul>
</form>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.lq-dot {
			animation: lq-pulse 1s ease-in-out infinite;
		}
	}
	@keyframes lq-pulse {
		50% {
			opacity: 0.25;
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.lq-dot {
				animation: none;
			}
		}
		@media (forced-colors: active) {
			.lq-dot {
				background: CanvasText;
			}
		}
	}
</style>
