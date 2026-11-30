/**
 * How a doc block reads its page.
 *
 * A component page is an MDX file attached to its CSF file (`<Meta of={Stories} />`).
 * Storybook's documented `useOf("meta")` resolves that CSF file for any block
 * under it, so a data chapter takes no props: `parameters.kit` on the meta is
 * the one source (`apps/docs/src/lib/kit/kit-parameters.ts`).
 */
import { useOf } from "@storybook/addon-docs/blocks";
import {
  kitFolderOf,
  kitOf,
  type KitParameters,
} from "../../src/lib/kit/kit-parameters";

/** What every data block needs to know about the page it sits on. */
export interface KitPage {
  /** The page's `parameters.kit`. */
  kit: KitParameters;
  /** The page's full title, e.g. "Components/Actions/Button". */
  title: string;
  /** The title's last segment, e.g. "Button". `kit.name` wins. */
  name: string;
  /**
   * The key kit-gen files this page's status and commits under: a folder, or
   * the file itself for a single-file component (`kitFolderOf`). Undefined for
   * a page kit-gen does not track, such as the Patterns pages.
   */
  folder: string | undefined;
  /** The part of a story id before `--`, e.g. "components-actions-button". */
  idPrefix: string | undefined;
  /** The ids of the CSF file's stories, as Storybook built them. */
  storyIds: string[];
}

/** The page this block is on. Throws, loudly, when the page has no `parameters.kit`. */
export function useKitPage(): KitPage {
  const { csfFile, preparedMeta } = useOf("meta", ["meta"]);
  const kit = kitOf(preparedMeta.parameters);
  if (!kit) {
    throw new Error(
      `${csfFile.meta.title}: a data chapter needs parameters.kit on the CSF meta`,
    );
  }
  const title = String(csfFile.meta.title ?? "");
  const stories = Object.values(csfFile.stories) as { id?: string }[];
  const firstStory = stories[0];
  return {
    kit,
    title,
    name: kit.name ?? title.split("/").pop() ?? title,
    folder: kitFolderOf(kit),
    idPrefix: firstStory?.id?.split("--")[0],
    storyIds: stories.flatMap((s) => (s.id ? [s.id] : [])),
  };
}
