# The Aurora API charter

How every public Aurora component speaks. One language for people and agents:
learn a prop on one component and it means the same on every other. The
charter is normative. A rule with a `C-` id is checked by the charter checker
on every pull request; a rule with an `R-` id is checked in review.

Status: Beta, version 1 (it follows the package's 0.x policy, R-SEMVER-1).

## How to read it

- Each rule has a stable id. Checker output, review comments and exception
  lists cite the id, never a paraphrase.
- Each rule says what to write, then shows a **Do** and a **Don't**. A
  `svelte` example that holds a script or styles is a whole `.svelte` file
  (script in `<script>`, styles in `<style>`); one that shows only markup is
  a fragment of a component's template, not a file of its own. Where an
  example shows a component and a caller, they are two blocks.
- Existing components that break a rule are counted in the checker's
  exception baseline, per component and rule. The counts only go down: a fix
  lowers its count, a new violation fails even where the component already
  breaks that rule, and a new component gets no exception.
- A rule marked "waivable" accepts an inline waiver with a reason, in a
  comment on the line before the finding:
  `<!-- kit-api-allow C-RESP-1: a portalled overlay sizes to the viewport -->`.
  It covers its own line and the next one, never the whole file, and every
  waiver is recorded in the baseline, so adding one is a reviewed change.

Prior art the charter aligns with: bits-ui and Melt UI for Svelte 5
(`bind:value` with `onValueChange`, function bindings for control, a bindable
`ref`, a `child` snippet), Radix for the `data-state` vocabulary, `data-slot`
anatomy and native form stand-ins, React Aria for naming (`isDisabled` style
is not adopted; native names are) and its collection model, shadcn-svelte for
`class` merging with `cn()`.

## Reference component

One complete component that keeps every `C-` rule: a single choice from a
list of caller data. Start a new component from it. The checker runs on this
block in the test suite and must find nothing, so it cannot drift from the
rules.

```svelte
<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { ItemState } from "../../../engines/collection/index.js";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { ChoiceListMessages } from "./messages.js";

	type Root = Omit<HTMLAttributes<HTMLDivElement>, "children">;

	export type ChoiceListProps<T, K extends string = string> =
		WithElementRef<Root> & {
			/** The choices, in order. */
			items: T[];
			/** The item's identity: what `value` holds and the form submits. */
			getKey: (item: T) => K;
			/** The item's text, for the label and for screen readers. */
			getLabel: (item: T) => string;
			/** Whether an item is off; a string is the reason. */
			getDisabled?: (item: T) => boolean | string;
			value?: K | null;
			onValueChange?: (value: K | null) => void;
			name?: string;
			form?: string;
			required?: boolean;
			disabled?: boolean;
			readonly?: boolean;
			invalid?: boolean;
			/** The control's scale; default `md`. */
			size?: "sm" | "md" | "lg";
			/** Overrides the component's own words. */
			messages?: Partial<ChoiceListMessages>;
			/** Renders one choice; its label when absent. */
			item?: Snippet<[T, ItemState]>;
			/** What an empty list shows. */
			empty?: Snippet;
		} & Named;
</script>

<script lang="ts" generics="T, K extends string = string">
	import { tick } from "svelte";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { choiceListMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		getKey,
		getLabel,
		getDisabled,
		value = $bindable(null),
		onValueChange,
		name,
		form,
		required,
		disabled,
		readonly,
		invalid,
		size = "md",
		messages,
		item,
		empty,
		...rest
	}: ChoiceListProps<T, K> = $props();

	const t = useMessages(choiceListMessages, () => messages);
	const initial = value;
	let input = $state<HTMLSelectElement | null>(null);

	const off = (it: T) => !!(disabled || readonly || getDisabled?.(it));
	const enabled = $derived(items.filter((it) => !off(it)).map(getKey));

	async function pick(next: K | null) {
		const prev = value;
		value = next; // a function binding may refuse: read it back
		if (value === prev) return;
		onValueChange?.(value);
		await tick();
		ref?.querySelector<HTMLElement>('[data-state="checked"]')?.focus();
		for (const type of ["input", "change"])
			input?.dispatchEvent(new Event(type, { bubbles: true }));
	}

	function move(e: KeyboardEvent) {
		const rtl = !!ref && getComputedStyle(ref).direction === "rtl";
		const at = value === null ? -1 : enabled.indexOf(value);
		const to = {
			ArrowDown: at + 1,
			ArrowUp: at - 1,
			ArrowRight: rtl ? at - 1 : at + 1,
			ArrowLeft: rtl ? at + 1 : at - 1,
			Home: 0,
			End: enabled.length - 1,
		}[e.key];
		if (to === undefined || !enabled.length) return;
		e.preventDefault();
		pick(enabled[(to + enabled.length) % enabled.length] ?? null);
	}

	$effect(() => {
		const owner = input?.form;
		if (!owner) return;
		// After the browser's own reset, which emptied the stand-in. What the
		// caller wrote meanwhile stays.
		return onFormReset(
			owner,
			() => value,
			(before) => {
				if (value === before) value = initial;
				if (input) input.value = value ?? "";
			},
		);
	});
</script>

<div
	bind:this={ref}
	data-slot="choice-list"
	role="radiogroup"
	aria-invalid={invalid ? "true" : undefined}
	data-invalid={invalid ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	class={cn("flex flex-col gap-1", className)}
	{...rest}
	onkeydown={(e) => {
		rest.onkeydown?.(e);
		if (!e.defaultPrevented) move(e);
	}}
>
	{#each items as it, index (getKey(it))}
		{@const selected = getKey(it) === value}
		{@const first = value === null && getKey(it) === enabled[0]}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			aria-disabled={off(it) ? "true" : undefined}
			tabindex={selected || first ? 0 : -1}
			data-slot="choice-list-item"
			data-state={selected ? "checked" : "unchecked"}
			data-disabled={off(it) ? "" : undefined}
			class={cn(
				"rounded-md ps-3 pe-2 text-start",
				"transition-colors duration-(--dur-fast)",
				{
					sm: "min-h-control-sm",
					md: "min-h-option",
					lg: "min-h-control-lg",
				}[size],
			)}
			onclick={() => !off(it) && pick(getKey(it))}
		>
			{#if item}
				{@render item(it, {
					selected,
					disabled: off(it),
					highlighted: false,
					index,
				})}
			{:else}
				{getLabel(it)}
			{/if}
		</button>
	{:else}
		{#if empty}
			{@render empty()}
		{:else}
			<p data-slot="choice-list-empty">{t.empty}</p>
		{/if}
	{/each}
	<select
		bind:this={input}
		data-slot="choice-list-stand-in"
		class="sr-only"
		aria-hidden="true"
		tabindex="-1"
		{name}
		{form}
		{required}
		{disabled}
		value={value ?? ""}
	>
		<option value=""></option>
		{#each items as it (getKey(it))}
			<option value={getKey(it)}>{getLabel(it)}</option>
		{/each}
	</select>
</div>
```

```svelte
<!-- A caller: the keys are a literal union, so `view` stays typed -->
<script lang="ts">
	import { ChoiceList } from "@aurora/svelte/choice-list";

	type View = "all" | "open" | "done";
	const views: { id: View; title: string }[] = [
		{ id: "all", title: "All" },
		{ id: "open", title: "Open" },
		{ id: "done", title: "Done" },
	];
	let view = $state<View | null>("all");
</script>

<ChoiceList
	aria-label="View"
	name="view"
	items={views}
	getKey={(v) => v.id}
	getLabel={(v) => v.title}
	bind:value={view}
/>
```

Its words live in the family module beside it, never in the component
(C-MSG-1); the family is registered in the kit's message types and each
locale's pack:

```ts
// messages.ts
import { defineFamily } from "../../../locales/types.js";

export interface ChoiceListMessages {
  /** What an empty list says when the caller passes no `empty`. */
  empty: string;
}

export const choiceListMessages = defineFamily("choiceList", {
  empty: "Nothing to choose",
});
```

## Values and state

### C-VALUE-1: A value changes through onValueChange, never an alias

A component that holds a value calls `onValueChange(value)` when the user
changes it. No `onChange`, `onSelect`, `onchange` with a value, `oncents` or
any other spelling. The first argument is the new value; a second, optional
argument is a details object (`{ reason }`), never an event.

Do:

```svelte
<SegmentedControl
	items={views}
	bind:value={view}
	onValueChange={(v) => track(v)}
/>
```

Don't:

```svelte
<SegmentedControl
	options={views}
	value={view}
	onChange={(v) => (view = v)}
/>
```

### C-VALUE-2: value is bindable and paired with onValueChange

The component declares `value = $bindable(<empty>)` and `onValueChange`,
always together, and never two spellings of the same state: no `active`,
`selected`, `current` or `selectedValue` beside `value`. A caller picks one
of three modes:

- **Uncontrolled:** pass nothing, or an initial `value` without `bind:`. The
  component owns the state from then on. A later change of the caller's
  expression overwrites it (Svelte 5 prop semantics), so this is an initial
  value with a reset, not a controlled value. There is no `defaultValue`
  prop: a plain `value` is the initial value.
- **Two-way:** `bind:value={x}`. Caller and component share the state; each
  sees the other's writes.
- **Controlled:** a function binding,
  `bind:value={() => x, (next) => (x = accept(next))}`. Every change the
  component makes goes through the caller's setter, which may accept, change
  or reject it; the component reads the getter.

`onValueChange` fires for a change the user makes, after the component has
written the value, and never when the caller sets `value`. The component
reads the value back after writing it and fires only when it changed, with
the value it read: a controlled caller that refused the write sees no
callback. Fire it from the event handler that made the change, never from an
`$effect` that watches `value`. Passing `value={x}` with an `onValueChange`
that writes `x` back is the uncontrolled mode with a listener, not control:
the component has already changed before the callback runs, and the callback
cannot refuse it.

An array or `Set` value is replaced, never mutated in place:
`value = [...value, key]`, not `value.push(key)`. A binding propagates a new
value, not a changed one, and Svelte warns when a component mutates state it
does not own.

A native wrapper whose root is the `<input>`, `<select>` or `<textarea>` is
the element itself: it takes `bind:value` and the native events through rest.

Do:

```svelte
<!-- Tabs.svelte -->
<script lang="ts">
	let { value = $bindable(""), onValueChange, ...rest }: Props =
		$props();

	function pick(next: string) {
		const prev = value;
		value = next; // a function binding may refuse: read it back
		if (value !== prev) onValueChange?.(value);
	}
</script>
```

```svelte
<!-- Callers: uncontrolled, two-way, controlled -->
<Tabs items={views} value="all" />
<Tabs items={views} bind:value={view} />
<Tabs
	items={views}
	bind:value={() => view, (next) => (view = dirty ? view : next)}
/>
```

Don't:

```svelte
<script lang="ts">
	let { value, active, defaultValue, onValueChange }: Props = $props();
	// fires on the caller's own writes, too
	$effect(() => onValueChange?.(value));
</script>
```

```svelte
<!-- the callback runs after the change: it cannot refuse it -->
<Tabs value={view} onValueChange={(v) => (view = dirty ? view : v)} />
```

### C-OPEN-1: Open state is open + onOpenChange

Anything that opens (dialog, sheet, popover, menu, disclosure) takes
`open = $bindable(false)` and `onOpenChange(open)`, with the three modes and
the firing rule of C-VALUE-2 (`bind:open={() => open, (next) => …}` to keep
a dialog open while a form is dirty). No `defaultOpen`, no `isOpen()`
getters, no `onclose`, no `shown`. A dismissal the user makes is reported
through `onOpenChange(false)`; a component that also needs to know how it
closed gets `onDismiss` (C-CALLBACK-2).

Do:

```svelte
<BottomSheet bind:open title="Filter" onOpenChange={(o) => !o && save()} />
```

Don't:

```svelte
<BottomSheet isOpen={() => open} onclose={() => (open = false)} />
```

**Dismissible notices.** A notice the user can close (a Callout, a Banner)
is open state too: `open` + `onOpenChange`, and `onDismiss` when the caller
needs to know the user closed it. Never a `dismissed` prop.

Do:

```svelte
<Banner bind:open={showNotice} onDismiss={rememberDismissal}>
	Maintenance on Sunday
</Banner>
```

Don't:

```svelte
<Banner dismissed={!showNotice} onclose={() => (showNotice = false)}>
	Maintenance on Sunday
</Banner>
```

### C-CHECKED-1: Checked state is checked + onCheckedChange

Checkboxes, switches and toggles take `checked = $bindable(false)` with
`onCheckedChange(checked)`, with the three modes and the firing rule of
C-VALUE-2. No `defaultChecked`. Mixed state is `indeterminate`, a separate
boolean.

Do:

```svelte
<Checkbox bind:checked={agreed} onCheckedChange={(c) => log(c)}>
	I agree
</Checkbox>
```

Don't:

```svelte
<Checkbox checked={agreed} onToggle={() => (agreed = !agreed)} />
```

## The root element

`cn` and the `WithElementRef` type come from `@aurora/svelte/utils` (inside
the package, the relative `utils.js`).

### C-ROOT-1: ref is bindable and bound to the root

Every component that renders an element takes `ref = $bindable(null)`
(typed with `WithElementRef`) and binds it to its root with `bind:this`, or
passes it on with `bind:ref` to the component it wraps. Components that
render no element of their own (a bits-ui `Root`, a portal, a provider) are
exempt.

Do:

```svelte
<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	type Props = WithElementRef<HTMLAttributes<HTMLDivElement>>;
	let { ref = $bindable(null), ...rest }: Props = $props();
</script>

<div bind:this={ref} {...rest}></div>
```

Don't:

```svelte
<script lang="ts">
	let { input = $bindable() }: Props = $props();
</script>
```

### C-ROOT-2: class is merged on the root

`class` is accepted as `class: className` and merged with `cn()`, the
caller's classes last, so they win. A pass-through wrapper whose root has no
class of its own may leave `class` in rest: it reaches the root with the
rest of the attributes.

Do:

```svelte
<div class={cn("flex gap-2", className)}></div>
```

Don't:

```svelte
<div class="flex gap-2"><span class={className}></span></div>
```

### C-ROOT-3: Rest props are spread on the root

Everything the component does not consume (`id`, native attributes,
`aria-*`, `data-*`, event handlers) reaches the root through `...rest`, so a
caller never waits for a prop to be added. Destructure `$props()`: a
component that keeps `let props = $props()` whole cannot be checked. Rest may
be forwarded through one alias (`const forwarded = $derived(rest)`).

Do:

```svelte
<script lang="ts">
	let { class: className, children, ...rest }: Props = $props();
</script>

<section class={cn("grid gap-2", className)} {...rest}>
	{@render children?.()}
</section>
```

Don't:

```svelte
<script lang="ts">
	// id, aria-* and data-* are dropped
	let { title, children }: Props = $props();
</script>
```

### C-ROOT-4: ref and rest share the root; class wraps it

`ref` and rest land on the same element. `class` lands on that element too,
or on the frame around it. There are two cases for a frame, and in both the
frame carries `data-slot="<name>"` and `class` styles it:

- a form control whose native control sits inside a visual frame: `ref`,
  `id`, `name`, `aria-*` and `data-testid` reach the native control (a label
  points at it, a test types into it), which carries
  `data-slot="<name>-input"` (C-SLOT-1);
- a composite widget whose role element is itself the scroller (`tablist`,
  `radiogroup`, `toolbar`): that element takes `ref`, `id`, `aria-*` and
  `data-testid` and carries `data-slot="<name>-list"` (C-SLOT-1). The frame
  holds what must not scroll with it: the line, the track, the edge fades
  and the scroll buttons. A plain scroll container around a table or a list
  is not this case: there `ref` and rest stay on the root.

Do:

```svelte
<label data-slot="checkbox" class={cn("inline-flex", className)}>
	<input
		bind:this={ref}
		data-slot="checkbox-input"
		type="checkbox"
		{...rest}
	/>
</label>
```

```svelte
<div data-slot="tab-strip" class={cn("relative flex min-w-0", className)}>
	<div
		bind:this={ref}
		data-slot="tab-strip-list"
		role="tablist"
		class="flex min-w-0 overflow-x-auto"
		{...rest}
	></div>
</div>
```

Don't:

```svelte
<label {...rest}>
	<input bind:this={ref} />
	<span class={className}></span>
</label>
```

### C-TESTID-1: Test ids come through rest as data-testid

A test id is `data-testid`, passed like any attribute and landing on the
root through rest. No `testId`, `testid`, `inputTestId` props. An inner
part's test id goes through that part's `<part>Props` (C-PART-1).

Do:

```svelte
<SearchField
	data-testid="member-search"
	inputProps={{ "data-testid": "member-search-input" }}
/>
```

Don't:

```svelte
<SearchField testId="member-search" inputTestId="member-search-input" />
```

### C-PART-1: Inner parts take <part>Props, not <part>Class

A component that renders more than one meaningful element offers each part
in one of two ways. Preferred: compound parts (`Dialog.Content`,
`Dialog.Title`), each with its own `ref`, `class` and rest. For a
self-contained component, a `<part>Props` object per part (`inputProps`,
`labelProps`, `contentProps`), typed with the part's element attributes; its
`class` is merged like the root's. Never a `<part>Class` string: it cannot
carry an id, an aria attribute or a test id.

A part that repeats once per item of a collection takes a function of the
item instead of an object: `itemProps={(item) => ({ … })}`, typed with the
part's element attributes. One object for all items could not give each its
own test id. The caller's `class` is merged, its handlers run before the
component's (R-HANDLER-1), and its `id` wins, so the component points its own
`aria-*` references at that `id` (C-ID-1). The role, the state attributes
(`aria-selected`, `data-state`) and `tabindex` are the component's.

Do:

```svelte
<Checkbox labelProps={{ class: "font-medium" }}>Remember me</Checkbox>
```

```svelte
<TabStrip
	{items}
	{getKey}
	{getLabel}
	itemProps={(item) => ({ "data-testid": `tab-${item.id}` })}
/>
```

Don't:

```svelte
<Checkbox labelClass="font-medium">Remember me</Checkbox>
```

### C-EXPORT-1: The entry exports <Name>Props

A component's entry exports its props type as `<Name>Props`
(`ButtonProps`, `DialogContentProps`), and the props type of every part, so
a wrapper can extend it and an agent can read it. The type is declared in
the component's `<script module>` (or a `types.ts` beside it) and the entry
re-exports it.

Do:

```ts
export {
  default as StatusPill,
  type StatusPillProps,
} from "./StatusPill.svelte";
```

Don't:

```ts
// props only through ComponentProps<typeof StatusPill>
export { default as StatusPill } from "./StatusPill.svelte";
```

### Comparison knobs live on the unstable `studio-looks` entry

A prop marked `@studio` (a look that exists to show the options side by side
in a docs page or a design review, such as `problemLook` or `sumInk`) is not
API a consumer should reason about: the public build leaves it out of
`kit.json`. The names it takes (its union type) and the look the field ships
with (its constant) are the same: they are exported from
`@aurora/svelte/studio-looks`, never from the component's entry, so no name
sits in a `.d.ts` that the Handbook does not list. That entry is unstable on
purpose and says so: a name may change, move or go away in any 0.x minor. A
prop that is not a knob (`size`, `heroAnatomy`) is real API: its default
and its union stay on the component's entry.

Do:

```ts
// a specimen page, comparing the looks
import { PROBLEM_LOOK } from "@aurora/svelte/studio-looks";
```

Don't:

```ts
// a comparison knob exported from the component's own entry
export { PROBLEM_LOOK } from "./problem-look.js";
```

## Accessibility props

### C-ARIA-1: Native aria-\* only, no camelCase aliases

Accessible names and relations are the native attributes: `aria-label`,
`aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-invalid`, plus
`id`. No camelCase spelling of any of them: not `ariaLabel`, `labelId`,
`labelledBy`, `describedBy`, `hintId`, `errorId` or `controlsId`, and not as
a snippet argument either (a `FieldGroup` hands its control
`"aria-describedby"`, which the caller spreads). Inside a `FieldGroup` the
`Field` context provides the ids (C-FORM-1), so a control needs no prop for
them at all. A component whose role always needs a name (an icon-only
button, a dialog, a listbox, a radio group, a region) makes the name
required in its type: either a visible `label` prop that renders text, or
`aria-label` / `aria-labelledby`. Never a name that is only a tooltip or a
placeholder.

Do:

```svelte
<Tabs aria-label="Views" items={views} bind:value={view} />
<MoneyField aria-describedby="{uid}-hint" bind:value={cents} />
```

Don't:

```svelte
<Tabs ariaLabel="Views" tabs={views} active={view} />
<MoneyField describedBy="{uid}-hint" bind:value={cents} />
```

### C-ID-1: Ids come from $props.id(), never random

Every id a component renders for its own wiring (`aria-labelledby`,
`aria-controls`, a label's `for`) comes from `$props.id()`, which is the
same on the server and in the browser; an `id` the caller passes wins. Never
`Math.random()`, `crypto.randomUUID()` or a module-level counter: each gives
the server and the browser different ids, so hydration breaks the `aria-*`
references. An id built from caller data (an item's key) is prefixed with
the `$props.id()` value, so two instances with the same items never collide;
the checker cannot see where a string ends up, so review checks that.

Do:

```svelte
<script lang="ts">
	const uid = $props.id();
	const tabId = (key: string) => `${uid}-tab-${key}`;
</script>

<label for="{uid}-input">Amount</label>
<input id="{uid}-input" />
```

Don't:

```svelte
<script lang="ts" module>
	let next = 0;
</script>

<script lang="ts">
	const uid = `field-${next++}`; // or Math.random().toString(36)
	const tabId = (key: string) => `tab-${key}`; // collides
</script>
```

## Anatomy and state attributes

### C-SLOT-1: The root carries data-slot

Every element a caller may style or a test may find carries
`data-slot="<component>-<part>"`. The root carries the component's own name,
kebab-cased: `StatusPill` is `data-slot="status-pill"` (any name the entry
exports it under counts). A form control's frame (the element `class` lands
on, C-ROOT-4) carries `<name>` and its native control a suffix that says
what it is: `<name>-input` for the editable input, `<name>-trigger` for the
button that opens a picker, `<name>-stand-in` for the hidden native control
that submits the value (C-FORM-1). Where the frame surrounds a scrolling
composite widget (C-ROOT-4), the element with the role is `<name>-list`.
Content set before and after the main
content is `<name>-leading` and `<name>-trailing`, after the snippets
(C-SNIPPET-1). A wrapper that renders another Aurora component sets its own slot on it, so
`[data-slot="close-button"]` finds the wrapper, not every button. A bits-ui
`Root` renders nothing: its first rendered part is the root.

Do:

```svelte
<span
	bind:this={ref}
	data-slot="id-chip"
	class={cn(base, className)}
	{...rest}
></span>
```

Don't:

```svelte
<!-- IdChip.svelte: no data-slot -->
<span class="id-chip {className}"></span>
```

```svelte
<!-- Tabs.svelte: the root is "tabs", not a part's name -->
<div data-slot="tabs-track"></div>
```

### C-SLOT-2: data-slot values are kebab-case

`data-slot` values are lowercase kebab-case: `dialog-content`, `facts-row`.

Do:

```svelte
<div data-slot="facts-row"></div>
```

Don't:

```svelte
<div data-slot="factsRow"></div>
```

### C-STATE-1: data-state holds a state word, never a boolean

`data-state` carries the component's main state as a word, using the Radix
vocabulary where it applies: `open | closed`, `checked | unchecked |
indeterminate`, `active | inactive`, `on | off` (toggles only). A
component-specific machine uses its own lowercase words
(`idle | scanning | denied`; a step's `done`, `current`, `blocked`,
`upcoming`, `skipped`, `failed` or `stopped`). Booleans get their own
presence attribute, written as `""` when true and left out when false: `data-disabled`, `data-invalid`,
`data-readonly`, `data-required`, `data-pending`, `data-selected`,
`data-highlighted`; plus `data-orientation="horizontal|vertical"`.
`data-disabled={disabled}` would render `data-disabled="false"`, which
`[data-disabled]` still matches.

Do:

```svelte
<div
	data-state={open ? "open" : "closed"}
	data-disabled={disabled ? "" : undefined}
></div>
```

Don't:

```svelte
<div
	data-state={disabled ? "disabled" : "true"}
	data-disabled={disabled}
></div>
```

**Pending and loading.** Two props name the two kinds of waiting, with
these names on every component that waits. `pending` is an operation in flight on content that is shown (a
save, a retry): the component dims, sets `aria-busy` and `data-pending`, and
refuses to be dismissed until it ends. `loading` is content that is not
there yet: the component shows a skeleton at the size the real content will
have. No `busy`, `submitting`, `resolving` or `retrying` props. `FormFooter`
predates this vocabulary and calls an operation in flight `submitting`. It
moves to `pending` in a later pull request, with the old name kept as a
deprecated alias until a cleanup release (R-SEMVER-1), as `loading` is on
`Button` and `ConfirmDialog`; a new component uses `pending` from its first
commit.

Do:

```svelte
<!-- a new component: SaveBar -->
<SaveBar pending={saving} onCommit={save} />
<DataTable loading={!rows} rows={rows ?? []} {columns} />
```

Don't:

```svelte
<SaveBar submitting={saving} onCommit={save} />
<DataTable busy={!rows} rows={rows ?? []} {columns} />
```

**Failure.** A component that can fail to show its content takes
`error?: string | true` (the message, or `true` for the component's own
words) and `onRetry`; a retry in flight is `pending`. A list that tells
being offline apart from failing adds `offline?: boolean`. No
`status="ok | error | offline"` prop and no `retrying` flag. This `error`
is content that failed to arrive; a field's `error?: string` is something
else, the validation message for the value the user entered (C-FORM-1).

Do:

```svelte
<EntityList
	{items}
	error={failed ? message : undefined}
	onRetry={load}
	{offline}
/>
```

Don't:

```svelte
<EntityList {items} status="error" retrying={busy} onretry={load} />
```

### C-STATE-2: Tabs are active|inactive; on|off is for toggles

`on | off` is for toggles. A tab is `data-state="active | inactive"`; a radio
or a segment is `checked | unchecked`. A listbox or menu option has no
`data-state`: it carries the presence attributes `data-selected` and
`data-highlighted` (C-STATE-1).

Do:

```svelte
<button
	role="tab"
	aria-selected={selected}
	data-state={selected ? "active" : "inactive"}
></button>
```

Don't:

```svelte
<button role="tab" data-state={selected ? "on" : "off"}></button>
```

## Vocabulary

### C-SIZE-1: size is sm | md | lg (xl for kiosk)

`size` is the control's own scale: `sm | md | lg`, default `md`. `xl` is
reserved for kiosk-grade surfaces (large touch targets at arm's length).
Never a number or an open string: a pixel size is a custom property
(`--au-qr-code-size`, R-THEME-1) or a prop with its own name. Layout roles
(`hero`, `field`, `inline`, `page`) are not sizes: they are their own prop
(`layout`). Spacing density is not a size either: it comes from the Aurora
context's `density` (`compact | comfortable | touch | kiosk`).

`density` is a prop only on a scope component, one that stamps a
`data-aurora-density` scope over the controls inside it: Table, DataTable,
EntityList, ListHead, Card, FactsTable, StatGroup, Fieldset, FormLayout, an
overlay's Content, AppShell, AgendaList, MonthView, WeekView and
ShiftEditor. A leaf control (a button, a field, a picker) never takes
`density`: it reads the scope it sits in. `StatCardStrip` predates this
rule: its `density` (`card | compact`) picks a layout, not a spacing
density, and is renamed in a later pull request.

Do:

```svelte
<MoneyField size="lg" />
<EmptyState layout="inline" />
<QrCode size="lg" style="--au-qr-code-size: 12rem" />
<DataTable density="compact" {rows} {columns} />
```

Don't:

```svelte
<MoneyField size="hero" />
<EmptyState size="inline" />
<QrCode size={192} />
<Button density="compact">Save</Button>
```

### C-TONE-1: tone uses the Tone vocabulary

How a thing stands is a `tone`: `neutral | open | info | success | warn |
critical | brand` (the `Tone` type from `@aurora/svelte/tone/vocabulary`).
No `ok`, `crit`, `danger`, `error` or product words as tones.

Do:

```svelte
<Callout tone="critical">Upload failed</Callout>
```

Don't:

```svelte
<Callout tone="crit">Upload failed</Callout>
```

### C-TONE-2: A tone is called tone, not intent or variant

A prop whose values are tone words is `tone`, never `intent`, `severity`,
`status` or `variant`. `variant` is visual style only (`solid`, `outline`,
`ghost`); a behaviour or mode gets its own prop name (R-VARIANT-1). A part's
own tone may be `<part>Tone` (`markTone`).

Do:

```svelte
<ConfirmDialog tone="critical" />
```

Don't:

```svelte
<ConfirmDialog severity="critical" confirmVariant="success" />
```

## Callbacks

### C-CALLBACK-1: Custom callbacks are camelCase onXxx

A callback the component invents is `onXxx` in camelCase: `onCommit`,
`onStateChange`, `onJump`. Lowercase `onxxx` is reserved for native DOM
events forwarded with their native signature (`onclick`, `onkeydown`), which
normally arrive through rest. A state that changes is reported as
`on<State>Change(value)`, the same shape as `onValueChange`; every bindable
state `x` pairs with `onXChange` (`sidebarCollapsed` with
`onSidebarCollapsedChange`, `copied` with `onCopiedChange`). A bindable
element reference (`ref`, `inputRef`) needs none, and neither does a native
wrapper's own bindable (`files`, `checked`, `group`, `indeterminate` on a
wrapper whose rest lands on the `<input>`).

Do:

```svelte
<MoneyField bind:value={cents} onStateChange={(s) => (state = s)} />
```

Don't:

```svelte
<MoneyField oncents={(c) => (cents = c)} onstate={(s) => (state = s)} />
```

### C-CALLBACK-2: Named actions: onConfirm, onCommit, onDismiss

Three actions have one name across the kit:

- `onConfirm`: the user confirms a pending decision (a confirm dialog, an
  inline confirm, an accepted suggestion).
- `onCommit`: an edit is finished and should be kept (Enter, blur, an Apply
  button). The value itself still flows through `onValueChange`.
- `onDismiss`: the user leaves without deciding (Esc, Cancel, close, a scrim
  tap).

No `onCancel`, `onAbort`, `onOk`, `onAccept`, `onApply`.

Do:

```svelte
<FilterSheet bind:open onCommit={apply} onDismiss={reset} />
```

Don't:

```svelte
<FilterSheet isOpen={() => open} onApply={apply} onCancel={reset} />
```

## Snippets

### C-SNIPPET-1: Snippets use the shared names

The same job has the same snippet name everywhere:

| Name                            | Job                                                            | Arguments                                                            |
| ------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| `children`                      | the main content                                               | none, or the part's state                                            |
| `item`                          | one entry of a collection                                      | `(item: T, state: ItemState)`                                        |
| `empty`                         | what an empty collection shows                                 | `(query?: string)`                                                   |
| `leading` / `trailing`          | content before / after the main content (icons, units, badges) | none                                                                 |
| `actions`                       | the buttons of a row, card, dialog, bar or shell               | none; `(item: T)` for a row; `(state: AppShellSlotState)` in a shell |
| `child`                         | render the part as another element (bits-ui, R-CHILD-1)        | `({ props })` to spread                                              |
| `item` in a navigation          | one link of a navigation tree                                  | `(item: T, state: NavItemState)`                                     |
| `brand`, `workspace`, `account` | a shell's other areas                                          | `(state: AppShellSlotState)`                                         |
| `fallback`                      | what a capture surface offers when it cannot capture           | `({ submit, state })`                                                |

`ItemState` (`selected`, `disabled`, `highlighted`, `index`) comes from
`@aurora/svelte/collection`; a component that hands out more extends it as
`<Name>ItemState`. A navigation's item is not selected but current:
`NavItemState` has `current`, `inTrail`, `disabled`, `index`, `depth`,
`layout` and `open`. Every slot of a shell receives `AppShellSlotState`
(`mode`, `layout`, `actionsMax`), so each slot can adapt to the shell's
form. `fallback` is the manual way in when a camera or a reader is not
available: `submit(code)` hands the typed value on as if it was captured.

Not `prefix`, `suffix`, `footer`, `content`, `body`, `renderItem`,
`emptyState`. `leading`, `trailing` and `actions` are only ever snippets: a
mode is its own prop (`indicator="dot"`, not `leading="dot"`). An icon is a
component reference, `icon?: Component` (C-DEP-1), which the component
renders at its own size; a custom glyph is the `leading` snippet. No snippet
named `icon`. Snippet props typed through an alias (`type Actions =
Snippet`, also one imported from another module of the package) count as
snippets.

Do:

```svelte
<MoneyField bind:value={cents}>
	{#snippet trailing()}<span>EUR</span>{/snippet}
</MoneyField>
<StatusPill tone="success" icon={CheckIcon} indicator="icon">
	Paid
</StatusPill>
```

Don't:

```svelte
<MoneyField bind:value={cents}>
	{#snippet suffix()}<span>EUR</span>{/snippet}
</MoneyField>
<StatusPill leading="icon">
	{#snippet icon()}<CheckIcon />{/snippet}
	Paid
</StatusPill>
```

## Collections

### C-COLL-1: Collections are generic over the item type

A component that renders or selects from a list of caller data is generic:
`<script lang="ts" generics="T, K extends string = string">`, with
`items: T[]`, snippets typed by `T` and keys typed by `K` (C-COLL-2). A
table's list is `rows: T[]`. Fixed-shape descriptors the component defines
itself (an error summary's entries, a facts table's rows) need no generic.

Do:

```svelte
<script lang="ts" generics="T, K extends string = string">
	let {
		items,
		getKey,
		getLabel,
		value = $bindable(null),
	}: ComboboxProps<T, K> = $props();
</script>
```

Don't:

```svelte
<script lang="ts">
	type Option = { value: string; label: string };
	let { options }: { options: Option[] } = $props();
</script>
```

### C-COLL-2: Collections take items with getKey and getLabel

One item model for every collection:

- `items: T[]` (tables: `rows: T[]`), whatever the items are: never
  `options`, `data`, `entries`, `tabs`, `steps` or `choices`. The component's
  name says what the items are;
- `getKey(item): K` is the item's identity, where `K extends string` is the
  component's second type parameter (default `string`). The selection
  `value` holds keys (`K | null`, `K[]` or `Set<K>`), not items: a key
  survives a reload, goes into a form and a URL, compares with `===` and
  works before async items have loaded. `onValueChange` hands back `K`, so a
  caller whose keys are a literal union (`"all" | "open"`) keeps that type
  without a cast;
- `getLabel(item): string` is the text for typeahead, filtering and screen
  readers;
- `getDisabled?(item): boolean | string`, where a string is the reason,
  announced and shown.

When `T` has the default shape `Option<K>` (`{ value: K; label: string;
disabled?: boolean | string }`, plus optional `group`, `description` and
`keywords`), the accessors are optional; for any other `T`, `getKey` and
`getLabel` are required. More accessors read more of an item where a
component shows it: `getDescription`, `getGroup`, `getHref`, `getCount`,
`getIcon`. `@aurora/svelte/collection` exports `Option`, `ItemAccessors`,
`OptionKey` (the default of `K`) and `Accessors`, the conditional type that
says which are required; a
component takes them from there and never declares its own. Not
`itemToString`, `itemToId`, `getRowId`, `isItemDisabled`.

Do:

```ts
import type {
  Accessors,
  OptionKey,
} from "../../../engines/collection/index.js";

// K defaults to the items' key type and is never inferred from value
export type ComboboxProps<T, K extends string = OptionKey<T>> = {
  items: readonly T[];
  value?: NoInfer<K> | null;
  onValueChange?: (value: K | null) => void;
} & Accessors<T, K>;
```

```svelte
<!-- K is inferred from getKey: `view` stays "all" | "open" -->
<Combobox
	items={views}
	getKey={(v) => v.id}
	getLabel={(v) => v.title}
	bind:value={view}
/>
```

Don't:

```svelte
<!-- `v` comes back a plain string: the caller converts it to a View -->
<Combobox
	options={views.map((v) => ({ value: v.id, label: v.title }))}
	itemToString={(v) => v.title}
	onValueChange={(v) => (view = toView(v))}
/>
```

**A chart's period cursor.** A chart whose cursor rests on one period (a
month of a series) holds that period's key as `value: K | undefined`, not
`K | null`: the cursor is never empty, and `undefined` means "the latest
period", where it rests until the user moves it.

Do:

```svelte
<ColumnChart {series} bind:value={month} />
<!-- month: "2026-11" | undefined; undefined shows the latest -->
```

Don't:

```svelte
<!-- a cursor on nothing: null is not a period -->
<ColumnChart {series} value={null} />
```

## Messages and locale

### C-MSG-1: No user-facing default strings in props

A component's own words (button labels, empty texts, announcements,
placeholders) come from a message family: a module beside the component that
declares the family's `XxxMessages` type and defines it with `defineFamily`,
English as the defaults. The component reads it through `useMessages` (or
`messagesOf` outside a component), which lays the Aurora context's packs over
the defaults. A `messages` prop, `Partial<XxxMessages>`, overrides the words
per instance. No German or English literal stands in a component: not as a
prop default, not in markup. Content the caller owns (a button's label, a
dialog's title) is a prop or a snippet without a default.

Do:

```svelte
<script lang="ts">
	import { useMessages } from "../_shared/aurora-context.js";
	import { comboboxMessages } from "./messages.js";

	let { messages }: ComboboxProps = $props();
	const t = useMessages(comboboxMessages, () => messages);
</script>

<span>{t.empty}</span>
```

Don't:

```svelte
<script lang="ts">
	let { emptyText = "Keine Treffer" }: Props = $props();
</script>

<button>Clear</button>
```

**Naming a family.** A family's id is the camelCase name of the component
that owns the words (`dataTable`, `selectionBar`, `sortButton`); when several
components of one entry share the words, the entry's name (`listQuery`); for
an engine's words, the engine module's name (`duration`, `dateRange`). Never
a bare noun that names a concept rather than an owner, and no key in two
families.

Do:

```ts
export const sortButtonMessages = defineFamily("sortButton", en);
```

Don't:

```ts
// "sort" names a concept: which component's words are these?
export const sortMessages = defineFamily("sort", en);
```

### C-I18N-1: No literal locale in Intl or toLocaleString

Numbers, dates, currencies, lists and plurals are formatted with `Intl` in
the locale the app chose, never a locale written into the component
(`"de-DE"`, `"en"`). The locale comes from the Aurora context; until the
context provides it, a component that formats takes `locale?: string` and
passes it on (`undefined` is the runtime's default). The rule covers
`new Intl.*`, `toLocaleString`, `toLocaleDateString`, `toLocaleTimeString`,
`localeCompare` and `locale:` options.

Do:

```svelte
<script lang="ts">
	let { n, locale }: Props = $props();
	const count = $derived(new Intl.NumberFormat(locale).format(n));
</script>
```

Don't:

```svelte
<script lang="ts">
	const count = new Intl.NumberFormat("de-DE").format(n);
	const also = n.toLocaleString("de-DE");
</script>
```

## Forms

### C-FORM-1: A data-entry control takes part in forms

A data-entry control (a field, a picker, a combobox, a checkbox, a drop
zone, a choice that filters or sorts a list) submits its value natively. It
takes `name`, `required`, `disabled`, `readonly`, `invalid` and `form`. When
the visible control is a native `<input>`, `<select>` or `<textarea>`, that
element is the form control. Otherwise the component renders a native
stand-in:

- `<input type="hidden" {name} value={…}>` only when nothing validates the
  value (no `required`, no constraint): the browser skips validation for
  hidden inputs;
- otherwise a visually hidden native control (`class="sr-only"`,
  `aria-hidden="true"`, `tabindex="-1"`): an `<input>` or `<select>` that
  mirrors `name`, `value`, `required`, `disabled` and `form`. It takes part
  in constraint validation: `invalid` with a message calls
  `setCustomValidity(message)` on it, and its `invalid` event moves focus to
  the visible control. A segmented field (a time, a date and time) is such
  a control too: its stand-in carries the ISO value and `required`, `min`
  and `max`;
- either way, the component restores its initial value when the form is
  reset, and dispatches a bubbling `input` and `change` from the stand-in
  when the user commits a value, so form-level listeners see it. It writes
  that value in a timer (`_shared/form-reset.ts`), never in the `reset`
  listener or a microtask: after a click on a reset button both run before
  the browser's own part, which then empties the control again. It writes the
  stand-in there too: a value that did not change renders nothing, and the
  stand-in would post what the browser left in it.

A multiple selection renders one stand-in per value (`name` repeated). While
nothing is selected and the control is `required`, it renders one empty
required stand-in, so the browser blocks the submit; a hidden
`<select multiple required>` with one `<option selected>` per value does
both jobs in one element.
Form-associated custom elements (`ElementInternals`) are not used: Svelte
components are not custom elements, and a native stand-in works in every
browser and with progressive enhancement.

Navigation and view state (the active tab of a tab list, the current step of
a course, which panel is open, a page link) is not data entry and takes no
`name`. The checker knows it by its role (`tablist`, `tab`) or by
`aria-current="step"`. A choice that
filters or sorts a list is data entry: in a GET form it is what round-trips
through the URL.

`invalid` sets `aria-invalid` and `data-invalid` on the native control. A
`FieldGroup` (and the `Field` context that follows it) provides `id`,
`name`, the `aria-describedby` ids, `invalid`, `required` and `disabled` to
the control inside it; a prop set on the control wins over the context.

Do:

```svelte
<input
	class="sr-only"
	aria-hidden="true"
	tabindex="-1"
	{name}
	{form}
	{required}
	{disabled}
	value={value ?? ""}
/>
```

Don't:

```svelte
<!-- nothing reaches the form -->
<Combobox bind:value required />
<!-- the browser never validates a hidden input: required is ignored -->
<input type="hidden" {name} {required} value={value ?? ""} />
```

## Dependencies

### C-DEP-1: No dependency types in public props

A public prop's type names Aurora's own types, the DOM's or Svelte's
(`svelte`, `svelte/elements`). Never a type from `bits-ui`, `@tanstack/*`,
`svelte-sonner`, `@lucide/svelte`, a SvelteKit alias (`$app/…`) or any
other dependency: the dependency becomes part of Aurora's semver, and
swapping it breaks every caller. Wrap what you pass on: pick the props you
support into an Aurora type, and type an icon as Svelte's `Component`.

Do:

```svelte
<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	type Div = WithElementRef<HTMLAttributes<HTMLDivElement>>;
	export interface DialogContentProps extends Div {
		size?: DialogSize;
		onEscapeKeydown?: (event: KeyboardEvent) => void;
	}
</script>
```

Don't:

```svelte
<script lang="ts">
	import type { Dialog as DialogPrimitive } from "bits-ui";

	let props: DialogPrimitive.ContentProps & { size?: DialogSize } =
		$props();
</script>
```

## Layout and motion

### C-RESP-1: Container queries, not viewport breakpoints

Waivable. A component adapts to the space it is given, not to the window:
container queries (`@container`, Tailwind `@sm:` / `@md:` /
`@max-[22rem]:`) instead of viewport variants (`sm:`, `md:`, `max-md:`,
`max-[22rem]:`, also stacked as `dark:md:` or written as a `class:md:…`
directive), viewport `@media` width queries, or `matchMedia` / `MediaQuery`
width queries in script. A component that must react to its own width sets
`@container/<slot>` on its root. Touch targets grow under `pointer-coarse:`
(44 px), not under a viewport width. Each component's Handbook page states
its minimum width, and the component renders without horizontal overflow at
320 px. Viewport queries are for page chrome and for portalled overlays
positioned against the viewport; those carry a waiver with the reason.

A part of a page has one phone width: it leaves its phone form, the
arrangement drawn for a phone held upright, from 34rem of its own width
(`@min-[34rem]:`). A small tablet beside a navigation rail is past it, in a
card too. Smaller and larger steps are free where the content asks for them (a
pair of buttons, a table) and are never named after a device. The width decides
the arrangement, the pointer the size of a target. Exceptions, each in one
place:

- The list family takes its widths from the scale in `list-query/layout.ts`; the
  band for its phone form is `LIST_BANDS.compact`. A list head, a query row and a
  strip of key figures ask the window as well, or alone: `narrowBy` says which, and
  its default `either` keeps the form an app has on a small tablet (R-KEEP-1).
- An overlay asks `overlayPresentation()` and has no query of its own:
  `compact` (the window under 40rem, or the box of an `OverlayScope`) for a
  dialog or a sheet, `sheet` for a surface with an anchor.
- The app frame switches at 40rem of its own width.

A component older than this rule moves to it with its next change of layout.

Do:

```svelte
<div class="@container/facts">
	<dl
		class="grid @min-[34rem]/facts:grid-cols-2 pointer-coarse:min-h-11"
	></dl>
</div>
```

Don't:

```svelte
<script lang="ts">
	import { MediaQuery } from "svelte/reactivity";

	const narrow = new MediaQuery("(width < 48rem)");
</script>

<dl class="grid md:grid-cols-2 max-md:min-h-11"></dl>
```

### C-RTL-1: Logical direction, not left and right

A component lays out in the writing direction: logical utilities and
properties (`ms-` / `me-`, `ps-` / `pe-`, `start-` / `end-`, `border-s`,
`rounded-s`, `text-start`; `margin-inline-start` in CSS), never `ml-`,
`pr-`, `left-`, `border-l`, `text-left` or `margin-left`, in a class, a
`class:` directive, a `<style>` block or a `style` attribute. Centring with
`left-1/2 -translate-x-1/2` is direction-neutral and allowed. An icon that
points (a "next" chevron) flips with `rtl:-scale-x-100`; arrow keys follow
`dir` (R-KEYBOARD-1).

Do:

```svelte
<span class="ms-2 ps-3 text-start border-s"></span>
<span style="margin-inline-start: 4px"></span>
```

Don't:

```svelte
<span class="ml-2 pl-3 text-left border-l"></span>
<span style="margin-left: 4px"></span>
```

**Direction selectors.** Logical properties come first; a selector on the
direction is only for what they cannot express: a mirrored icon, a
transform, a `transform-origin`, an animation's travel. That selector reads
a `[dir]` ancestor, never the `:dir()` pseudo-class: `[dir="rtl"] .part` in
a stylesheet, `:global([dir="rtl"]) .part` in a Svelte `<style>` block, in
place of `.part:dir(rtl)`. The CSS build lowers `:dir(rtl)` to
`:is(:lang(ar), :lang(he), …)`, which matches by language, not direction: it
is wrong whenever the two disagree (`dir="rtl"` on a page whose `lang` is
not an RTL language, a forced-RTL story or test, a `dir` container inside
the page, or an RTL language shown left to right). An app compiles the
package's CSS with its own Tailwind, so no setting here keeps `:dir()`;
`tests/unit/kit-no-dir-pseudo.test.ts` fails on it in the sources.
A `dir="ltr"` island inside an RTL page is not supported: `[dir="rtl"] .part`
still matches inside it. Set the direction once, on the page or the
component's own root.

### C-DENSITY-1: Control heights come from the size tokens

Waivable. The height of anything a user operates (a native control, an
element with an interactive role or a click handler, a `…Button`,
`…Trigger` or `…Item` component) is a size token: `h-control-sm|md|lg|xl`,
`h-field`, `min-h-row`, `min-h-option`, `size-hit` (the CSS custom
properties `--au-control-h-*`, `--au-field-h`, `--au-row-h`,
`--au-option-h`, `--au-hit-min`). A fixed `h-8` to `h-11`, `min-h-11` or
`size-11` in its class is a finding: a pinned height ignores the coarse
pointer, the density scope (`data-aurora-density`) and the row scope
(`CONTROL_ROW_SCOPE` from `@aurora/svelte/density`), which move the tokens
without the component knowing. A control's `size` picks the token; the
tokens already reach 44 px under a coarse pointer, so no
`pointer-coarse:min-h-11` is needed. Components that predate the tokens are
listed in the checker (`DENSITY_PENDING`, shrink-only) until they move.

Do:

```svelte
<button class="min-h-option ps-3 pe-2" type="button">Weekly</button>
<div {...CONTROL_ROW_SCOPE.attrs}>
	<Button size="md">Export</Button>
</div>
```

Don't:

```svelte
<button class="h-9 pointer-coarse:min-h-11 ps-3" type="button">
	Weekly
</button>
<Button class="h-10">Export</Button>
```

### C-MOTION-1: Durations come from the motion tokens

Durations and delays are motion tokens (`duration-(--dur-fast)`,
`duration-[var(--dur-fast)]`, `var(--dur-base)`), never literal times: not
in a class, not in a transition's parameters (a ternary such as
`r ? 0 : 200`, a constant such as `const IN_MS = 140` and a helper call such
as `dur(140)` included), not in CSS (a `<style>` `transition` / `animation`
declaration, a duration custom property, a `style` attribute or a `style:`
directive). Svelte's own transitions and animations (`fade`, `fly`, `slide`,
`flip`, …) run a 400 ms default when they get no `duration`: pass one. Zero,
and the reduced-motion idiom `0.01ms`, are not durations. Under
`prefers-reduced-motion`, movement becomes a fade and nothing loops
(R-MOTION-1).

