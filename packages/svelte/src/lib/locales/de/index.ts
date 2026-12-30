/**
 * `@aurora/svelte/locales/de`: the German message packs.
 *
 *   import { de } from "@aurora/svelte/locales/de";
 *   provideAurora({ locale: "de-DE", messages: de });
 *
 * `de` holds every family; the per-family packs are exported too, for an
 * app that wants German for a few families only, and for the pure functions
 * that take a pack as an argument (`ibanMask`, `gateReadout`, ...).
 */
import type { AuroraContextInput } from "../../components/ui/_shared/aurora-context.js";
import type { CompletePack } from "../types.js";
import {
  checklistMessagesDe,
  confirmMessagesDe,
  copyMessagesDe,
  entityRowMessagesDe,
  formMessagesDe,
  overlayMessagesDe,
  paginationMessagesDe,
  pickerMessagesDe,
  signCaptionMessagesDe,
  statusMessagesDe,
  toastMessagesDe,
} from "./chrome.js";
import { commonMessagesDe } from "./common.js";
import { textareaMessagesDe } from "./textarea.js";
import { dateChromeMessagesDe, dateMessagesDe } from "./date.js";
import { dateRangeFieldMessagesDe } from "./date-range.js";
import { deltaMessagesDe } from "./delta.js";
import { emailMessagesDe } from "./email.js";
import { disclosureMessagesDe } from "./disclosure.js";
import { fieldMessagesDe } from "./field-messages.js";
import { fileFieldMessagesDe } from "./file-field.js";
import { ibanMessagesDe } from "./iban.js";
import { kbdMessagesDe } from "./kbd.js";
import { listMessagesDe } from "./list.js";
import { meterMessagesDe } from "./meter.js";
import { progressMessagesDe } from "./progress.js";
import { moneyMessagesDe } from "./money.js";
import { numberMessagesDe } from "./number.js";
import { periodPickerMessagesDe } from "./period-picker.js";
import { postcodeMessagesDe } from "./postcode.js";
import { selectionBarMessagesDe } from "./selection-bar.js";
import { appShellMessagesDe } from "./app-shell.js";
import { bannerMessagesDe } from "./banner.js";
import { globalSearchMessagesDe } from "./global-search.js";
import { bottomNavMessagesDe } from "./bottom-nav.js";
import { sideNavMessagesDe } from "./side-nav.js";
import { breadcrumbsMessagesDe } from "./breadcrumbs.js";
import { pageHeaderMessagesDe } from "./page-header.js";
import { pageShellMessagesDe } from "./page-shell.js";
import { smartFieldMessagesDe } from "./smart-field.js";
import { sparklineMessagesDe } from "./sparkline.js";
import { radioGroupMessagesDe } from "./radio-group.js";
import { stepperMessagesDe } from "./stepper.js";
import { switchMessagesDe } from "./switch.js";
import { tableMessagesDe } from "./table.js";
import { timeFieldMessagesDe } from "./time-field.js";
import { toggletipMessagesDe } from "./toggletip.js";

