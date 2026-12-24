<script lang="ts">
	/**
	 * EntityFacet: pick a member, a customer or a project out of hundreds.
	 *
	 * An inline combobox (the Combobox's grammar without its popover, because
	 * the host already is one): a search input that keeps DOM focus, a
	 * listbox driven by `aria-activedescendant`, ArrowUp/Down to move, Enter
	 * to pick. With nothing typed it offers the picks already made and the
	 * recent ones; typed, the first eight names that hold every word
	 * (folded: „mueller“ finds Müller). A long name wraps to two lines; an
	 * option's `detail` (the Eintritt, an e-mail) stands quietly under it on
	 * one line, so namesakes are told apart: the short fact leads and stays
	 * whole, a long e-mail trails and ends in an ellipsis.
	 *
	 * - Nothing is active at rest: the cursor appears with the first arrow
	 *   key or the pointer, so an offered name never reads as already picked.
	 *   The keyboard's cursor wears the one focus ring inset over its
	 *   well; DOM focus stays in the input, so that ring is the indicator.
	 * - The listbox exists only while it holds options. „Kein Treffer …“ and
	 *   the first-use line are a sentence beside it, tied to the input with
	 *   `aria-describedby` (a listbox may hold options only).
	 * - Every offered name shows it can be picked at rest: an empty ring (a
	 *   circle for one, a box for several) that fills when picked, and the
	 *   hover well. The ring column stands on the facet's content edge, as a
	 *   checkbox list's does; the names and the notes share the second edge.
	 * - A polite status says what the typing found („3 Treffer“, „Kein
	 *   Treffer …“), 500 ms after the last key and never on mount.
	 */
	import Check from '@lucide/svelte/icons/check';
	import Search from '@lucide/svelte/icons/search';
	import { FIELD_CLASS } from '../field-class/index.js';
	import { onDestroy } from 'svelte';
	import { cn } from '../../../utils.js';
	import { foldDe } from '../../../engines/query/fold.js';
	import type { FacetBodyProps } from './facet-body.js';
	import type { FacetOption } from '../../../engines/query/types.js';
	import { formatCount } from './labels.js';
	import { useListFormat } from './use-list-format.js';

	const MATCH_MAX = 8;
	/**
	 * At most this many people in the list's scope: the facet names them at
	 * rest, with their counts, above an empty field („Tipp einen Namen“ over a scope of eight payers made the first-timer guess who exists).
	 */
	const FEW_MAX = 20;

	let { facet, value, onChange, options = [], recent = [], counts, idPrefix, messages: ownMessages }: FacetBodyProps = $props();
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;

	const multiple = $derived(facet.kind === 'entity' && facet.multiple === true);
	const selected = $derived(value?.kind === 'entity' ? value.ids : []);

	let query = $state('');
	/** -1 at rest: no option is the cursor until a key or the pointer moves it. */
	let active = $state(-1);
	let activeVia = $state<'key' | 'pointer'>('key');
	const listId = $derived(`${idPrefix}-list`);
	const noteId = $derived(`${idPrefix}-note`);

	const shown = $derived.by<{ title: string; items: FacetOption[] }>(() => {
		const words = foldDe(query.trim()).split(/\s+/).filter(Boolean);
		if (words.length === 0) {
			const inScope = counts
				? options
						.filter((o) => (counts[o.value] ?? 0) > 0)
						.sort((a, b) => (counts[b.value] ?? 0) - (counts[a.value] ?? 0) || a.label.localeCompare(b.label, lf.locale))
				: [];
			if (counts && inScope.length > 0 && inScope.length <= FEW_MAX) {
				const picked = selected
					.filter((id) => !inScope.some((o) => o.value === id))
					.map((id) => options.find((o) => o.value === id))
					.filter((o): o is FacetOption => o !== undefined);
				return { title: t.inThisList, items: [...picked, ...inScope] };
			}
			const ids = [...selected, ...recent.filter((r) => !selected.includes(r))];
			const items = ids
				.map((id) => options.find((o) => o.value === id))
				.filter((o): o is FacetOption => o !== undefined)
				.slice(0, MATCH_MAX);
			return { title: items.length ? t.recentlyPicked : '', items };
		}
		const items = options.filter((o) => {
			const name = foldDe(o.label);
			return words.every((w) => name.includes(w));
		});
		return { title: '', items: items.slice(0, MATCH_MAX) };
	});
	const hasItems = $derived(shown.items.length > 0);
	const note = $derived(
		hasItems ? '' : query.trim() ? t.noMatchFor(query.trim()) : t.typeAName
	);

	/** The keys mark an option without moving focus, so nothing scrolls it into view by itself. */
	$effect(() => {
		if (active < 0 || activeVia !== 'key') return;
		document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
	});

	const optionId = (i: number) => `${idPrefix}-opt-${i}`;

	// ── what the typing found, for a screen reader ─────────────────────────
	let said = $state('');
	let sayTimer: ReturnType<typeof setTimeout> | null = null;
	let typed = false;
	$effect(() => {
		const q = query.trim();
		const n = shown.items.length;
		const text = !q ? '' : hasItems ? t.hits({ n, count: formatCount(n, lf.locale) }) : note;
		if (!typed) return;
		if (sayTimer) clearTimeout(sayTimer);
		sayTimer = setTimeout(() => {
			sayTimer = null;
			said = text;
		}, 500);
	});
	onDestroy(() => {
		if (sayTimer) clearTimeout(sayTimer);
	});

	$effect(() => {
		if (active > shown.items.length - 1) active = shown.items.length - 1;
	});

	function pick(id: string) {
		if (multiple) {
			const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
			onChange(next.length ? { kind: 'entity', ids: next } : null);
		} else {
			onChange(selected.includes(id) ? null : { kind: 'entity', ids: [id] });
		}
	}

	function onKeydown(e: KeyboardEvent) {
		const n = shown.items.length;
		switch (e.key) {
			case 'ArrowDown':
				e.preventDefault();
				activeVia = 'key';
				if (n) active = (active + 1) % n;
				break;
			case 'ArrowUp':
				e.preventDefault();
				activeVia = 'key';
				if (n) active = active <= 0 ? n - 1 : active - 1;
				break;
			case 'Enter': {
				const opt = shown.items[active];
				if (opt) {
					e.preventDefault();
					pick(opt.value);
				}
				break;
			}
		}
	}
