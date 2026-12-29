<script lang="ts">
	import { DEV } from 'esm-env';
	/**
	 * FieldLine — the one live line under a field.
	 *
	 * A VOICE change crossfades in ONE grid cell (the old one fades out first,
	 * instant under reduced motion); a new text in the same voice (a countdown,
	 * an updated problem) replaces the text in place, so typing never flickers.
	 *
	 * No layout shift while the person is in the field (doctrine 12): the line
	 * reserves `reserve` rows (one chip row, 28 px, then one text row each). In
	 * a form it reserves what the pitch leaves (form-rhythm.css: one text row at
	 * the regular pitch, none at the tight one), and a chip row draws over the
	 * free room under it instead of opening a taller one. While
	 * `hold` is on (focused) the line keeps the height it had when focus came,
	 * and a sentence that needs more rows is clamped to them with an ellipsis
	 * (the whole sentence stays in the DOM, so the description reads it all).
	 * Only content marked `grow` (a problem the person asked for: leave,
	 * submit, the server) may make it taller, and it does not shrink back
	 * while the person is still in the field. Without focus it simply fits.
	 *
	 * Rendered by FieldGroup when a smart field claims its line, and by a
	 * SmartField standing alone. Tokens only.
	 */
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import './form-rhythm.css';
	import { flushSync, untrack, type Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import {
		LINE_OVERFLOW,
		REST_KEY,
		lineMetrics,
		onTextMetricsChange,
		type FieldLineContent,
		type LineOverflow
	} from './field-line.js';

	let {
		id,
		forId,
		content,
		hint,
		hintSnippet,
		hinted,
		kept,
		hold = false,
		reserve = true,
		slot = 'field-hint',
		roomBelow = false,
		restFloor = true,
		movesHint = false,
		overflow = LINE_OVERFLOW
	}: {
		id: string;
		/** The control's id: marks the line as the field's own (a chip click is not a leave). */
		forId: string;
		content: FieldLineContent | null;
		/** Static hint shown when no voice speaks. */
		hint?: string;
		/** A hint with markup (FieldGroup `hint` as a snippet); wins over `hint`. */
		hintSnippet?: Snippet;
		/** The field has a hint that comes with `content` (default: `hint` or `hintSnippet` is given): the gap below it stays whole, whatever stands in its place. */
		hinted?: boolean;
		/** The hint that stays beside a problem the person asked for (`keepHint`): in its place under the field, the problem below it. Give it at rest too, so it is one element that never fades. */
		kept?: string | Snippet;
		hold?: boolean;
		/** Rows to reserve (true = 1, false/0 = none) so a voice appearing never moves the page. */
		reserve?: boolean | number;
		slot?: 'field-hint' | 'field-error';
		/**
		 * The field's resting row stands under this line: the line is as tall as
		 * its sentence, so the row reads as part of the field, and a chip row in
		 * the line draws into that row's room (the resting row steps aside).
		 */
		roomBelow?: boolean;
		/** A voice keeps at least the height of the hint it replaces; off while that hint stands elsewhere. */
		restFloor?: boolean;
		/** The caller draws the hint elsewhere beside a problem (`PostcodeCity`): it changes places without a fade, so it never blinks or stands there twice. */
		movesHint?: boolean;
		/** What a sentence that does not fit even in its short form does. */
		overflow?: LineOverflow;
	} = $props();

	let el = $state<HTMLElement>();
	/** The height kept while focused (px); 0 when not holding. */
	let held = $state(0);
	/** How many text rows fit in `held` (the clamp while focused). */
	let fitRows = $state(1);
	const rows = $derived(reserve === true ? 1 : reserve === false ? 0 : Math.max(0, reserve));
	// Read at transition time, so a live change of the setting is followed.
	const dur = (ms: number) =>
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
			? 0
			: ms;

	// The outgoing voice leaves the tab order the moment it starts fading: a
	// Tab within its 150 ms must not land on a chip that is going away (it is
	// the field's own, so it would swallow the leave). Focus inside it goes
	// back to the field first, so becoming inert is never a blur to nowhere.
	function exit(node: Element, params: { duration: number }) {
		const cell = node as HTMLElement;
		if (cell.contains(document.activeElement))
			document.getElementById(forId)?.focus({ preventScroll: true });
		cell.inert = true;
		// …and out of the description: aria-describedby reads the line's text,
		// which would otherwise be „old sentence new sentence" for the fade.
		cell.setAttribute('aria-hidden', 'true');
		return fade(node, params);
	}
	// The incoming voice waits until the outgoing one is mostly gone: two
	// sentences never overprint each other for the whole fade.
	const OUT_MS = 110;
	const IN_MS = 140;

	/** The kept hint stands for itself: no voice speaks (a field on its own sends its hint as one, under this key). */
	const hinting = $derived(!!kept && (!content || content.key === 'hint'));
	const shown = $derived<FieldLineContent | null>(
		hinting ? null : content ??
			(hintSnippet
				? { key: 'hint:snippet', tone: 'idle', snippet: hintSnippet }
				: hint
					? { key: `hint:${hint}`, tone: 'idle', text: hint }
					: null)
	);
	/**
	 * A problem arrives with the edge that marks it: the old voice goes at
	 * once and the sentence starts fading in in the same frame as the red
	 * edge and aria-invalid, so the field never shows red with no reason
	 * under it.
	 */
	const problemNow = $derived(shown?.tone === 'critical' || shown?.tone === 'warn');
	/** The hint is back, all of it at once: a sentence still fading under it would push the form down for that moment. */
	const hintNow = $derived(hinting || (movesHint && !!shown?.key.startsWith('hint')));
	/** Only beside a sentence that may take a row (`grow`): what comes while someone types moves nothing, so it takes the hint's place. */
	const beside = $derived(!!kept && problemNow && !!shown?.grow && !shown.snippet);
	const keptNow = $derived(hinting || beside);

	// A held sentence that does not fit its rows first steps to its short
	// form; one that does not fit even then grows the line (line-overflow
	// `grow`: text spacing or large text set by the reader) or is clamped.
	let useShort = $state(false);
	let overflowGrow = $state(false);
	const textKey = $derived(`${shown?.key ?? ''}\u0000${shown?.text ?? ''}`);
	// The fit is a measurement, so it is taken again whenever what it measured
	// changes under a sentence already shown: the line's width (a rotation, a
	// split view, browser zoom), a late web font, or text spacing a reader
	// applies after load (WCAG 1.4.12). Each bumps `refit`, which resets the
	// short form and the grow and measures again.
	let refit = $state(0);
	$effect(() => {
		if (!el) return;
		const node = el;
		let last = lineMetrics(node);
		const check = () => {
			const now = lineMetrics(node);
			if (now === last) return;
			last = now;
			refit++;
			// Reset and re-measure before this frame paints: a late web font
			// (any face, anywhere on the page) refits every line, and the long
			// sentence showed for one frame before its short form came back
			// (a capture caught it on one load in three).
			flushSync();
		};
		const off = onTextMetricsChange(check);
		let raf = 0;
		const ro =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						cancelAnimationFrame(raf);
						raf = requestAnimationFrame(check);
					});
		ro?.observe(node);
		return () => {
			off();
			ro?.disconnect();
			cancelAnimationFrame(raf);
		};
	});
	$effect(() => {
		void textKey;
		void refit;
		untrack(() => {
			useShort = false;
			overflowGrow = false;
		});
	});
	const shownText = $derived(useShort && shown?.short ? shown.short : shown?.text);
	const grow = $derived(!!shown?.grow || overflowGrow);

	// A sentence that may grow (a leave or submit problem, nothing held) still
	// takes its short form first when the long one would wrap past its rows:
	// half a phone column said „Das liegt in der Zukunft." on two rows only
	// because it was typed instead of prefilled.
	$effect(() => {
		void shownText;
		void refit;
		if (!el || held || useShort || !shown?.short || !shown.text || shown.snippet) return;
		const node = el;
		// The incoming voice is the LAST live cell: during a crossfade the
		// outgoing one is still in the DOM, and measuring it (a one-row echo)
		// kept a two-row sentence long after a re-measure.
		const fits = () => {
			const cells = node.querySelectorAll<HTMLElement>('.smart-line-cell:not([inert])');
			const span = cells[cells.length - 1]?.querySelector<HTMLElement>('.smart-line-text > span');
			if (!span || !span.getClientRects().length) return null;
			const lh = parseFloat(getComputedStyle(node).lineHeight) || 16.8;
			return span.getBoundingClientRect().height <= lh * Math.max(1, rows) + 1;
		};
		// Effects run after the DOM update, so the line measures at once and
		// the long sentence is never painted where it does not fit.
		if (fits() === false) {
			useShort = true;
			return;
		}
		// A fit taken before the line's final width (specimen CSS that lands
		// late, a cell still arriving) is checked again a frame later.
		const raf = requestAnimationFrame(() => {
			if (fits() === false) useShort = true;
		});
		return () => cancelAnimationFrame(raf);
	});

	// A held sentence that does not fit is clamped (zero shift while typing),
	// but never silently: `data-clamped` for checks, a console warning in dev.
	// The ruling is that sentences fit one line in the narrowest field they
	// ship in (lineRows for two).
	let clamped = $state(false);
	/** How far a chip row may draw below the line's own rows, px: into the room before the next label. */
	const CHIP_ROOM = 9;
	$effect(() => {
		void shown;
		void shownText;
		void held;
		void fitRows;
		void refit;
		if (!el || !held || grow || (!shown?.text && !shown?.snippet)) {
			clamped = false;
			return;
		}
		const node = el;
		const raf = requestAnimationFrame(() => {
			const cells = node.querySelectorAll<HTMLElement>('.smart-line-cell:not([inert])');
			const cell = cells[cells.length - 1];
			// A chip row cannot be clamped: it overflows the held height instead
			// (paints over what follows). Flag that just the same.
			const span = cell?.querySelector<HTMLElement>('.smart-line-text > span');
			// A chip row: what it DRAWS against the held box. Its scrollHeight
			// also counts the chips' vertical margins, which a row cancels with a
			// negative margin of its own (PostcodeCity), and flagged an empty
			// 3 px as overflow.
			const drawnBottom = () => {
				let bottom = -Infinity;
				for (const e of cell!.querySelectorAll<HTMLElement>('*')) {
					if (e.childElementCount) continue;
					const r = e.getBoundingClientRect();
					if (r.width && r.height) bottom = Math.max(bottom, r.bottom);
				}
				return bottom;
			};
			const over = shown?.snippet
				? !roomBelow && !!cell && drawnBottom() > node.getBoundingClientRect().bottom + CHIP_ROOM + 1
				: !!span && span.scrollHeight > span.clientHeight + 1;
			if (over && !shown?.snippet && shown?.short && !useShort) {
				useShort = true;
				return;
			}
			if (over && !shown?.snippet && overflow === 'grow') {
				overflowGrow = true;
				clamped = false;
				return;
			}
			// A problem or a refusal cut before its recovery is a defect, not a
			// style note: a clamped line must never lose the negation or the action.
			const problem =
				shown?.tone === 'warn' || shown?.tone === 'critical' || shown?.key === 'refusal';
			// A specimen that shows a clamp on purpose
			// opts out with `data-line-guard-off` on an ancestor.
			if (over && !clamped && DEV && !node.closest('[data-line-guard-off]'))
				(problem ? console.error : console.warn)(
					`[FieldLine ${forId}] held ${problem ? 'PROBLEM ' : ''}content does not fit while focused: "${(cell?.textContent ?? '').trim()}". ` +
						'Keep line content to one row in the narrowest field it ships in, give it a short form, or reserve rows (lineRows).'
				);
			clamped = over;
		});
		return () => cancelAnimationFrame(raf);
	});

	// The DESCRIPTION is a plain sentence. For a chip row the line's id moves
	// to a hidden sentence („Meintest du max@gmail.com?"), so aria-describedby
	// never reads the buttons' names („Ändern in … Nein, passt so"); the chips
	// stay outside the described subtree, reachable as buttons.
	let chipSentence = $state('');
	$effect(() => {
		const c = shown;
		if (!c?.snippet || !el) {
			chipSentence = '';
			return;
		}
		if (c.describe !== undefined) {
			chipSentence = c.describe;
			return;
		}
		const node = el;
		const raf = requestAnimationFrame(() => {
			const cells = node.querySelectorAll<HTMLElement>('.smart-line-cell:not([inert])');
			const cell = cells[cells.length - 1];
			if (!cell) return;
			const copy = cell.cloneNode(true) as HTMLElement;
			copy.querySelectorAll('button').forEach((b) => b.replaceWith(b.textContent ?? ''));
			chipSentence = (copy.textContent ?? '').replace(/\s+/g, ' ').replace(/\s+([?.!,])/g, '$1').trim();
		});
		return () => cancelAnimationFrame(raf);
	});

	/**
	 * The hint's height at rest. A voice that replaces it (a one-row error
	 * under a two-row sign caption) keeps at least those rows, so the row
	 * below never moves up for it (the cap error lifted „Bezahlt am" by 5 px at 390). Read only while the hint shows and nothing is held.
	 */
	let restH = $state(0);
	/** A voice speaks: neither the hint nor the field's resting row. */
	const speaking = $derived(!hinting && !!content && content.key !== REST_KEY);
	/**
	 * The line holds the field's resting row, or a voice that took its place:
	 * chips keep the whole gap to the next label, and that does not change
	 * while the voice speaks or the line is held.
	 */
	let restIsRow = $state(false);
	const roomy = $derived(content?.key === REST_KEY || restIsRow);
	/** The resting row left the line for a row of its own below: its height went along, and the sentence stands close to it. */
	const restLeft = $derived(roomBelow && restIsRow);
	$effect(() => {
		if (!speaking && !held) restIsRow = content?.key === REST_KEY;
	});
	$effect(() => {
		if (speaking || !el) return;
		const node = el;
		const read = () => {
			const cells = [...node.querySelectorAll<HTMLElement>(':scope > .smart-line-cell')];
			// A voice that is still fading out is no part of the rest: a chip row
			// that had just gone kept its height under the next sentence.
			restH = cells.some((c) => c.inert)
				? Math.max(
						reservedHeight(node),
						node.querySelector(':scope > .smart-line-kept')?.getBoundingClientRect().height ?? 0,
						...cells.filter((c) => !c.inert).map((c) => c.getBoundingClientRect().height)
					)
				: node.getBoundingClientRect().height;
		};
		read();
		if (typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(read);
		ro.observe(node);
		return () => ro.disconnect();
	});

	function reservedHeight(node: HTMLElement): number {
		if (!rows) return 0;
		const cs = getComputedStyle(node);
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		const raw = cs.getPropertyValue('--smart-line-min').trim();
		const min = Number.isFinite(parseFloat(raw)) ? parseFloat(raw) * (raw.endsWith('rem') ? rem : 1) : 1.75 * rem;
		const narrow = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 359.98px)').matches;
		// As in the CSS below: a form that keeps no room for one sentence keeps none for a second.
		const n = min < 0.9875 * rem ? 1 : narrow && !roomBelow ? Math.max(rows, 2) : rows;
		// The resting row (quick picks) is at least its own height, as in the CSS.
		return Math.max(node.hasAttribute('data-rest') ? 1.75 * rem : 0, min + (n - 1) * 1.05 * rem);
	}

	/**
	 * Grown content (a paste question, a sentence past its short form) may
	 * make the held line taller. Once the line says something else, it gives
	 * that room back after the crossfade: down to what it shows now, never
	 * under the height it held when focus came. The answered paste question
	 * left about 30 px of dead space under „+ Betrag" while the field kept
	 * focus.
	 */
	let heldAtFocus = 0;
	/** What the line never goes under while it is held: that height, or its rows alone while the hint stands elsewhere. */
	let heldFloor = 0;
	/** Until then the line is shrinking back (its min-height transition): no ratchet reads that box. */
	let settlingUntil = 0;
	$effect(() => {
		if (!el || typeof MutationObserver === 'undefined') return;
		const node = el;
		let t: ReturnType<typeof setTimeout> | undefined;
		// The cell's content changes size without the line's voice changing
		// (MoneyField swaps its question for „+ Betrag" inside one snippet), so
		// the cells are watched, not the voice.
		const giveBack = () => {
			clearTimeout(t);
			t = setTimeout(() => {
				if (!held || held <= heldFloor + 0.5) return;
				// Measured without the hold and without the min-height transition
				// (it would report the old height for its whole run).
				const { minHeight: mh, height: hh, transition: tr } = node.style;
				node.style.transition = 'none';
				node.style.minHeight = '';
				node.style.height = '';
				const next = Math.max(node.getBoundingClientRect().height, heldFloor);
				node.style.minHeight = mh;
				node.style.height = hh;
				void node.offsetHeight;
				node.style.transition = tr;
				if (next < held - 0.5) {
					settlingUntil = performance.now() + 400;
					held = next;
				}
			}, 280);
		};
		// A cell stretches to the held line, so its size says nothing: what
		// changes is the content inside it.
		const mo = new MutationObserver(giveBack);
		mo.observe(node, { childList: true, subtree: true, characterData: true });
		return () => {
			clearTimeout(t);
			mo.disconnect();
		};
	});

	$effect(() => {
		void refit;
		if (!hold) {
			held = 0;
			return;
		}
		if (!el) return;
		const node = el;
		const fit = () => {
			const cs = getComputedStyle(node);
			const lh = parseFloat(cs.lineHeight) || 16.8;
			const pad = parseFloat(cs.getPropertyValue('--smart-line-pad')) || 0;
			fitRows = Math.max(1, Math.floor((held - pad + 1) / lh));
		};
		// The height the line had when focus came (at least the reservation). The
		// FRACTIONAL box, not offsetHeight: the reservation is 45.4 px, and an
		// integer 43/45 held on focus moved the action by up to 2.4 px.
		const h = () => node.getBoundingClientRect().height;
		// The reservation is a CONSTANT of the current rows, not of the box: a
		// focus during the min-height transition (or before it ran) must never
		// pin the half-grown box.
		const reserved = () => reservedHeight(node);
		// A tight form keeps no room: there is no height to hold, the line opens.
		if (reserved() < parseFloat(getComputedStyle(node).lineHeight) - 1) {
			held = 0;
			return;
		}
		// The box is read once, when focus comes (a two-row hint on screen then
		// keeps its rows); after that only the reservation and `grow` move it.
		// A re-measure (a resize, a still driven again) never ratchets a
		// transient reflow into the held height: a full-page capture once left
		// the Smart-states rows open at 64-92 px instead of 28.
		// A hint that moved out of the line takes its rows along, and brings
		// them back.
		const hintInside = restFloor;
		const rowLeft = restLeft;
		untrack(() => {
			if (rowLeft) {
				// The sentence alone: the box may still be on its way down from the row.
				const live = node.querySelectorAll<HTMLElement>(':scope > .smart-line-cell:not([inert])');
				held = Math.max(live[live.length - 1]?.getBoundingClientRect().height ?? 0, reserved());
				heldAtFocus = held;
			} else if (hintInside) {
				held = held ? Math.max(held, heldAtFocus, reserved()) : Math.max(h(), reserved());
				heldAtFocus = held;
			} else {
				if (!held) heldAtFocus = Math.max(h(), restH);
				held = reserved();
			}
			heldFloor = held;
			fit();
		});
		if (typeof ResizeObserver === 'undefined') return;
		// Content marked `grow` (or a sentence that grew past its short form)
		// may make it taller; it never shrinks back. Nothing else ratchets.
		const ro = new ResizeObserver(() => {
			if (!(shown?.grow || overflowGrow)) return;
			if (performance.now() < settlingUntil) return;
			if (h() > held + 0.5) {
				held = h();
				fit();
			}
		});
		ro.observe(node);
		return () => ro.disconnect();
	});
