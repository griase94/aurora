/** German pack of the pageHeader family. Voice: du-form, quiet, no exclamation marks. */
import type { PageHeaderMessages } from "../../components/ui/page-header/messages.js";
import { commonMessagesDe } from "./common.js";

export const pageHeaderMessagesDe: PageHeaderMessages = {
  back: commonMessagesDe.back,
  backTo: ({ label }) => `Zurück zu ${label}`,
};
