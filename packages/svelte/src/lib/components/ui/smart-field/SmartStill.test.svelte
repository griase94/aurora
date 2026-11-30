<script lang="ts">
	// Test harness (not exported from the kit): one frozen still of the demo
	// member number, typed 2026a with refusal="tint".
	import SmartField from './SmartField.svelte';
	import SmartStill from './SmartStill.svelte';
	import { memberNoMask, validateMemberNo } from './demo-masks.js';
</script>

<SmartStill type="2026a">
	<SmartField id="still-tint" mask={memberNoMask} validate={validateMemberNo} lead="M-" refusal="tint" numeric />
</SmartStill>
