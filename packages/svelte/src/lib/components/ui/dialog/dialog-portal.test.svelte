<script lang="ts">
	import * as Dialog from "./index.js";
	import * as Sheet from "../sheet/index.js";
	import PortalProbe from "../overlay/portal-probe.test.svelte";

	let {
		to,
		disabled,
		dialog = false,
		nested = false,
		inside,
	}: {
		to?: string | HTMLElement;
		disabled?: boolean;
		dialog?: boolean;
		/** A dialog and a sheet opened inside the Content. */
		nested?: boolean;
		/** Reports the portal target in effect inside the Content. */
		inside?: (found: { portal: () => HTMLElement | null }) => void;
	} = $props();
</script>

<div data-testid="portal-host">
	<Dialog.Root open={dialog}>
		<Dialog.Portal {to} {disabled}>
			<p data-testid="portal-child">Inside</p>
			{#if dialog}
				<Dialog.Content>
					<Dialog.Title>Moved</Dialog.Title>
					{#if inside}<PortalProbe found={inside} />{/if}
					{#if nested}
						<Dialog.Root open>
							<Dialog.Content data-testid="inner-dialog"><Dialog.Title>Inner</Dialog.Title></Dialog.Content>
						</Dialog.Root>
						<Sheet.Root open>
							<Sheet.Content data-testid="inner-sheet"><Sheet.Title>Inner</Sheet.Title></Sheet.Content>
						</Sheet.Root>
					{/if}
				</Dialog.Content>
			{/if}
		</Dialog.Portal>
	</Dialog.Root>
</div>
