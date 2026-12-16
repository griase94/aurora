<script lang="ts">
	import { useFieldset } from "../fieldset/index.js";

	const fieldset = useFieldset();
</script>

<span data-testid="invalid-count">{fieldset?.invalidCount}</span>
