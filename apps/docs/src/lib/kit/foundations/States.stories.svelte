<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Input } from "@aurora/svelte/input";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import StatesRow from "../handbuch/StatesRow.svelte";

	// Only `title` is read for the id (`foundations-states--docs`) — see the note
	// in Spacing-Radius-Canon.stories.svelte.
	// The `states` values below are StatesRow's data keys, not labels: StatesRow
	// (apps/docs/src/lib/kit/handbuch) owns both the keys and the captions it renders.
	const { Story } = defineMeta({ title: "Foundations/States" });
</script>

<Story name="The seven" exportName="Seven" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-stack-loose">
			<div class="flex flex-col gap-stack-tight">
				<h3 class="text-title-s text-ink-900 m-0 font-semibold">Action</h3>
				<StatesRow
					states={["ruhe", "hover", "fokus", "gedrueckt", "gesperrt", "laeuft"]}
					rule="disabled:not-aria-busy:bg-(--c-off) disabled:not-aria-busy:text-ink-500"
					ruleSource="buttonVariants — every filled variant locks to the off surface; busy keeps its colour"
				>
					{#snippet specimen(state)}
						<Button
							disabled={state === "gesperrt"}
							pending={state === "laeuft" ? true : undefined}
						>
							Beitrag buchen
						</Button>
					{/snippet}
				</StatesRow>
			</div>
			<div class="flex flex-col gap-stack-tight">
				<h3 class="text-title-s text-ink-900 m-0 font-semibold">Field</h3>
				<!-- No bare invalid cells here: invalid is three signals, and a lone
				     input can only show one of them (the red edge). The whole field,
				     with its icon and message, stands in the block below. -->
				<StatesRow states={["ruhe", "hover", "fokus", "gesperrt"]}>
					{#snippet specimen(state)}
						<Input class="w-44" aria-label="Betrag" value="12,50" disabled={state === "gesperrt"} />
					{/snippet}
				</StatesRow>
			</div>
			<div class="flex flex-col gap-stack-tight">
				<h3 class="text-title-s text-ink-900 m-0 font-semibold">Invalid, and focus with invalid</h3>
				<p class="text-meta text-ink-500 m-0" style="max-width: 65ch">
					Invalid is three signals: the red edge, the icon and the message. Keyboard focus is the
					focus-ring outline 2px outside the red edge, so the two never read as one. Both fields hold
					<span class="text-ink-900 font-semibold">12,5O</span>, typed with a letter O instead of a zero.
				</p>
				<!-- Each caption sits above its own field, and stacked figures keep
				     40px apart, so at 390 a caption never floats between two fields. -->
				<div class="flex flex-wrap items-start" style="gap: 2.5rem 1.5rem">
					{#each [{ id: "states-invalid", caption: "Invalid", focus: false }, { id: "states-focus-invalid", caption: "Focus + invalid", focus: true }] as cell (cell.id)}
						<!-- The whole FieldGroup, so the icon and the message come with
						     the edge; the focus cell forces focus-visible (apps/docs/.storybook/preview.css). -->
						<figure class="m-0 flex flex-col items-start gap-2">
							<figcaption class="text-meta text-ink-500">{cell.caption}</figcaption>
							<div style="width: 18rem; max-width: 100%" data-force-state={cell.focus ? "focus-visible" : undefined}>
								<FieldGroup label="Betrag" for={cell.id} error="Schreib den Betrag mit Ziffern, zum&nbsp;Beispiel 12,50.">
									{#snippet children({ describedBy, invalid })}
										<Input id={cell.id} value="12,5O" aria-describedby={describedBy} aria-invalid={invalid} />
									{/snippet}
								</FieldGroup>
							</div>
						</figure>
					{/each}
				</div>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Three ways to be unavailable" exportName="Unavailable" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button variant="primary" tone="success" disabled>Als bezahlt markieren</Button>
				<figcaption class="text-ink-500 max-w-48 text-xs">
					<code>disabled</code> — leaves the tab order. Right when the action is not
					possible at all.
				</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<span class="flex flex-wrap items-center gap-x-3 gap-y-1">
					<Button variant="primary" tone="success" data-gate="Nichts ausgewählt" aria-disabled="true" aria-describedby="states-gate-reason">Als bezahlt markieren</Button>
					<span id="states-gate-reason" class="text-meta text-ink-500">Nichts ausgewählt</span>
				</span>
				<figcaption class="text-ink-500 max-w-48 text-xs">
					<code>data-gate</code> — focusable, announced, with the reason beside it. Right
					when the action is waiting for a selection.
				</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button variant="primary" tone="success" pending>Als bezahlt markieren</Button>
				<figcaption class="text-ink-500 max-w-48 text-xs">
					<code>aria-busy</code> — running right now. Keeps the colour, because "running"
					is not a refusal.
				</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>
