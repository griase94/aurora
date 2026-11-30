<script lang="ts">
	import FactsTable from './FactsTable.svelte';
	import FactsRow from './FactsRow.svelte';
</script>

<FactsTable>
	<FactsRow label="Bezahlt von" align="start" data-testid="rich-value">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- static test fixture -->
		<a href="/app/mitglieder/m-01">Anna Huber</a>
	</FactsRow>
	<FactsRow label="Beitrag" tabular data-testid="ruler-value">69,00 €</FactsRow>
	<FactsRow label="Erstattung" tabular sub="überwiesen am 20.06.2026" data-testid="sub-value">42,00 €</FactsRow>
	<FactsRow label="Kommentar" muted data-testid="muted-value">Kein Kommentar hinterlegt.</FactsRow>
	<FactsRow label="Kund:in" stack="auto" data-testid="auto-value">Kulturkreis Pankow e.&nbsp;V.</FactsRow>
</FactsTable>
