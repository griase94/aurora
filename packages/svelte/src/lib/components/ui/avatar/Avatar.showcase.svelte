<script module lang="ts">
  import { Avatar } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import { BROKEN_PICTURE, PORTRAIT } from "./demo-portraits.js";

  const PICTURES: Record<string, string | undefined> = { none: undefined, loads: PORTRAIT, fails: BROKEN_PICTURE };

  export const entry: ShowcaseEntry = {
    id: "avatar",
    title: "Avatar",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/avatar/Avatar.svelte",
    importFrom: "@aurora/svelte/avatar",
    importName: "Avatar",
    line: { en: "The picture or the initials beside a name" },
    keywords: ["person", "user", "initials", "picture", "photo", "profile", "organisation"],
    controls: {
      name: { type: "text", default: "Imani Rookwood" },
      picture: { type: "select", options: ["none", "loads", "fails"], default: "none", label: { en: "no picture, one that loads or one that fails" } },
      size: { type: "select", options: ["sm", "md", "lg"], default: "md" },
      shape: { type: "select", options: ["circle", "rounded"], default: "circle" },
      hue: { type: "select", options: ["name", "neutral"], default: "name" },
    },
    playground,
    tile,
    code: (a) =>
      `<Avatar name="${String(a["name"] ?? "Imani Rookwood").replace(/"/g, "&quot;")}"${a["picture"] && a["picture"] !== "none" ? ' src="/people/imani.jpg"' : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["shape"] && a["shape"] !== "circle" ? ` shape="${a["shape"]}"` : ""}${a["hue"] === "neutral" ? ' hue="neutral"' : ""} />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The name stands beside it: the avatar only helps the eye to find it again." },
        badWhy: { en: "Initials alone: two people can share them, and a screen reader hears nothing." },
      },
    ],
    a11y: {
      role: "none: hidden decoration beside a name; with alt an img named by it",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-avatar-size", "--au-avatar-fill", "--au-avatar-ink", "--au-avatar-radius"],
  };
</script>

{#snippet playground(a: Args)}
  <div class="flex items-center gap-3 {CARD_SURFACE} p-4 text-body font-medium text-ink-900">
    <Avatar
      name={String(a.name ?? "Imani Rookwood")}
      src={PICTURES[String(a.picture ?? "none")]}
      size={a.size as never}
      shape={a.shape as never}
      hue={a.hue === "neutral" ? "neutral" : undefined}
    />
    {a.name ?? "Imani Rookwood"}
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-56 flex-col gap-3 {CARD_SURFACE} p-4 text-body font-medium text-ink-900">
    <span class="flex items-center gap-3"><Avatar name="Imani Rookwood" src={PORTRAIT} />Imani Rookwood</span>
    <span class="flex items-center gap-3"><Avatar name="Noor Tanaka" />Noor Tanaka</span>
    <span class="flex items-center gap-3"><Avatar name="Harbour Bakery" shape="rounded" />Harbour Bakery</span>
  </div>
{/snippet}
{#snippet ruleDo()}<span class="flex items-center gap-3 text-body text-ink-900"><Avatar name="Pavel Novak" />Pavel Novak</span>{/snippet}
{#snippet ruleDont()}<Avatar name="Pavel Novak" />{/snippet}
