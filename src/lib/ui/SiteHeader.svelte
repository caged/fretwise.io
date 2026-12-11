<script>
  import { page } from "$app/state";
  import Logo from "./Logo.svelte";

  const links = [
    { label: "Scales", href: "/", match: (path) => path === "/" },
    { label: "Chords", href: "/chords", match: (path) => path.startsWith("/chords") },
    { label: "Circle", href: "/circle", match: (path) => path.startsWith("/circle") },
    { label: "Practice", href: "/practice/progressions", match: (path) => path.startsWith("/practice") },
  ];
</script>

<div class="fw-container site-header">
  <nav class="cs-nav" aria-label="Main">
    <a class="cs-nav__brand" href="/" aria-label="Fretwise home"><Logo height={28} /></a>
    <div class="cs-nav__links">
      {#each links as link (link.href)}
        <a
          href={link.href}
          aria-current={link.match(page.url.pathname) ? "page" : undefined}>{link.label}</a>
      {/each}
    </div>
  </nav>
</div>

<style>
  .site-header {
    padding-top: var(--space-4);
  }

  .site-header :global(.cs-nav__brand) {
    display: block;
    line-height: 0;
  }

  .site-header :global(.cs-nav) {
    padding: 0;
  }

  /* Four links and the logo don't fit on one line on a phone: let the links wrap under the logo. */
  @media (max-width: 520px) {
    .site-header :global(.cs-nav) {
      flex-wrap: wrap;
      height: auto;
      gap: var(--space-3) var(--space-8);
      padding: var(--space-3) 0;
    }

    .site-header :global(.cs-nav__links) {
      flex-basis: 100%;
      gap: var(--space-6);
    }
  }

  .site-header :global(.cs-nav__links a[aria-current="page"]) {
    text-decoration: underline;
    text-decoration-color: var(--accent);
    text-decoration-thickness: 2px;
    text-underline-offset: 8px;
  }
</style>
