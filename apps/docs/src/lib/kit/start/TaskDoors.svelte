<script lang="ts">
	import { Tabs } from "../../../../../../packages/svelte/src/lib/components/ui/tabs";
	import CodeBlock from "../handbuch/CodeBlock.svelte";
	import { docsIdFor } from "../handbuch/generated";
	import { docsHref, TOP } from "../handbuch/links";
	import { STRINGS } from "../handbuch/strings";
	import { PUBLIC_BUILD } from "../handbuch/build";
	import { SKELETONS, type Skeleton } from "./skeletons";

	/**
	 * The three doors of the Start page: list page, form, confirm.
	 *
	 * Three columns of explanation side by side once the docs column is 48rem
	 * wide (a container query: the manager's sidebar makes the viewport a poor
	 * guide), stacked below that. Under them ONE code panel with the kit's own
	 * Tabs sitting directly on it: the control and what it switches stay
	 * together, also when the doors stack and the panel is far down. Three
	 * full skeletons in a row would push everything else on Start below the
	 * fold; the reader scans three headings, picks a tab, and copies.
	 *
	 * A screen reader hears the tab change from the tablist itself and one
	 * short sr-only line ("Form skeleton shown."), never the 40 to 80 lines of
	 * code a live region around the panel would read out.
	 */
	const T = STRINGS.start.doors;

	let chosen = $state<Skeleton["id"]>("list");
	let announced = $state("");

	function announce(id: Skeleton["id"]) {
		announced = T.shown(SKELETONS.find((s) => s.id === id)!.title);
	}
</script>

<div data-kit-bare class="not-prose @container">
	<div class="divide-hairline grid divide-y @3xl:grid-cols-3 @3xl:divide-x @3xl:divide-y-0">
		{#each SKELETONS as d (d.id)}
			<section
				aria-labelledby="door-{d.id}"
				class="flex min-w-0 flex-col gap-3 py-5 first:pt-0 @3xl:px-6 @3xl:py-0 @3xl:first:pl-0 @3xl:last:pr-0"
			>
				<h3 id="door-{d.id}" class="text-ink-900 m-0 text-base font-semibold text-balance">{d.title}</h3>
				<p id="door-{d.id}-what" class="text-ink-700 m-0 max-w-[34rem] text-base leading-relaxed text-pretty">{d.what}</p>
				<ul class="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={T.parts}>
					{#each d.parts as part (part)}
						{@const page = docsIdFor(part)}
						<!-- A part with no Handbook page is an app composition, not something a
						     reader can import from Aurora: the public build lists none of them. -->
						{#if page}
							<li>
								<a
									class="bg-secondary text-primary-text focus-visible:ring-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 font-mono text-xs underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:ring-2 focus-visible:outline-hidden pointer-fine:min-h-6 pointer-fine:min-w-0"
									href={docsHref(page)}
									target={TOP}>{part}</a
								>
							</li>
						{:else if !PUBLIC_BUILD}
							<!-- No page yet: quieter, dashed, and not a link. -->
							<li>
								<span
									class="border-hairline text-ink-500 inline-flex min-h-11 items-center rounded-md border border-dashed px-2 font-mono text-xs pointer-fine:min-h-6"
									>{part}<span class="sr-only"> ({STRINGS.choose.noPage})</span></span
								>
							</li>
						{/if}
					{/each}
				</ul>
				<a
					class="text-primary-text mt-auto inline-flex min-h-11 w-fit items-center text-sm font-medium underline-offset-4 hover:underline pointer-fine:min-h-9"
					href={docsHref(d.pattern)}
					target={TOP}
					aria-describedby="door-{d.id}">{T.pattern}</a
				>
			</section>
		{/each}
	</div>

	<div class="mt-6">
		<!-- Every panel stays in the page, the others hidden. A panel starts with
		     the block's own controls, so it is no Tab stop itself. -->
		<Tabs
			items={SKELETONS}
			getKey={(s) => s.id}
			getLabel={(s) => T.tabLabels[s.id] ?? s.title}
			bind:value={chosen}
			onValueChange={announce}
			variant="segmented"
			aria-label={T.tabs}
			class="mb-2 w-fit max-w-full"
			keepMounted
			panelProps={() => ({ tabindex: undefined })}
		>
			{#snippet panel(d)}
				<CodeBlock code={d.code} label={T.skeleton(d.title)} caption={T.skeleton(d.title)} maxHeight="34rem" />
			{/snippet}
		</Tabs>
		<span class="sr-only" aria-live="polite">{announced}</span>
	</div>
</div>
