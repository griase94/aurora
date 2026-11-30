<script module lang="ts">
  import { defineMeta } from "@storybook/addon-svelte-csf";

  /**
   * The story-only utility that proves the CSS fence.
   *
   * `rotate-[7deg]` appears in exactly one place in this repo: the element
   * below. `tests/unit/kit-app-css-leak.test.ts` asserts it is ABSENT from the
   * app's built CSS bundle — which it can only be if `@source not` in
   * src/app.css is still excluding story files. Delete this story and the
   * guard's first case goes red: it names this file and the class it must
   * carry. Its five siblings, one per fence, are listed there too.
   *
   * It must stay OUT of the sidebar (`!dev`) and out of autodocs: it is a
   * fence post, not a specimen.
   */
  const { Story } = defineMeta({
    title: "Workshop/Sentinel",
    tags: ["!dev"],
  });
</script>

<Story name="Sentinel">
  {#snippet template()}
    <span class="rotate-[7deg] inline-block text-xs">Fence post</span>
  {/snippet}
</Story>
