/**
 * The message registry: every family of strings Aurora's components show or
 * announce, by name, with its typed shape.
 *
 * A family is the strings of one component or one group of components that
 * always appear together (the form-field family, the selection bar, the list
 * query, ...). Each family module declares its interface and its English
 * defaults next to the component that speaks them; the German pack lives in
 * `locales/de`. A component imports only its own family's English defaults,
 * so a bundle carries the families it renders and one language unless the
 * app imports another pack.
 *
 * Packs are plain objects keyed by family. An app passes one or more to
 * `provideAurora({ messages: [de, overrides] })`; later packs win, merged
 * shallowly per family (a pack that names one key of a family keeps the rest
 * of that family from the packs before it).
 */
import type { CommonMessages } from "../components/ui/_shared/common-messages.js";
import type { ChecklistMessages } from "../components/ui/checklist/messages.js";
import type { ConfirmMessages } from "../components/ui/inline-confirm/messages.js";
import type { CopyMessages } from "../components/ui/copy-field/messages.js";
import type { TextareaMessages } from "../components/ui/textarea/messages.js";
import type { DateChromeMessages } from "../components/ui/date-field/date-chrome.js";
import type { DateMessages } from "../components/ui/date-field/smart-date.js";
import type { DateRangeFieldMessages } from "../components/ui/date-range-field/messages.js";
import type { DeltaMessages } from "../components/ui/delta/messages.js";
import type { EmailMessages } from "../components/ui/email-field/email-messages.js";
import type { DisclosureMessages } from "../components/ui/disclosure/messages.js";
import type { EntityRowMessages } from "../components/ui/entity-row/messages.js";
import type { FieldMessages } from "../components/ui/field-messages/messages.js";
import type { FileFieldMessages } from "../components/ui/file-field/messages.js";
import type { FormMessages } from "../components/ui/form-messages.js";
import type { IbanMessages } from "../components/ui/iban-field/iban-messages.js";
import type { KbdMessages } from "../components/ui/kbd/messages.js";
import type { ListMessages } from "../components/ui/list-query/messages.js";
import type { MeterMessages } from "../components/ui/meter/messages.js";
import type { ProgressMessages } from "../components/ui/progress/messages.js";
import type { MoneyMessages } from "../components/ui/money-field/money-messages.js";
import type { NumberMessages } from "../components/ui/number-field/messages.js";
import type { OverlayMessages } from "../components/ui/close-button/messages.js";
import type { PaginationMessages } from "../components/ui/pagination/messages.js";
import type { PeriodPickerMessages } from "../components/ui/period-picker/messages.js";
import type { PickerMessages } from "../components/ui/combobox/messages.js";
import type { PostcodeMessages } from "../components/ui/postcode-city/messages.js";
import type { SelectionBarMessages } from "../components/ui/selection-bar/messages.js";
import type { AppShellMessages } from "../components/ui/app-shell/messages.js";
import type { BannerMessages } from "../components/ui/banner/messages.js";
import type { GlobalSearchMessages } from "../components/ui/global-search/messages.js";
import type { BottomNavMessages } from "../components/ui/bottom-nav/messages.js";
import type { SideNavMessages } from "../components/ui/side-nav/messages.js";
import type { BreadcrumbsMessages } from "../components/ui/breadcrumbs/messages.js";
import type { PageHeaderMessages } from "../components/ui/page-header/messages.js";
import type { PageShellMessages } from "../components/ui/page-shell/messages.js";
import type { SignCaptionMessages } from "../components/ui/hero-field/messages.js";
import type { SmartFieldMessages } from "../components/ui/smart-field/messages.js";
import type { SparklineMessages } from "../components/ui/sparkline/messages.js";
import type { StatusMessages } from "../components/ui/skeleton/messages.js";
import type { StepperMessages } from "../components/ui/stepper/messages.js";
import type { TableMessages } from "../components/ui/table/messages.js";
import type { TimeFieldMessages } from "../components/ui/time-field/messages.js";
import type { ToastMessages } from "../components/ui/toast/messages.js";
import type { RadioGroupMessages } from "../components/ui/radio-group/messages.js";
import type { SwitchMessages } from "../components/ui/switch/messages.js";
import type { ToggletipMessages } from "../components/ui/toggletip/messages.js";

