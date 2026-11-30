// Mark a cancelled Web Animation's `finished` promise as handled, as browsers do.
//
// The Web Animations spec rejects `animation.finished` with an AbortError when
// the animation is cancelled, and sets the promise's [[PromiseIsHandled]] slot,
// so a page that never awaits `finished` sees no unhandled rejection. happy-dom
// 21 rejects without marking it handled. Svelte's transitions cancel their
// animation when an element leaves mid-fade (the smart fields' line crossfade,
// any `out:` transition cut short) and never read `finished`, so every such
// cancel became an unhandled rejection and failed the run although every test
// passed. Attaching a no-op handler before the cancel restores the browser
// behaviour; nothing else about the animation changes.
const proto = (globalThis as { Animation?: { prototype: Animation } }).Animation
  ?.prototype;
if (proto) {
  const cancel = proto.cancel;
  proto.cancel = function (this: Animation) {
    this.finished?.catch(() => {});
    return cancel.call(this);
  };
}
