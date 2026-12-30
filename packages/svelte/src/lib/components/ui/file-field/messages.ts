/**
 * The fileField family: what a FileField says and what its buttons are called.
 * Every name, size and list of types arrives ready to print, in the locale.
 * English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

/** The kinds of file an `accept` can name as a whole (`image/*`). */
export type FileKind = "image" | "video" | "audio" | "text";

export interface FileFieldMessages {
  /** The act of an empty field. */
  choose: string;
  /** The act that opens the camera. */
  photo: string;
  /** Under the act, where a file can be dropped. */
  orDrop: string;
  /** The prompt over the button of an empty `stack`, and of a wide empty row, beside its button. */
  dropHere: string;
  /** A field without a file: read-only, or a wide row under a finger. */
  none: string;
  /** What the field takes: its types, its limit, or both. */
  allowed: (o: { types?: string; limit?: string }) => string;
  /** A whole kind of file, in the list of types. */
  kind: (o: { kind: FileKind }) => string;
  /** While `prepare` runs, with the share done when it is known. */
  preparing: (o: { percent?: string }) => string;
  /** Why a form waits: `prepare` still runs. */
  wait: string;
  /** Spoken once the field holds a new file. */
  chosen: (o: { name: string }) => string;
  /** The button that chooses another file. */
  replace: (o: { name: string }) => string;
  /** The same button's visible word, where the field has room for it; part of `replace`. */
  replaceShort: string;
  /** The button that takes the file out. */
  remove: (o: { name: string }) => string;
  /** The button that stops `prepare`. */
  cancel: (o: { name: string }) => string;
  /** The link to a stored file. */
  open: (o: { name: string }) => string;
  /** A file over `maxBytes`. */
  tooLarge: (o: { name: string; limit: string }) => string;
  /** A file `accept` does not name; `types` is empty where one of them has no short name. */
  wrongType: (o: { name: string; types: string }) => string;
  /** An empty file or a folder. */
  unreadable: (o: { name: string }) => string;
  /** `prepare` failed; `error` is what it threw. */
  failed: (o: { name: string; error: unknown }) => string;
  /** More than one file was dropped. */
  several: (o: { count: number }) => string;
  /** After a refusal: the file the field still holds. */
  kept: (o: { name: string }) => string;
  /** The browser's validation message while a required field is empty. */
  required: string;
  /** Part of the description of a read-only field. */
  readonly: string;
}

export const fileFieldMessagesEn: FileFieldMessages = {
  choose: "Choose a file",
  photo: "Take a photo",
  orDrop: "or drop it here",
  dropHere: "Drop a file here",
  none: "No file yet",
  allowed: ({ types, limit }) =>
    types && limit ? `${types}, up to ${limit}` : (types ?? `Up to ${limit}`),
  kind: ({ kind }) =>
    ({ image: "Image", video: "Video", audio: "Audio", text: "Text" })[kind],
  preparing: ({ percent }) => (percent ? `Preparing… ${percent}` : "Preparing…"),
  wait: "Wait until the file is ready, or cancel it.",
  chosen: ({ name }) => `${name} chosen`,
  replace: ({ name }) => `Replace ${name}`,
  replaceShort: "Replace",
  remove: ({ name }) => `Remove ${name}`,
  cancel: ({ name }) => `Cancel ${name}`,
  open: ({ name }) => `Open ${name} in a new tab`,
  tooLarge: ({ name, limit }) =>
    `${name} is too large. Choose a file up to ${limit}.`,
  wrongType: ({ name, types }) =>
    types
      ? `${name} is of another type. This field takes: ${types}.`
      : `${name} is of a type this field does not take.`,
  unreadable: ({ name }) => `${name} is empty or cannot be read.`,
  failed: ({ name }) => `${name} could not be prepared. Try it again.`,
  several: ({ count }) => `You dropped ${count} files. This field takes one.`,
  kept: ({ name }) => `${name} stays.`,
  required: "Choose a file.",
  readonly: "Read only",
};

/** The fileField family: its name and English defaults. */
export const fileFieldMessages = /* @__PURE__ */ defineFamily(
  "fileField",
  fileFieldMessagesEn,
);
