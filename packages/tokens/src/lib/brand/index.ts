/**
 * `@aurora/tokens/brand`: a tenant's brand from two seed colours.
 *
 * `createBrand(input)` returns the stylesheet, its hash, the resolved roles,
 * mail and PDF colours and a report of what the contrast solver moved.
 * `brandStyleTag`, `brandStylesheetPath` and `brandAttributes` deliver it
 * from a server; `applyBrand` previews it on one element.
 *
 * @experimental `BrandInput` may still change: the owner rules on how much a
 * tenant may choose.
 */
export {
  BRAND_FONTS,
  brandRefs,
  createBrand,
  type Brand,
  type BrandDiagnostic,
  type BrandFont,
  type BrandGround,
  type BrandInput,
  type BrandLogo,
  type BrandMailColors,
  type BrandMode,
  type BrandPdfColors,
  type BrandRadius,
  type DiagnosticCode,
  type Rgb01,
} from "./create.js";
export {
  applyBrand,
  brandAttributes,
  brandStyleTag,
  brandStylesheetPath,
  type BrandTarget,
} from "./apply.js";
export {
  CONTRAST_PAIRS,
  MINIMUM,
  PALETTE_GAPS,
  checkContrast,
  isPaletteGap,
  type ContrastPair,
  type PairKind,
  type PairResult,
} from "./contract.js";
