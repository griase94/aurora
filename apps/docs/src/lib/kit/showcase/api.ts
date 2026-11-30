// Props read from each component's own $props() type (docgen at build time),
// keyed by source. Imported only by the component page and the manifest, so
// the first load does not carry every component's API.
import api from "virtual:showcase-api";

export const API = api;
