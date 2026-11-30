<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import BrandPreview from "../handbuch/BrandPreview.svelte";
	import TokenRoleTable from "../handbuch/TokenRoleTable.svelte";

	const { Story } = defineMeta({ title: "Foundations/Theming and brands" });
</script>

<Story name="The brand contract" exportName="BrandSlots" tags={["!dev"]}>
	{#snippet template()}
		<TokenRoleTable owner="brand" caption="The slots of the brand contract" />
	{/snippet}
</Story>

<Story name="Core roles" exportName="CoreRoles" tags={["!dev"]}>
	{#snippet template()}
		<TokenRoleTable owner="core" caption="The roles every brand shares" />
	{/snippet}
</Story>

<Story name="Generated brands" exportName="GeneratedBrands" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-8">
			<BrandPreview
				title="Two seeds: the two-colour button"
				input={{ id: "kranich", primary: "#0f766e", accent: "#f59e0b" }}
			/>
			<BrandPreview
				title="A pale seed keeps its colour and takes dark ink"
				input={{ id: "sonne", primary: "#ffd400", ground: "flat" }}
			/>
			<BrandPreview
				title="A dark seed is lifted in Dark"
				input={{ id: "tinte", primary: "#0b0b0f", ground: "flat" }}
			/>
		</div>
	{/snippet}
</Story>