Do:

```svelte
<div class="transition-colors duration-(--dur-fast)"></div>
<div class="sweep"></div>

<style>
	.sweep {
		animation: sweep var(--dur-slow) linear infinite;
	}
</style>
```

Don't:

```svelte
<div
	class="transition-colors duration-150"
	transition:fly={{ y: 8, duration: 200 }}
></div>
<div class="sweep" transition:fade></div>

<style>
	.sweep {
		animation: sweep 1.4s linear infinite;
	}
</style>
```

**Timers are not durations.** A wait that is not a transition (the delay
before a busy mark appears, a debounce, a press-and-hold, a key repeat) is a
named constant in a `timing.ts` file: the kit's shared one, or the family's
own for a timer only that family uses. It is never a motion token, which is
for movement, and never a number written where it is used.

Do:

```ts
// timing.ts
export const BUSY_DELAY_MS = 300;

// the component
setTimeout(showBusy, BUSY_DELAY_MS);
```

Don't:

```ts
setTimeout(showBusy, 300);
// a motion token read as a timer
setTimeout(showBusy, readToken("--au-dur-base"));
```

### C-SSR-1: No browser globals at script top level

A component renders in plain Node. `window`, `document`, `navigator`,
`localStorage`, `matchMedia`, `innerWidth`, `ResizeObserver` and friends
(bare or through `globalThis`) are read inside `$effect`, `onMount`, an
event handler, or behind a guard: `typeof window !== "undefined"` (or
`typeof document`) guards every global; a `typeof` test of another global
guards that global alone. Never at the top level of `<script>` or
`<script module>`. `DEV` is not a guard: it is true on a development server.
`esm-env` is not a dependency of `@aurora/svelte`: do not import its
`BROWSER` until the package declares it. A name the component declares
itself (a prop called `history`) is not the global.

