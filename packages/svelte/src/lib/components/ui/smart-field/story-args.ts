/**
 * Story-only argTypes every smart field shares (never imported by app code).
 *
 * The native attributes are typed by Svelte's DOM unions: `autocomplete`
 * is `FullAutoFill`, about 440 AutoFill tokens, which Storybook rendered as a
 * radio group 14,000 px tall in the Controls table. Here each gets a compact
 * control and a one-word type summary, and `smartControls` limits the
 * Controls table to the props a page declares.
 */
export const SMART_NATIVE_ARG_TYPES = {
  autocomplete: {
    control: "text",
    description: "The native AutoFill token (`email`, `username`, `iban` …), passed to the input.",
    table: { type: { summary: "FullAutoFill" } },
  },
  inputmode: {
    control: "select",
    options: ["text", "numeric", "decimal", "email", "tel", "search", "url", "none"],
    description: "Which keyboard a touch screen opens.",
    table: { type: { summary: "inputmode" } },
  },
  autocapitalize: {
    control: "select",
    options: ["off", "none", "characters", "words", "sentences", "on"],
    description: "Touch keyboards: capitalisation (smart fields default to `off`).",
    table: { type: { summary: "autocapitalize" } },
  },
  enterkeyhint: {
    control: "select",
    options: ["enter", "done", "go", "next", "previous", "search", "send"],
    description: "The label of the Enter key on a touch keyboard.",
    table: { type: { summary: "enterkeyhint" } },
  },
} as const;

