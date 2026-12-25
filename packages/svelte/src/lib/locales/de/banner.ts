/** German pack of the banner family. Voice: du-form, quiet, no exclamation marks. */
import type { BannerMessages } from "../../components/ui/banner/messages.js";

export const bannerMessagesDe: BannerMessages = {
  bannerNotice: "Hinweis",
  bannerWarning: "Warnung",
  bannerCritical: "Wichtig",
  bannerSays: ({ kind, words }) => `${kind}: ${words}`,
  bannerDismiss: "Hinweis schließen",
};
