/**
 * `@aurora/svelte/locales/en`: the English packs, the kit's defaults.
 *
 * A component falls back to its family's English without this module; it is
 * here for an app that switches languages at runtime (`messages: [en]` turns
 * a German subtree back to English) and as the reference a translation is
 * checked against: a pack typed `CompletePack` misses no key.
 */
import type { CompletePack } from "../types.js";
import { commonMessagesEn } from "../../components/ui/_shared/common-messages.js";
import { checklistMessagesEn } from "../../components/ui/checklist/messages.js";
import { confirmMessagesEn } from "../../components/ui/inline-confirm/messages.js";
import { copyMessagesEn } from "../../components/ui/copy-field/messages.js";
import { textareaMessagesEn } from "../../components/ui/textarea/messages.js";
import { dateChromeMessagesEn } from "../../components/ui/date-field/date-chrome.js";
import { dateMessagesEn } from "../../components/ui/date-field/smart-date.js";
import { dateRangeFieldMessagesEn } from "../../components/ui/date-range-field/messages.js";
import { deltaMessagesEn } from "../../components/ui/delta/messages.js";
import { emailMessagesEn } from "../../components/ui/email-field/email-messages.js";
import { disclosureMessagesEn } from "../../components/ui/disclosure/messages.js";
import { entityRowMessagesEn } from "../../components/ui/entity-row/messages.js";
import { fieldMessagesEn } from "../../components/ui/field-messages/messages.js";
import { fileFieldMessagesEn } from "../../components/ui/file-field/messages.js";
import { formMessagesEn } from "../../components/ui/form-messages.js";
import { ibanMessagesEn } from "../../components/ui/iban-field/iban-messages.js";
import { kbdMessagesEn } from "../../components/ui/kbd/messages.js";
import { listMessagesEn } from "../../components/ui/list-query/messages.js";
import { meterMessagesEn } from "../../components/ui/meter/messages.js";
import { progressMessagesEn } from "../../components/ui/progress/messages.js";
import { moneyMessagesEn } from "../../components/ui/money-field/money-messages.js";
import { numberMessagesEn } from "../../components/ui/number-field/messages.js";
import { overlayMessagesEn } from "../../components/ui/close-button/messages.js";
import { paginationMessagesEn } from "../../components/ui/pagination/messages.js";
import { periodPickerMessagesEn } from "../../components/ui/period-picker/messages.js";
import { pickerMessagesEn } from "../../components/ui/combobox/messages.js";
import { postcodeMessagesEn } from "../../components/ui/postcode-city/messages.js";
import { selectionBarMessagesEn } from "../../components/ui/selection-bar/messages.js";
import { appShellMessagesEn } from "../../components/ui/app-shell/messages.js";
import { bannerMessagesEn } from "../../components/ui/banner/messages.js";
import { globalSearchMessagesEn } from "../../components/ui/global-search/messages.js";
import { bottomNavMessagesEn } from "../../components/ui/bottom-nav/messages.js";
import { sideNavMessagesEn } from "../../components/ui/side-nav/messages.js";
import { breadcrumbsMessagesEn } from "../../components/ui/breadcrumbs/messages.js";
import { pageHeaderMessagesEn } from "../../components/ui/page-header/messages.js";
import { pageShellMessagesEn } from "../../components/ui/page-shell/messages.js";
import { signCaptionMessagesEn } from "../../components/ui/hero-field/messages.js";
import { smartFieldMessagesEn } from "../../components/ui/smart-field/messages.js";
import { sparklineMessagesEn } from "../../components/ui/sparkline/messages.js";
import { statusMessagesEn } from "../../components/ui/skeleton/messages.js";
import { stepperMessagesEn } from "../../components/ui/stepper/messages.js";
import { tableMessagesEn } from "../../components/ui/table/messages.js";
import { timeFieldMessagesEn } from "../../components/ui/time-field/messages.js";
import { toastMessagesEn } from "../../components/ui/toast/messages.js";
import { radioGroupMessagesEn } from "../../components/ui/radio-group/messages.js";
import { switchMessagesEn } from "../../components/ui/switch/messages.js";
import { toggletipMessagesEn } from "../../components/ui/toggletip/messages.js";

/** Every family in English. */
export const en: CompletePack = {
  appShell: appShellMessagesEn,
  banner: bannerMessagesEn,
  globalSearch: globalSearchMessagesEn,
  bottomNav: bottomNavMessagesEn,
  breadcrumbs: breadcrumbsMessagesEn,
  checklist: checklistMessagesEn,
  common: commonMessagesEn,
  confirm: confirmMessagesEn,
  copy: copyMessagesEn,
  date: dateMessagesEn,
  dateChrome: dateChromeMessagesEn,
  dateRangeField: dateRangeFieldMessagesEn,
  delta: deltaMessagesEn,
  email: emailMessagesEn,
  disclosure: disclosureMessagesEn,
  entityRow: entityRowMessagesEn,
  field: fieldMessagesEn,
  fileField: fileFieldMessagesEn,
  form: formMessagesEn,
  iban: ibanMessagesEn,
  kbd: kbdMessagesEn,
  list: listMessagesEn,
  meter: meterMessagesEn,
  progress: progressMessagesEn,
  money: moneyMessagesEn,
  number: numberMessagesEn,
  overlay: overlayMessagesEn,
  pageHeader: pageHeaderMessagesEn,
  pageShell: pageShellMessagesEn,
  pagination: paginationMessagesEn,
  periodPicker: periodPickerMessagesEn,
  picker: pickerMessagesEn,
  postcode: postcodeMessagesEn,
  radioGroup: radioGroupMessagesEn,
  selectionBar: selectionBarMessagesEn,
  sideNav: sideNavMessagesEn,
  signCaption: signCaptionMessagesEn,
  smartField: smartFieldMessagesEn,
  sparkline: sparklineMessagesEn,
  status: statusMessagesEn,
  stepper: stepperMessagesEn,
  switch: switchMessagesEn,
  table: tableMessagesEn,
  textarea: textareaMessagesEn,
  timeField: timeFieldMessagesEn,
  toast: toastMessagesEn,
  toggletip: toggletipMessagesEn,
};
