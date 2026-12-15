<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import FormGateLine from "../../../../../../packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte";
	import { formatMoney } from "@aurora/svelte/money-display";

	/**
	 * Voice specimens, rendered with the real kit rather than described.
	 *
	 * A page about tone that only quotes strings teaches the strings. Rendered
	 * side by side, the reader sees what the tone does to the surface — which is
	 * the part that decides whether a wink lands or grates.
	 */
	const { Story } = defineMeta({
		title: "Foundations/Voice and tone",
	});

	// `tags` is written out per story on purpose — the indexer reads it
	// statically and cannot resolve a shared constant.
</script>

<Story name="Labels" exportName="Labels" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-center gap-3">
				<Button>Beitrag buchen</Button>
				<Button variant="primary" tone="success">Als bezahlt markieren</Button>
				<Button variant="secondary">Beleg öffnen</Button>
			</div>
			<p class="text-ink-500 text-xs">
				Verb first, object after it. The label says what happens when you press
				it — not where you end up.
			</p>
			<div class="flex flex-wrap items-center gap-3 opacity-60">
				<Button variant="secondary">Absenden</Button>
				<Button variant="secondary">OK</Button>
				<Button variant="secondary">Zahlung</Button>
			</div>
			<p class="text-ink-500 text-xs">
				Not these three: „Absenden“ hides the object, „OK“ hides everything,
				„Zahlung“ is a noun and therefore not an action.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Amber, not red" exportName="AmberNotRed" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-3">
			<FormGateLine ok={false} text="Fehlt noch: Beleg oder Verzicht" />
			<FormGateLine ok={true} text="Bereit zum Buchen" />
			<p class="text-ink-500 text-xs">
				Amber means "not there yet", not "broken". Red is kept for what really
				went wrong — otherwise, sooner or later, nobody believes it.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Money and dates" exportName="MoneyAndDates" tags={["!dev"]}>
	{#snippet template()}
		<dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
			<dt class="text-ink-500">Einnahme</dt>
			<dd class="tabular-nums">{formatMoney(123456)}</dd>
			<dt class="text-ink-500">Ausgabe</dt>
			<dd class="tabular-nums">{formatMoney(-4250)}</dd>
			<dt class="text-ink-500">Zero</dt>
			<dd class="tabular-nums">{formatMoney(0)}</dd>
			<dt class="text-ink-500">Date</dt>
			<dd class="tabular-nums">14.09.2026</dd>
		</dl>
	{/snippet}
</Story>

<Story name="Dashes" exportName="Dashes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-4">
			<FormGateLine ok={true} text="Passt – alles beisammen. Bereit zum Speichern." />
			<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
				<dt class="text-ink-500">Pause</dt>
				<dd>Speichern hat nicht geklappt – deine Eingaben sind noch da.</dd>
				<dt class="text-ink-500">Range</dt>
				<dd class="tabular-nums">2024–2026</dd>
				<dt class="text-ink-500">No value</dt>
				<dd class="tabular-nums">—</dd>
			</dl>
			<p class="text-ink-500 text-xs">
				One dash for a pause: the en dash with a space on each side. The em dash
				only ever stands alone, for an empty value.
			</p>
		</div>
	{/snippet}
</Story>
