/**
 * connection — the browser's online flag as a rune-backed reading.
 *
 * `connection.online` is reactive wherever it is read inside an effect or a
 * template: the first reader subscribes to the window's `online` / `offline`
 * events, the last one to go away unsubscribes (svelte/reactivity
 * `createSubscriber`, the same mechanism as `MediaQuery`). No store to start,
 * no listener leaks, and on the server it reads `true`, so nothing renders an
 * offline state during SSR.
 *
 * `navigator.onLine === false` is reliable ("definitely offline");
 * `true` only means "a network interface is up". That is the contract of the
 * platform, and the reason ConnectionStatus words its offline state as a fact
 * and its online state as a brief all-clear, never as a promise.
 */
import { createSubscriber } from "svelte/reactivity";
import { on } from "svelte/events";

class Connection {
  #subscribe = createSubscriber((update) => {
    if (typeof window === "undefined") return;
    const offOnline = on(window, "online", update);
    const offOffline = on(window, "offline", update);
    return () => {
      offOnline();
      offOffline();
    };
  });

  /** `false` when the browser knows it is offline. Reactive. */
  get online(): boolean {
    this.#subscribe();
    return typeof navigator === "undefined" ? true : navigator.onLine;
  }
}

export const connection = new Connection();
