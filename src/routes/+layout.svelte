<script>
  import "../index.css";
  import AppContext from "../lib/AppContext.svelte";
  import SiteHeader from "../lib/ui/SiteHeader.svelte";

  let { children } = $props();
</script>

<AppContext>
  <SiteHeader />
  <main class="fw-container">
    {@render children()}
  </main>
</AppContext>

<style>
  main {
    padding-bottom: var(--space-24);
  }
</style>
