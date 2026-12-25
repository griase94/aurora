import Tabs, { type TabsProps, type TabsVariant } from "./Tabs.svelte";
import TabPanel, { type TabPanelProps } from "./TabPanel.svelte";
import { tabId, tabPanelId, type TabItem } from "./tab-items.js";

export {
  Tabs,
  TabPanel,
  tabId,
  tabPanelId,
  type TabItem,
  type TabPanelProps,
  type TabsProps,
  type TabsVariant,
};
export { type SegmentChip } from "../segmented-control/segment-chip.js";
export { TABS_VARIANT, type TabsStripVariant } from "./variant.js";
