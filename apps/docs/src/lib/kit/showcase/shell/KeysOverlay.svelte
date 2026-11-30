<script lang="ts">
  import * as Dialog from "../../../../../../../packages/svelte/src/lib/components/ui/dialog/index.js";
  import { Checkbox } from "../../../../../../../packages/svelte/src/lib/components/ui/checkbox/index.js";
  import { ui, setSingleKeys } from "../route.svelte";
  import { t, type StringKey } from "../i18n/strings";
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  /** [keys, what they do, a single-key shortcut the switch turns off] */
  const rows: [string[], StringKey, boolean][] = [
    [[isMac ? "⌘ K" : "Ctrl K"], "keys.search", false],
    [["/"], "keys.search", true],
    [["N"], "keys.night", true],
    [["I"], "keys.inspect", true],
    [["X"], "keys.xray", true],
    [["A"], "keys.anatomy", true],
    [["Esc"], "keys.close", false],
    [["?"], "keys.help", true],
  ];
</script>

<Dialog.Root bind:open={ui.keysOpen}>
  <Dialog.Content data-chrome class="sm:max-w-sm">
    <Dialog.Title class="text-base font-semibold text-ink-900">{t("keys.title")}</Dialog.Title>
    <dl class="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm">
      {#each rows as [keys, label, single] (keys.join())}
        <dt class="flex gap-1 {single && !ui.singleKeys ? 'opacity-60' : ''}">
          {#each keys as k (k)}<kbd class="sc-mono min-w-7 rounded-md border border-(--sc-chrome-edge) bg-(--sc-chrome-sunk) px-1.5 py-0.5 text-center text-xs text-ink-900">{k}</kbd>{/each}
        </dt>
        <dd class="text-ink-700">{t(label)}{#if single && !ui.singleKeys}{" "}<span class="whitespace-nowrap text-ink-500">·&nbsp;{t("keys.off")}</span>{/if}</dd>
      {/each}
    </dl>
    <div class="border-t border-(--sc-chrome-edge) pt-3" data-keys-switch>
      <Checkbox checked={ui.singleKeys} onCheckedChange={(on) => setSingleKeys(on)}>{t("keys.single")}</Checkbox>
      <p class="mt-1.5 pl-7 text-xs leading-5 text-ink-500">{t("keys.single.note")}</p>
    </div>
    <Dialog.Description class="text-xs text-ink-500">{t("keys.note")}</Dialog.Description>
  </Dialog.Content>
</Dialog.Root>
