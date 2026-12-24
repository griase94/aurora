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
		 * The `key`s of the open rows; their order means nothing. With
		 * `type="single"` one of them opens: the one added last, on mount the
		 * first. Start with an array, empty or not, to let the group hold the
		 * state; left out, every row holds its own `open`.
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
	/** The keys that were open before the caller's last change; none on mount. */
	let had: readonly string[] | undefined;
	const held = $derived.by<readonly string[]>(() => {
		const keys: readonly string[] = openKeys ?? [];
		if (!single || keys.length < 2) return keys;
		return [(had && keys.filter((key) => !had!.includes(key)).at(-1)) ?? keys[0]!];
	});
	// More keys than one can be open: hand the caller the one that is.
	$effect.pre(() => {
		had = held;
		if (openKeys && openKeys.length > held.length) openKeys = [...held] as K[];
	});

	const members: DisclosureMember[] = [];
	/** The rows that were open when the group last looked. */
	let were = new Set<DisclosureMember>();

	/** Rows that hold their own `open`: the one a caller opened last stays, the others close through their setters. */
	function settle() {
		if (keyed) return;
		const open = members.filter((m) => m.shown());
		if (single && open.length > 1) {
			const last = open.filter((m) => !were.has(m)).at(-1) ?? open[0];
			for (const m of open) if (m !== last) m.write(false);
		}
		were = new Set(members.filter((m) => m.shown()));
	}

	/** Writes the keys, reads them back, and reports only a write that was taken. */
	function commit(keys: string[]) {
		const prev = openKeys;
		openKeys = keys as K[];
		if (openKeys !== prev) onOpenKeysChange?.(openKeys ?? []);
	}

	function change(member: DisclosureMember, open: boolean, hold: boolean) {
		const all = [...members];
		const before = all.map((m) => m.shown());
		const others = all.filter((m) => m !== member && m.shown());
		if (hold && single && open && others.length) {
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
		taken: (member) => single && !keyed && members.some((m) => m !== member && m.shown()),
		settle,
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
