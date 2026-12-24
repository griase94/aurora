# Writing Handbook pages: worked example

The smallest shape of a page, for a `Tag` component in the Atlas group `status`, whose title
is `Status & identity`. The full contract,
with every chapter and the `parameters.kit` fields, is
`apps/docs/src/lib/kit/templates/ComponentPage.template.md`: copy that, not this.

## `Tag.stories.svelte`

```svelte
<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Tag, TAG_VARIANTS } from "@aurora/svelte/tag";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";

	const kit: KitParameters = {
		status: "unverified", // every new component starts here (R-LIFECYCLE-1)
		purpose: "Label a thing with a fact that stays true.",
		source: "packages/svelte/src/lib/components/ui/tag/Tag.svelte",
		// …the template's other fields, read from the component's source
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/Tag",
		component: Tag,
		tags: ["status:unverified"], // never "autodocs": the MDX below is the page
		parameters: { kit },
		argTypes: { variant: { control: "select", options: [...TAG_VARIANTS] } },
	});
</script>

<!-- A composition needs the template snippet: static children would become
     Tag's own `children` and render as one tag. -->
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, context)}
		<Stage storyId={context.id} kit={context.parameters.kit}>
			{#snippet specimen()}<Tag>Board</Tag> <Tag variant="outline">Member</Tag>{/snippet}
		</Stage>
	{/snippet}
</Story>
```

## `Tag.mdx`, the chapter that embeds it

```mdx
import { Meta, Canvas } from "@storybook/addon-docs/blocks";
import { KitHeader, KitExample } from "$kit-blocks";
import * as Stories from "./Tag.stories.svelte";

<Meta of={Stories} />

<KitHeader />

## 01 Overview

Label a thing with a fact that stays true. A state that changes is a
[status pill](?path=/docs/components-status-identity-statuspill--docs).

<Canvas of={Stories.Overview} sourceState="none" withToolbar={false} />

<KitExample />
```

What it shows: the meta carries `parameters.kit` and the status tag; the controls come from
the exported variant list; the specimen is a story with `template`, embedded by `<Canvas>`
without source; the data chapter is a block; the link is a relative `?path=` to a docs id.

## The "When to use" chapter

`kit:gen` reads this chapter into `kit.json` and the "Choose a component" table, so its shape is
fixed: up to five blocks, each a bold line followed by bullets. `tests/unit/kit-catalog.test.ts`
fails on a bold line that is not one of the five, on a table or a paragraph inside a block, on
text before the first block, on a component page without the chapter, and on an **Instead** target
written as a component (a path or a backticked name) that the index does not have. Prose, tables
and anything else go under a `###` heading after the blocks. Pages in the test's `KNOWN` map still
carry older prose; do not copy their shape.

```mdx
## 03 When to use

**Yes**

- A short, fixed list of options that should all be visible.

**No**

- More than a dozen options: people search instead of choose.

**Instead**

- A long list → `ui/combobox`.
- Switching views → `Tabs`.

**Ask first**

- Can the list grow? Then start with a Combobox.
- Does each option need a sentence? Then give every item a description.

**Also called**

- radio buttons, option list, single choice
```

- **Instead**: `situation → Component`. Name a component as `ui/<folder>` or in backticks; a
  target outside the library is written in plain words ("the app's own error page").
- **Ask first**: questions about this one component's use case, each ending in `?` and followed
  by what the answer decides. No `→` here: sending the reader elsewhere is **Instead**. The
  choice between siblings is not asked here but in the cluster's decision table.
- **Also called**: the words people use for the component that are not in its name, separated
  by commas. They are search words, not synonyms to explain.

## A finding of the geometry lint

A geometry finding is fixed, or gets one entry with a reason in
`apps/docs/tests/kit/geometry-lint.known/<page>.json`: `allow` when the part is right as it is, `known`
with an owner when its fix comes later. No rule is ever switched off for a story; a specimen that
shows a mistake on purpose stands in `DoDont`, which the check skips.
