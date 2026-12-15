<!-- @kit-internal: a deprecated shim of ui/date-field DateField, listed once there (Atlas's register skips it). -->
<!--
	@deprecated The hero date is `ui/date-field` DateField with
	`size="hero"`. This shim keeps existing imports working until the next major version removes
	it; it renders exactly that and nothing else. Its `value` stays one-way: bind
	on `ui/date-field` DateField.
-->
<script lang="ts" module>
	import DateField, {
		type DateFieldProps as UnifiedDateFieldProps
	} from '../date-field/DateField.svelte';

	/** @deprecated Use `DateFieldProps` from `ui/date-field` with `size="hero"`. */
	export type DateFieldProps = Omit<UnifiedDateFieldProps, 'size' | 'onValueChange'>;
</script>

<script lang="ts">
	let props: DateFieldProps = $props();
</script>

<DateField {...props} size="hero" />
