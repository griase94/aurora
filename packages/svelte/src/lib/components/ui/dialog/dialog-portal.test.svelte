<script lang="ts">
	import * as Dialog from "./index.js";

	let { to, disabled, dialog = false }: { to?: string | HTMLElement; disabled?: boolean; dialog?: boolean } =
		$props();
</script>

<div data-testid="portal-host">
	<Dialog.Root open={dialog}>
		<Dialog.Portal {to} {disabled}>
			<p data-testid="portal-child">Inside</p>
			{#if dialog}
				<Dialog.Content>
					<Dialog.Title>Moved</Dialog.Title>
				</Dialog.Content>
			{/if}
		</Dialog.Portal>
	</Dialog.Root>
</div>
