// @vitest-environment node
/**
 * The charter checker's rules (apps/docs/scripts/kit-api.ts), one small
 * fixture component per rule: a version that breaks the rule and one that
 * keeps it. The last case proves every rule has a failing fixture here.
 */
import { describe, expect, it } from "vitest";
import { analyzeComponent, RULES } from "../../apps/docs/scripts/kit-api";

const FILE = "/virtual/ui/fixture/Fixture.svelte";
const ROOT_MARKUP = `<div bind:this={ref} data-slot="fixture" class={cn("flex", className)} {...rest}></div>`;

interface Fixture {
  /** Extra script lines (imports, statements). */
  script?: string;
  /** Destructured props besides ref, class and rest. */
  props?: string;
  /** Members of the props type literal. */
  type?: string;
  markup?: string;
  generics?: string;
  /** Replace the whole destructuring (to drop ref, class or rest). */
  pattern?: string;
  /** A `<style>` block. */
  style?: string;
  /** The type names the entry exports (C-EXPORT-1). */
  exportedTypes?: string[];
  /** A `<script module>` block. */
  module?: string;
}

function source(f: Fixture): string {
  const pattern =
    f.pattern ??
    `ref = $bindable(null), class: className, ${f.props ? `${f.props}, ` : ""}...rest`;
  return `${f.module ? `<script lang="ts" module>\n${f.module}\n</script>\n` : ""}<script lang="ts"${f.generics ? ` generics="${f.generics}"` : ""}>
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import { cn, type WithElementRef } from "../../../utils.js";
	${f.script ?? ""}
	let { ${pattern} }: WithElementRef<HTMLAttributes<HTMLDivElement> & { ${f.type ?? ""} }> = $props();
</script>

${f.markup ?? ROOT_MARKUP}
${f.style ? `<style>\n${f.style}\n</style>\n` : ""}`;
}

const rules = (f: Fixture) => [
  ...new Set(
    analyzeComponent({
      source: source(f),
      file: FILE,
      name: "Fixture",
      entry: "@aurora/svelte/fixture",
      exportedTypes: new Set(f.exportedTypes ?? ["FixtureProps"]),
    }).violations.map((v) => v.rule),
  ),
];

const HIDDEN = `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><input type="hidden" {name} value={String(value)} /></div>`;