export * from "./chrome.js";
export {
  charactersLeftOutDe,
  refusalGrammarDe,
  smartFieldMessagesDe,
  smartMessagesDe,
} from "./smart-field.js";
export { sparklineMessagesDe } from "./sparkline.js";
export { commonMessagesDe } from "./common.js";
export { dateChromeDe, dateChromeMessagesDe, dateMessagesDe } from "./date.js";
export { dateEngineMessagesDe } from "./date-engine.js";
export { DATE_PHRASES_DE } from "./date-phrases.js";
export { dateRangeFieldMessagesDe } from "./date-range.js";
export { deltaMessagesDe } from "./delta.js";
export { emailMessagesDe } from "./email.js";
export { disclosureMessagesDe } from "./disclosure.js";
export { fieldMessagesDe } from "./field-messages.js";
export { fileFieldMessagesDe } from "./file-field.js";
export { GATE_WORDS_DE } from "./gate.js";
export { ibanMessagesDe } from "./iban.js";
export { kbdMessagesDe } from "./kbd.js";
export { listMessagesDe } from "./list.js";
export { meterMessagesDe } from "./meter.js";
export { progressMessagesDe } from "./progress.js";
export { moneyMessagesDe } from "./money.js";
export { numberMessagesDe } from "./number.js";
export { periodPickerMessagesDe } from "./period-picker.js";
export { postcodeMessagesDe } from "./postcode.js";
export { selectionBarMessagesDe } from "./selection-bar.js";
export { appShellMessagesDe } from "./app-shell.js";
export { bannerMessagesDe } from "./banner.js";
export { globalSearchMessagesDe } from "./global-search.js";
export { bottomNavMessagesDe } from "./bottom-nav.js";
export { radioGroupMessagesDe } from "./radio-group.js";
export { sideNavMessagesDe } from "./side-nav.js";
export { breadcrumbsMessagesDe } from "./breadcrumbs.js";
export { pageHeaderMessagesDe } from "./page-header.js";
export { pageShellMessagesDe } from "./page-shell.js";
export { stepperMessagesDe } from "./stepper.js";
export { switchMessagesDe } from "./switch.js";
export { tableMessagesDe } from "./table.js";
export { textareaMessagesDe } from "./textarea.js";
export { timeFieldMessagesDe } from "./time-field.js";
export { toggletipMessagesDe } from "./toggletip.js";

/**
 * Names: a family's pack is `<family>MessagesDe`, after its key in `de`
 * (`listMessagesDe` is `de.list`). Data a pack is built from is
 * SCREAMING_CASE (`DATE_PHRASES_DE`, `GATE_WORDS_DE`).
 */

/** Every family in German. */
export const de: CompletePack = {
  appShell: appShellMessagesDe,
  banner: bannerMessagesDe,
  globalSearch: globalSearchMessagesDe,
  bottomNav: bottomNavMessagesDe,
  breadcrumbs: breadcrumbsMessagesDe,
  checklist: checklistMessagesDe,
  common: commonMessagesDe,
  confirm: confirmMessagesDe,
  copy: copyMessagesDe,
  date: dateMessagesDe,
  dateChrome: dateChromeMessagesDe,
  dateRangeField: dateRangeFieldMessagesDe,
  delta: deltaMessagesDe,
  email: emailMessagesDe,
  disclosure: disclosureMessagesDe,
  entityRow: entityRowMessagesDe,
  field: fieldMessagesDe,
  fileField: fileFieldMessagesDe,
  form: formMessagesDe,
  iban: ibanMessagesDe,
  kbd: kbdMessagesDe,
  list: listMessagesDe,
  meter: meterMessagesDe,
  progress: progressMessagesDe,
  money: moneyMessagesDe,
  number: numberMessagesDe,
  overlay: overlayMessagesDe,
  pageHeader: pageHeaderMessagesDe,
  pageShell: pageShellMessagesDe,
  pagination: paginationMessagesDe,
  periodPicker: periodPickerMessagesDe,
  picker: pickerMessagesDe,
  postcode: postcodeMessagesDe,
  radioGroup: radioGroupMessagesDe,
  selectionBar: selectionBarMessagesDe,
  sideNav: sideNavMessagesDe,
  signCaption: signCaptionMessagesDe,
  smartField: smartFieldMessagesDe,
  sparkline: sparklineMessagesDe,
  status: statusMessagesDe,
  stepper: stepperMessagesDe,
  switch: switchMessagesDe,
  table: tableMessagesDe,
  textarea: textareaMessagesDe,
  timeField: timeFieldMessagesDe,
  toast: toastMessagesDe,
  toggletip: toggletipMessagesDe,
};

/**
 * German with euros and Berlin time, for hosts without a root component to
 * provide from (`setAuroraFallback(deFallback)`): the Storybook preview's
 * German toolbar entry, sandboxes, test setups that pin German copy. An app
 * provides the same values at its root with `provideAurora`.
 */
export const deFallback: AuroraContextInput = {
  locale: "de-DE",
  currency: "EUR",
  timeZone: "Europe/Berlin",
  messages: de,
};
