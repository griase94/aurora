/**
 * The kbd family: the names of the keys a Kbd shows or speaks. English
 * defaults; packs come through AuroraContext
 * (`useMessages(kbdMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface KbdMessages {
  /** The cap of `mod` and `control` where the platform is not Apple's (shown). */
  mod: string;
  /** The Command key, spoken. */
  command: string;
  /** The Command key as shown where the platform is not Apple's. */
  commandShort: string;
  /** The Option key, spoken. */
  option: string;
  /** The Control key, spoken (also the spoken name of `mod` off Apple). */
  control: string;
  /** The Shift key, spoken. */
  shift: string;
  /** The Alt key, shown and spoken (the Option key elsewhere than Apple). */
  alt: string;
  /** The Enter key, spoken. */
  enter: string;
  /** The Escape key, shown and spoken. */
  escape: string;
  /** The Tab key, spoken. */
  tab: string;
  /** The Backspace key, spoken. */
  backspace: string;
  /** The Delete key, spoken. */
  delete: string;
  /** The Space key, shown and spoken. */
  space: string;
  /** The up arrow key, spoken. */
  arrowUp: string;
  /** The down arrow key, spoken. */
  arrowDown: string;
  /** The left arrow key, spoken. */
  arrowLeft: string;
  /** The right arrow key, spoken. */
  arrowRight: string;
  /** The Page up key, shown and spoken. */
  pageUp: string;
  /** The Page down key, shown and spoken. */
  pageDown: string;
  /** The Home key, shown and spoken. */
  home: string;
  /** The End key, shown and spoken. */
  end: string;
}

export const kbdMessagesEn: KbdMessages = {
  mod: "Ctrl",
  command: "Command",
  commandShort: "Cmd",
  option: "Option",
  control: "Control",
  shift: "Shift",
  alt: "Alt",
  enter: "Enter",
  escape: "Escape",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  space: "Space",
  arrowUp: "Up arrow",
  arrowDown: "Down arrow",
  arrowLeft: "Left arrow",
  arrowRight: "Right arrow",
  pageUp: "Page up",
  pageDown: "Page down",
  home: "Home",
  end: "End",
};

/** The kbd family: its name and English defaults. */
export const kbdMessages = /* @__PURE__ */ defineFamily("kbd", kbdMessagesEn);
