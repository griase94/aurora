<script lang="ts">
  import { AppShell } from "@aurora/svelte/app-shell";
  import ListIcon from "@lucide/svelte/icons/list";
  import { markStyle } from "../lib/mark";
  import "../app.css";

  let { children } = $props();
  const items = [{ id: "orders", label: "Orders", href: "/orders", icon: ListIcon }];
</script>

<AppShell {items} style={markStyle}>{@render children()}</AppShell>
