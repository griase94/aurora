/** One component folder's share of the list family's fit sweep. */
export type FamilyStories = {
  /** The folder under `ui/` the stories belong to. */
  folder: string;
  /** Story ids. */
  stories: string[];
  /** `<variant>:<pointer>:<story id>` of a case that fails today, and why. */
  fixme: Record<string, string>;
};
