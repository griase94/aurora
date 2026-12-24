<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { DisclosureChevron, DisclosureVariant } from "./Disclosure.svelte";

	/** Whether one row or several may be open. */
	export type DisclosureGroupType = "multiple" | "single";

	export type DisclosureGroupProps<K extends string = string> = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">
	> & {
		/** The look of the rows inside; default `row`. A row's own `variant` wins. */
		variant?: DisclosureVariant;
		/** Where the rows' chevron stands; default `end`. A row's own `chevron` wins. */
		chevron?: DisclosureChevron;
		/** `multiple` (default): every row opens on its own. `single`: opening a row closes the other one. */
		type?: DisclosureGroupType;
		/**
		 * The `key`s of the open rows, in the order they were opened; at most one
		 * with `type="single"`. Start with an array, empty or not, to let the
		 * group hold the state; left out, every row holds its own `open`.
		 */
		openKeys?: K[];
		/** Called with the open rows' keys after a person opened or closed one. */
		onOpenKeysChange?: (openKeys: K[]) => void;
		/** The Disclosures, as direct children. */
		children: Snippet;
	};
</script>

<script lang="ts" generics="K extends string = string">
	/**
	 * @component
	 * DisclosureGroup: Disclosures under each other, as rows parted by a
	 * hairline. With `type="single"` opening one closes the other, and the row
	 * just pressed stays under the pointer while the one above it closes.
	 */
	import { untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { provideDisclosureGroup, type DisclosureMember } from "./context.js";
	import { holdInPlace } from "./hold-in-place.js";

	let {
		ref = $bindable(null),
		class: className,
		type = "multiple",
		openKeys = $bindable(),
		onOpenKeysChange,
		variant = "row",
		chevron = "end",
		children,
		...rest
	}: DisclosureGroupProps<K> = $props();

	const uid = $props.id();
	const single = $derived(type === "single");
	/** Who holds the state: the group's `openKeys`, or each row. Settled once, so a group that only reports never takes a row's `open` over. */
	const keyed = untrack(() => openKeys !== undefined);
	const held = $derived<readonly string[]>(openKeys ?? []);

	const members: DisclosureMember[] = [];

	/** Writes the keys, reads them back, and reports only a write that was taken. */
	function commit(keys: string[]) {
		const prev = openKeys;
		openKeys = keys as K[];
		if (openKeys !== prev) onOpenKeysChange?.(openKeys ?? []);
	}

	function change(member: DisclosureMember, open: boolean) {
		const all = [...members];
		const before = all.map((m) => m.shown());
		const others = all.filter((m) => m !== member && m.shown());
		if (single && open && others.length) {
			const row = member.summary();
			if (row && ref) holdInPlace(row, ref);
		}
		if (keyed) {
			const rest = single ? [] : held.filter((key) => key !== member.key());
			commit(open ? [...rest, member.key()] : rest);
		} else {
			member.write(open);
			if (single && open && member.shown()) for (const other of others) other.write(false);
			if (all.some((m, i) => m.shown() !== before[i]))
				commit(all.filter((m) => m.shown()).map((m) => m.key()));
		}
		all.forEach((m, i) => {
			if (m.shown() !== before[i]) m.report();
		});
	}

	provideDisclosureGroup({
		get variant() {
			return variant;
		},
		get chevron() {
			return chevron;
		},
		get single() {
			return single;
		},
		get name() {
			return single ? `${uid}-group` : undefined;
		},
		holds: (key) => (keyed ? held.includes(key) : undefined),
		add(member) {
			members.push(member);
			return () => void members.splice(members.indexOf(member), 1);
		},
		change,
	});
</script>

<div
	bind:this={ref}
	data-slot="disclosure-group"
	data-type={type}
	data-variant={variant}
	role={rest["aria-label"] || rest["aria-labelledby"] ? "group" : undefined}
	class={cn("disclosure-group", className)}
	{...rest}
>
	{@render children()}
</div>
