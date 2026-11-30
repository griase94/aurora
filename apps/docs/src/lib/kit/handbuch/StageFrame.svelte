<script lang="ts">
	import { PIN_LOOK } from "./pin";
	import { STRINGS } from "./strings";
	import type { KitAnatomyPart } from "../kit-parameters";

	interface Props {
		src: string;
		/** CSS pixels. The frame is exactly this wide, so media queries are honest. */
		width: number;
		/** "Light" or "Dark" — shown above the frame so a screenshot names itself. */
		label: string;
		overlay: "none" | "anatomy" | "keyboard" | "focus";
		anatomy: KitAnatomyPart[];
		onready: (doc: Document) => void;
	}

	let { src, width, label, overlay, anatomy, onready }: Props = $props();

	let el = $state<HTMLIFrameElement | null>(null);
	let height = $state(120);
	/**
	 * The width the specimen's media queries actually see, read from inside the
	 * frame. The caption prints this, not the number the Stage asked for: a
	 * border or a scrollbar that steals two pixels shows up as 388 here.
	 */
	let measuredWidth = $state<number | null>(null);
	/** Overlay pins, in frame coordinates. Recomputed whenever the overlay changes. */
	let pins = $state<{ n: number; label: string; x: number; y: number }[]>([]);
	let missing = $state<string[]>([]);

	function frameDoc(): Document | null {
		try {
			return el?.contentDocument ?? null;
		} catch {
			// Cross-origin would throw. It cannot here (Storybook serves iframe.html
			// from the same origin), but a silent null beats a broken page if a
			// future deploy ever puts the preview elsewhere.
			return null;
		}
	}

	function fit() {
		const doc = frameDoc();
		if (!doc) return;
		height = Math.max(80, doc.documentElement.scrollHeight);
		measuredWidth = doc.documentElement.clientWidth || null;
	}

	function computeOverlay() {
		// Built into LOCALS and assigned once. `pins.push(...)` inside the $effect
		// below both READ and WROTE the same $state, which is an infinite loop
		// (effect_update_depth_exceeded) — it only fired once an overlay was
		// actually switched on, which is why a first render looked fine.
		const found: typeof pins = [];
		const absent: string[] = [];
		const doc = frameDoc();

		if (!doc || overlay === "none") {
			pins = found;
			missing = absent;
			return;
		}

		if (overlay === "anatomy") {
			for (const part of anatomy) {
				const node = doc.querySelector(part.selector);
				if (!node) {
					absent.push(part.selector);
					continue;
				}
				const r = node.getBoundingClientRect();
				found.push({ n: part.n, label: part.label, x: r.left, y: r.top });
			}
			pins = found;
			missing = absent;
			return;
		}

		// Keyboard / Focus both mark what the keyboard can reach — the difference
		// is only what the pin says. Reading the REAL tab order rather than
		// numbering the anatomy is the point: a part that looks focusable and is
		// not shows up as a gap in the numbering.
		const focusable = doc.querySelectorAll<HTMLElement>(
			'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
		);
		let n = 1;
		for (const node of Array.from(focusable)) {
			const r = node.getBoundingClientRect();
			if (r.width === 0 && r.height === 0) continue;
			found.push({
				n,
				label:
					overlay === "focus"
						? `${Math.round(r.width)}×${Math.round(r.height)}`
						: STRINGS.stageFrame.tabPin(n),
				x: r.left,
				y: r.top,
			});
			n += 1;
		}
		if (overlay === "focus") {
			// Paint a REAL focus ring rather than describing one: the reader sees
			// the component's own focus-visible chain, not our approximation.
			focusable[0]?.focus();
		}
		pins = found;
		missing = absent;
	}

	/**
	 * `load` fires when the frame DOCUMENT is ready, which is EARLIER than the
	 * story being on screen: Storybook boots its preview and renders the story
	 * asynchronously afterwards. Measuring at `load` reported an empty root and
	 * the footer sat on "Measuring …" for ever — which is how this was
	 * found. So wait for the specimen to exist, then measure.
	 */
	function whenRendered(doc: Document, then: (doc: Document) => void) {
		const started = Date.now();
		const poll = () => {
			const root = doc.querySelector("#storybook-root");
			if (root && root.children.length > 0) {
				then(doc);
				return;
			}
			// Three seconds is generous for a local frame and short enough that a
			// genuinely broken story still says so rather than hanging silently.
			if (Date.now() - started > 3000) {
				then(doc);
				return;
			}
			setTimeout(poll, 60);
		};
		poll();
	}

	function onload() {
		const doc = frameDoc();
		if (!doc) return;
		whenRendered(doc, (d) => {
			fit();
			computeOverlay();
			// Fonts and the enter transition settle after the first paint; one more
			// pass keeps the measured height from being the pre-font one.
			setTimeout(() => {
				fit();
				computeOverlay();
			}, 200);
			onready(d);
		});
	}

	$effect(() => {
		// Re-pin whenever the overlay or the width changes.
		void overlay;
		void width;
		computeOverlay();
		fit();
	});
</script>

<figure class="m-0 flex flex-col gap-1">
	<figcaption class="text-ink-500 flex items-center gap-2 text-xs">
		<span>{label}</span>
		<span class="tabular-nums" title={STRINGS.stageFrame.measuredTitle(width)}
			>{measuredWidth ?? width} px</span
		>
		{#if missing.length > 0}
			<span class="text-severity-warn-text"
				>{STRINGS.stageFrame.anatomyMissing(missing.join(", "))}</span
			>
		{/if}
	</figcaption>

	<!-- The WIDTH sits on the iframe, not on the wrapper. With `box-sizing:
	     border-box` (Tailwind preflight) a 390px wrapper with a 1px border gives
	     the frame 388px of viewport — measured — and 388 is not the number the
	     page claims. Everything the specimen's media queries see now matches the
	     figure's own caption. -->
	<div class="border-hairline bg-card relative w-fit overflow-hidden rounded-lg border">
		<iframe
			bind:this={el}
			{src}
			title={STRINGS.stageFrame.frameTitle(label)}
			{onload}
			class="block border-0"
			style="width: {width}px; height: {height}px"
		></iframe>

		{#if pins.length > 0}
			<div class="pointer-events-none absolute inset-0">
				{#each pins as pin (pin.n)}
					<span
						class="{PIN_LOOK} absolute flex min-h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center px-1"
						style="left: {pin.x}px; top: {pin.y}px"
						title={pin.label}>{pin.n}</span
					>
				{/each}
			</div>
		{/if}
	</div>

	{#if overlay === "anatomy" && anatomy.length > 0}
		<ol class="text-ink-700 m-0 list-none space-y-0.5 p-0 text-xs">
			{#each anatomy as part (part.n)}
				<li><span class="font-semibold tabular-nums">{part.n}</span> {part.label}</li>
			{/each}
		</ol>
	{/if}
</figure>
