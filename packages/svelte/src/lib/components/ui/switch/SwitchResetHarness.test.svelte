<script lang="ts">
	import { Switch } from "./index.js";

	let on = $state(true);
	/** The caller's own reset listener restores a saved value. */
	const restore = () => (on = false);
</script>

<form onreset={restore}>
	<Switch bind:checked={on} aria-label="x" />
</form>
