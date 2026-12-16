<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { SPRING_SHEET, springCss } from "../../../../../../packages/svelte/src/lib/motion/spring";

	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";

	const { Story } = defineMeta({ title: "Foundations/Motion" });

	/** The ladder as motion.css declares it; each row moves on its own token. */
	const DURATIONS = [
		{ token: "--dur-instant", ms: 90, use: "press, toggle, colour flip, menu exits" },
		{ token: "--dur-fast", ms: 150, use: "hover, focus, small fades, dialog and sheet exits" },
		{ token: "--dur-base", ms: 240, use: "expand, swap, slide-in" },
		{ token: "--dur-slow", ms: 320, use: "layout change, a reveal, the opt-in overshoot sheet" },
		{ token: "--dur-overlay", ms: 380, use: "every dialog and sheet entrance (the spring settles)" },
	];
	const LONGEST = 380;

	/** Points of a CSS cubic-bezier(x1, y1, x2, y2), sampled on its parameter. */
	function bezier(x1: number, y1: number, x2: number, y2: number): Array<[number, number]> {
		const pts: Array<[number, number]> = [];
		for (let i = 0; i <= 40; i++) {
			const t = i / 40;
			const u = 1 - t;
			pts.push([3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3, 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3]);
		}
		return pts;
	}
	/** Points of a CSS linear() easing with evenly spaced stops. */
	function linearStops(easing: string): Array<[number, number]> {
		const stops = easing.replace(/^linear\(|\)$/g, "").split(",").map(Number);
		return stops.map((y, i) => [i / (stops.length - 1), y]);
	}
	const CURVES = [
		{ token: "--ease-out", use: "the default for everything", pts: bezier(0.2, 0, 0, 1) },
		{ token: "--ease-out-expo", use: "a long arrival that must not overshoot", pts: bezier(0.16, 1, 0.3, 1) },
		{ token: "--ease-exit", use: "leaving: slow start, full speed out", pts: bezier(0.4, 0, 1, 1) },
		{ token: "--ease-spring", use: "the overlay spring, about 1% past rest", pts: linearStops(springCss(SPRING_SHEET).easing) },
	];
	/** An SVG path for a curve in a 100 x 60 box (y up; 10% headroom for the spring). */
	const path = (pts: Array<[number, number]>) =>
		pts.map(([x, y], i) => `${i ? "L" : "M"}${(x * 100).toFixed(2)} ${(56 - y * 50).toFixed(2)}`).join(" ");

	/** Flip a data attribute so every track replays from the start. */
	function replay(root: HTMLElement | null) {
		if (!root) return;
		root.dataset.run = root.dataset.run === "a" ? "b" : "a";
	}
</script>

<!-- The live --c-duo-shift switch. The token is ONE value (aurora.css, the
     character section) and
     the whole difference between "breathing" and "swapping" hover is that
     number, so the honest way to show the choice is to set it. -->
