<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { EntityRow } from "../entity-row/index.js";
	import { GroupedList, ListGroup } from "./index.js";

	let {
		figure = "+€199.00",
		figureLabel = "Net",
		action = false,
		estimatedRows,
		...rest
	}: Partial<ComponentProps<typeof GroupedList>> & {
		figure?: string;
		figureLabel?: string;
		action?: boolean;
		estimatedRows?: number;
	} = $props();
</script>

{#snippet exporting()}<button type="button">Export</button>{/snippet}

<GroupedList label="Bookings" {...rest}>
	<ListGroup title="September 2026" description="2 bookings" {figure} {figureLabel} {estimatedRows} actions={action ? exporting : undefined}>
		<EntityRow role="listitem" title="Frame repair" href="#a" />
		<EntityRow role="listitem" title="Brake pads" href="#b" />
	</ListGroup>
	<ListGroup title="August 2026">
		<EntityRow role="listitem" title="Tyres" />
	</ListGroup>
</GroupedList>
