<script module lang="ts">
  import * as Field from "./index.js";
  import { Input } from "../input/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "field",
    title: "Field",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/field/FieldRoot.svelte",
    importFrom: "@aurora/svelte/field",
    importName: "Field",
    importNamespace: true,
    parts: ["field-label", "field-control"],
    line: { en: "One control with its label, description and error, wired for you" },
    keywords: ["field", "form", "label", "description", "error", "required", "optional"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      orientation: { type: "select", options: ["vertical", "horizontal", "auto"], default: "vertical" },
      width: { type: "select", options: ["xs", "sm", "md", "lg", "full"], default: "full" },
      optional: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
      error: { type: "boolean", default: false, label: { en: "server error" } },
    },
    playground,
    tile,
    code: (a) =>
      `<Field.Root name="purpose"${a["orientation"] && a["orientation"] !== "vertical" ? ` orientation="${a["orientation"]}"` : ""}${a["width"] && a["width"] !== "full" ? ` width="${a["width"]}"` : ""}${a["optional"] ? " optional" : ""}${a["disabled"] ? " disabled" : ""} description="Shown on the bank statement."${a["error"] ? ' error="Enter what the payment is for."' : ""}>\n  <Field.Label>Purpose</Field.Label>\n  <Input />\n</Field.Root>`,
    codeScript: () => `import { Input } from "@aurora/svelte/input";`,
    a11y: {
      role: "label for → the control; aria-describedby → the description or error",
      focus: { en: "Not focusable itself; the label moves focus to its control." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Field.Root
      name="purpose"
      orientation={(a.orientation as never) ?? "vertical"}
      width={(a.width as never) ?? "full"}
      optional={Boolean(a.optional)}
      disabled={Boolean(a.disabled)}
      description="Shown on the bank statement."
      error={a.error ? "Enter what the payment is for." : undefined}
    >
      <Field.Label>Purpose</Field.Label>
      <Input placeholder="Membership fee 2026" />
    </Field.Root>
  </div>
{/snippet}
{#snippet tile()}{@render playground({ optional: true })}{/snippet}
