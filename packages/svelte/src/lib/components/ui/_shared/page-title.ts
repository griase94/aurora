/**
 * The title handoff between a page and the shell around it. A shell that
 * shows the page's title in its compact top bar provides a sink; a
 * PageHeader with `titleHandoff` writes its title into it while its heading
 * is out of view (scrolled under the top bar) and `null` once the heading is
 * back or the header unmounts. Outside a shell that provides one, nothing
 * happens.
 *
 * The shell side is a hook: `providePageTitle((title) => …)` in the shell's
 * script, then render `title` in the bar's brand slot, `aria-hidden`, since
 * the page's heading stays the accessible one.
 */
import { getContext, setContext } from "svelte";

/** Receives the title to show, or `null` to show the shell's own brand again. */
export type PageTitleSink = (title: string | null) => void;

const KEY = Symbol("aurora-page-title");

/** The shell provides where the title goes. */
export function providePageTitle(sink: PageTitleSink): void {
  setContext(KEY, sink);
}

/** The sink of the shell around this component, or undefined outside one. */
export function pageTitleSink(): PageTitleSink | undefined {
  return getContext(KEY) as PageTitleSink | undefined;
}
