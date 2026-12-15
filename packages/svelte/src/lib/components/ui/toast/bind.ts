/**
 * A component with some props fixed. svelte-sonner draws a toast's action
 * (and a title given as a component) with no props of its own, so the
 * facade hands it a component that carries them. A Svelte 5 component is a
 * function of `(anchor, props)` on the client and on the server alike.
 */
import type { Component } from "svelte";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProps = Record<string, any>;

export function withProps<P extends AnyProps>(component: Component<P>, fixed: P): Component<AnyProps> {
  const call = component as unknown as (anchor: unknown, props: AnyProps) => unknown;
  return ((anchor: unknown, props: AnyProps) => call(anchor, { ...props, ...fixed })) as unknown as Component<AnyProps>;
}
