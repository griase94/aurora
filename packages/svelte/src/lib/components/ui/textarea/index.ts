import type { ComponentProps } from "svelte";
import Textarea from "./textarea.svelte";

export { Textarea, Textarea as Root };
export type TextareaProps = ComponentProps<typeof Textarea>;
export type { TextareaMessages } from "./messages.js";