Do:

```svelte
<script lang="ts">
	let coarse = $state(false);
	$effect(() => {
		coarse = matchMedia("(pointer: coarse)").matches;
	});
	const saved =
		typeof window !== "undefined" ? localStorage.getItem("k") : null;
</script>
```

Don't:

```svelte
<script lang="ts">
	const coarse = matchMedia("(pointer: coarse)").matches;
	const saved =
		typeof matchMedia !== "undefined" ? localStorage.getItem("k") : null;
</script>
```

## Lifecycle and docs

### C-DEPRECATED-1: @deprecated names the replacement, never a version

Every `@deprecated` tag reads `@deprecated Use <replacement>.`, with a short
reason after it where it helps; a name with no successor says what to do
instead (`@deprecated Drop it; …`). The tag carries no version: not the one
it was deprecated in (a version written before merge is already a guess, and
a release never commits to main), not one it leaves in, and no removal
promise in words ("the next major version removes it"). The release notes
say when a name was deprecated; a cleanup release (R-SEMVER-1) says when it
goes.

Do:

```ts
type Props = {
  /** @deprecated Use `onValueChange`. */
  onSelect?: (value: string) => void;
};
```

Don't:

```ts
type Props = {
  /** @deprecated until wave 3 */
  onSelect?: (value: string) => void;
  /** @deprecated since 0.3, remove in 0.4: use `onValueChange`. */
  onPick?: (value: string) => void;
};
```

