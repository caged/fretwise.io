<script>
  import "../index.css";
  import { page } from "$app/state";
  import AppContext from "../lib/AppContext.svelte";
  import SiteHeader from "../lib/ui/SiteHeader.svelte";

  let { children } = $props();

  // Full-screen pages (the progression jam) bring their own top bar.
  const fullscreen = $derived(Boolean(page.data?.fullscreen));
</script>

<AppContext>
  {#if fullscreen}
    {@render children()}
  {:else}
    <SiteHeader />
    <main class="fw-container">
      {@render children()}
    </main>
  {/if}
</AppContext>

<style>
  main {
    padding-bottom: var(--space-24);
  }
</style>
