/**
 * bloom — replays the `bloom` success gesture on the same element.
 *
 * The `bloom` utility (packages/svelte/src/lib/styles/motion.css) is a one-shot CSS
 * animation: adding the class plays it once, and re-adding it in the same
 * frame restarts nothing. This action owns the replay. Pass a counter; every
 * time it goes up, the class comes off, the style is flushed and the class
 * goes back on, so both the swell and the ::before glow start again.
 *
 *   <div class="rounded-xl bg-card" use:bloom={submits}>…</div>
 *
 * REPLAY CONTRACT (shared with `<Flash play={count}>`): a counter. Every
 * increase replays; 0 is quiet (the class is removed). A mount with a count
 * above 0 plays once, like Flash.
 */
export const BLOOM_CLASS = "bloom";

export function bloom(node: HTMLElement, play: number = 0) {
  let last = 0;

  function run(next: number) {
    if (!(next > 0)) {
      node.classList.remove(BLOOM_CLASS);
    } else if (next !== last) {
      node.classList.remove(BLOOM_CLASS);
      // Flush style so the removal is seen; the re-add then starts the
      // animations (host and ::before) from their first frame.
      void node.offsetWidth;
      node.classList.add(BLOOM_CLASS);
    }
    last = next;
  }

  run(play);
  return {
    update(next: number = 0) {
      run(next);
    },
    destroy() {
      node.classList.remove(BLOOM_CLASS);
    },
  };
}
