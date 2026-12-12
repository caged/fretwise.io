<script>
  /**
   * The top bar of a full-screen practice page: the Fretwise mark back to
   * /practice, the page's pickers (the children) and, on the right, links
   * to the other practice pages. Every practice page shares it.
   */
  import PracticeNav from "./PracticeNav.svelte";

  let { children } = $props();
</script>

<header class="bar">
  <a class="home" href="/practice" aria-label="Back to practice" title="Back to practice">
    <svg viewBox="0 0 100 100" width="28" height="28" aria-hidden="true">
      <path
        fill="var(--accent)"
        d="M45 94C42 94 40 92 37 88C26 73 8 52 8 30C8 12 26 4 50 4C74 4 92 12 92 30C92 35 88 37 82 37H50C45 37 42 40 42 44C42 48 45 50 49 50H67C72 50 74 53 73 57C72 60 69 62 65 62H50C45 62 42 65 42 70C42 78 45 85 48 89C50 92 48 94 45 94Z" />
    </svg>
  </a>

  <div class="pickers">
    {@render children?.()}
  </div>

  <div class="switch">
    <PracticeNav />
  </div>
</header>

<style>
  .bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
    min-height: 76px;
    box-sizing: border-box;
    padding: var(--space-3) var(--space-6);
    border-bottom: 1px solid var(--line);
    background: var(--surface);
  }

  .home {
    display: inline-flex;
    align-items: center;
    height: 40px;
    padding-right: var(--space-4);
    margin-right: var(--space-1);
    border-right: 1px solid var(--line);
  }

  .pickers {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  .switch {
    margin-left: auto;
  }

  .home:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .bar {
      padding: var(--space-3) var(--space-4);
    }
  }
</style>
