<script module lang="ts">
  import * as Field from "../field/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { FileField, type FileFieldLayout, type FileFieldVariant } from "./index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const ticket = { name: "ferry-ticket.pdf", size: 184_320 };

  export const entry: ShowcaseEntry = {
    id: "file-field",
    title: "FileField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/file-field/FileField.svelte",
    importFrom: "@aurora/svelte/file-field",
    importName: "FileField",
    line: { en: "One field for one file: choose it, drop it or take a photo" },
    keywords: ["file", "upload", "attachment", "receipt", "photo", "camera", "drop zone", "datei", "beleg"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      variant: { type: "select", options: ["dropzone", "quiet"], default: "dropzone" },
      layout: { type: "select", options: ["auto", "stack", "row", "split", "stage"], default: "auto" },
      stored: { type: "boolean", default: false },
      capture: { type: "boolean", default: true },
      invalid: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Field.Root name="receipt">\n  <Field.Label>Receipt</Field.Label>\n  <FileField bind:value={receipt} accept="image/*,application/pdf" maxBytes={10 * 1024 * 1024}${a["capture"] === false ? "" : " capture"}${a["variant"] === "quiet" ? ' variant="quiet"' : ""}${a["layout"] && a["layout"] !== "auto" ? ` layout="${a["layout"]}"` : ""}${a["stored"] ? " bind:stored" : ""}${a["invalid"] ? " invalid" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} />\n</Field.Root>`,
    codeScript: (a) =>
      `import * as Field from "@aurora/svelte/field";${a["stored"] ? '\nimport type { FileFieldFile } from "@aurora/svelte/file-field";' : ""}\n\nlet receipt = $state<File | null>(null);${a["stored"] ? '\nlet stored = $state<FileFieldFile | null>({ name: "ferry-ticket.pdf", size: 184_320 });' : ""}`,
    a11y: {
      role: "a native file input",
      focus: { en: "Empty: the camera, where a finger gets one, then the input. With a file: its link, if it has one, then replace and remove. Read-only: its link, then the input." },
      hit: { en: "The whole empty field, or each half of it, is the target; 44 px for each button." },
      provedBy: ["packages/svelte/src/lib/components/ui/file-field/FileField.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Field.Root name="receipt">
      <Field.Label>Receipt</Field.Label>
      {#key a["stored"]}
        <FileField
          stored={a["stored"] ? ticket : null}
          accept="image/*,application/pdf"
          maxBytes={10 * 1024 * 1024}
          capture={a["capture"] !== false}
          variant={(a["variant"] ?? "dropzone") as FileFieldVariant}
          layout={(a["layout"] ?? "auto") as FileFieldLayout}
          invalid={a["invalid"] ? true : undefined}
          readonly={Boolean(a["readonly"])}
          disabled={Boolean(a["disabled"])}
        />
      {/key}
    </Field.Root>
  </div>
{/snippet}
<!-- The field alone: with its label over it, a tile of the wall scales the words under its text floor. -->
{#snippet tile()}
  <div class="w-full {CARD_SURFACE} p-3">
    <FileField aria-label="Receipt" accept="image/*,application/pdf" maxBytes={10 * 1024 * 1024} />
  </div>
{/snippet}
