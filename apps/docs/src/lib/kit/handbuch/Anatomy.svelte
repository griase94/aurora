<script lang="ts">
	import CodeText from "./CodeText.svelte";
	import InlineText from "./InlineText.svelte";
	import ScrollRegion from "./ScrollRegion.svelte";
	import { PIN_ABSENT_CLASS, PIN_CLASS, SMALL_PART, candidatesFor, placePins, type Rect } from "./pin";
	import { boxOf, isTextLike, linesOf, painted } from "./pin-dom";
	import { STRINGS } from "./strings";
	import type { Snippet } from "svelte";
	import type { KitAnatomyPart } from "../kit-parameters";

	interface Props {
		parts: KitAnatomyPart[];
		/** The specimen the numbers point at. */
		specimen: Snippet;
		/** A class constant that owns this anatomy, e.g. "FIELD_CLASS". */
		owningConstant?: string;
		/**
		 * From md (768px) the specimen lays out at least this wide, and the
		 * region scrolls sideways where the column is narrower. For a desktop
		 * row whose md layout needs more room than a 768 column gives it
		 * (SelectionBar), so its anatomy shows the row, not a squeezed one.
		 */
		mdFloor?: string;
	}

	let { parts, specimen, owningConstant, mdFloor }: Props = $props();

	let host = $state<HTMLElement | null>(null);
	let layer = $state<HTMLElement | null>(null);
	let pins = $state<{ n: number; label: string; x: number; y: number }[]>([]);
	/**
	 * Parts with no pin, and why:
	 *  - "width": the part renders with no box here (a phone-only meter at 1440);
	 *  - "portal": it renders, but outside the specimen (an open dialog's
	 *    surface, portalled to the page body), so a pin here would point at
	 *    nothing; the old "not rendered" was false while the dialog was open
	 *    on screen;
	 *  - "state": nothing matches (an open menu's surface while it is closed).
	 * A selector the component no longer emits at all is caught earlier, by
	 * kit-parameters-staleness.test.ts.
	 */
	let absent = $state<Record<number, AbsentReason>>({});
	/** Pins the region has scrolled out of view (SelectionBar at 768). */
	let offscreen = $state<Record<number, true>>({});
	/** The specimen is wider than the column and scrolls sideways. */
	let wide = $state(false);
	/** The specimen pins itself to the viewport (a phone foot bar). */
	let pinned = $state(false);
	let pinnedHeight = $state(0);
	const warned: Record<string, true> = {};

	type AbsentReason = "width" | "portal" | "state";

	/** The part rendered elsewhere on the page: a portal on the body. */
	function portalled(selector: string): boolean {
		try {
			const el = document.querySelector(selector);
			// A story's own subtree (another Canvas on a docs page) is not a portal.
			return !!el && !el.closest("#storybook-root, #storybook-docs, [data-kit-anatomy-host]") && boxOf(el) !== null;
		} catch {
			return false;
		}
	}

	let measureCtx: CanvasRenderingContext2D | null = null;
	/** The boxes of the values typed into inputs (and their placeholders), glyphs only. */
	function valueBoxes(root: HTMLElement): DOMRect[] {
		measureCtx ??= document.createElement("canvas").getContext("2d");
		const ctx = measureCtx;
		if (!ctx) return [];
		const out: DOMRect[] = [];
		for (const el of root.querySelectorAll<HTMLInputElement>("input:not(.sr-only):not([type=hidden])")) {
			if (layer?.contains(el)) continue;
			const text = el.value || el.placeholder;
			if (!text) continue;
			const r = el.getBoundingClientRect();
			if (r.width <= 1 || r.height <= 1) continue;
			const cs = getComputedStyle(el);
			ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
			const padL = parseFloat(cs.paddingLeft) || 0;
			const padR = parseFloat(cs.paddingRight) || 0;
			const w = Math.min(r.width - padL - padR, ctx.measureText(text).width);
			const end = cs.textAlign === "right" || cs.textAlign === "end";
			const left = end ? r.right - padR - w : r.left + padL;
			const fs = parseFloat(cs.fontSize) || 16;
			const mid = r.top + r.height / 2;
			out.push(new DOMRect(left, mid - fs * 0.6, w, fs * 1.2));
		}
		return out;
	}

	// Pins are placed from the LIVE box, not from hand-typed coordinates: a plate
	// with baked-in positions goes wrong the first time a padding changes, and
	// nobody notices because a picture cannot fail a test. They are measured
	// again whenever the specimen's box, the viewport or the fonts change.
	function measure() {
		if (!host) return;
		// A fixed descendant (SelectionBar's phone foot) sits on the VIEWPORT,
		// hundreds of pixels below the region. `contain: layout` on the host
		// makes it the bar's containing block and the host reserves the bar's
		// height, so the bar renders where its anatomy is.
		const fixed = [...host.querySelectorAll<HTMLElement>("*")].filter(
			(el) => !layer?.contains(el) && getComputedStyle(el).position === "fixed",
		);
		pinned = fixed.length > 0;
		pinnedHeight = Math.max(
			0,
			...fixed.map((el) => el.offsetHeight + (parseFloat(getComputedStyle(el).bottom) || 0)),
		);

		const base = host.getBoundingClientRect();
		const nodes: Record<number, Element> = {};
		const unmatched: KitAnatomyPart[] = [];
		const hidden: Record<number, AbsentReason> = {};
		for (const part of parts) {
			const node = host.querySelector(part.selector);
			if (node && !layer?.contains(node)) {
				nodes[part.n] = node;
			} else if (portalled(part.selector)) {
				hidden[part.n] = "portal";
			} else {
				unmatched.push(part);
				hidden[part.n] = "state";
			}
		}
		const local = (r: DOMRect): Rect => ({
			left: r.left - base.left,
			top: r.top - base.top,
			right: r.right - base.left,
			bottom: r.bottom - base.top,
		});
		// A text run's box reaches past its glyphs (ascent and descent); a tag
		// that grazes those 2px is beside the words, not on them.
		// Sideways the words keep 2px: a tag that ends on a letter's edge (the
		// „r" of a label) reads as covering it.
		const words = (r: DOMRect): Rect => {
			const l = local(r);
			return { left: l.left - 2, right: l.right + 2, top: l.top + 2, bottom: l.bottom - 2 };
		};
		const items: { n: number; label: string; candidates: { x: number; y: number }[]; ownText: Rect[] }[] = [];
		for (const part of parts) {
			const node = nodes[part.n];
			if (!node) continue;
			const r = boxOf(node);
			if (!r) {
				hidden[part.n] = "width";
				continue;
			}
			const own = linesOf(node);
			// The first line in reading order, a child's words included: "Kein
			// Drama." is a <strong> before the description's own text.
			const line = own[0];
			// The whole first line, across its spans ("3.550" then ",45 €").
			const lineRight = line
				? Math.max(
						...own
							.filter((l) => Math.abs(l.top + l.height / 2 - (line.top + line.height / 2)) < line.height / 2)
							.map((l) => l.right),
					)
				: 0;
			items.push({
				n: part.n,
				label: part.label,
				ownText: own.map(words),
				candidates: candidatesFor({
					left: r.left - base.left,
					top: r.top - base.top,
					width: r.width,
					height: r.height,
					textLike: isTextLike(node),
					firstLine: line && { left: line.left - base.left, top: line.top - base.top, height: line.height, width: lineRight - line.left },
					textTop: own.length > 0 ? Math.min(...own.map((l) => l.top)) - base.top : null,
					container: Object.values(nodes).some((other) => other !== node && node.contains(other)),
					unpainted: !painted(node),
				}),
			});
		}
		// What a tag must not cover: any line of text, every icon and form
		// control (SelectionBar's exit cross sat in the count's margin), and
		// every small part (a meter, a dot, a chevron), its own or a
		// neighbour's. A run of text counts by its words, not its box.
		const marks = [...host.querySelectorAll("svg, img, input:not(.sr-only), select")]
			.filter((el) => !layer?.contains(el))
			.map((el) => el.getBoundingClientRect())
			.filter((r) => r.width > 1 && r.height > 1 && r.width < 64 && r.height < 64)
			.map(local);
		// A value inside an input is no text node, so the walk above never
		// sees it: its glyphs are measured with the input's own font, from the
		// side its text is aligned to (a tag on „2026 0718" hid the value).
		const values = valueBoxes(host).map(local);
		const smallParts = Object.values(nodes)
			.filter((node) => !isTextLike(node))
			.map((node) => boxOf(node))
			.filter((r): r is DOMRect => !!r && (r.width < SMALL_PART || r.height < SMALL_PART))
			.map(local);
		pins = placePins(items, [...linesOf(host, layer).map(words), ...marks, ...values, ...smallParts], { width: base.width });
		absent = hidden;
		const region = host.parentElement;
		wide = !!region && region.scrollWidth > region.clientWidth + 1;
		unmatchedNow = unmatched;
	}

	/** The parts the latest measure found no element for. */
	let unmatchedNow: KitAnatomyPart[] = [];

	/**
	 * Warns once per selector about a part the specimen never draws. A still
	 * types into its field after mount, and a lazy chunk (the IBAN registry)
	 * can hold it back for seconds on a busy machine, so a part still missing
	 * once the specimen settled is asked about again each second until
	 * WARN_BY_MS; only a part missing then is a real mismatch. Returns the
	 * timer of the next look, if any.
	 */
	function warnUnmatched(): ReturnType<typeof setTimeout> | undefined {
		if (unmatchedNow.length > 0 && performance.now() - bornAt < WARN_BY_MS) {
			return setTimeout(() => (lookAgain = warnUnmatched()), 1000);
		}
		const fresh = unmatchedNow.filter((m) => !warned[m.selector]);
		for (const m of fresh) warned[m.selector] = true;
		if (fresh.length > 0) {
			console.warn(`[Anatomy] no element matches ${fresh.map((m) => m.selector).join(", ")}`);
		}
		return undefined;
	}
	let lookAgain: ReturnType<typeof setTimeout> | undefined;

	/** Which pins the region's sideways scroll (or its edge fade) hides. */
	function track() {
		const region = host?.parentElement;
		if (!region || !layer) return;
		const view = region.getBoundingClientRect();
		const next: Record<number, true> = {};
		for (const el of layer.querySelectorAll<HTMLElement>("[data-kit-pin]")) {
			const r = el.getBoundingClientRect();
			const mid = r.left + r.width / 2;
			// The right edge fades over its last 4.5rem: a pin in the fade's
			// darker half is not legible.
			if (mid < view.left || mid > view.right - 36) next[Number(el.dataset["kitPin"])] = true;
		}
		offscreen = next;
	}

	/** When the specimen mounted, and how long it may take to reach its state. */
	let bornAt = 0;
	const SETTLE_MS = 2500;
	const WARN_BY_MS = 12000;
	$effect(() => {
		if (!host) return;
		void parts;
		bornAt = performance.now();
		measure();
		// One measure once settled, then the mismatch check, so a part that
		// never shows still warns.
		const settled = setTimeout(() => {
			measure();
			lookAgain = warnUnmatched();
		}, SETTLE_MS + 50);
		if (typeof ResizeObserver === "undefined") return;
		const watch = new ResizeObserver(() => measure());
		watch.observe(host);
		for (const child of host.children) watch.observe(child);
		window.addEventListener("resize", measure);
		// A specimen that settles after mount (a smart field typed into by a
		// still, a lazy chunk) changes its text without changing its box: the
		// pins follow the content too, once per frame. The pin layer's own
		// changes are ignored, or placing a pin would place it again.
		let frame = 0;
		const content = new MutationObserver((list) => {
			if (list.every((m) => layer?.contains(m.target))) return;
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(measure);
		});
		content.observe(host, { childList: true, subtree: true, characterData: true });
		const region = host.parentElement;
		region?.addEventListener("scroll", track, { passive: true });
		void document.fonts?.ready.then(measure);
		return () => {
			clearTimeout(settled);
			clearTimeout(lookAgain);
			watch.disconnect();
			content.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", measure);
			region?.removeEventListener("scroll", track);
		};
	});

	// After the pins render: which of them the region hides.
	$effect(() => {
		void pins;
		void wide;
		track();
	});

	const reasons = $derived(Object.values(absent));
	/**
	 * The sentence for a specimen that shows none of its parts here, from
	 * the reasons themselves: the old one blamed the width for a portalled
	 * dialog and promised "a narrower or wider screen" to MemberMatrixRows,
	 * which renders at neither.
	 */
	const noneShown = $derived.by(() => {
		if (parts.length === 0 || reasons.length < parts.length) return null;
		const only = (r: AbsentReason) => reasons.every((x) => x === r);
		if (only("width")) return STRINGS.anatomy.noneShown.width;
		if (only("portal")) return STRINGS.anatomy.noneShown.portal;
		if (only("state")) return STRINGS.anatomy.noneShown.state;
		return STRINGS.anatomy.noneShown.mixed;
	});
	const offscreenCount = $derived(Object.keys(offscreen).length);
