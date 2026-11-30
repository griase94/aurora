// The Atlas copy a Specimen shows around itself. A frame's Specimen takes none
// of it (its group is named by the entry's own title), so the frame entry does
// not load the Atlas strings (about 31 KB gzip) to draw a specimen.
import type { ShowcaseEntry } from "../contract";
import { t } from "../i18n/strings";

export function specimenLabels(entry: ShowcaseEntry): {
  ariaLabel: string;
  zoomNote: (percent: number, asked: number, cause: "room" | "cap") => string;
} {
  return {
    ariaLabel: t("stage.specimen", { name: entry.title }),
    // Worded by its cause: the stage's room, or the component's own cap
    // (app#864 follow-up: a capped component said "does not fit here").
    zoomNote: (p, w, cause) =>
      w <= p
        ? t("stage.zoom", { p })
        : cause === "cap"
          ? t("stage.zoom.capped", { w, p })
          : t("stage.zoom.held", { w, p }),
  };
}
