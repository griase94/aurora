<script lang="ts">
	import * as Dialog from './index.js';
	import { Button } from '../button/index.js';

	let {
		open = $bindable(false),
		footer = false,
		placement = "center",
	}: { open?: boolean; footer?: boolean; placement?: "center" | "top" } = $props();
</script>

<!-- No Dialog.Trigger on purpose: none of the real callers uses one, and the
     wrapper has to keep working without it. No hand-rolled close button
     either — dialog-content mounts the Kit's own. `footer` adds the footer
     six app dialogs write: Abbrechen wrapped in Dialog.Close, then the act. -->
<button type="button" data-testid="dialog-opener" onclick={() => (open = true)}>Open</button>

<Dialog.Root bind:open>
	<Dialog.Content {placement}>
		<Dialog.Header>
			<Dialog.Title>Delete project</Dialog.Title>
			<Dialog.Description>This cannot be undone.</Dialog.Description>
		</Dialog.Header>
		{#if footer}
			<Dialog.Footer>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="cta">Abbrechen</Button>
					{/snippet}
				</Dialog.Close>
				<Button variant="critical" size="cta">Projekt löschen</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