/** Every family, by name, with its shape. */
export interface AuroraMessages {
  appShell: AppShellMessages;
  banner: BannerMessages;
  globalSearch: GlobalSearchMessages;
  bottomNav: BottomNavMessages;
  breadcrumbs: BreadcrumbsMessages;
  checklist: ChecklistMessages;
  common: CommonMessages;
  confirm: ConfirmMessages;
  copy: CopyMessages;
  date: DateMessages;
  dateChrome: DateChromeMessages;
  dateRangeField: DateRangeFieldMessages;
  delta: DeltaMessages;
  email: EmailMessages;
  disclosure: DisclosureMessages;
  entityRow: EntityRowMessages;
  field: FieldMessages;
  fileField: FileFieldMessages;
  form: FormMessages;
  iban: IbanMessages;
  kbd: KbdMessages;
  list: ListMessages;
  meter: MeterMessages;
  progress: ProgressMessages;
  money: MoneyMessages;
  number: NumberMessages;
  overlay: OverlayMessages;
  pageHeader: PageHeaderMessages;
  pageShell: PageShellMessages;
  pagination: PaginationMessages;
  periodPicker: PeriodPickerMessages;
  picker: PickerMessages;
  postcode: PostcodeMessages;
  radioGroup: RadioGroupMessages;
  selectionBar: SelectionBarMessages;
  sideNav: SideNavMessages;
  signCaption: SignCaptionMessages;
  smartField: SmartFieldMessages;
  sparkline: SparklineMessages;
  status: StatusMessages;
  stepper: StepperMessages;
  switch: SwitchMessages;
  table: TableMessages;
  textarea: TextareaMessages;
  timeField: TimeFieldMessages;
  toast: ToastMessages;
  toggletip: ToggletipMessages;
}

export type MessageFamily = keyof AuroraMessages;

/** Some keys of some families: what an app or a tenant overrides. */
export type MessagePack = {
  readonly [F in MessageFamily]?: Partial<AuroraMessages[F]>;
};

/**
 * Every key of every family: a language. A pack typed as `CompletePack`
 * cannot leave a string out (a missing key is a type error).
 */
export type CompletePack = { readonly [F in MessageFamily]: AuroraMessages[F] };

/** A family's name and its English defaults: what a component reads. */
export interface MessageFamilyDef<F extends MessageFamily> {
  readonly family: F;
  readonly en: AuroraMessages[F];
}

/** Name a family's English defaults (in the family's own module). */
export function defineFamily<F extends MessageFamily>(
  family: F,
  en: AuroraMessages[F],
): MessageFamilyDef<F> {
  return { family, en };
}

/**
 * Packs merged in order, shallowly per family: a later pack's keys win, the
 * keys it leaves out stay. `undefined` entries are skipped, so an optional
 * tenant pack can sit in the list as it is, and so is a key whose value is
 * `undefined` (a JSON-loaded or spread pack never erases a word).
 */
export function mergePacks(
  packs: readonly (MessagePack | undefined | null)[],
): MessagePack {
  const out: Record<string, Record<string, unknown>> = {};
  for (const pack of packs) {
    if (!pack) continue;
    for (const [family, keys] of Object.entries(pack)) {
      if (!keys) continue;
      out[family] = assignDefined({ ...out[family] }, keys);
    }
  }
  return out as MessagePack;
}

/** `target` with every key of `source` whose value is not `undefined`. */
export function assignDefined<T extends Record<string, unknown>>(
  target: T,
  source: object | null | undefined,
): T {
  if (!source) return target;
  for (const [k, v] of Object.entries(source)) {
    if (v !== undefined) (target as Record<string, unknown>)[k] = v;
  }
  return target;
}
