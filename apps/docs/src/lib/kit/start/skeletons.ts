/**
 * The three copy-paste skeletons behind the Start page's task doors.
 *
 * Each one is the smallest route body that already passes the kit: the page
 * shell at its canonical width, ONE primary action, every state the screen can
 * be in (empty, invalid, irreversible), money through `formatMoney` with
 * tabular numerals, German du-form copy. The props are the components' real
 * ones (kit.json lists them); tests/unit/kit-start-skeletons.test.ts checks
 * that every import resolves and every component it names has a page.
 */

export interface Skeleton {
  id: "list" | "form" | "confirm";
  /** The door's name. */
  title: string;
  /** One sentence: what the door builds. */
  what: string;
  /** The kit parts, in the order the skeleton uses them. */
  parts: string[];
  /** The Patterns page that explains the whole. */
  pattern: string;
  code: string;
}

const LIST = `<script lang="ts">
	import { goto } from "$app/navigation";
	import { Button } from "@aurora/svelte/button";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { ListHead } from "@aurora/svelte/list-toolbar";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Pagination } from "@aurora/svelte/pagination";
	import Plus from "@lucide/svelte/icons/plus";

	let { data } = $props();

	// The URL is the state: search and page are query parameters. Typing rewrites the same history entry.
	const search = (q: string) => goto(\`?q=\${encodeURIComponent(q)}\`, { keepFocus: true, noScroll: true, replaceState: true });
	// Nobody yet: the empty state offers the first act, and the head shows no second one.
	const bare = $derived(data.total === 0 && !data.q);
	const goToPage = (p: number) => goto(\`?q=\${encodeURIComponent(data.q)}&page=\${p}\`);
</script>

{#snippet primary()}
	<Button size="row" href="/app/mitglieder/neu">
		<Plus aria-hidden="true" />Mitglied anlegen
	</Button>
{/snippet}

{#snippet first()}
	<Button href="/app/mitglieder/neu"><Plus aria-hidden="true" />Erstes Mitglied anlegen</Button>
{/snippet}

{#snippet meta()}
	<span class="tabular-nums">{data.total} Mitglieder</span>
{/snippet}

<!-- Stands in the app's <main> (AppShell brings one). One plain search. For filters, a sort and a selection start from the screen template instead:
     pnpm exec aurora-templates add index-list -->
<PageShell width="list">
	<ListHead
		title="Mitglieder"
		meta={bare ? undefined : meta}
		primary={bare ? undefined : primary}
		search={{
			value: data.q,
			placeholder: "Name oder E-Mail",
			"aria-label": "Mitglieder durchsuchen",
			testId: "member-search",
			onValueChange: search,
		}}
	>
		{#if data.total === 0}
			<EmptyState
				title={data.q ? "Niemand gefunden" : "Noch keine Mitglieder"}
				description={data.q
					? "Probier einen anderen Namen oder lösch die Suche."
					: "Leg das erste Mitglied an. Name und E-Mail reichen für den Anfang."}
				tone={data.q ? "neutral" : "brand"}
				headingLevel={2}
				action={data.q ? undefined : first}
			/>
		{:else}
			<EntityList label="Mitgliederliste">
				{#each data.rows as row (row.id)}
					{#snippet trailing()}
						<span class="text-ink-700 tabular-nums">{formatMoney(row.offenCents)}</span>
					{/snippet}
					<EntityRow role="listitem" title={row.name} href="/app/mitglieder/{row.id}" {trailing} />
				{/each}
			</EntityList>
			<Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={goToPage} />
		{/if}
	</ListHead>
</PageShell>
`;

