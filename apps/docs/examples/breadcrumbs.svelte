<script lang="ts">
  import { Breadcrumbs } from "@aurora/svelte/breadcrumbs";
  import { matchNav, navTrailToBreadcrumbs, type NavItem } from "@aurora/svelte/nav";

  const nav: NavItem[] = [
    { id: "customers", label: "Customers", href: "/customers", children: [{ id: "north", label: "North depot", href: "/customers/north" }] },
  ];
  // The page lies below "North depot", so the trail ends with that link and the page is appended.
  const items = [
    ...navTrailToBreadcrumbs(matchNav(nav, new URL("https://app.example.test/customers/north/sites/7"))),
    { label: "Boiler room" },
  ];
</script>

<Breadcrumbs {items} />
