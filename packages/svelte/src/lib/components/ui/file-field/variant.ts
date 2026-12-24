/**
 * How a FileField asks for a file. The nearest answer decides: the field's
 * `variant`, the app's `fileFieldVariant` (`provideAurora`, `AuroraRoot`), else
 * `dropzone`.
 *
 *   dropzone  a dashed area with the words in its middle and the buttons under
 *             them; with a file it is a row in the frame of every field
 *   quiet     that frame from the start, no higher than it needs to be
 */
export type FileFieldVariant = "dropzone" | "quiet";
