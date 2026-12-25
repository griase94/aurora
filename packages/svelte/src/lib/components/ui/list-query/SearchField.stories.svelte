<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { waitFor } from "storybook/test";
	import SearchField from "./SearchField.svelte";
	import { acceptSuggestion } from "./row-model.js";
	import { activeFilterItems } from "./labels.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_INBOX_DEF, KIT_MEMBERS_DEF, auslageGet, kitVerein, memberGet } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { SearchField } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Search a list in your own words: any fragment, an amount, a date or a number, with the reason it matched offered as a filter.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/SearchField.svelte",
		anatomy: [
			{ n: 1, label: "Search landmark (role=search) around the one field anatomy", selector: '[data-slot="search-field"]' },
			{ n: 2, label: "Field: scope hint as placeholder, built from the def's search fields", selector: '[data-slot="search-input"]' },
			{ n: 3, label: "Clear: 36px, 44px hit area on a coarse pointer", selector: '[data-slot="search-clear"]' },
			{ n: 4, label: "Suggestions: a listbox under the field, at most 6 (phone 5)", selector: '[data-testid="list-query-suggestions"]' },
		],
		keymap: [
			{ keys: "/", effect: "Opt-in (`shortcut`): focuses the list search from anywhere that is not itself editable or inside a dialog", provenBy: "Keyboard" },
			{ keys: "↓ / ↑", effect: "Moves through the suggestions; DOM focus stays in the field", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Accepts the active suggestion, else writes the search at once", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the suggestions, then clears the text, then leaves the field", provenBy: "Keyboard" },
			{ keys: "Backspace", effect: "At the start of an empty field, removes the last filter token", provenBy: "Tokens" },
		],
		canon: [
			{ size: "field", classes: "FIELD_SURFACE, min-h-11, 40px with a fine pointer, 16px text on a phone, 14px from sm", guard: "control-height-canon.test.ts" },
			{ size: "suggestion", classes: "min-h-11 pointer-fine:min-h-10, rounded-inner, data-active:bg-muted", guard: "SearchField.test.ts" },
		],
		tokens: ["--field-edge", "--placeholder", "--ring", "--popover", "--muted", "--ink-500"],
		related: ["Components/Data display/List query/QueryRow", "Components/Fields/Combobox", "Components/Data display/ListHead"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/SearchField.test.ts", "tests/unit/list-query/suggest.test.ts", "tests/unit/list-query/tier.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. One search for every list: German folding, multi-word AND, amounts, dates and IDs as suggested filters, the scope hint from the declared fields only." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/SearchField",
		component: SearchField,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const resolveId = (t: { raw: string }) => {
		const n = t.raw.replace(/\D/g, "");
		const hit = v.verein.auslagen.find((a) => a.businessId.endsWith(`-${n.padStart(3, "0")}`));
		return hit && /aus/i.test(t.raw) ? { label: `${hit.businessId} · ${hit.bezeichnung}`, href: `#${hit.businessId}` } : null;
	};
</script>

{#snippet live(search: string, extra: Record<string, unknown> = {})}
	<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} {search}>
		{#snippet children({ query, snap })}
			<SearchField
				def={snap.def}
				value={snap.draft}
				onValueChange={(t) => query.setDraft(t)}
				onSubmit={() => query.flushSearch()}
				onAccept={(s) => acceptSuggestion(query, s)}
				suggestOptions={{ options: v.inboxOptions, resolveId }}
				{ctx}
				queryState={snap.state}
				pending={snap.pending}
				{...extra}
			/>
		{/snippet}
	</QueryHarness>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<div class="w-full max-w-md">{@render live("")}</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-md">{@render live("")}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<!-- A stated width: Anatomy lays its specimen out shrink-to-fit, where a `w-full` container query box has no width of its own and collapsed to 0px (polish sweep). --><div class="w-[min(28rem,calc(100vw-4rem))] pb-64">{@render live("12,50")}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The state matrix: every state the field has, on the Inbox fixture. -->
<Story name="States" exportName="States">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "empty", label: "Empty: the scope hint names the declared fields" },
				{ id: "typed", label: "Typed: plain text filters, no dropdown" },
				{ id: "busy", label: "Refining: the busy dot, after 400 ms" },
				{ id: "count", label: "The count in the field" },
				{ id: "long", label: "Long German value (capped at 200 characters)" },
				{ id: "disabled", label: "First load: shown, not yet operable" },
			]}
		>
			{#snippet frame(id)}
				<!-- One page, six searches: each frame names its own landmark. -->
				{#if id === "empty"}
					{@render live("", { label: "Auslagen durchsuchen (leer)" })}
				{:else if id === "typed"}
					{@render live("?q=Kaffeemaschine", { label: "Auslagen durchsuchen (getippt)" })}
				{:else if id === "busy"}
					<SearchField def={KIT_INBOX_DEF} value="Bewirtung Sommerfest" onValueChange={() => {}} pending label="Auslagen durchsuchen (lädt)" />
				{:else if id === "count"}
					<SearchField def={KIT_INBOX_DEF} value="Schaefer" onValueChange={() => {}} trailingCount="12 von 1.500" label="Auslagen durchsuchen (Zahl im Feld)" />
				{:else if id === "long"}
					<SearchField
						def={KIT_MEMBERS_DEF}
						value="Maximiliane von Hohenzollern-Sigmaringen Jugendfreizeit Sommerlager"
						onValueChange={() => {}}
						label="Mitglieder durchsuchen (lang)"
					/>
				{:else}
					<SearchField def={KIT_INBOX_DEF} value="" onValueChange={() => {}} disabled label="Auslagen durchsuchen (gesperrt)" />
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- Query understanding, opened: a recognised token offers its filter. -->
{#snippet opened()}<div class="w-full max-w-md pb-80">{@render live("")}</div>{/snippet}

<Story
	name="Suggestions amount"
	exportName="SuggestAmount"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard("12,50");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Suggestions range"
	exportName="SuggestRange"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard(">50");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Suggestions date"
	exportName="SuggestDate"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard("31.10.");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Suggestions AUS number"
	exportName="SuggestId"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard("AUS-14");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Suggestions member"
	exportName="SuggestName"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard("schaefer");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Suggestions status"
	exportName="SuggestStatus"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-search"));
		await userEvent.keyboard("gepr");
	}}
>
	{#snippet template()}{@render opened()}{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const input = canvas.getByTestId("list-query-search") as HTMLInputElement;
		(document.activeElement as HTMLElement | null)?.blur();
		await userEvent.keyboard("/");
		if (document.activeElement !== input) throw new Error("/ must focus the search");
		await userEvent.keyboard("12,50");
		await userEvent.keyboard("{ArrowDown}");
		if (!input.getAttribute("aria-activedescendant")) throw new Error("ArrowDown must activate a suggestion");
		await userEvent.keyboard("{Escape}");
		if (input.getAttribute("aria-expanded") !== "false") throw new Error("Esc must first close the list");
		await userEvent.keyboard("{Escape}");
		await waitFor(() => {
			if (input.value !== "") throw new Error("the second Esc must clear the text");
		});
		await userEvent.keyboard("12,50{ArrowDown}{Enter}");
		await waitFor(() => {
			if (input.value !== "") throw new Error("Enter must turn the amount into a filter");
		});
	}}