const FORM = `<script lang="ts">
	import { enhance } from "$app/forms";
	import { Button } from "@aurora/svelte/button";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { Input } from "@aurora/svelte/input";
	import { MoneyField } from "@aurora/svelte/money-field";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";

	let { form } = $props();
	let saving = $state(false);
	// The server action answers with one sentence per field, shown until the field is edited, and with the values as
	// they were posted: a page without JavaScript has only those.
	const errors = $derived(form?.errors ?? {});
	const values = $derived(form?.values ?? {});
</script>

{#snippet cancel()}
	<Button variant="secondary" size="cta" href="/app/ausgaben">Abbrechen</Button>
{/snippet}

<!-- Stands in the app's <main> (AppShell brings one). -->
<PageShell width="form">
	<PageHeader title="Neue Ausgabe" back={{ href: "/app/ausgaben", label: "Ausgaben" }} />

	<form
		method="POST"
		class="form-rows flex flex-col"
		use:enhance={({ formData }) => {
			saving = true;
			// The amount arrives as whole cents here. Without JavaScript the typed text arrives and this mark does not:
			// the action then reads the text with parseMoneyText from "@aurora/svelte/money-field".
			formData.set("betragInCent", "1");
			return async ({ update }) => {
				await update();
				saving = false;
			};
		}}
	>
		<Field.Root for="f-bezeichnung" name="bezeichnung" required error={errors.bezeichnung} errorKey={form}>
			<Field.Label>Bezeichnung</Field.Label>
			<Input value={values.bezeichnung ?? ""} />
		</Field.Root>

		<FieldGroup label="Betrag" for="f-betrag" required hint="In Euro, ohne Vorzeichen." error={errors.betrag} errorKey={form}>
			{#snippet children({ describedBy, invalid })}
				<MoneyField id="f-betrag" name="betrag" text={values.betragText ?? ""} required {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>

		<!-- Never disabled for a gap: a press with a field still empty is answered by that field. -->
		<FormFooter layout="inline" submitLabel="Speichern" submitting={saving} secondary={cancel} />
	</form>
</PageShell>
`;

const CONFIRM = `<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import { InlineConfirm } from "@aurora/svelte/inline-confirm";

	let { beitrag, storniere, entferneNotiz } = $props();
	let open = $state(false);
</script>

<!-- Reversible, inside a row: two gestures, no new surface. -->
<InlineConfirm label="Notiz entfernen" confirmLabel="Wirklich entfernen" onConfirm={entferneNotiz} />

<!-- Irreversible: a dialog whose title is a question and whose consequence is a sentence. -->
<Button variant="danger-outline" size="cta" onclick={() => (open = true)}>Stornieren…</Button>

<ConfirmDialog
	bind:open
	title="Beitrag stornieren?"
	subtitle="{beitrag.name} · Buchungsjahr {beitrag.jahr}"
	consequence="Die Zahlung wird aus der EÜR genommen. Der Vorgang bleibt im Verlauf sichtbar."
	severity="critical"
	confirmLabel="Stornieren"
	onConfirm={storniere}
/>
`;

export const SKELETONS: Skeleton[] = [
  {
    id: "list",
    title: "Build a list page",
    what: "Things you find and open: members, invoices, expenses. One head, one lens, rows that are links, and an empty state that says what to do.",
    parts: [
      "PageShell",
      "ListHead",
      "EntityList",
      "EntityRow",
      "EmptyState",
      "Pagination",
      "Button",
    ],
    pattern: "patterns-list-page--docs",
    code: LIST,
  },
  {
    id: "form",
    title: "Build a form",
    what: "Create or edit one thing. Every field as wide as the column, money as whole cents, and a submit that is never disabled: a press with a gap is answered by the field that has it.",
    parts: [
      "PageShell",
      "PageHeader",
      "Field",
      "FieldGroup",
      "Input",
      "MoneyField",
      "FormFooter",
      "Button",
    ],
    pattern: "patterns-form--docs",
    code: FORM,
  },
  {
    id: "confirm",
    title: "Build a confirm",
    what: "Before something that cannot be undone. Reversible acts confirm in the row; irreversible ones ask a question and state the consequence.",
    parts: ["InlineConfirm", "ConfirmDialog", "Button"],
    pattern: "patterns-confirm--docs",
    code: CONFIRM,
  },
];
