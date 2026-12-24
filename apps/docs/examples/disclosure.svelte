<script lang="ts">
  import { Disclosure, DisclosureGroup } from "@aurora/svelte/disclosure";
  import { Money } from "@aurora/svelte/money-display";
</script>

<DisclosureGroup type="single">
  <Disclosure title="Rooms" description="2 receipts" open>
    {#snippet trailing()}<Money valueInCents={90250} currency="EUR" />{/snippet}
    <div class="flex justify-between gap-4">
      <span>Workshop hall</span>
      <Money class="font-normal text-ink-700" valueInCents={84000} currency="EUR" />
    </div>
    <div class="mt-2 flex justify-between gap-4">
      <span>Heating</span>
      <Money class="font-normal text-ink-700" valueInCents={6250} currency="EUR" />
    </div>
  </Disclosure>
  <Disclosure title="Travel" description="1 receipt">
    {#snippet trailing()}<Money valueInCents={9680} currency="EUR" />{/snippet}
    Train tickets for two people.
  </Disclosure>
</DisclosureGroup>
