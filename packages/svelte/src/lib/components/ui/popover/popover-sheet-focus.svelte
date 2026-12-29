<!--
@component
Hands focus return to the Popover, or to the menu, whose surface the Sheet
is: a Sheet.Root remembers a trigger of its own (or whatever had focus when
it opened) before it asks `returnFocus`. A trigger that is not in the page
makes it ask every time. Renders nothing. Internal.
-->
<script lang="ts">
	import { getDialogContext } from "../dialog/context.js";

	const sheet = getDialogContext();
	if (sheet) sheet.trigger = document.createElement("span");
</script>