### C-DOC-1: Every declared prop has a description

Every prop a component declares has a JSDoc description that states the
contract (what it does, its default, its units), not the implementation.
Props the charter defines (`ref`, `class`, `children`, `id`, `name`,
`value`, `open`, `checked`, `disabled`, `required`, `readonly`, `invalid`,
`form`, their `on…Change` callbacks, `aria-*`, `data-*`) need none, and
neither do the native attributes a native wrapper passes on (`type`,
`placeholder`, `min`, `max`, `step`, `pattern`, …).

Do:

```ts
type Props = {
  /** Whole cents; `null` while the field is empty. */
  value?: number | null;
};
```

Don't:

```ts
type Props = {
  value?: number | null;
};
```

## Review rules

### R-VARIANT-1: variant is visual style only

`variant` picks a look (`solid | outline | ghost | link`). Anything that
changes behaviour, semantics or layout is its own prop: `layout="inline"`,
`multiple`, `orientation`, `dismissible`. One prop never mixes the two.

Do:

```svelte
<Combobox multiple variant="outline" />
```

Don't:

```svelte
<Combobox variant="multi-outline" />
```

### R-DISABLED-1: disabled leaves the tab order; aria-disabled stays in it

`disabled` removes a control from the tab order and from the form: right
for a field or a button whose action is unavailable. An item the user must
still reach to learn why it is off (a menu item, an option whose
`getDisabled` returns a reason, a toolbar button with a tooltip) stays
focusable with `aria-disabled="true"` and `data-disabled`, and ignores
activation.