/** rule → [breaks it, keeps it] */
const CASES: Record<string, [Fixture, Fixture][]> = {
  "C-VALUE-1": [
    [
      {
        props: `value = $bindable(""), onChange, name`,
        type: `/** v */ onChange?: (v: string) => void;`,
        markup: HIDDEN,
      },
      { props: `value = $bindable(""), onValueChange, name`, markup: HIDDEN },
    ],
    [
      {
        props: `value = $bindable(""), onValueChange, onchange, name`,
        type: `/** custom */ onchange?: (v: string) => void;`,
        markup: HIDDEN,
      },
      {
        props: `value = $bindable(""), onValueChange, onchange, name`,
        type: `/** native */ onchange?: (e: Event) => void;`,
        markup: HIDDEN,
      },
    ],
  ],
  "C-VALUE-2": [
    [
      { props: `value = $bindable(""), name`, markup: HIDDEN },
      {
        props: `value = $bindable()`,
        markup: `<label class={className}><input bind:this={ref} data-slot="fixture" bind:value {...rest} /></label>`,
      },
    ],
    [
      // A second spelling of the selection beside value.
      {
        props: `value = $bindable(""), active, onValueChange, name`,
        type: `/** a */ active?: string;`,
        markup: HIDDEN,
      },
      { props: `value = $bindable(""), onValueChange, name`, markup: HIDDEN },
    ],
    [
      // No defaultValue: a plain value is the initial value.
      {
        props: `value = $bindable(""), defaultValue, onValueChange, name`,
        type: `/** d */ defaultValue?: string;`,
        markup: HIDDEN,
      },
      { props: `value = $bindable(""), onValueChange, name`, markup: HIDDEN },
    ],
    [
      // The callback fires from the handler, never from an effect.
      {
        props: `value = $bindable(""), onValueChange, name`,
        script: `$effect(() => onValueChange?.(value));`,
        markup: HIDDEN,
      },
      {
        props: `value = $bindable(""), onValueChange, name`,
        script: `function pick(next: string) { const prev = value; value = next; if (value !== prev) onValueChange?.(value); }
	$effect(() => { const h = () => onValueChange?.(value); addEventListener("x", h); return () => removeEventListener("x", h); });`,
        markup: HIDDEN,
      },
    ],
  ],
  "C-OPEN-1": [
    [
      { props: `isOpen`, type: `/** Getter. */ isOpen: () => boolean;` },
      { props: `open = $bindable(false), onOpenChange` },
    ],
    [
      { props: `open, onOpenChange`, type: `open?: boolean;` },
      { props: `open = $bindable(false), onOpenChange` },
    ],
    [
      {
        props: `open = $bindable(false), defaultOpen, onOpenChange`,
        type: `/** d */ defaultOpen?: boolean;`,
      },
      { props: `open = $bindable(false), onOpenChange` },
    ],
    [
      {
        props: `open = $bindable(false), onOpenChange`,
        script: `$effect(() => { onOpenChange?.(open); });`,
      },
      {
        props: `open = $bindable(false), onOpenChange`,
        script: `function close() { open = false; onOpenChange?.(false); }`,
      },
    ],
  ],
  "C-CHECKED-1": [
    [
      {
        props: `checked = $bindable(false), defaultChecked, onCheckedChange, name`,
        type: `checked?: boolean; /** d */ defaultChecked?: boolean;`,
        markup: HIDDEN.replace("value={String(value)}", ""),
      },
      {
        props: `checked = $bindable(false), onCheckedChange, name`,
        type: `checked?: boolean;`,
        markup: HIDDEN.replace("value={String(value)}", ""),
      },
    ],
    [
      {
        props: `checked, name`,
        type: `checked?: boolean;`,
        markup: HIDDEN.replace("value={String(value)}", ""),
      },
      {
        props: `checked = $bindable(false), onCheckedChange, name`,
        type: `checked?: boolean;`,
        markup: HIDDEN.replace("value={String(value)}", ""),
      },
    ],
  ],
  "C-ROOT-1": [
    [
      {
        pattern: `class: className, ...rest`,
        markup: `<div data-slot="fixture" class={className} {...rest}></div>`,
      },
      {},
    ],
  ],
  "C-ROOT-2": [
    [
      {
        pattern: `ref = $bindable(null), ...rest`,
        markup: `<div bind:this={ref} data-slot="fixture" class="flex" {...rest}></div>`,
      },
      {},
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class="flex" {...rest}></div>`,
      },
      // A pass-through wrapper: class reaches the root through rest.
      {
        pattern: `ref = $bindable(null), ...rest`,
        markup: `<div bind:this={ref} data-slot="fixture" {...rest}></div>`,
      },
    ],
  ],
  "C-ROOT-3": [
    [
      {
        pattern: `ref = $bindable(null), class: className`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className}></div>`,
      },
      {},
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className}></div>`,
      },
      // Rest forwarded through one alias.
      {
        script: `const forwarded = $derived(rest as Record<string, unknown>);`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...forwarded}></div>`,
      },
    ],
  ],
  "C-ROOT-4": [
    [
      {
        markup: `<div data-slot="fixture" class={className} {...rest}><span bind:this={ref}></span></div>`,
      },
      {
        markup: `<label data-slot="fixture" class={className}><input bind:this={ref} data-slot="fixture-input" {...rest} /></label>`,
      },
    ],
    // A scroller inside its frame: the frame takes class, the scroller the rest.
    [
      {
        markup: `<div data-slot="fixture"><div class={className}></div><div bind:this={ref} data-slot="fixture-list" role="tablist" {...rest}></div></div>`,
      },
      {
        markup: `<div data-slot="fixture" class={className}><div bind:this={ref} data-slot="fixture-list" role="tablist" {...rest}></div></div>`,
      },
    ],
  ],
  "C-TESTID-1": [[{ props: `testId`, type: `/** id */ testId?: string;` }, {}]],
  "C-PART-1": [
    [
      { props: `labelClass`, type: `/** label */ labelClass?: string;` },
      {
        props: `labelProps`,
        type: `/** label */ labelProps?: HTMLAttributes<HTMLSpanElement>;`,
      },
    ],
    // A repeated part takes a function of the item.
    [
      { props: `itemClass`, type: `/** item */ itemClass?: string;` },
      {
        props: `itemProps`,
        type: `/** item */ itemProps?: (item: string) => HTMLAttributes<HTMLElement>;`,
      },
    ],
  ],
  "C-ARIA-1": [
    [{ props: `ariaLabel`, type: `/** name */ ariaLabel?: string;` }, {}],
    [
      { props: `describedBy`, type: `/** ids */ describedBy?: string;` },
      // The native attribute, through rest.
      {},
    ],
    [{ props: `labelId`, type: `/** id */ labelId?: string;` }, {}],
    [
      // A snippet's argument is API too.
      {
        props: `children`,
        type: `children?: Snippet<[{ describedBy?: string }]>;`,
      },
      {
        props: `children`,
        type: `children?: Snippet<[{ "aria-describedby"?: string }]>;`,
      },
    ],
  ],
  "C-SLOT-1": [
    [{ markup: `<div bind:this={ref} class={className} {...rest}></div>` }, {}],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture-track" class={className} {...rest}></div>`,
      },
      {},
    ],
    [
      // A form control: the frame is "<name>", the native control "<name>-input".
      {
        markup: `<label data-slot="fixture" class={className}><input bind:this={ref} {...rest} /></label>`,
      },
      {
        markup: `<label data-slot="fixture" class={className}><input bind:this={ref} data-slot="fixture-input" {...rest} /></label>`,
      },
    ],
    [
      // A picker's native trigger and a hidden stand-in take their own suffix.
      {
        markup: `<div data-slot="fixture" class={className}><select bind:this={ref} data-slot="fixture-control" {...rest}></select></div>`,
      },
      {
        markup: `<div data-slot="fixture" class={className}><select bind:this={ref} data-slot="fixture-trigger" {...rest}></select></div>`,
      },
    ],
    [
      {
        markup: `<div data-slot="fixture" class={className}><input bind:this={ref} data-slot="fixture-hidden" {...rest} /></div>`,
      },
      {
        markup: `<div data-slot="fixture" class={className}><input bind:this={ref} data-slot="fixture-stand-in" {...rest} /></div>`,
      },
    ],
  ],
  "C-SLOT-2": [
    [
      {
        markup: `<div bind:this={ref} data-slot="factsRow" class={className} {...rest}></div>`,
      },
      {},
    ],
  ],
  "C-STATE-1": [
    [
      // A presence attribute is "" or absent, never "false".
      {
        markup: `<div bind:this={ref} data-slot="fixture" data-disabled={x} class={className} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" data-disabled={x ? "" : undefined} data-invalid={x || undefined} class={className} {...rest}></div>`,
      },
    ],
    [
      {
        props: `on`,
        type: `/** x */ on?: boolean;`,
        markup: `<div bind:this={ref} data-slot="fixture" data-state={on ? "true" : "false"} class={className} {...rest}></div>`,
      },
      {
        props: `on`,
        type: `/** x */ on?: boolean;`,
        markup: `<div bind:this={ref} data-slot="fixture" data-state={on ? "open" : "closed"} class={className} {...rest}></div>`,
      },
    ],
  ],
  "C-STATE-2": [
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><button role="tab" data-state={x ? "on" : "off"}></button></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><button role="tab" data-state={x ? "active" : "inactive"}></button></div>`,
      },
    ],
  ],
  "C-SIZE-1": [
    [
      // A pixel size is no scale.
      { props: `size = 128`, type: `/** s */ size?: number | string;` },
      { props: `size = "md"`, type: `/** s */ size?: "sm" | "md" | "lg";` },
    ],
    [
      // A type imported through \`$lib/\` is resolved like a relative one.
      {
        script: `import type { StepState } from "$lib/styles/tone.js";`,
        props: `size`,
        type: `/** s */ size?: StepState;`,
      },
      { props: `size`, type: `/** s */ size?: "md";` },
    ],
    [
      { props: `size = "sm"`, type: `/** s */ size?: "sm" | "hero";` },
      { props: `size = "md"`, type: `/** s */ size?: "sm" | "md" | "lg";` },
    ],
    [
      {
        script: `type Size = "default" | "lg";`,
        props: `size`,
        type: `/** s */ size?: Size;`,
      },
      {
        script: `type Size = "md" | "xl";`,
        props: `size`,
        type: `/** s */ size?: Size;`,
      },
    ],
  ],
  "C-TONE-1": [
    [
      { props: `tone`, type: `/** t */ tone?: "ok" | "warn";` },
      {
        script: `import type { Tone } from "../../../styles/tone.js";`,
        props: `tone`,
        type: `/** t */ tone?: Tone;`,
      },
    ],
  ],
  "C-TONE-2": [
    [
      { props: `severity`, type: `/** s */ severity?: "warn" | "critical";` },
      { props: `markTone`, type: `/** s */ markTone?: "warn" | "critical";` },
    ],
  ],
  "C-CALLBACK-1": [
    [
      // A native wrapper passes the element's own bindables on.
      {
        props: `files = $bindable()`,
        type: `/** f */ files?: FileList;`,
      },
      {
        props: `files = $bindable()`,
        type: `/** f */ files?: FileList;`,
        markup: `<label class={className}><input bind:this={ref} data-slot="fixture" type="file" bind:files {...rest} /></label>`,
      },
    ],
    [
      { props: `onstate`, type: `/** s */ onstate?: (s: string) => void;` },
      {
        props: `onStateChange, onclick`,
        type: `/** s */ onStateChange?: (s: string) => void; /** c */ onclick?: () => void;`,
      },
    ],
    [
      {
        props: `copied = $bindable(false)`,
        type: `/** c */ copied?: boolean;`,
      },
      {
        props: `copied = $bindable(false), onCopiedChange`,
        type: `/** c */ copied?: boolean; /** c */ onCopiedChange?: (c: boolean) => void;`,
      },
    ],
  ],
  "C-CALLBACK-2": [
    [
      { props: `onCancel`, type: `/** c */ onCancel?: () => void;` },
      { props: `onDismiss`, type: `/** c */ onDismiss?: () => void;` },
    ],
  ],
  "C-SNIPPET-1": [
    [
      { props: `suffix`, type: `/** s */ suffix?: Snippet;` },
      { props: `trailing`, type: `/** s */ trailing?: Snippet;` },
    ],
    [
      // A snippet typed through a local alias is still a snippet.
      {
        script: `type Actions = Snippet;`,
        props: `footer`,
        type: `/** s */ footer?: Actions;`,
      },
      {
        script: `type Actions = Snippet;`,
        props: `actions`,
        type: `/** s */ actions?: Actions;`,
      },
    ],
    [
      // \`leading\` is a snippet; a mode is its own prop.
      {
        props: `leading`,
        type: `/** s */ leading?: "dot" | "icon" | "none";`,
      },
      { props: `leading`, type: `/** s */ leading?: Snippet;` },
    ],
    [
      { props: `icon`, type: `/** s */ icon?: Snippet;` },
      {
        script: `import type { Component } from "svelte";`,
        props: `icon`,
        type: `/** s */ icon?: Component;`,
      },
    ],
  ],
  "C-COLL-1": [
    [
      {
        props: `items, value = $bindable(), onValueChange, name`,
        type: `/** i */ items: string[];`,
        markup: HIDDEN,
      },
      {
        generics: "T",
        props: `items, value = $bindable(), onValueChange, name`,
        type: `/** i */ items: T[];`,
        markup: HIDDEN,
      },
    ],
  ],
  "C-COLL-2": [
    [
      { generics: "T", props: `options`, type: `/** o */ options: T[];` },
      { generics: "T", props: `items`, type: `/** o */ items: T[];` },
    ],
    [
      { generics: "T", props: `tabs`, type: `/** o */ tabs: T[];` },
      { generics: "T", props: `items`, type: `/** o */ items: T[];` },
    ],
    [
      {
        generics: "T",
        props: `items, getRowId`,
        type: `/** o */ items: T[]; /** k */ getRowId: (t: T) => string;`,
      },
      {
        generics: "T",
        props: `items, getKey`,
        type: `/** o */ items: T[]; /** k */ getKey: (t: T) => string;`,
      },
    ],
  ],
  "C-MSG-1": [
    [
      {
        props: `emptyLabel = "Nothing here"`,
        type: `/** e */ emptyLabel?: string;`,
      },
      { props: `emptyLabel`, type: `/** e */ emptyLabel?: string;` },
    ],
  ],
  "C-FORM-1": [
    [
      {
        props: `value = $bindable(""), onValueChange`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}>{value}</div>`,
      },
      { props: `value = $bindable(""), onValueChange, name`, markup: HIDDEN },
    ],
    [
      // A tab list is navigation, not data entry.
      {
        props: `value = $bindable(""), onValueChange`,
        markup: `<div bind:this={ref} data-slot="fixture" role="radiogroup" class={className} {...rest}>{value}</div>`,
      },
      {
        props: `value = $bindable(""), onValueChange`,
        markup: `<div bind:this={ref} data-slot="fixture" role="tablist" class={className} {...rest}><button role="tab">{value}</button></div>`,
      },
    ],
    [
      // The step a course stands at is navigation; the day of a calendar is not.
      {
        props: `value = $bindable(""), onValueChange`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><button aria-current={value ? "date" : undefined}>{value}</button></div>`,
      },
      {
        props: `value = $bindable(""), onValueChange`,
        markup: `<ol bind:this={ref} data-slot="fixture" class={className} {...rest}><li aria-current={value ? "step" : undefined}>{value}</li></ol>`,
      },
    ],
    [
      // required needs a native input the browser validates, not type=hidden.
      {
        props: `value = $bindable(""), onValueChange, name, required`,
        type: `required?: boolean;`,
        markup: HIDDEN,
      },
      {
        props: `value = $bindable(""), onValueChange, name, required`,
        type: `required?: boolean;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><input class="sr-only" aria-hidden="true" tabindex="-1" {name} {required} value={String(value)} /></div>`,
      },
    ],
  ],
  "C-DEP-1": [
    [
      // \`$lib/\` is the package; any other alias is not.
      {
        script: `import type { RouteId } from "$app/types";`,
        props: `route`,
        type: `/** r */ route?: RouteId;`,
      },
      {
        script: `import type { StepState } from "$lib/styles/tone.js";`,
        props: `step`,
        type: `/** r */ step?: StepState;`,
      },
    ],
    [
      {
        script: `import type { Dialog as DialogPrimitive } from "bits-ui";`,
        props: `portal`,
        type: `/** p */ portal?: DialogPrimitive.PortalProps;`,
      },
      {
        script: `import type { HTMLButtonAttributes } from "svelte/elements";`,
        props: `trigger`,
        type: `/** p */ trigger?: HTMLButtonAttributes;`,
      },
    ],
  ],
  "C-RESP-1": [
    [
      // A stacked variant: the viewport one need not come first.
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("dark:md:flex", className)} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("dark:@md:flex", className)} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class:md:hidden={x} class={className} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class:hidden={x} class={className} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("md:flex", className)} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("@md:flex", className)} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("max-sm:hidden", className)} {...rest}></div>`,
      },
      {
        markup: `<!-- kit-api-allow C-RESP-1: a portalled overlay docks to the viewport -->\n<div bind:this={ref} data-slot="fixture" class={cn("max-sm:hidden", className)} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("max-[22.5rem]:hidden", className)} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("@max-[22.5rem]:hidden", className)} {...rest}></div>`,
      },
    ],
    [
      {
        script: `import { MediaQuery } from "svelte/reactivity"; const narrow = new MediaQuery("(width < 48rem)");`,
      },
      {
        script: `import { MediaQuery } from "svelte/reactivity"; const coarse = new MediaQuery("(pointer: coarse)");`,
      },
    ],
    [
      { style: `@media (max-width: 40rem) { div { display: none; } }` },
      { style: `@container (max-width: 40rem) { div { display: none; } }` },
    ],
  ],
  "C-MOTION-1": [
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" style="transition: opacity 200ms" class={className} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" style="transition: opacity var(--dur-fast)" class={className} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" style:transition-duration="200ms" class={className} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" style:transition-duration="var(--dur-fast)" class={className} {...rest}></div>`,
      },
    ],
    [
      // Svelte's own transitions default to 400 ms.
      {
        script: `import { fade } from "svelte/transition";`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} transition:fade {...rest}></div>`,
      },
      {
        script: `function exit(node: Element) { return { duration: 0 }; }`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} out:exit {...rest}></div>`,
      },
    ],
    [
      // A literal time by another name, passed through a helper.
      {
        script: `import { fade } from "svelte/transition"; const IN_MS = 140; const dur = (ms: number) => ms;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} in:fade={{ duration: dur(IN_MS) }} {...rest}></div>`,
      },
      {
        script: `import { fade } from "svelte/transition"; const NONE = 0;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} in:fade={{ duration: NONE }} {...rest}></div>`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("duration-150", className)} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("duration-(--dur-fast)", className)} {...rest}></div>`,
      },
    ],
    [
      {
        script: `import { fade } from "svelte/transition";`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} transition:fade={{ duration: 200 }} {...rest}></div>`,
      },
      {
        script: `import { fade } from "svelte/transition"; const ms = 0;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} transition:fade={{ duration: ms }} {...rest}></div>`,
      },
    ],
    [
      {
        script: `import { fade } from "svelte/transition"; const r = false;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} transition:fade={{ duration: r ? 0 : 200 }} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("duration-[var(--dur-fast)]", className)} {...rest}></div>`,
      },
    ],
    [
      {
        style: `div { --fixture-dur: 440ms; animation: spin 1.4s linear infinite; }`,
      },
      {
        style: `div { animation: spin var(--dur-slow) linear infinite; } @media (prefers-reduced-motion: reduce) { div { animation-duration: 0.01ms; } }`,
      },
    ],
  ],
  "C-SSR-1": [
    [
      { script: `const wide = window.innerWidth > 600;` },
      {
        script: `let wide = $state(false); $effect(() => { wide = window.innerWidth > 600; });`,
      },
    ],
    [
      { script: `const coarse = matchMedia("(pointer: coarse)").matches;` },
      {
        script: `const coarse = typeof window !== "undefined" ? matchMedia("(pointer: coarse)").matches : false;`,
      },
    ],
    [
      {
        script: `import { DEV } from "esm-env"; const w = DEV && window.innerWidth;`,
      },
      {
        script: `const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;`,
      },
    ],
    [
      { script: `const w = globalThis.innerWidth;` },
      // A prop named like a global is the component's own.
      {
        props: `history`,
        type: `/** h */ history?: string[];`,
        script: ``,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}>{history?.at(-1)}</div>`,
      },
    ],
    [
      { script: `const h = innerHeight;` },
      { script: `let h = $state(0); $effect(() => { h = innerHeight; });` },
    ],
    [
      // A typeof test guards the global it names; window and document stand
      // for the browser as a whole.
      {
        script: `const w = typeof matchMedia !== "undefined" ? window.innerWidth : 0;`,
      },
      {
        script: `const w = typeof document !== "undefined" ? window.innerWidth : 0;`,
      },
    ],
  ],
  "C-ID-1": [
    [
      {
        script: `const id = \`fixture-\${Math.random().toString(36).slice(2)}\`;`,
      },
      { script: `const id = $props.id();` },
    ],
    [
      {
        module: `let counter = 0;`,
        script: `const id = \`fixture-\${counter++}\`;`,
      },
      {
        module: `const PREFIX = "fixture";`,
        script: `const id = \`\${PREFIX}-\${$props.id()}\`;`,
      },
    ],
  ],
  "C-I18N-1": [
    [
      { script: `const fmt = new Intl.NumberFormat("de-DE");` },
      {
        props: `locale`,
        type: `/** l */ locale?: string;`,
        script: `const fmt = $derived(new Intl.NumberFormat(locale));`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}>{(1234).toLocaleString("de-DE")}</div>`,
      },
      {
        props: `locale`,
        type: `/** l */ locale?: string;`,
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}>{(1234).toLocaleString(locale)}</div>`,
      },
    ],
    [
      { script: `const cfg = { locale: "de-DE", currency: "EUR" };` },
      { script: `const cfg = { currency: "EUR" };` },
    ],
  ],
  "C-RTL-1": [
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("ml-2 pr-4 text-left", className)} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("ms-2 pe-4 text-start left-1/2 -translate-x-1/2", className)} {...rest}></div>`,
      },
    ],
    [
      { style: `div { margin-left: 4px; }` },
      { style: `div { margin-inline-start: 4px; }` },
    ],
    [
      // A safe-area inset is geometry: read through a logical property and
      // swapped under :dir(rtl), it is direction-neutral.
      { style: `div { padding-left: env(safe-area-inset-left, 0px); }` },
      {
        style: `div { --_safe-start: env(safe-area-inset-left, 0px); padding-inline-start: var(--_safe-start); }
