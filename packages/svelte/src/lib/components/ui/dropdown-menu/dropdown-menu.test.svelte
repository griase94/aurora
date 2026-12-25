<script lang="ts">
	/** Test host: every kind of row, in an app of a given direction. */
	import Pencil from "@lucide/svelte/icons/pencil";
	import { provideAurora } from "../_shared/aurora-context.js";
	import * as DropdownMenu from "./index.js";

	let {
		refuse = false,
		dir = "ltr",
		around,
		onCheckedChange,
		onSelect,
	}: {
		refuse?: boolean;
		dir?: "ltr" | "rtl";
		around?: "ltr" | "rtl";
		onCheckedChange?: (checked: boolean) => void;
		onSelect?: () => void;
	} = $props();

	provideAurora(() => ({ platform: "other", dir }));

	let checked = $state(false);
</script>

<div dir={around}>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
		<DropdownMenu.Content>
			<DropdownMenu.Item data-testid="plain"><Pencil />Plain</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="full" icon={Pencil} description="What it does" shortcut={["mod", "E"]} aria-describedby="mine">Edit</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="named" aria-label="Mine" description="More">Edit</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="off" disabled {onSelect}>Print</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="locked" disabled description="Not yet" {onSelect}>Send</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="critical" tone="critical">Delete</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="destructive" variant="destructive" inset>Delete</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="link" data-slot="own-slot" description="Not drawn" shortcut={["mod", "L"]}>
				{#snippet child({ props })}<a {...props} class="mine" href="#there">Link</a>{/snippet}
			</DropdownMenu.Item>
			<DropdownMenu.Label>Alone</DropdownMenu.Label>
			<DropdownMenu.Group data-testid="group">
				<DropdownMenu.Label>Columns</DropdownMenu.Label>
				<DropdownMenu.CheckboxItem
					data-testid="box"
					bind:checked={() => checked, (next) => (checked = refuse ? checked : next)}
					{onCheckedChange}>Amount</DropdownMenu.CheckboxItem
				>
				<DropdownMenu.CheckboxItem data-testid="mixed" indeterminate closeOnSelect>Dates</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem data-testid="locked-box" disabled description="No project yet" {onCheckedChange}>Project</DropdownMenu.CheckboxItem>
			</DropdownMenu.Group>
			<DropdownMenu.RadioGroup value="a" data-testid="radios">
				<DropdownMenu.Label>Order</DropdownMenu.Label>
				<DropdownMenu.RadioItem value="a" data-testid="radio" description="By date">Newest</DropdownMenu.RadioItem>
				<DropdownMenu.RadioItem value="b" data-testid="locked-radio" disabled description="No amounts yet">Largest</DropdownMenu.RadioItem>
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</div>
