<!--
	The named values of one prop side by side, each a whole page in a frame of
	its own: a frame has its own window, so container and media queries, fixed
	bars and `100dvh` are the real ones, and two app shells never share a
	document. The frames are live; scroll and click in them.

	A phone is drawn whole. A wider screen keeps at least three quarters of its
	size and shows its top start part, because a look cannot be judged on a
	thumbnail. A screen marked `whole` is drawn to both edges instead, each on a
	row of its own: for questions about where things stand, not how they look.

	On a documentation page (`ask`) the frames wait for a click, like the Stage's:
	each is a second preview with an app in it. The story itself starts live.
-->
<script lang="ts" module>
	export interface LookOption {
		/** The prop's value. */
		value: string;
		/** What it does, in a few words. */
		note: string;
	}
	export interface LookScreen {
		label: string;
		/** CSS pixels of the frame's window. */
		width: number;
		height: number;
		/** Draw it from edge to edge, however small that makes it. */
		whole?: boolean;
		/** Further args of the story on this screen. */
		args?: Record<string, string | boolean>;
	}
</script>

<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import { frameUrl, type KitTheme } from "./frame";

	interface Props {
		/** The story each frame shows; it takes `arg` as an arg. */
		storyId: string;
		/** The prop that is compared. */
		arg: string;
		options: readonly LookOption[];
		screens: readonly LookScreen[];
		/** Args of the story on every screen. */
		args?: Record<string, string | boolean>;
		theme: KitTheme;
		/** List the values and mount the frames on request. */
		ask?: boolean;
	}
	let { storyId, arg, options, screens, args = {}, theme, ask = false }: Props = $props();

	let asked = $state(false);
	const live = $derived(!ask || asked);

	const GAP = 24;
	const PHONE = 480;
	/** The least width of a frame's cell before the options stack. */
	const minCell = (screen: LookScreen) => (screen.width <= PHONE ? 240 : 384);

	let room = $state(0);

	function place(screen: LookScreen) {
		const third = (room - GAP * (options.length - 1)) / options.length;
		const columns = !screen.whole && third >= minCell(screen) ? options.length : 1;
		const cell = Math.min(columns === 1 ? room : third, screen.width);
		const least = screen.whole || screen.width <= PHONE ? 0 : 0.75;
		const scale = Math.max(least, Math.min(1, cell / screen.width));
		return { columns, cell, scale };
	}

	/** Storybook's own form for args in an address: `key:value`, booleans as `!true`. */
	function address(value: string, screen: LookScreen): string {
		const all = { ...args, ...screen.args, [arg]: value };
		const list = Object.entries(all).map(([key, v]) => `${key}:${typeof v === "boolean" ? `!${v}` : v}`);
		return `${frameUrl(storyId, theme)}&args=${list.join(";")}`;
	}
</script>

<div class="flex w-full flex-col gap-10" bind:clientWidth={room}>
	{#if ask}
		<div class="flex flex-col items-start gap-4">
			{#if !live}
				<ul class="text-body text-ink-700 m-0 flex list-none flex-col gap-2 p-0">
					{#each options as option (option.value)}
						<li><code class="text-ink-900 font-medium">{arg}="{option.value}"</code> {option.note}</li>
					{/each}
				</ul>
			{/if}
			<Button variant="secondary" aria-expanded={live} onclick={() => (asked = !asked)}>
				{live ? "Hide the live pages" : "Compare them on live pages"}
			</Button>
		</div>
	{/if}
	{#if live && room > 0}
		{#each screens as screen (screen.label)}
			{@const at = place(screen)}
			<section class="flex flex-col gap-3" aria-label={screen.label}>
				<p class="text-meta text-ink-500 m-0">{screen.label}</p>
				<div class="grid items-start" style="gap: {GAP}px; grid-template-columns: repeat({at.columns}, minmax(0, 1fr))">
					{#each options as option (option.value)}
						<figure class="m-0 flex flex-col gap-2" data-look={option.value}>
							<figcaption class="text-body text-ink-700">
								<code class="text-ink-900 font-medium">{arg}="{option.value}"</code>
								{option.note}
							</figcaption>
							<div
								class="rounded-surface shadow-elev-1 overflow-hidden"
								style="inline-size: {at.cell}px; block-size: {screen.height * at.scale}px"
							>
								<iframe
									src={address(option.value, screen)}
									title="{arg} {option.value}, {screen.label}"
									loading="lazy"
									class="block origin-top-left border-0"
									style="width: {screen.width}px; height: {screen.height}px; transform: scale({at.scale})"
								></iframe>
							</div>
						</figure>
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</div>