div:dir(rtl) { --_safe-start: env(safe-area-inset-right, 0px); }`,
      },
    ],
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" style="margin-left: 4px" class:ml-2={x} class={className} {...rest}></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" style="margin-inline-start: 4px" class:ms-2={x} class={className} {...rest}></div>`,
      },
    ],
  ],
  "C-DENSITY-1": [
    [
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><button type="button" class="h-10 pointer-coarse:min-h-11">a</button></div>`,
      },
      {
        markup: `<div bind:this={ref} data-slot="fixture" class={className} {...rest}><button type="button" class="h-control-md">a</button></div>`,
      },
    ],
  ],
  "C-EXPORT-1": [[{ exportedTypes: ["Props"] }, {}]],
  "C-DEPRECATED-1": [
    [
      { props: `old`, type: `/** @deprecated until later */ old?: string;` },
      {
        props: `old`,
        type: `/** @deprecated Use \`next\`. */ old?: string;`,
      },
    ],
    [
      // The tag carries no version: not since, not remove-in.
      {
        props: `old`,
        type: `/** @deprecated since 0.3, remove in 0.4: use \`next\`. */ old?: string;`,
      },
      {
        props: `old`,
        type: `/** @deprecated Use \`next\`; it also takes a function. */ old?: string;`,
      },
    ],
    [
      {
        props: `old`,
        type: `/** @deprecated Use \`next\` (remove in 0.7). */ old?: string;`,
      },
      {
        props: `old`,
        type: `/** @deprecated Drop it; the spring is the only curve. */ old?: string;`,
      },
    ],
    [
      // No removal promise in words either.
      {
        props: `old`,
        type: `/** @deprecated Use \`next\`. The next major version removes it. */ old?: string;`,
      },
      {
        // The text may start on the line after the tag.
        props: `old`,
        type: `/**\n * @deprecated\n * Use \`next\`.\n */ old?: string;`,
      },
    ],
    [
      {
        props: `old`,
        type: `/** @deprecated Use \`next\`; accepted until the next cleanup. */ old?: string;`,
      },
      {
        // A version-like name in a code span is not a version.
        props: `old`,
        type: `/** @deprecated Use \`gap-1.5\`. */ old?: string;`,
      },
    ],
    [
      {
        props: `old`,
        type: `/** @deprecated Use \`next\`; it gets removed later. */ old?: string;`,
      },
      {
        // Describing what the replacement does is not a removal promise.
        props: `old`,
        type: `/** @deprecated Use \`next\`, which stays until closed and removes the border. */ old?: string;`,
      },
    ],
  ],
  "C-DOC-1": [
    [
      { props: `density`, type: `density?: "compact";` },
      {
        props: `density`,
        type: `/** The spacing axis. */ density?: "compact";`,
      },
    ],
    [
      // A native wrapper's native attributes are the platform's to document.
      { props: `placeholder`, type: `placeholder?: string;` },
      {
        props: `placeholder`,
        type: `placeholder?: string;`,
        markup: `<label class={className}><input bind:this={ref} data-slot="fixture" {...rest} /></label>`,
      },
    ],
  ],
};

describe("kit-api rules", () => {
  it("passes a component that keeps the whole charter", () => {
    expect(rules({})).toEqual([]);
  });

  for (const [rule, cases] of Object.entries(CASES)) {
    describe(rule, () => {
      cases.forEach(([bad, good], i) => {
        it(`flags the breaking fixture ${i + 1}`, () => {
          expect(rules(bad)).toContain(rule);
        });
        it(`passes the keeping fixture ${i + 1}`, () => {
          expect(rules(good)).not.toContain(rule);
        });
      });
    });
  }

  it("reports every viewport class token on a line, by its full name", () => {
    const r = analyzeComponent({
      source: source({
        markup: `<div bind:this={ref} data-slot="fixture" class={cn("md:p-2 md:px-4 md:pt-1", className)} {...rest}></div>`,
      }),
      file: FILE,
    });
    const msgs = r.violations
      .filter((v) => v.rule === "C-RESP-1")
      .map((v) => /`([^`]+)`/.exec(v.message)![1]);
    expect(msgs.sort()).toEqual(["md:p-2", "md:pt-1", "md:px-4"]);
  });

  it("has a breaking and a keeping fixture for every rule", () => {
    expect(Object.keys(CASES).sort()).toEqual(RULES.map((r) => r.id).sort());
  });

  it("exempts a component that renders no element of its own from the root rules", () => {
    const src = `<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	let { open = $bindable(false), onOpenChange, ...rest } = $props();
</script>

<DialogPrimitive.Root bind:open {onOpenChange} {...rest} />
`;
    const ids = analyzeComponent({ source: src, file: FILE }).violations.map(
      (v) => v.rule,
    );
    expect(
      ids.filter((r) => r.startsWith("C-ROOT") || r === "C-SLOT-1"),
    ).toEqual([]);
  });

  it("finds a DOM-less root's first DOM child as the root", () => {
    const src = `<script lang="ts">
	import * as Popover from "../popover/index.js";
	let { ref = $bindable(null), class: className, ...rest } = $props();
</script>

<Popover.Root>
	<Popover.Trigger bind:ref class={className} {...rest} />
</Popover.Root>
`;
    const msgs = analyzeComponent({ source: src, file: FILE })
      .violations.filter((v) => v.rule === "C-SLOT-1")
      .map((v) => v.message);
    expect(msgs).toEqual(["the root <Popover.Trigger> has no data-slot"]);
  });

  it("reports an undestructured $props() once", () => {
    const src = `<script lang="ts">
	let props = $props();
</script>

<div data-slot="fixture" {...props}></div>
`;
    const v = analyzeComponent({ source: src, file: FILE }).violations.filter(
      (x) => x.rule.startsWith("C-ROOT"),
    );
    expect(v.map((x) => x.message)).toEqual([
      "`$props()` is not destructured: take `ref`, `class` and `...rest` out of it",
    ]);
  });

  it("reports props, bindables, rest and the root element", () => {
    const r = analyzeComponent({
      source: source({
        props: `value = $bindable(""), onValueChange, name`,
        markup: HIDDEN,
      }),
      file: FILE,
    });
    expect(r.rest).toBe("rest");
    expect(r.root).toMatchObject({
      tag: "div",
      ref: true,
      class: true,
      rest: true,
      slot: "fixture",
    });
    expect(r.props.find((p) => p.name === "value")).toMatchObject({
      bindable: true,
      default: '""',
    });
    expect(r.props.find((p) => p.name === "ref")).toMatchObject({
      bindable: true,
      default: "null",
    });
  });
});