</script>

<!-- The region is padded by what a specimen paints past its own box: a pin
     reaches 22px above a part (never left of the host), the focus ring 4px,
     the duo button's resting glow about 22px below it; -mx-4 keeps the
     specimen's left edge on the legend's. While nothing is wide the region
     clips nothing. A specimen wider than the column (SelectionBar from md
     with its floor, BelegViewer at 390) scrolls inside it, never the page. -->
<div class="-mx-4" data-kit-anatomy>
	<ScrollRegion label={STRINGS.scroll.anatomy} axis="x" landmark={false} class="px-4 pt-6 pb-6" specimen>
		<div
			class={[
				// isolate: the pins' z-50 stays inside the host, above a specimen
				// that stacks itself (SelectionBar's foot is z-40), below the page.
				"relative isolate align-top",
				pinned ? "block w-full [contain:layout]" : "inline-block max-w-full",
				mdFloor && "md:min-w-(--kit-anatomy-floor)",
			]}
			style:--kit-anatomy-floor={mdFloor}
			style:min-height={pinned ? `${pinnedHeight}px` : undefined}
			style:--tabbar-h={pinned ? "0px" : undefined}
			style:--fab-overhang={pinned ? "0px" : undefined}
			data-kit-anatomy-host
			bind:this={host}
		>
			{@render specimen()}
			<div class="pointer-events-none absolute inset-0 z-50" aria-hidden="true" bind:this={layer}>
				{#each pins as pin (pin.n)}
					<span
						class="{PIN_CLASS} absolute -translate-x-1/2 -translate-y-1/2"
						style="left: {pin.x}px; top: {pin.y}px"
						data-kit-pin={pin.n}>{pin.n}</span
					>
				{/each}
			</div>
		</div>
		{#if noneShown}
			<p class="text-ink-500 m-0 max-w-prose text-sm text-pretty" data-kit-none-shown>{noneShown}</p>
		{/if}
	</ScrollRegion>
	{#if wide}
		<!-- The fade alone read as "cut" at 768: the commit button sat behind it. -->
		<p class="text-ink-500 m-0 px-4 text-xs" data-kit-anatomy-scrolls>
			{offscreenCount > 0 ? STRINGS.anatomy.scrollsHiding(offscreenCount) : STRINGS.anatomy.scrolls}
		</p>
	{/if}
</div>

<ol class="text-ink-700 mt-1 list-none space-y-1 p-0 text-sm">
	{#each parts as part (part.n)}
		{@const gone = absent[part.n]}
		<!-- Badge | text: a wrapped line starts under the text, not under the
		     number. Plain spaces between the label, the selector and the note,
		     never a margin: a margin travels with a wrapped selector and set it
		     4px right of the text column. -->
		<li class="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2" data-kit-anatomy-part={part.n}>
			<span class="{gone ? PIN_ABSENT_CLASS : PIN_CLASS} self-start">{part.n}</span>
			<span class="text-pretty">
				<InlineText text={part.label} /> <code class="text-ink-500 text-xs"><CodeText text={part.selector} /></code>
				{#if gone}<span class="text-ink-500 text-xs" data-kit-not-shown={gone}>{STRINGS.anatomy.absent[gone]}</span
					>{:else if offscreen[part.n]}<span class="text-ink-500 text-xs" data-kit-offscreen
						>{STRINGS.anatomy.offscreen}</span
					>{/if}
			</span>
		</li>
	{/each}
</ol>

{#if owningConstant}
	<p class="text-ink-500 mt-2 text-sm">
		{STRINGS.anatomy.owning.before} <code class="text-xs">{owningConstant}</code>
		{STRINGS.anatomy.owning.after}
	</p>
{/if}

