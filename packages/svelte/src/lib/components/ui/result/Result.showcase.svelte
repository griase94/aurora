<script module lang="ts">
  import Unlink from "@lucide/svelte/icons/unlink";
  import { Result } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  /** What each tone says here, and the step after it. */
  const ENDS: Record<string, [title: string, words: string, next: string]> = {
    success: ["Expense submitted", "We’ll check it this week and write to you.", "Back to expenses"],
    open: ["Waiting for approval", "Two people are looking at it. There is nothing for you to do.", "See the request"],
    info: ["Already submitted", "This receipt came in last week.", "See the expense"],
    warn: ["Sent without a receipt", "Add the receipt, then it can be paid.", "Add the receipt"],
    critical: ["Request declined", "The board has decided. The reason is in the email we sent you.", "Back to requests"],
    neutral: ["This link has expired", "We can send you a new one.", "Send a new link"],
    brand: ["Your account is ready", "Start with the first project.", "Create a project"],
  };
  const end = (a: Args) => ENDS[String(a["tone"] ?? "success")] ?? ENDS["success"]!;
  const attr = (a: Args, key: string, standard: string) => (a[key] && a[key] !== standard ? ` ${key}="${a[key]}"` : "");

  export const entry: ShowcaseEntry = {
    id: "result",
    title: "Result",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/result/Result.svelte",
    importFrom: "@aurora/svelte/result",
    importName: "Result",
    line: { en: "The end of a task, and the next step" },
    keywords: ["result", "outcome", "success page", "confirmation page", "thank you", "error page", "expired", "submitted"],
    tileShape: "tall",
    stage: { mode: "inline", width: "narrow", maxZoom: 1 },
    controls: {
      tone: { type: "select", options: Object.keys(ENDS), default: "success" },
      mark: { type: "select", options: ["tint", "edged", "solid", "plain"], default: "tint" },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      align: { type: "select", options: ["center", "start"], default: "center" },
      actions: { type: "boolean", default: true, label: { en: "with the next step" } },
    },
    playground,
    tile,
    code: (a) => {
      const [title, words, next] = end(a);
      return `<Result title="${title}" headingLevel={2}${attr(a, "tone", "success")}${attr(a, "mark", "tint")}${attr(a, "size", "md")}${attr(a, "align", "center")}${a["tone"] === "neutral" ? " icon={Unlink}" : ""}>\n  ${words}${a["actions"] === false ? "" : `\n  {#snippet actions()}<Button${a["tone"] === "open" ? ' variant="secondary"' : ""}>${next}</Button>{/snippet}`}\n</Result>`;
    },
    codeScript: (a) =>
      [
        a["actions"] === false ? "" : `import { Button } from "@aurora/svelte/button";`,
        a["tone"] === "neutral" ? `import Unlink from "@lucide/svelte/icons/unlink";` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    demos: [
      {
        id: "in-a-card",
        title: { en: "In a card, from the start edge" },
        render: inCard,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The title says what happened to which thing, and one button is the next step." },
        badWhy: { en: "Success of what? And two lit buttons do not say which one is next." },
      },
    ],
    a11y: {
      role: "a heading of the level you give, and text; the mark is hidden, the title says how it ended",
      focus: { en: "Only the actions. With `focusTitle` the title takes the focus once, when the result replaces a form." },
    },
    tokens: ["--au-result-mark", "--au-result-width", "--done-moment"],
  };
</script>

{#snippet playground(a: Args)}
  {@const [title, words, next] = end(a)}
  <div class="w-full {CARD_SURFACE} p-(--card-pad)">
    <!-- Another tone is another result: a success plays its moment again. -->
    {#key a.tone}
      <Result {title} headingLevel={3} tone={a.tone as never} mark={a.mark as never} size={a.size as never} align={a.align as never} icon={a.tone === "neutral" ? Unlink : undefined}>
        {words}
        {#snippet actions()}{#if a.actions !== false}<Button variant={a.tone === "open" ? "secondary" : "primary"}>{next}</Button>{/if}{/snippet}
      </Result>
    {/key}
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-64 {CARD_SURFACE} p-(--card-pad)">
    <Result title="Expense submitted" headingLevel={3} moment="none">We’ll check it and write to you.</Result>
  </div>
{/snippet}
{#snippet inCard()}
  <div class="w-full max-w-md {CARD_SURFACE} p-(--card-pad)">
    <Result title="Statement imported" headingLevel={3} size="sm" align="start">
      Every payment is matched to an invoice.
      {#snippet actions()}
        <Button>Go to payments</Button>
        <Button variant="ghost">Import another</Button>
      {/snippet}
    </Result>
  </div>
{/snippet}
{#snippet ruleDo()}
  <Result title="Expense submitted" headingLevel={3} size="sm" moment="none">
    We’ll check it this week.
    {#snippet actions()}
      <Button>Back to expenses</Button>
      <Button variant="ghost">Submit another</Button>
    {/snippet}
  </Result>
{/snippet}
{#snippet ruleDont()}
  <Result title="Success!" headingLevel={3} size="sm" moment="none">
    Your action was completed.
    {#snippet actions()}
      <Button>Back to expenses</Button>
      <Button>Submit another</Button>
    {/snippet}
  </Result>
{/snippet}
