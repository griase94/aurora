<script module lang="ts">
  import { Stepper } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const CLOSE = [
    { value: "check", label: "Check receipts" },
    { value: "confirm", label: "Confirm balances" },
    { value: "close", label: "Close the month" },
  ];

  const attr = (a: Args, name: string, initial: string) => (a[name] && a[name] !== initial ? ` ${name}="${a[name]}"` : "");

  export const entry: ShowcaseEntry = {
    id: "stepper",
    title: "Stepper",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/stepper/Stepper.svelte",
    importFrom: "@aurora/svelte/stepper",
    importName: "Stepper",
    tileShape: "wide",
    tileWidth: 480,
    line: { en: "Where a thing stands in a course known from the start" },
    keywords: ["stepper", "steps", "progress", "wizard", "process", "stages", "tracker"],
    stage: { mode: "inline", width: "wide", maxZoom: 1.2 },
    controls: {
      value: { type: "select", options: ["check", "confirm", "close"], default: "check", initial: "confirm", label: { en: "the current step" } },
      state: { type: "select", options: ["none", "blocked", "failed", "stopped", "skipped"], default: "none", label: { en: "what the current step says beside its place" } },
      layout: { type: "select", options: ["rail", "bar"], default: "rail" },
      orientation: { type: "select", options: ["auto", "horizontal", "vertical"], default: "auto", only: { key: "layout", is: "rail", why: { en: "Only a rail can stand upright." } } },
      marks: { type: "select", options: ["number", "dot"], default: "number", only: { key: "layout", is: "rail", why: { en: "A bar has segments, no marks." } } },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      interactive: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Stepper\n  aria-label="Closing March"\n  items={steps}\n  value="${a["value"] ?? "confirm"}"${a["state"] && a["state"] !== "none" ? `\n  getState={(step) => (step.value === "${a["value"] ?? "confirm"}" ? "${a["state"]}" : undefined)}` : ""}${["layout", "orientation", "marks", "size"].map((name) => attr(a, name, { layout: "rail", orientation: "auto", marks: "number", size: "md" }[name] ?? "")).join("")}${a["interactive"] ? " interactive" : ""}\n/>`,
    codeScript: () =>
      `const steps = [\n  { value: "check", label: "Check receipts" },\n  { value: "confirm", label: "Confirm balances" },\n  { value: "close", label: "Close the month" },\n];`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The course is known before it begins, and the step that needs someone says what is missing." },
        badWhy: { en: "Things that happened are a history: nobody knows its next line. That is a Timeline." },
      },
    ],
    a11y: {
      role: "list of listitems; aria-current on the current step, and every state is a word",
      focus: { en: "Not focusable; with `interactive`, every step that can be opened is a button or a link." },
    },
    tokens: ["--au-stepper-step-max", "--au-current-indicator", "--au-current-fill", "--au-current-ink", "--au-success-tint", "--au-success-text"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-6">
    <Stepper
      aria-label="Closing March"
      items={CLOSE}
      value={String(a.value ?? "confirm")}
      getState={(s) => (a.state && a.state !== "none" && s.value === (a.value ?? "confirm") ? (a.state as never) : undefined)}
      layout={a.layout as never}
      orientation={a.orientation as never}
      marks={a.marks as never}
      size={a.size as never}
      interactive={Boolean(a.interactive)}
    />
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-full {CARD_SURFACE} p-5"><Stepper aria-label="Closing March" items={CLOSE} value="confirm" /></div>
{/snippet}
{#snippet ruleDo()}
  <div class="w-60">
    <Stepper
      aria-label="A claim"
      orientation="vertical"
      items={[
        { value: "send", label: "Send" },
        { value: "review", label: "Review" },
        { value: "pay", label: "Pay out" },
      ]}
      value="review"
      getState={(s) => (s.value === "review" ? "blocked" : undefined)}
      getStateLabel={(s) => (s.value === "review" ? "1 receipt missing" : undefined)}
    />
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-60">
    <Stepper
      aria-label="A log"
      orientation="vertical"
      items={[
        { value: "a", label: "Opened by Noor" },
        { value: "b", label: "Comment added" },
        { value: "c", label: "Opened again" },
      ]}
      complete
    />
  </div>
{/snippet}
