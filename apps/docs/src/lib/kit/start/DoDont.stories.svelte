<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Badge } from "@aurora/svelte/badge";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { IdChip } from "@aurora/svelte/id-chip";
	import InlineConfirm from "../../../../../../packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.svelte";

	/**
	 * The cross-component pairs: two primitives that look interchangeable and
	 * are not. Shown side by side, because the difference is never visible in a
	 * list of names — only in what each one does to the surface around it.
	 */
	const { Story } = defineMeta({
		title: "Start/Do and don't",
	});

	// `tags` is written out per story on purpose — the indexer reads it
	// statically and cannot resolve a shared constant.
</script>

<Story name="Confirming" exportName="ConfirmPair" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-8">
			<div class="flex flex-col items-start gap-1.5">
				<InlineConfirm data-testid="inline-confirm" label="Stornieren" confirmLabel="Wirklich stornieren?" onConfirm={() => {}} />
				<span class="text-ink-500 text-xs">In the row, reversible</span>
			</div>
			<div class="flex flex-col items-start gap-1.5">
				<Button variant="primary" tone="critical">Mitglied löschen…</Button>
				<span class="text-ink-500 text-xs">Opens a dialog, final</span>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="State, category, identifier" exportName="PillBadgeChip" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-8">
			<div class="flex flex-col items-start gap-1.5">
				<div class="flex gap-2">
					<StatusPill tone="success">Bezahlt</StatusPill>
					<StatusPill tone="warn">Überfällig</StatusPill>
					<StatusPill tone="neutral">Offen</StatusPill>
				</div>
				<span class="text-ink-500 text-xs">StatusPill — a state that changes</span>
			</div>
			<div class="flex flex-col items-start gap-1.5">
				<div class="flex gap-2">
					<Badge variant="secondary">Zweckbetrieb</Badge>
					<Badge variant="outline">Fördermitglied</Badge>
				</div>
				<span class="text-ink-500 text-xs">Badge — a classification</span>
			</div>
			<div class="flex flex-col items-start gap-1.5">
				<div class="flex gap-2">
					<IdChip value="B-2026-014" />
					<IdChip value="AUS-2026-####" pending />
				</div>
				<span class="text-ink-500 text-xs">IdChip — an identifier, never coloured</span>
			</div>
		</div>
	{/snippet}
</Story>