Do:

```svelte
<button
	aria-disabled={locked ? "true" : undefined}
	data-disabled={locked ? "" : undefined}
	onclick={(e) => (locked ? e.preventDefault() : run())}
>
	Close the year
</button>
```

Don't:

```svelte
<!-- no focus, so no tooltip by keyboard -->
<button disabled={locked} title="Locked until the year is closed">
	Close the year
</button>
```

### R-HANDLER-1: Internal handlers wrap the caller's

When a component handles an event a caller may also handle (`onclick`,
`onkeydown`, `onchange` on the element that takes rest), it spreads rest
first and writes its own handler after it, so rest cannot replace it. The
handler calls the caller's handler first and skips its own work when the
caller called `preventDefault()`.

Do:

```svelte
<button
	{...rest}
	onclick={(e) => {
		rest.onclick?.(e);
		if (!e.defaultPrevented) toggle();
	}}
></button>
```

Don't:

```svelte
<!-- a caller's onclick silently replaces toggle -->
<button onclick={toggle} {...rest}></button>
```

### R-CHILD-1: One element per part; child renders it as another

A part renders one element type. To render it as another element, the
caller passes the `child` snippet and spreads the props it receives (the
bits-ui pattern). The one built-in polymorphism is a button-like component
that renders `<a>` when it gets `href`. No `as`, `tag` or `element` prop.

