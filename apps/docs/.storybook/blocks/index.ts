/**
 * The doc blocks of a component page: the chapters that are pure data over
 * `parameters.kit` and the generated datasets. An MDX page imports them as
 * `import { KitHeader, … } from "$kit-blocks"` and places them
 * between its prose; they take no props, they read the page they sit on
 * (`useOf("meta")`, see `use-kit.ts`).
 *
 * Specimens (the Stage, Anatomy, Do/Don't, variants, states) render Svelte,
 * which MDX cannot call, so they stay stories.
 */
export { KitHeader } from "./Header";
export { KitCanon } from "./Canon";
export { KitKeymap } from "./Keymap";
export { KitKnownGaps } from "./KnownGaps";
export { KitTokens } from "./Tokens";
export { KitUsage } from "./Usage";
export { KitProvenance } from "./Provenance";
export { KitInternalOnly, KitMaintainer } from "./Maintainer";
export { KitAtlasLink } from "./AtlasLink";
export { KitProps, KitControls } from "./Props";
export { KitExample } from "./Example";
export { KitAgentLinks } from "./AgentLinks";
