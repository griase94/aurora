<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';

	export type TabPanelProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/** The `id` of the Tabs strip this panel belongs to. */
		tabs: string;
		/** The key of the tab whose content this is; for the active tab only, the strip's `value`. */
		value: string;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * The panel of one tab, away from its strip. Tabs draws it itself when the
	 * contents stand right under the strip (`panel`). It is a Tab stop, so the
	 * keyboard reaches a text without a control; pass `tabindex={undefined}`
	 * when its first element takes focus itself.
	 */
	import { cn } from '../../../utils.js';
	import { tabId, tabPanelId } from './tab-items.js';
	import { enterPage } from './tab-panels.js';

	let { ref = $bindable(null), class: className, id, tabs, value, children, ...rest }: TabPanelProps = $props();

	const panelId = $derived(id ?? tabPanelId(value, tabs));
	$effect(() => enterPage(tabs, value, panelId));
</script>

<div
	bind:this={ref}
	data-slot="tab-panel"
	data-state={rest.hidden ? 'inactive' : 'active'}
	aria-labelledby={tabId(value, tabs)}
	tabindex="0"
	class={cn('focus-visible:focus-ring', className)}
	{...rest}
	id={panelId}
	role="tabpanel"
>
	{@render children?.()}
</div>