</script>

<!-- A dash never starts a row: the word before it and the dash stay
     together („zu viel –" then „stimmt das Jahr?"), the text unchanged
    . -->
{#snippet glued(text: string)}{#each text.split(/(\S+ [–—])(?= )/) as part, i (i)}{#if i % 2}<span
			class="smart-nobr">{part}</span
		>{:else}{part}{/if}{/each}{/snippet}

<div
	bind:this={el}
	id={shown?.snippet ? undefined : id}
	data-slot={slot}
	data-clamped={clamped || undefined}
	data-smart-line=""
	data-smart-for={forId}
	lang={shown?.lang}
	data-tone={shown?.tone ?? 'idle'}
	data-reserve={rows || undefined}
	data-rest={shown?.key === REST_KEY ? '' : undefined}
	data-hint={(hinted ?? !!(hint || hintSnippet)) ? '' : undefined}
	data-silent={shown || keptNow ? undefined : ''}
	data-roomy={roomy ? '' : undefined}
	data-room-below={roomBelow ? (shown?.snippet ? 'chips' : 'text') : undefined}
	data-hold={held && !grow ? '' : undefined}
	data-beside={beside ? '' : undefined}
	class="smart-line"
	style:--smart-line-rows={rows || undefined}
	style:--smart-line-fit={fitRows}
	style:min-height={held ? `${held}px` : speaking && restFloor && restH && !restLeft ? `${restH}px` : undefined}
	style:height={held && !grow ? `${held}px` : undefined}
>
	{#if keptNow}
		<div class="smart-line-kept">
			{#if typeof kept === 'function'}{@render kept()}{:else}<p class="smart-line-text" data-tone="idle">
					<span>{kept}</span>
				</p>{/if}
		</div>
	{/if}
	{#key shown?.key ?? ''}
		<div
			class="smart-line-cell"
			data-chips={shown?.snippet && shown.key !== REST_KEY && shown.snippet !== hintSnippet ? '' : undefined}
			in:fade={{ duration: hintNow ? 0 : dur(IN_MS), delay: problemNow || hintNow ? 0 : dur(OUT_MS) }}
			out:exit={{ duration: problemNow || hintNow || movesHint ? 0 : dur(OUT_MS) }}
			onintrostart={(e) => {
				// A reversed outro (the same voice back within its fade) brings THIS
				// cell back: it must be readable and clickable again.
				const cell = e.currentTarget as HTMLElement;
				cell.inert = false;
				cell.removeAttribute('aria-hidden');
			}}
		>
			{#if shown?.snippet && shown.tone === 'warn' && !shown.fieldMark}
				<div class="smart-line-iconrow" data-tone="warn"><CircleAlert aria-hidden="true" />{@render shown.snippet()}</div>
			{:else if shown?.snippet}
				{@render shown.snippet()}
			{:else if shown?.text}
				<p class="smart-line-text" data-tone={shown.tone} data-emphasis={shown.emphasis || undefined}>
					{#if (shown.tone === 'warn' || shown.tone === 'critical') && !shown.fieldMark}<CircleAlert
							aria-hidden="true"
						/>{/if}{#if shownText !== shown.text}<span aria-hidden="true">{@render glued(shownText ?? '')}</span><span
							class="sr-only">{shown.text}</span
						>{:else}<span>{@render glued(shown.text)}</span>{/if}
				</p>
			{/if}
		</div>
	{/key}
	{#if shown?.snippet}<span {id} hidden data-slot="smart-line-describe">{chipSentence}</span>{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.smart-nobr {
			white-space: nowrap;
		}
		.smart-line {
			display: grid;
			align-items: start;
			/* FieldGroup's line: the meta role, 12/1.4 (16.8px a row). */
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			transition: min-height var(--dur-fast) var(--ease-out);
		}
		/* What the pitch leaves (form-rhythm.css; without that sheet one chip row). */
		.smart-line {
			--smart-line-min: var(--_line-min, 1.75rem);
			/* A row beyond the first, where the line keeps room for a sentence at
			   all (the clamp is a switch): in a form under the `regular` pitch it
			   opens with what it says, and empty rows would be a second rhythm. */
			--_row: clamp(0rem, (var(--smart-line-min) - 0.9875rem) * 1000, 1.05rem);
			--smart-chip-h: var(--_chip-h, 1.625rem);
		}
		.smart-line[data-reserve] {
			min-height: max(
				var(--_rest-min, 0rem),
				calc(var(--smart-line-min) + (var(--smart-line-rows, 1) - 1) * var(--_row))
			);
		}
		/* The field's resting row (quick picks) is content: it has its own height. */
		.smart-line[data-rest] {
			--_rest-min: 1.75rem;
		}
		/* BELOW 360 px the longest field sentences need two rows: the 320 rule is
		   "max two rows, never a cut", so a reserving line holds
		   at least two there. At 360 and wider every sentence fits one row. A
		   constant per breakpoint, so focus never moves it. */
		@media (max-width: 359.98px) {
			.smart-line[data-reserve] {
				min-height: max(
					var(--_rest-min, 0rem),
					calc(var(--smart-line-min) + (max(var(--smart-line-rows, 1), 2) - 1) * var(--_row))
				);
			}
		}
		/* The field's resting row follows: a sentence keeps one text row, a chip
		   row draws over into the room below. Nothing under the field moves. */
		.smart-line[data-reserve][data-room-below] {
			--smart-line-min: var(--_line-below, 1.25rem);
			min-height: calc(var(--smart-line-min) + (var(--smart-line-rows, 1) - 1) * var(--_row));
		}
		.smart-line[data-reserve][data-room-below='chips'] {
			height: var(--smart-line-min);
		}
		/* Focused: the line keeps its height; a longer sentence is clamped to the
		   rows that fit (the full text stays in the DOM for the description). */
		.smart-line[data-hold] .smart-line-text > span {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: var(--smart-line-fit, 1);
			line-clamp: var(--smart-line-fit, 1);
			overflow: hidden;
		}
		.smart-line-cell,
		.smart-line-kept {
			grid-area: 1 / 1;
			min-width: 0;
		}
		.smart-line:has(> .smart-line-kept) {
			align-content: start;
		}
		.smart-line-kept ~ .smart-line-cell {
			grid-row: 2;
		}
		.smart-line-kept ~ .smart-line-cell:has(> *) {
			margin-top: var(--space-label, 0.375rem);
		}
		.smart-line-text[data-emphasis] {
			color: var(--ink-700);
			font-weight: 500;
		}
		.smart-line-text {
			display: flex;
			align-items: flex-start;
			gap: 0.375rem;
			/* The sentence's first row sits at FieldGroup's own 6 px gap under the
			   control, level with every sibling field's hint in the same form row;
			   the reserve (one chip row) stays below it. */
			padding-top: var(--smart-line-pad, 0);
			max-width: var(--au-field-line-width, 60ch);
			color: var(--ink-500);
			text-wrap: pretty;
			/* A one-sentence line never needs it, and auto splits codes („IB-ANs"). */
			hyphens: manual;
		}
		.smart-line-text :global(svg) {
			width: 0.875rem;
			height: 0.875rem;
			flex: none;
			margin-top: 0.0625rem;
		}
		/* A chip row under a warn problem: the icon leads it, as it leads a warn sentence. */
		.smart-line-iconrow {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			min-width: 0;
		}
		.smart-line-iconrow :global(> svg) {
			flex: none;
			width: 0.875rem;
			height: 0.875rem;
			color: var(--sev-warn-text);
		}
		.smart-line-text[data-tone='warn'] {
			color: var(--ink-900);
		}
		.smart-line-text[data-tone='warn'] :global(svg) {
			color: var(--sev-warn-text);
		}
		.smart-line-text[data-tone='critical'] {
			color: var(--sev-critical-text);
		}
		.smart-line-text[data-tone='success'] {
			color: var(--sev-success-text);
		}
		.smart-line-text[data-tone='nudge'] {
			color: var(--ink-700);
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.smart-line {
				transition: none;
			}
		}
	}
</style>
