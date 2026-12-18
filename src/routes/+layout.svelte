<script>
  import "../index.css";
  import { page } from "$app/state";
  import { onNavigate } from "$app/navigation";
  import { startPageTransition } from "../lib/pageTransition.js";
  import AppContext from "../lib/AppContext.svelte";
  import SiteHeader from "../lib/ui/SiteHeader.svelte";

  let { children } = $props();

  // Crossfade between pages with the View Transitions API (look is in index.css).
  onNavigate(startPageTransition);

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
