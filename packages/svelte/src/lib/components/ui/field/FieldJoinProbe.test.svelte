<script lang="ts">
	import * as Field from "./index.js";
	import FieldJoinState from "./FieldJoinState.test.svelte";
</script>

<Field.Root>
	<Field.Label>Purpose</Field.Label>
	<FieldJoinState testid="first" />
	<FieldJoinState testid="second" />
</Field.Root>
<FieldJoinState testid="outside" />
