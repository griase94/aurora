<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Input } from "@aurora/svelte/input";
	// Direct icon path, never the barrel: the barrel drags the whole set into
	// the chunk and ESLint bans it repo-wide (eslint.config.js).
	import PencilIcon from "@lucide/svelte/icons/pencil";

	/**
	 * The live specimens for the Accessibility page.
	 *
	 * They are STORIES rather than components embedded in the MDX because
	 * Storybook's docs page is React and calls a Svelte 5 component with the
	 * wrong signature — see apps/docs/src/lib/kit/templates/ComponentPage.template.md.
	 *
	 * Every one of them is built from real kit components, never from a class
	 * chain that imitates one. A page about accessibility that demonstrated its
	 * rules on hand-rolled markup would be proving something about the markup.
	 */
	const { Story } = defineMeta({
		title: "Foundations/Accessibility",
	});

	// Every block story below carries `tags={["!dev"]}` (never `!autodocs`, which does nothing) written out
	// in full. It cannot be a shared constant: the indexer analyses the tag list
	// STATICALLY, without evaluating the module, and a reference it cannot
	// resolve fails the whole build with SB_SVELTE_CSF_PARSER_ANALYSE_STORY_0002.
	// The tags keep a block out of the sidebar but leave it in index.json, so
	// apps/docs/tests/kit still scans it.
</script>

<!-- Focus cannot be forced from here: `:focus-visible` is the browser's own
     judgement about how focus arrived, and a prop that faked it would make the
     specimen lie. So the specimen is real and the reader presses Tab. -->
<Story name="Focus ring" exportName="FocusRing" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3">
			<p class="text-ink-500 text-xs">
				Click into this field, then press <kbd>Tab</kbd> — the ring belongs to
				<code>:focus-visible</code>, not to <code>:focus</code>, so on a mouse click it
				deliberately does not appear.
			</p>
			<div class="flex flex-wrap items-center gap-3">
				<Input placeholder="Startpunkt" class="max-w-48" />
				<Button>Speichern</Button>
				<Button variant="secondary">Abbrechen</Button>
				<Button variant="primary" tone="critical">Endgültig löschen</Button>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Busy, disabled, waiting" exportName="BusyDisabledGated" tags={["!dev"]}>
	{#snippet template()}
		<!-- The button text is product copy (German); the caption under each
		     one is the Handbuch naming the state. -->
		<div class="flex flex-wrap items-end gap-4">
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button>Beitrag buchen</Button>
				<figcaption class="text-ink-500 text-xs">Rest</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button pending>Beitrag buchen</Button>
				<figcaption class="text-ink-500 text-xs">Busy</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button disabled>Beitrag buchen</Button>
				<figcaption class="text-ink-500 text-xs">Disabled</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button variant="primary" tone="success" data-gate="Nichts ausgewählt">Als bezahlt markieren</Button>
				<figcaption class="text-ink-500 text-xs">Waiting for a selection</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<!-- The visual box and the hit area are two different numbers, and the rule is
     about the second one. The outlines make the difference visible. -->
<Story name="Hit area" exportName="HitArea" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			<div class="flex flex-col items-center gap-1.5">
				<div
					class="border-primary flex size-11 items-center justify-center rounded-full border border-dashed"
				>
					<span class="bg-secondary text-ink-700 flex size-9 items-center justify-center rounded-full text-xs">
						36
					</span>
				</div>
				<span class="text-ink-500 text-xs">36 px visible, 44 px to hit</span>
			</div>
			<div class="flex flex-col items-center gap-1.5">
				<Button size="icon" aria-label="Bearbeiten"><PencilIcon aria-hidden="true" /></Button>
				<span class="text-ink-500 text-xs">Kit icon button</span>
			</div>
		</div>
	{/snippet}
</Story>
