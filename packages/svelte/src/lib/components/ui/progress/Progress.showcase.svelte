<script module lang="ts">
  import { Progress } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const attr = (a: Args, key: string, standard: string) => (a[key] && a[key] !== standard ? `\n  ${key}="${a[key]}"` : "");
  const running = { key: "state", is: "running", why: { en: "Only a running job can be without a share." } };

  export const entry: ShowcaseEntry = {
    id: "progress",
    title: "Progress",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/progress/Progress.svelte",
    importFrom: "@aurora/svelte/progress",
    importName: "Progress",
    line: { en: "How far a running job is, in words and as a bar" },
    keywords: ["progress", "progress bar", "loading bar", "upload", "job", "running", "percent"],
    tileShape: "tall",
    stage: { mode: "inline", width: "narrow" },
    controls: {
      value: { type: "number", default: 40, min: 0, max: 100 },
      unknown: { type: "boolean", default: false, label: { en: "the share is not known yet" }, only: running },
      state: { type: "select", options: ["running", "failed", "done"], default: "running" },
      readout: { type: "select", options: ["percent", "of"], default: "percent" },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      retry: {
        type: "boolean",
        default: true,
        label: { en: "a way to try again" },
        only: { key: "state", is: "failed", why: { en: "Only a failed job is tried again." } },
      },
    },
    playground,
    tile,
    code: (a) =>
      `<Progress\n  label="Uploading receipt.pdf"\n  value={${a["unknown"] && a["state"] === "running" ? "null" : (a["value"] ?? 40)}}${attr(a, "state", "running")}${attr(a, "readout", "percent")}${attr(a, "size", "md")}${a["state"] === "failed" && a["retry"] ? "\n  onRetry={upload}" : ""}\n/>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Everything is sent and the job still works: the words say finishing until it is done." },
        badWhy: { en: "Done is said too early. Whoever leaves now loses the upload." },
      },
    ],
    a11y: {
      role: "progressbar, named by its label; its value is what the words say",
      focus: { en: "Not focusable, except by script after a retry. The retry is a Button." },
    },
    tokens: ["--au-progress-fill", "--au-progress-track", "--au-progress-width", "--au-ink-2", "--au-chart-track", "--au-dur-loop"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-(--card-pad)">
    <Progress
      label="Uploading receipt.pdf"
      value={a.unknown && a.state === "running" ? null : Number(a.value ?? 40)}
      state={a.state as never}
      readout={a.readout as never}
      size={a.size as never}
      delay="none"
      onRetry={a.retry ? () => {} : undefined}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-64 flex-col gap-6 {CARD_SURFACE} p-(--card-pad)">
    <Progress label="Uploading receipt.pdf" value={40} delay="none" />
    <Progress label="Reading statement" value={null} delay="none" />
    <Progress label="Export for March" value={100} state="done" />
  </div>
{/snippet}
{#snippet ruleDo()}<Progress label="Uploading receipt.pdf" value={100} delay="none" />{/snippet}
{#snippet ruleDont()}<Progress label="Uploading receipt.pdf" value={100} state="done" />{/snippet}
