<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Input } from "@aurora/svelte/input";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { Tabs, tabId, tabPanelId } from "@aurora/svelte/tabs";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Callout } from "@aurora/svelte/callout";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { DocSheet } from "@aurora/svelte/doc-sheet";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { MoneyField } from "@aurora/svelte/money-field";
	import Highlight from "../../../../../../packages/svelte/src/lib/components/ui/list-query/Highlight.svelte";
	import { tokenize } from "../../../../../../packages/svelte/src/lib/engines/query/tokens.js";
	import UsersIcon from "@lucide/svelte/icons/users";
	import hostileCss from "./hostile-consumer.css?raw";

	// The id is read from `title` (`foundations-cascade-layers--…`), see the
	// note in Spacing-Radius-Canon.stories.svelte.
	const { Story } = defineMeta({ title: "Foundations/Cascade layers" });

	/** One strip per column; the ids carry the column, so no two tabs share one. */
	const tabs = (col: string) => [
		{ id: `${col}-offen`, label: "Offen", count: 3 },
		{ id: `${col}-erledigt`, label: "Erledigt" },
	];

	/** The consumer's utilities, as an app would put them on a kit component. */
	const UTIL_SURFACE = "hostile-p-2 hostile-rounded-none hostile-bg-mint";
	const UTIL_ACT = "hostile-rounded-none hostile-bg-forest";
</script>