>
	{#snippet template()}
		<div class="w-full max-w-md pb-64">{@render live("", { shortcut: true })}</div>
	{/snippet}
</Story>

<Story
	name="Tokens"
	exportName="Tokens"
	play={async ({ canvas, userEvent }) => {
		const input = canvas.getByTestId("list-query-search");
		await userEvent.click(input);
		const before = canvas.queryAllByTestId(/^list-query-token-/).length;
		await userEvent.keyboard("{Backspace}");
		await waitFor(() => {
			if (canvas.queryAllByTestId(/^list-query-token-/).length !== before - 1) {
				throw new Error("Backspace at the start must remove the last token");
			}
		});
	}}
>
	{#snippet template()}
		<div class="w-full max-w-xl">
			<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} search="?status=offen&betragMin=5000&belegFehlt=true">
				{#snippet children({ query, snap, lf })}
					<SearchField
						def={snap.def}
						value={snap.draft}
						onValueChange={(t) => query.setDraft(t)}
						tokens={activeFilterItems(snap.def, snap.state, {}, { format: lf })}
						onRemoveToken={(k) => query.setFilter(k, null)}
					/>
				{/snippet}
			</QueryHarness>
		</div>
	{/snippet}
</Story>

<Story name="Members" exportName="Members" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-full max-w-md">
			<QueryHarness def={KIT_MEMBERS_DEF} rows={v.verein.members} get={memberGet} {ctx} search="?q=Mueller">
				{#snippet children({ query, snap })}
					<SearchField def={snap.def} value={snap.draft} onValueChange={(t) => query.setDraft(t)} />
					<p class="mt-2 text-meta text-ink-500">„Mueller“ finds {snap.result.total} of {snap.result.totalAll}, Müller included.</p>
				{/snippet}
			</QueryHarness>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The hint comes from the def's search fields, so it names exactly what the search looks in."
			badWhy="A hand-written placeholder promised „Mitglied, Beleg, Betrag“ on Transaktionen while the query searched neither the Beleg number nor the amount."
		>
			{#snippet good()}<div class="w-72"><SearchField def={KIT_MEMBERS_DEF} value="" onValueChange={() => {}} shortcut={false} /></div>{/snippet}
			{#snippet bad()}
				<div class="w-72">
					<input class="h-11 w-full rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-lead" placeholder="Mitglied, Beleg, Betrag …" aria-label="Suchen" />
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
