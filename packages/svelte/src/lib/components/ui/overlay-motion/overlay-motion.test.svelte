<script lang="ts">
	import * as Dialog from '../dialog/index.js';
	import * as Sheet from '../sheet/index.js';
	import { BottomSheet } from '../bottom-sheet/index.js';
	import type { OverlayMotion } from './index.js';

	let { kind, motion }: { kind: 'dialog' | 'sheet' | 'bottom-sheet'; motion?: OverlayMotion } =
		$props();
</script>

{#if kind === 'dialog'}
	<Dialog.Root open>
		<Dialog.Content {motion}>
			<Dialog.Title>Delete project</Dialog.Title>
		</Dialog.Content>
	</Dialog.Root>
{:else if kind === 'sheet'}
	<Sheet.Root open>
		<Sheet.Content side="bottom" {motion}>
			<Sheet.Title>More</Sheet.Title>
		</Sheet.Content>
	</Sheet.Root>
{:else}
	<BottomSheet isOpen={() => true} title="Create" {motion} data-testid="bs">
		<button type="button">Expense</button>
	</BottomSheet>
{/if}
