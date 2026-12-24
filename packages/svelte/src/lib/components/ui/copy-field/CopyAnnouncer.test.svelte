<script lang="ts">
	import CopyAnnouncer from './CopyAnnouncer.svelte';
	import CopyField from './CopyField.svelte';

	let announcer = $state<CopyAnnouncer | undefined>();
	export function say(label: string) {
		announcer?.announce(label);
	}
</script>

<div data-testid="page">
	<CopyAnnouncer bind:this={announcer} />
</div>
<div role="dialog" aria-modal="true" aria-label="Payment" data-testid="modal">
	<CopyField label="IBAN" value="DE00" field="iban" onCopied={(label, button) => announcer?.announce(label, button)} />
</div>