Do:

```svelte
<Dialog.Trigger>
	{#snippet child({ props })}
		<Button {...props}>Open</Button>
	{/snippet}
</Dialog.Trigger>
```

Don't:

```svelte
<Dialog.Trigger as="a" href="/settings">Open</Dialog.Trigger>
```

### R-THEME-1: Styling hooks are tokens and named custom properties

A component is themed through design tokens and, where it needs a knob of
its own, a custom property in Aurora's `--au-` namespace:

- a component's knob is `--au-<component>-<property>`, the component's full
  kebab-cased name first (`--au-sheet-max-height`,
  `--au-app-shell-sidebar-width`, `--au-qr-code-size`), read with a token or
  a value as the fallback and listed on its Handbook page;
- a hook a whole family reads is `--au-<family>-<property>`, for the
  families `list`, `field`, `overlay`, `chart` and `page` (`--au-field-edge`;
  `--au-page-pad` is the gutter a page's column and the app shell's bars
  share);
- a value the component only passes between its own rules is private:
  `--_<name>`, never read from outside.

Tokens are `--au-*` (ADR L005): a component reads `--au-surface-raised`,
never the deprecated unprefixed alias. A new knob takes the prefixed name
from its first commit; the knobs still unprefixed move to it in one batched
rename that keeps the old names as deprecated aliases until a cleanup
release (R-SEMVER-1). No raw colours, no reading another component's private
properties. Token names and layers follow the design-token rules.

Do:

```css
.sheet {
  max-height: var(--au-sheet-max-height, 85dvh);
  background: var(--au-surface-raised);
}
.sidebar {
  width: var(--au-app-shell-sidebar-width, 16rem);
}
```

Don't:

```css
.sheet {
  max-height: 85dvh;
  background: #fff;
}
.card {
  /* a deprecated alias of --au-surface-raised */
  background: var(--card);
}
.sidebar {
  /* an abbreviation of the component and the property */
  width: var(--au-shell-sidebar-w);
}
.sheet-body {
  /* outside the namespace: whose knob is it? */
  max-height: var(--sheet-max-height);
}
```

### R-KEYBOARD-1: The keyboard model follows the APG and is written down

Every interactive component follows the WAI-ARIA Authoring Practices
pattern for its role (arrow keys, Home/End, typeahead where the pattern has
it, direction-aware in RTL), lists its keys on its Handbook page and proves
them in an interaction test.

Do:

```md
| Key        | Action                             |
| ---------- | ---------------------------------- |
| ArrowRight | next tab (previous when dir="rtl") |
| Home / End | first / last tab                   |
```

Don't:

```svelte
<!-- no Home/End, no RTL, undocumented -->
<div role="tablist" onkeydown={(e) => e.key === "ArrowRight" && next()}>
</div>
```

**A chart's plot is a left-to-right island.** Time runs left to right on a
chart's axis in every language, so the plot is `dir="ltr"` inside an RTL
page, and its arrow keys follow the axis as drawn: ArrowRight is the later
period. The chart's title, legend and table follow the page's direction.

Do:

```svelte
<div data-slot="chart-plot" dir="ltr" onkeydown={moveAlongAxis}></div>
```

Don't:

```svelte
<!-- mirrored by the page: ArrowRight goes back in time -->
<div data-slot="chart-plot" onkeydown={moveByReadingDirection}></div>
```

