<script>
  /** The practice pages, one card each. */
  const pages = [
    {
      href: "/practice/progressions",
      title: "Chord progressions",
      blurb: "A random key and progression, ready to jam along to. Strum, arpeggios, or both.",
    },
    {
      href: "/practice/legato",
      title: "Legato",
      blurb: "A legato workout over a backing track, climbing 10 BPM at a time.",
    },
    {
      href: "/practice/triads",
      title: "Triad shapes",
      blurb: "The twelve movable triad shapes, drilled in time around the neck.",
    },
    {
      href: "/practice/fret-about-it",
      title: "Fret About It",
      blurb: "Keys, chords and relative minors as quick games: beat the click, flashcards and match pairs.",
    },
  ];
</script>

<svelte:head>
  <title>Practice · Fretwise</title>
</svelte:head>

<section class="hero">
  <h1 class="fw-display">Practice</h1>
</section>

<a class="fw-option card routine" href="/practice/routine">
  <span class="title">Today's routine</span>
  <span class="fw-muted">Legato, triads, then a progression built from them, on a clock. A new key every day, and your tempos logged.</span>
</a>

<h2 class="fw-label section">On demand</h2>

<ul class="pages">
  {#each pages as item (item.href)}
    <li>
      <a class="fw-option card" href={item.href}>
        <span class="title">{item.title}</span>
        <span class="fw-muted">{item.blurb}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  .hero {
    padding-top: var(--space-12);
  }

  .routine {
    margin-top: var(--space-8);
  }

  .section {
    margin: var(--space-12) 0 0;
  }

  .pages {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-4);
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
  }

  .card {
    height: 100%;
    gap: var(--space-2);
    padding: var(--space-6);
    text-decoration: none;
  }

  .title {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