<Story name="ATMEN or TAUSCH" exportName="DuoShift" tags={["!dev"]}>
	{#snippet template()}
		{@const modes = [
			{ value: "50%", label: "ATMEN (default)", why: "The plum stays on the left, the surface moves up towards the middle. Calmer, and a frozen screenshot does not lie." },
			{ value: "100%", label: "TAUSCH", why: "The plum travels to the other side. Livelier, but frozen, rest and hover look like two different buttons." },
		]}
		<div class="grid gap-4 sm:grid-cols-2">
			{#each modes as m (m.value)}
				<figure class="m-0" style="--au-button-primary-shift: {m.value}; --c-duo-shift: {m.value}">
					<figcaption class="text-ink-500 mb-2 text-xs">{m.label}</figcaption>
					<div class="flex gap-3">
						<Button>Rest</Button>
						<span data-force-state="hover"><Button>Hover</Button></span>
					</div>
					<p class="text-ink-700 m-0 mt-2 text-sm">{m.why}</p>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Ladder" exportName="Ladder" tags={["!dev"]}>
	{#snippet template()}
		{@const box = { el: null as HTMLElement | null }}
		<div bind:this={box.el} data-run="a" class="motion-ladder flex flex-col gap-stack">
			<div>
				<Button size="md" variant="secondary" data-control-scope="row" onclick={() => replay(box.el)}>
					<RotateCcw class="icon-md" strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
					Replay
				</Button>
			</div>
			<h3 class="text-title-s text-ink-900 m-0 font-semibold">Durations</h3>
			<p class="text-meta text-ink-500 m-0 -mt-2">Bars to scale; Replay runs a dot along each on <code>--ease-out</code>.</p>
			<ul class="m-0 flex list-none flex-col gap-2 p-0" style="max-width: 72ch">
				{#each DURATIONS as d (d.token)}
					<li class="dur-row grid gap-1 sm:items-center sm:gap-4">
						<span class="flex flex-col">
							<span class="whitespace-nowrap"><code class="text-xs">{d.token}</code> <span class="text-meta text-ink-700 tabular-nums">{d.ms} ms</span></span>
							<span class="text-meta text-ink-500">{d.use}</span>
						</span>
						<span class="track bg-secondary rounded-full" style="width: {(d.ms / LONGEST) * 100}%">
							<span class="dot bg-primary-strong rounded-full" style="transition-duration: var({d.token}); transition-timing-function: var(--ease-out)"></span>
						</span>
					</li>
				{/each}
			</ul>
			<h3 class="text-title-s text-ink-900 m-0 mt-2 font-semibold">Curves</h3>
			<p class="text-meta text-ink-500 m-0 -mt-2">Progress over time, drawn from the values in motion.css; Replay runs each on <code>--dur-overlay</code>.</p>
			<ul class="curve-grid m-0 grid list-none grid-cols-2 gap-4 p-0">
				{#each CURVES as c (c.token)}
					<li class="flex flex-col gap-1">
						<svg viewBox="-2 0 104 60" class="bg-secondary rounded-control h-auto w-full" role="img" aria-label="{c.token} curve">
							<line x1="0" x2="100" y1="6" y2="6" style:stroke="var(--hairline)" stroke-width="1" stroke-dasharray="2 2" />
							<path d={path(c.pts)} fill="none" style:stroke="var(--primary-strong)" stroke-width="2" stroke-linecap="round" />
						</svg>
						<span class="track bg-secondary rounded-full">
							<span class="dot bg-primary-strong rounded-full" style="transition-duration: var(--dur-overlay); transition-timing-function: var({c.token})"></span>
						</span>
						<code class="curve-code text-xs">{c.token}</code>
						<span class="text-meta text-ink-500">{c.use}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/snippet}
</Story>

<Story name="Reduced motion" exportName="Reduced" tags={["!dev"]}>
	{#snippet template()}
		{@const box = { el: null as HTMLElement | null }}
		<div bind:this={box.el} data-run="a" class="motion-ladder grid gap-stack sm:grid-cols-2" style="max-width: 72ch">
			<figure class="m-0 flex flex-col gap-stack-tight">
				<figcaption class="text-meta text-ink-500">Default: the sheet travels in on the overlay spring (<code>--ease-spring</code> over <code>--dur-overlay</code>) and leaves on <code>--ease-exit</code>.</figcaption>
				<span class="stage bg-secondary rounded-surface">
					<span class="sheet travel bg-card rounded-surface shadow-elev-4"></span>
				</span>
			</figure>
			<figure class="m-0 flex flex-col gap-stack-tight">
				<figcaption class="text-meta text-ink-500">Reduce: no travel, the same surface fades on <code>--dur-fast</code>. Feedback stays.</figcaption>
				<span class="stage bg-secondary rounded-surface">
					<span class="sheet fade bg-card rounded-surface shadow-elev-4"></span>
				</span>
			</figure>
			<div class="sm:col-span-2">
				<Button size="md" variant="secondary" data-control-scope="row" onclick={() => replay(box.el)}>
					<RotateCcw class="icon-md" strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
					Replay
				</Button>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Overlays" exportName="Overlays" tags={["!dev"]}>
	{#snippet template()}
		<!-- Prose on the Canvas's own surface: a raised card inside the bordered
		     Canvas was a card in a card. -->
		<p class="text-body text-ink-700 m-0" style="max-width: 72ch">
			Popover and dropdown fade in on <code>--dur-fast</code> (150 ms) and out on <code>--dur-instant</code>
			(90 ms). Dialog, Sheet and BottomSheet move on the overlay spring (<code>--ease-spring</code> over
			<code>--dur-overlay</code>, 380 ms) and leave on <code>--dur-fast</code> with <code>--ease-exit</code>.
			Leaving is always faster than arriving.
		</p>
	{/snippet}
</Story>

<style>
	/* Layout here, not in utilities: the preview only generates utilities the
	   app also uses (app.css's @source exclusions win over preview.css). */
	.curve-grid {
		max-width: 72ch;
	}
	.curve-code {
		width: fit-content;
	}
	@media (width >= 40rem) {
		.dur-row {
			grid-template-columns: 20rem minmax(0, 1fr);
		}
		.curve-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	.motion-ladder .track {
		position: relative;
		display: block;
		height: 0.75rem;
	}
	.motion-ladder .dot {
		position: absolute;
		inset-block: 0;
		left: 0;
		width: 0.75rem;
		transition-property: left;
	}
	.motion-ladder:global([data-run="b"]) .dot {
		left: calc(100% - 0.75rem);
	}
	.motion-ladder .stage {
		position: relative;
		display: block;
		height: 8rem;
		overflow: hidden;
	}
	.motion-ladder .sheet {
		position: absolute;
		inset-inline: 0.75rem;
		bottom: 0;
		height: 5rem;
	}
	.motion-ladder .travel {
		transition: translate var(--dur-overlay) var(--ease-spring);
		translate: 0 0;
	}
	.motion-ladder:global([data-run="b"]) .travel {
		translate: 0 100%;
		transition: translate var(--dur-fast) var(--ease-exit);
	}
	.motion-ladder .fade {
		transition: opacity var(--dur-fast) var(--ease-out);
		opacity: 1;
	}
	.motion-ladder:global([data-run="b"]) .fade {
		opacity: 0;
	}
</style>
