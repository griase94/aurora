<script lang="ts">
	import * as Dialog from "../dialog/index.js";
	import * as Popover from "./index.js";

	let { onDialogDismiss }: { onDialogDismiss?: () => void } = $props();
	let dialogOpen = $state(true);
</script>

<Dialog.Root bind:open={dialogOpen}>
	<Dialog.Content onDismiss={onDialogDismiss}>
		<Dialog.Title>Edit the entry</Dialog.Title>
		<Popover.Root>
			<Popover.Trigger>open</Popover.Trigger>
			<Popover.Content presentation="anchored" aria-label="About the rate">
				<button data-testid="inside">inside</button>
			</Popover.Content>
		</Popover.Root>
	</Dialog.Content>
</Dialog.Root>
