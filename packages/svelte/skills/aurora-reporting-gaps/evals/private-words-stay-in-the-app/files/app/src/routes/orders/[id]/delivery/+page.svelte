<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import DeliveryPhoto from "../../../../lib/DeliveryPhoto.svelte";
</script>

<form method="POST" enctype="multipart/form-data" class="grid gap-4 p-6">
  <h1 class="text-title">Delivery</h1>
  <DeliveryPhoto name="photo" />
  <Button type="submit">Save</Button>
</form>