<!-- The fixture goes in as raw text: no build step touches it, so the page
     shows exactly what apps/docs/tests/kit/hostile-consumer.spec.ts measures, and the
     package fixture can load the same file. A text node, never markup. -->
{#snippet fixture()}
	<svelte:element this={"style"} data-fixture="hostile-consumer">{hostileCss}</svelte:element>
{/snippet}

<!-- Each column's head (its title, and in the first story the consumer's
     own markup) is a grid row of its own, so the hostile head's taller
     margins never push its specimens below their plain twins. At phone
     width the order runs plain head, plain specimens, hostile head, hostile
     specimens. -->
{#snippet head(hostile: boolean, title: string, control: boolean)}
	<div
		class="flex min-w-0 flex-col gap-stack {hostile ? 'order-3 sm:order-2' : 'order-1'}"
		data-column-head={hostile ? "hostile" : "plain"}
		data-hostile-consumer={hostile ? "" : undefined}
	>
		<h3 class="text-title-s text-ink-900 m-0 font-semibold">{title}</h3>
		{#if control}
			<!-- Not kit: the consumer's own markup on its own white ground, so
			     its CSS is visibly live and readable in both themes. -->
			<div class="flex flex-wrap items-center gap-2 rounded-inner p-2" style="background: #fff; color: #18131f" data-control>
				<button type="button">A plain button</button>
				<p>A plain paragraph.</p>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet column(hostile: boolean)}
	<section
		class="flex min-w-0 flex-col gap-stack {hostile ? 'order-4' : 'order-2 sm:order-3'}"
		aria-label={hostile ? "Hostile consumer specimens" : "Plain page specimens"}
		data-column={hostile ? "hostile" : "plain"}
		data-hostile-consumer={hostile ? "" : undefined}
	>
		<div class="flex flex-wrap items-center gap-2" data-specimen="buttons">
			<Button>Beitrag buchen</Button>
			<Button variant="secondary">Abbrechen</Button>
			<Button variant="ghost">Später</Button>
			<Button variant="primary" tone="critical">Löschen</Button>
		</div>
		<div class="flex flex-wrap items-center gap-2" data-specimen="button-states">
			<Button data-gate="Nichts ausgewählt" aria-disabled="true">Als bezahlt markieren</Button>
			<Button pending>Wird gebucht</Button>
			<Button disabled>Nicht möglich</Button>
		</div>
		<div data-specimen="field" style="width: 18rem; max-width: 100%">
			<FieldGroup label="Betrag" for={hostile ? "cl-h-betrag" : "cl-p-betrag"} hint="In Euro, zum Beispiel 12,50.">
				{#snippet children({ describedBy, invalid })}
					<Input id={hostile ? "cl-h-betrag" : "cl-p-betrag"} value="12,50" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
		<div data-specimen="field-invalid" style="width: 18rem; max-width: 100%">
			<FieldGroup label="Betrag" for={hostile ? "cl-h-falsch" : "cl-p-falsch"} error="Schreib den Betrag mit Ziffern, zum&nbsp;Beispiel 12,50.">
				{#snippet children({ describedBy, invalid })}
					<Input id={hostile ? "cl-h-falsch" : "cl-p-falsch"} value="12,5O" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
		<div data-specimen="money-field" style="width: 18rem; max-width: 100%">
			<FieldGroup label="Betrag" for={hostile ? "cl-h-money" : "cl-p-money"}>
				{#snippet children({ describedBy, invalid })}
					<MoneyField id={hostile ? "cl-h-money" : "cl-p-money"} cents={2460} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
		<div data-specimen="checkbox">
			<Checkbox checked label="Beleg liegt vor" />
		</div>
		<div data-specimen="tabs">
			<Tabs tabs={tabs(hostile ? "hostile" : "plain")} value={hostile ? "hostile-offen" : "plain-offen"} aria-label={hostile ? "Hostile consumer tabs" : "Plain page tabs"} />
			<div id={tabPanelId(hostile ? "hostile-offen" : "plain-offen")} role="tabpanel" aria-labelledby={tabId(hostile ? "hostile-offen" : "plain-offen")} class="text-meta text-ink-500 mt-2">
				Drei offene Aufgaben.
			</div>
		</div>
		<div class="flex flex-wrap items-center gap-2" data-specimen="status">
			<StatusPill tone="success">Bezahlt</StatusPill>
			<StatusPill tone="warn">Überfällig</StatusPill>
			<StatusPill tone="open">Offen</StatusPill>
		</div>
		<div data-specimen="callout">
			<Callout tone="warn" title="Drei Beiträge ohne Zahlungseingang" subtitle="Die Frist lief am 31. März ab." />
		</div>
		<div data-specimen="empty-state">
			<EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an.">
				{#snippet icon()}<UsersIcon />{/snippet}
			</EmptyState>
		</div>
		<div data-specimen="doc-sheet">
			<DocSheet title="Rechnung 2026-014" subtitle="An Lena Huber">
				<p class="m-0">Beitrag 2026, 24,60 €</p>
			</DocSheet>
		</div>
		<div class="rounded-surface bg-card shadow-elev-1" data-specimen="skeleton">
			<Skeleton shape="row" />
		</div>
	</section>
{/snippet}

{#snippet utilities(hostile: boolean)}
	<section
		class="flex min-w-0 flex-col gap-stack {hostile ? 'order-4' : 'order-2 sm:order-3'}"
		aria-label={hostile ? "With the consumer's utilities" : "Without"}
		data-column={hostile ? "hostile" : "plain"}
		data-hostile-consumer={hostile ? "" : undefined}
	>
		<div class="flex flex-wrap items-center gap-2" data-specimen="utility-wins">
			<Button class={hostile ? UTIL_ACT : undefined} data-expect="utility">Beitrag buchen</Button>
			<DocSheet class={hostile ? UTIL_SURFACE : undefined} data-testid="cl-doc-sheet" title="Rechnung 2026-014" />
		</div>
		<!-- A descendant utility reaches the match a Highlight draws itself. -->
		<div class={["text-body text-ink-700", hostile && "hostile-mark-normal"]} data-specimen="utility-wins-descendant">
			<Highlight text="Käthe Müller" tokens={tokenize("muller")} />
		</div>
		<div class="flex flex-wrap items-center gap-2" data-specimen="state-wins">
			<Button class={hostile ? UTIL_ACT : undefined} data-expect="state" data-gate="Nichts ausgewählt" aria-disabled="true">Als bezahlt markieren</Button>
			<Button class={hostile ? UTIL_ACT : undefined} data-expect="state" disabled>Nicht möglich</Button>
		</div>
		<div data-specimen="state-wins-field" style="width: 18rem; max-width: 100%">
			<FieldGroup label="Betrag" for={hostile ? "cl-hu-falsch" : "cl-pu-falsch"} error="Schreib den Betrag mit Ziffern.">
				{#snippet children({ describedBy, invalid })}
					<Input
						id={hostile ? "cl-hu-falsch" : "cl-pu-falsch"}
						class={hostile ? "hostile-border-forest" : undefined}
						data-expect="state"
						value="12,5O"
						aria-describedby={describedBy}
						aria-invalid={invalid}
					/>
				{/snippet}
			</FieldGroup>
		</div>
		<div class="flex flex-wrap items-center gap-2" data-specimen="escape-hatch">
			<Button data-expect="unlayered" data-hostile-unlayered={hostile ? "" : undefined} data-gate="Nichts ausgewählt" aria-disabled="true">Unlayered wins</Button>
		</div>
	</section>
{/snippet}

<Story name="Hostile consumer" exportName="HostileConsumer" tags={["!dev"]}>
	{#snippet template()}
		{@render fixture()}
		<div class="grid grid-cols-1 gap-x-section gap-y-stack-loose sm:grid-cols-2" data-fixture-pairs>
			{@render head(false, "Plain page", true)}
			{@render head(true, "Hostile consumer", true)}
			{@render column(false)}
			{@render column(true)}
		</div>
	{/snippet}
</Story>

<Story name="Consumer utilities and states" exportName="UtilitiesAndStates" tags={["!dev"]}>
	{#snippet template()}
		{@render fixture()}
		<div class="grid grid-cols-1 gap-x-section gap-y-stack-loose sm:grid-cols-2" data-fixture-pairs>
			{@render head(false, "Without", false)}
			{@render head(true, "With the consumer's utilities", false)}
			{@render utilities(false)}
			{@render utilities(true)}
		</div>
	{/snippet}
</Story>
