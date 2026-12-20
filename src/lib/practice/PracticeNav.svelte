<script>
  /** Switches between the practice pages: a row of links on the right of every practice page's top bar. */
  import { page } from "$app/state";

  const pages = [
    { href: "/practice/progressions", label: "Progressions" },
    { href: "/practice/triads", label: "Triads" },
    { href: "/practice/legato", label: "Legato" },
    { href: "/practice/fret-about-it", label: "Fret About It" },
  ];
</script>

<nav class="cs-seg practice-nav" aria-label="Practice">
  {#each pages as item (item.href)}
    <a href={item.href} aria-current={page.url.pathname.startsWith(item.href) ? "page" : undefined}>{item.label}</a>
  {/each}
</nav>

<style>
  .practice-nav a {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
  }

  .practice-nav a:hover {
    color: var(--ink);
  }

  .practice-nav a[aria-current="page"] {
    background: var(--surface-inverse);
    color: var(--on-inverse);
  }

  @media (max-width: 720px) {
    .practice-nav {
      flex-wrap: nowrap;
      width: max-content;
    }

    .practice-nav a {
      padding: 0 var(--space-3);
      font-size: 14px;
      white-space: nowrap;
    }
  }

  .practice-nav a:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