### R-MOTION-1: Reduced motion fades, nothing loops

Under `prefers-reduced-motion: reduce`, a component replaces movement with
an opacity change and stops any loop. Forced colours keep every boundary
and state visible with system colours.

Do:

```css
@media (prefers-reduced-motion: reduce) {
  .sheet {
    transform: none;
  }
  .sweep {
    animation: none;
  }
}
```

Don't:

```css
/* loops for everyone */
.sweep {
  animation: sweep var(--dur-slow) linear infinite;
}
```

### R-PINNED-1: Pinned chrome is opaque and stands still

Nothing is readable underneath a pinned bar, above a sticky head, or beside
or below a floating bar. Chrome that stays put while content scrolls under
it (a bottom action bar, the selection dock, a stuck list head, column head
or table head) is opaque: its fill is a surface token
(`--au-surface-raised`, or the page's `--au-surface` for the ground around a
floating card), with no `backdrop-filter` and no shadow on the edge content
runs under. A floating card on that opaque ground may keep its own ring and
shadow: nothing runs under it.

The edge itself has two forms, and the app chooses which one its bars wear; a
component never decides it, and draws no line of its own there. By default
content fades into the chrome's colour over its last stretch: the shared ramp
(`pinned-fade-above`, `pinned-fade-below`, eased stops over
`--au-pinned-fade`). With `data-aurora-pinned="line"` on the root, or on any
element around a bar, a hairline parts the two instead. `custom` takes the
app's own `--au-pinned-fade` or, with that fade at 0, its own
`--au-pinned-line`. A component that paints its own gradient uses the same
stops and follows the same choice. The edge is drawn only while content is
beneath (`data-scrolled`, `data-stuck`, or a component's documented stuck
attribute such as the Table's `data-head-stuck`). Where bars stand on each
other, only the last one before the content draws it; a head of your own under
another bar says so with `data-pinned-under`. A sticky head reserves its 1px
edge at rest, so sticking moves no row.

Three places differ:

- A phone's bottom bar has a hairline of its own, at rest too, because it
  stands over the page's own cards. It has none while another bar rests on
  it, and with `line` the app's line takes its place while content is beneath.
- The body of a dialog or a sheet does not follow `data-aurora-pinned`: its
  contents fade towards the header and the footer unless the app
  (`overlayScrollEdge`) or that one surface (`scrollEdge`) asks for a line or
  both. Without a footer under it, the body always fades at its lower end.
- A Table's pinned totals keep the line that marks a sum.

Inside an overlay the fill is what that surface paints: the surface states
its colour as `--au-pinned-ground` and the step of its level as
`--au-pinned-lift`, and `chrome-pinned` and the fades read both. A bar names
a colour of its own (`--au-pinned-fill`) only where it lies on something
else, such as a list's card.

A pinned bar keeps one position from the moment it appears until it leaves,
whatever the scroll position (it may ride the on-screen keyboard): it is
fixed to the window (or a shell's dock region), the scroller reserves its
height, and the bar never moves to make room. A bar that stands on a tab bar
treats bar and tab bar as one stacked region: it sits on the tab bar's top,
never above a gap.

Exempt: modals, toasts and side rails.

Do:

```svelte
<div
	data-slot="action-dock"
	class="fixed inset-x-0 bottom-0 chrome-pinned pinned-fade-above"
	use:scrollEdge
>
	{@render children()}
</div>
<div aria-hidden="true" style:height="{dockHeight}px"></div>
```

Don't:

```svelte
<!-- Rows read through the glass, and at the end of the list the sticky
     bar rides up by its parent's padding. -->
<div
	class="sticky bottom-4 rounded-surface bg-card/90 shadow-lg backdrop-blur"
>
	{@render children()}
</div>
```

### R-CENTRE-1: An icon alone in its box stands in the middle

An icon that is the only thing in a box of its own (the tile of a notice, an
icon button, a close button) stands in the centre of that box, on both axes, at
every size and density. The box centres it: `grid place-items-center`, or flex
with both axes centred. The icon carries no margin, no offset and no nudge by
eye, which is right at one size and wrong at the next. A theme hook that moves
the icon to the first line (`--au-toast-icon-align: start`) is the app's choice;
the default is the middle.

A browser spec measures it on the All variants stories
(`apps/docs/tests/kit/icon-centre.spec.ts`, half a pixel of tolerance). A
component whose icon box shows in no such story adds the story that draws it,
and the box's name, to the spec's list.

Do:

```svelte
<span class="grid size-8 place-items-center rounded-control">
	<Icon class="size-4" aria-hidden="true" />
</span>
```

Don't:

```svelte
<!-- Right at 32px, off the middle as soon as the box has another size. -->
<span class="block size-8 rounded-control pointer-coarse:size-11">
	<Icon class="relative top-2 left-2 size-4" aria-hidden="true" />
</span>
```

### R-MSG-1: Messages take named arguments and plural through Intl

A component reads its words from its messages (C-MSG-1): the context's pack
first, the instance's `messages` prop over it. Message functions take named
arguments (`m.selected({ count })`) and plural through `Intl.PluralRules`;
no string concatenation, no grammar in code.

Do:

```ts
const EN = {
  selected: ({ count }: { count: number }) =>
    plural(count) === "one" ? "1 item selected" : `${count} items selected`,
};
```

Don't:

```ts
const text = count + " " + (count === 1 ? "item" : "items") + " selected";
```

### R-LIFECYCLE-1: Status ladder Beta, Stable, Deprecated

A public component is **Beta** until it meets the bar and its look is
signed off, **Stable** once it has had no breaking change for 30 days and
has a dated keyboard and screen-reader pass, **Deprecated** with a
replacement (C-DEPRECATED-1). The status is in
`kit.json` and on the Handbook page.

Do:

```text
Stable since 0.4: no break for 30 days;
keyboard and screen-reader pass 2026-11-02.
```

Don't:

```text
Stable (never tested with a keyboard)
Deprecated (no replacement)
```

### R-SEMVER-1: Breaking changes are allowed in a minor while 0.x

While Aurora is 0.x, a minor release (`0.y`) may break the API; a patch
never does. Each break ships with a codemod or a migration note in the pull
request's `## Changelog` section. No silent breaks: a renamed prop or
component keeps its old name as an alias, marked `@deprecated Use <new>.`
(C-DEPRECATED-1), until every consuming app's pinned Aurora version has the
new name. From 1.0, semver applies to exports, props, `data-*` hooks, token
names and layer order.

Do:

```ts
type Props = {
  /** @deprecated Use `onValueChange`. */
  onSelect?: (value: string) => void;
};
```

Don't:

```ts
type Props = {
  /** @deprecated kept for compatibility. */
  onSelect?: (value: string) => void; // forever
};
```

**Deprecating and removing are two pull requests.** A pull request that
renames or replaces something adds the `@deprecated Use <new>.` tag and keeps
the old name working beside the new one; it never removes an alias. Aliases
go in batches, in a cleanup release: the maintainer decides it once each
consuming app's pinned version has the new names, and it ships with a codemod
or migration note (the release skill, `.claude/skills/release/SKILL.md`, has
the steps).

Do:

```ts
type Props = {
  /** @deprecated Use `description`. */
  hint?: string;
  description?: string;
};
```

Don't:

```ts
// the rename and the removal in one pull request: apps break on update
type Props = {
  description?: string;
};
```

### R-NAMES-1: One name per idea across the kit

The same idea has the same prop name on every component:

- `description` for the help or second line under a label: never `hint`,
  `sub` or `subtitle`;
- `headingLevel` (`HeadingLevel` from `@aurora/svelte/utils`) for the level
  of a heading a component renders: never `level` or `as`;
- `actionsLayout: "row" | "icon"` for the narrow form of a header's
  actions (a row of buttons, or icon buttons);
- `presentation` only on a component that opens a surface (a dialog, a
  sheet, a popover), for the form that surface takes.

Do:

```svelte
<Checkbox description="To your own address">Send a copy</Checkbox>
<Card title="Payouts" headingLevel={3} />
```

Don't:

```svelte
<Checkbox hint="To your own address">Send a copy</Checkbox>
<Card title="Payouts" level={3} as="h3" />
```

### R-NAMES-2: Names are English

Every name in the code is an English word: a component, a prop and its
values, a variant, a token, a `data-*` attribute, a `data-slot`, an id, a
story and its export, a file, a test, and the keys and ids of sample data. A
value is copied into every app that uses it, where somebody has to read it
who may not know the language it came from, and renaming it later takes a
codemod.

What a person reads on the screen is no name: it comes from the message packs
and may be in any language. Data of a language (the words a parser accepts, a
country's rules) is no name either. When a request, a design or a decision names
a thing in another language, translate the name; the wording it came with may
only be text a person reads, from a message pack or from the caller.

Names older than this rule go with the change that replaces them, the old one
deprecated beside the new (C-DEPRECATED-1).

Do:

```svelte
<script lang="ts" module>
	export type PanelEdge = "none" | "soft" | "strong";
</script>

<Tabs tabs={[{ id: "large", label: "Große Beträge" }]} />
```

Don't:

```svelte
<script lang="ts" module>
	export type PanelEdge = "ohne" | "zart" | "kraeftig";
</script>

<Tabs tabs={[{ id: "gross", label: "Große Beträge" }]} />
```

Review reads every added name. A unit test knows a short list of words that
slipped in before: a tripwire, not a language check.

### R-PRESET-1: A range gets named values and a custom one

Where more than one setting is right (how long a toast stays, how strong an
edge is, how much room a form's rows take), the setting is neither a constant
inside the component nor a bare number in its API:

- the prop takes a few named values, each with a stated meaning, and a
  custom value where the names do not fit: in the behaviour's own unit where
  the setting is a quantity;
- one named value is the default, and the docs say why it is recommended;
- an app sets its choice once, as a field of the Aurora context or a token,
  and a single use may still differ: the use wins over the app, the app over
  the library.

A setting with one right answer (the focus outline, a touch target's
minimum) stays a constant: a preset nobody should pick is not a choice.

A new value is named by what somebody sees or gets, in one plain English
word: `quiet`, `soft`, `outline`. Not by how it is made (`mask`, `mix-12`),
by a colour or a brand (`pink`), by its rank (`default`, `new`, `v2`) or by
the screen that asked for it. The same look has the same word on every
component:

- `plain` adds nothing;
- `quiet` is the same thing one step back;
- `tint` is a pale ground in the colour of the thing, `edged` a ground with
  a line round it;
- `outline` is a line without a ground, `solid` a filled shape;
- `custom` is the word on a look axis (`data-aurora-…`): it sets nothing, and
  the element brings its own values. A prop has no such word: it takes the
  value itself (`duration={20_000}`).

A name a release already has (`variant="default"`) stays: it goes only the way
a deprecated name goes (R-SEMVER-1).

Where another rule closes a vocabulary (`size`, `tone`, `variant`, motion),
that rule wins: the prop takes its names only, and a custom value there is a
token or a custom property (R-THEME-1).

Do:

```svelte
<!-- The app says once what the names mean; a use takes one, or its own. -->
<script lang="ts">
  import { AuroraRoot } from "@aurora/svelte/aurora-root";
  import { Button } from "@aurora/svelte/button";
  import { toast, Toaster } from "@aurora/svelte/toast";

  const save = () => toast.success("Saved", { duration: "long" });
  const send = () => toast.info("Exporting", { duration: 20_000 });
</script>

<AuroraRoot toastLifetimes={{ short: 10_000 }}>
  <Toaster />
  <Button onclick={save}>Save</Button>
  <Button onclick={send}>Export</Button>
</AuroraRoot>
```

Don't:

```ts
/** Milliseconds. Every caller picks its own number. */
duration?: number;
```

### R-LOOKS-1: Design comparisons stay off the public API

A look that exists only to compare candidates side by side, in a docs page
or a design review, is not API. It lives in a module constant, or in a prop
marked `@studio` and `@internal` whose names come from the unstable
`studio-looks` entry (see "Comparison knobs live on the unstable
`studio-looks` entry"). No public prop exists only to compare looks; once a
look is chosen, the constant holds it and the knob goes.

Do:

```ts
// problem-look.ts: the shipped look, a constant the docs page can vary
export const PROBLEM_LOOK: ProblemLook = "red";

type Props = {
  /** @studio @internal The look under comparison. */
  problemLook?: ProblemLook;
};
```

Don't:

```ts
type Props = {
  /** Which of the two looks to draw. */
  problemStyle?: "red" | "amber";
};
```

### R-KEEP-1: A new look is offered, the old one stays

An app that moves to a new version keeps the look it has, apart from the three
cases below. A pull request that changes how a component looks says in its
upgrade note how an app keeps the old look (`keep`: a token, an attribute, a
prop, or what a person does). `aurora-upgrade` puts in place what a command can
and lists the rest. The app then takes the new look when its owner chooses to.

Only three changes may come without a way back (`keep.none`, with a `why`):

- **`defect`**: the old look was a fault. Nobody chose it, and it is not what
  the component's docs promise. A look that is only less pretty is no defect.
- **`accessibility`**: the old look kept someone from reading or operating the
  part: contrast, target size, focus, motion. The `why` names the requirement.
- **`removed`**: the part is gone, and nothing is left to look the old way.

An upgrade shows these before everything else, in a list of their own. The CI
check "Look rule" refuses a changed look that has neither a way back nor one of
the three. Whether the reason fits its case is for the review.

Do:

```json
{
  "components": ["toast"],
  "look": "changed",
  "was": "The icon stood at the first line of a long message.",
  "now": "The icon stands in the middle of the message.",
  "keep": {
    "css": ":root { --au-toast-icon-align: start; }"
  }
}
```

Don't:

```json
{
  "components": ["toast"],
  "look": "changed",
  "was": "The icon stood at the first line of a long message.",
  "now": "The icon stands in the middle of the message.",
  "keep": { "none": "defect", "why": "It looks better in the middle." }
}
```

### R-LIFETIME-1: A named value stays while it is wanted or used

A named value of a look (a prop's, a look axis's) stays in the API while one of
these is true:

- the maintainer decided to keep it as a choice;
- a consuming app uses it: it sets the value, keeps it through its upgrade
  record (`.aurora/looks.json`), or sets nothing where the value is the default
  of the version it has.

Any other value is marked as deprecated in its prop's description first, and
goes together with others in a cleanup release (R-SEMVER-1), after the
maintainer has seen the list. What an app uses is looked up in the app, never
remembered. A value that lost a comparison and that an app still uses gets its
way back first (R-KEEP-1): the app keeps its look, or takes the new one, and the
value goes after that.

A look that no app ever had needs no way back: an upgrade note describes the
look of the last release, not one that came and went between two.

Do:

```ts
type Props = {
  /** Where the icon stands. `"middle"` is deprecated: use `"lead"`. */
  place?: "lead" | "middle";
};
```

Don't:

```ts
// "top" and "below" came from a comparison, nobody sets them
type Place = "lead" | "middle" | "top" | "below";
```

## What this changes in the planned APIs

The planned components follow the charter. Where an earlier sketch differs,
the charter wins:

- **Combobox / Select:** `itemToString` → `getLabel`, `itemToId` → `getKey`,
  `isItemDisabled` → `getDisabled`; `value` holds keys, not items, typed
  `K extends string` (C-COLL-2); `messages` per C-MSG-1; a native stand-in
  per C-FORM-1. Multiple selection is the boolean `multiple`, not bits-ui's
  `type: "single" | "multiple"`: it is the native attribute
  (`<select multiple>`, `<input type="file" multiple>`, which DropZone also
  takes), and single needs nothing written. The props are a union on it, so
  `value` narrows: `{ multiple?: false; value?: K | null } |
{ multiple: true; value?: K[] }`.
- **DataTable:** `getRowId` → `getKey`; `rowActions` → the `actions`
  snippet with `(row: T)`; `selection` stays a `Set<K>` of keys with
  `onSelectionChange`, replaced on every change (C-VALUE-2).
- **Table:** `Table.Row` takes `selected` + `onSelectedChange` (bindable),
  the pattern for any bindable state other than `value`, `open`, `checked`.
- **Stepper:** `steps` → `items` (C-COLL-2: a collection is `items` whatever
  it holds; the same goes for `tabs` and `options`); `current` → `value` +
  `onValueChange`, generic over the key (`StepperProps<T, K>`, `value: K`),
  so a caller's literal step ids survive; `onStepSelect` is `onValueChange`
  when `interactive`. Each step carries a `data-state` word (`done`,
  `current`, `blocked`, `upcoming`, `skipped`, `failed`, `stopped`), not
  `data-status` (C-STATE-1): `failed` for a step that ended in an error,
  `stopped` for one the user or the process ended early.
- **ResultSplash:** `open = $bindable()` with `onOpenChange`; `tone` from
  the Tone vocabulary; the glyph is `icon?: Component`, a custom glyph the
  `leading` snippet (C-SNIPPET-1).
- **StatusPill (today):** `leading` is a string mode (`"dot" | "icon" |
"none"`) and `icon` a snippet: both break C-SNIPPET-1 and are in the
  baseline. The fix is `indicator?: "dot" | "icon" | "none"` with
  `icon?: Component`.
- **KioskShell:** density comes from the context (`density="kiosk"` on the
  provider); controls inside use `size="xl"`.
- **QrCode:** `label` → `aria-label` (required): the code renders no visible
  text. `size` stays the `sm | md | lg` scale (C-SIZE-1); an exact pixel
  size is the `--au-qr-code-size` custom property (R-THEME-1), not
  `size?: number | string`.
- **TimeField / DateTimeField:** the ISO value goes into a visually hidden
  native stand-in that carries `required`, `min` and `max` (C-FORM-1), not a
  `type="hidden"` input, which the browser never validates.
- **Field:** `required` shows as the presence attribute `data-required`
  (C-STATE-1).
- **DropZone:** files are its value: `value` + `onValueChange(files)`,
  rejected files through `onReject(rejected)`; disabled is `data-disabled`,
  not a `data-state` value; it takes `name` and submits through a native
  file input.
- **AppShell:** `sidebarCollapsed` is bindable with
  `onSidebarCollapsedChange`, per C-CALLBACK-1; its knob is
  `--au-app-shell-sidebar-width`, not `--au-shell-sidebar-w` (R-THEME-1).

## Contributing: the checker

In the Aurora repository, `pnpm kit:api` checks every `C-` rule over every
public component in a few seconds, without a browser; `--all` prints every
violation and `--json` the full report (props, bindables, rest, root facts,
violations, waivers). The baseline is `apps/docs/kit-api.exceptions.json`
(relative to the repository root): per component and rule, how many
violations remain, plus the recorded waivers. A unit test fails on a count
that rises, on a count above today's (lower it), on any exception for a
component added after the baseline was recorded, and on a baseline that
holds more than the pull request's base. In a pull request, a base that
cannot be found fails the test too.

To rename or move a component that has exceptions, move its entries to the
new key in the baseline (and in `population`), and record the move in
`renamed`: `"renamed": { "old/Old.svelte": "new/New.svelte" }`. The growth
guard then compares the new key's counts with the old key's at the base: the
same or lower counts pass, a higher one fails. Delete the `renamed` entry in
a later change, once the base carries the new key.

What the checker cannot see, and review must: user-facing text written
straight into markup (C-MSG-1 reads prop defaults only); the slot name of a
scroller inside its frame (`<name>-list`, C-SLOT-1); whether a value
control is data entry beyond the exemption for tab lists and steps (C-FORM-1); ids built
from caller data without the `$props.id()` prefix (C-ID-1); durations computed
at run time (C-MOTION-1); keyboard models, motion under reduced motion, and
the other `R-` rules.
