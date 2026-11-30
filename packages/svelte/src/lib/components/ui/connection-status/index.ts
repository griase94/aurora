import type { ComponentProps } from "svelte";
import ConnectionStatus, {
  connectionPill,
  RECONNECT_MS,
  OFFLINE_SETTLE_MS,
  type ConnectionPillState,
} from "./ConnectionStatus.svelte";

export {
  ConnectionStatus,
  connectionPill,
  RECONNECT_MS,
  OFFLINE_SETTLE_MS,
  type ConnectionPillState,
};
export type ConnectionStatusProps = ComponentProps<typeof ConnectionStatus>;
export { connection } from "./connection.js";
