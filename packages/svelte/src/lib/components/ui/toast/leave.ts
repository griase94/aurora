/**
 * Toasts leave one after another. svelte-sonner files each toast's height
 * under the toast's place in the list, and drops the entry when the toast
 * leaves. Two or more that leave in one update move the entries up while the
 * next toast still writes to its old place: that leaves a hole in the list,
 * and the next read of it throws. So each toast leaves in an update of its
 * own. All of them still go before the next frame is painted.
 */
import { tick, untrack } from "svelte";
import { toast as sonner } from "svelte-sonner";

type Id = string | number;

const going = new Set<Id>();
let sending = false;

async function send(): Promise<void> {
  const [id] = going;
  if (id === undefined) {
    sending = false;
    return;
  }
  going.delete(id);
  try {
    sonner.dismiss(id);
    await tick();
  } finally {
    // Also after an error of the app's in that update: the rest still leave.
    void send();
  }
}

/**
 * Close one toast, or every toast on show without an id. Only one on show can
 * leave: an id that waited here would close a toast raised with it afterwards.
 */
export function leave(id?: Id): void {
  // Called in an effect it must not follow the list of toasts.
  untrack(() => {
    for (const shown of sonner.getActiveToasts()) if (id === undefined || shown.id === id) going.add(shown.id);
  });
  if (sending) return;
  sending = true;
  void send();
}
