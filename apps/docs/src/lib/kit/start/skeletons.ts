/**
 * The three copy-paste skeletons behind the Start page's task doors.
 *
 * Each one is the smallest route body that already passes the kit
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
import { ListHead } from "@aurora/svelte/list-toolbar";
import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
import { EmptyState } from "@aurora/svelte/empty-state";
import { Pagination } from "@aurora/svelte/pagination";
import { Button } from "@aurora/svelte/button";
import { formatMoney } from "@aurora/svelte/money-display";
	import Plus from "@lucide/svelte/icons/plus";

	let { data } = $props();

	// The URL is the state: search and page are query parameters.
	const search = (q: string) => goto(\`?q=\${encodeURIComponent(q)}\`, { keepFocus: true });
	const goToPage = (p: number) => goto(\`?q=\${encodeURIComponent(data.q)}&page=\${p}\`);
</script>

{#snippet primary()}
	<Button size="row" href="/app/mitglieder/neu">
		<Plus aria-hidden="true" />Mitglied anlegen
	</Button>
{/snippet}

{#snippet meta()}
	<span class="tabular-nums">{data.total} Mitglieder</span>
{/snippet}

<main class="mx-auto w-full max-w-5xl px-4 py-6">
	<ListHead
		title="Mitglieder"
		{meta}
		{primary}
		search={{
			value: data.q,
			placeholder: "Name oder E-Mail",
			ariaLabel: "Mitglieder durchsuchen",
			testId: "member-search",
			onInput: search,
		}}
	>
		{#if data.rows.length === 0}
			<EmptyState
				title={data.q ? "Niemand gefunden" : "Noch keine Mitglieder"}
				description={data.q
					? "Probier einen anderen Namen oder lösch die Suche."
					: "Leg das erste Mitglied an — Name und E-Mail reichen für den Anfang."}
				tone={data.q ? "neutral" : "brand"}
				headingLevel={2}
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
</main>
`;

const FORM = `<script lang="ts">
	import { enhance } from "$app/forms";
import { Button } from "@aurora/svelte/button";
import { DateField } from "@aurora/svelte/date-field";
import * as Field from "@aurora/svelte/field";
import { FieldGroup } from "@aurora/svelte/field-group";
import { FormFooter } from "@aurora/svelte/form-footer";
import { Input } from "@aurora/svelte/input";
import { MoneyField } from "@aurora/svelte/money-field";
import { PageHeader } from "@aurora/svelte/page-header";
import { PageShell } from "@aurora/svelte/page-shell";

	let { form } = $props();
	let saving = $state(false);
	let title = $state("");
	let cents = $state<number | null>(null);
	let date = $state("");

	// The server action answers with a sentence per field.
	const errors = $derived(form?.errors ?? {});
	// Each gap leads to its field; the footer names them, a press goes to the first.
	const missing = $derived(
		[
			{ open: !title, label: "Bezeichnung", target: "bezeichnung" },
			{ open: cents === null, label: "Betrag", target: "betrag" },
			{ open: !date, label: "Datum", target: "datum" },
		].filter((gap) => gap.open),
	);
</script>

{#snippet cancel()}<Button variant="outline" size="cta" href="/app/ausgaben">Abbrechen</Button>{/snippet}

<PageShell width="form">
	<PageHeader title="Neue Ausgabe" back={{ href: "/app/ausgaben", label: "Ausgaben" }} />
	<form
		method="POST"
		class="form-rows flex flex-col"
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				await update();
				saving = false;
			};
		}}
	>
		<Field.Root for="bezeichnung" name="bezeichnung" required error={errors.bezeichnung}>
			<Field.Label>Bezeichnung</Field.Label>
			<Input bind:value={title} />
		</Field.Root>
		<!-- Two short fields share a row, equally wide; on a phone they stack at the form's pitch. -->
		<div class="form-rows grid gap-x-4 sm:grid-cols-2">
			<FieldGroup label="Betrag" for="betrag" required error={errors.betrag}>
				{#snippet children({ describedBy, invalid })}
					<!-- Hands the server whole cents. -->
					<MoneyField id="betrag" name="betrag" required bind:cents {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Datum" for="datum" required error={errors.datum}>
				{#snippet children({ describedBy, invalid })}
					<DateField id="datum" name="datum" required bind:value={date} aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
		<!-- Never disabled for a gap: a press with a gap open goes to it. -->
		<FormFooter {missing} submitLabel="Speichern" submitting={saving} secondary={cancel} />
	</form>
</PageShell>
`;

const CONFIRM = `<script lang="ts">
import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
import { InlineConfirm } from "@aurora/svelte/inline-confirm";
import { Button } from "@aurora/svelte/button";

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
    what: "Create or edit one thing. The field for each value at one pitch, money as whole cents, and a footer that names what is missing and leads to it.",
    parts: [
      "PageShell",
      "PageHeader",
      "Field",
      "FieldGroup",
      "Input",
      "MoneyField",
      "DateField",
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
