<script lang="ts">
  import { BottomNav } from "@aurora/svelte/bottom-nav";
  import { Button } from "@aurora/svelte/button";
  import type { NavItem } from "@aurora/svelte/nav";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import BriefcaseBusiness from "@lucide/svelte/icons/briefcase-business";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import Receipt from "@lucide/svelte/icons/receipt";
  import Settings from "@lucide/svelte/icons/settings";
  import Plus from "@lucide/svelte/icons/plus";

  const items: NavItem[] = [
    { id: "dashboard", label: "Dashboard", href: "/", match: "exact", icon: LayoutDashboard },
    { id: "jobs", label: "Jobs", href: "/jobs", icon: BriefcaseBusiness },
    { id: "schedule", label: "Schedule", href: "/schedule", icon: CalendarDays },
    { id: "invoices", label: "Invoices", href: "/invoices", icon: Receipt, badge: 3, badgeTone: "critical", badgeLabel: "3 overdue" },
    { id: "settings", label: "Settings", href: "/settings", icon: Settings, placement: "footer" },
  ];
  let drawerOpen = $state(false);
</script>

<!-- The bar is a normal block: fix it to the bottom of the screen in your shell if you want it there. -->
<BottomNav
  {items}
  bottomItems={["dashboard", "jobs", "schedule"]}
  moreOpen={drawerOpen}
  onMore={() => (drawerOpen = !drawerOpen)}
>
  {#snippet action()}
    <Button size="icon" aria-label="New job"><Plus /></Button>
  {/snippet}
</BottomNav>