</script>

<div class="flex flex-col gap-2" data-slot="entity-facet">
	<div class="relative">
		<Search
			class="pointer-events-none absolute top-1/2 start-2 size-4 -translate-y-1/2 text-ink-500"
			aria-hidden="true"
			strokeWidth={2}
		/>
		<input
			type="search"
			role="combobox"
			bind:value={query}
			aria-expanded={hasItems}
			aria-controls={hasItems ? listId : undefined}
			aria-autocomplete="list"
			aria-activedescendant={hasItems && active >= 0 ? optionId(active) : undefined}
			aria-describedby={note ? noteId : undefined}
			aria-label={t.searchFacet(facet.label)}
			placeholder={t.namePlaceholder}
			autocomplete="off"
			class={cn(FIELD_CLASS, 'w-full ps-[31px] [&::-webkit-search-cancel-button]:hidden')}
			data-testid="{idPrefix}-search"
			oninput={() => {
				typed = true;
				active = -1;
			}}
			onkeydown={onKeydown}
			onblur={() => (active = -1)}
		/>
	</div>
	{#if shown.title}
		<!-- On the names' edge (32px, where the typed text starts too): the
		     heading names them, and the facet keeps two left edges, the box and
		     the text (audit). -->
		<p class="ps-8 text-meta text-ink-500" id="{idPrefix}-title">{shown.title}</p>
	{/if}
	{#if hasItems}
		<ul
			id={listId}
			role="listbox"
			aria-multiselectable={multiple}
			aria-label={shown.title || facet.label}
			class="flex flex-col"
		>
			{#each shown.items as opt, i (opt.value)}
				{@const on = selected.includes(opt.value)}
				<!-- Keys arrive through the input (aria-activedescendant); the row is pointer-only. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={optionId(i)}
					role="option"
					aria-selected={on}
					data-active={i === active ? activeVia : undefined}
					data-testid="{idPrefix}-option-{opt.value}"
					class={cn(
						'group -mx-2 flex min-h-11 cursor-default items-center gap-3 rounded-inner px-2 py-1.5 text-body select-none hover:bg-muted pointer-fine:min-h-10',
						'data-active:bg-muted data-active:text-ink-900',
						'data-[active=key]:outline-2 data-[active=key]:-outline-offset-2 data-[active=key]:outline-(--ring)',
						'forced-colors:data-active:forced-color-adjust-none forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText]',
						on ? 'font-medium text-ink-900' : 'text-ink-700'
					)}
					onclick={() => pick(opt.value)}
					onmousemove={() => {
						activeVia = 'pointer';
						active = i;
					}}
					onmouseleave={() => {
						if (activeVia === 'pointer') active = -1;
					}}
				>
					<span
						class={cn(
							// The Checkbox's own mark (20px, the same edge), so Mitglied and
							// Kategorie read as one instrument in the rail.
							'grid size-5 shrink-0 place-items-center border-[length:var(--au-edges-mark-width,1.5px)] forced-colors:forced-color-adjust-none',
							multiple ? 'rounded-inner' : 'rounded-full',
							on
								? 'border-primary bg-primary text-primary-foreground forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]'
								: 'border-(--control-border) bg-card forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]'
						)}
						aria-hidden="true"
						data-slot="entity-mark"
					>
						{#if on}<Check class="size-3.5" strokeWidth={3} />{/if}
					</span>
					<!-- The detail tells namesakes apart (the Eintritt, an e-mail):
					     two „Anna Mueller“ are two people, never a guess. -->
					<span class="flex min-w-0 flex-1 flex-col">
						<span class="line-clamp-2">{opt.label}</span>
						{#if opt.detail}<span
								class="truncate text-meta font-normal text-ink-500 forced-colors:group-data-active:text-[HighlightText]"
								data-testid="{idPrefix}-detail">{opt.detail}</span
							>{/if}
					</span>
					{#if counts && counts[opt.value] !== undefined}
						<span
							class="shrink-0 text-meta font-medium text-ink-500 tabular-nums forced-colors:group-data-active:text-[HighlightText]"
							data-testid="{idPrefix}-count">{formatCount(counts[opt.value] ?? 0, lf.locale)}</span
						>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p id={noteId} class="ps-8 py-2 text-body text-ink-500" data-testid="{idPrefix}-note">{note}</p>
	{/if}
	<p class="sr-only" role="status" data-testid="{idPrefix}-status">{said}</p>
</div>
