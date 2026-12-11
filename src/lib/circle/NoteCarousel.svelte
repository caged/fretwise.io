<script>
  /**
   * The key's seven notes from its home note, over fixed scale degrees.
   * Switching between a major key and its relative minor turns the row like
   * a carousel: five notes slide along and the two at the end run off one
   * side and come back in on the other, so it's clear the notes are the same
   * and only the starting point moved.
   */
  import { untrack } from "svelte";
  import { prettyName } from "$lib/theory.js";
  import { carouselSlot } from "$lib/circle.js";

  /**
   * @type {{
   *   majorScale: string[],
   *   scale: string[],
   *   mode: "major"|"minor",
   *   home: string,
   *   relativeHome: string,
   *   degrees: string[],
   * }}
   */
  let { majorScale, scale, mode, home, relativeHome, degrees } = $props();

  const DURATION = 650;
  const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

  /** @type {HTMLElement[]} */
  const chips = [];
  let row = $state();
  // the mode we last animated from; the effect below tracks `mode` itself
  let lastMode = untrack(() => mode);

  // The two notes that wrap (the 6th and 7th of the major scale) never slide
  // with `left`; they are moved instantly and animated round the end instead.
  $effect(() => {
    const now = mode;
    if (now === lastMode) return;
    lastMode = now;
    if (!row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const step = chips[1].offsetLeft - chips[0].offsetLeft || chips[0].offsetWidth;
    // to minor the row moves right two places; back to major it moves left
    const dir = now === "minor" ? 1 : -1;
    for (const el of chips.slice(5)) {
      el.animate(
        [
          { transform: `translateX(${-dir * 5 * step}px)`, opacity: 1 },
          { transform: `translateX(${-dir * 5 * step + dir * 2 * step}px)`, opacity: 0, offset: 0.45 },
          { transform: `translateX(${-dir * 2 * step}px)`, opacity: 0, offset: 0.55 },
          { transform: "translateX(0)", opacity: 1 },
        ],
        { duration: DURATION, easing: EASE },
      );
    }
  });
</script>

<div class="carousel" bind:this={row} role="img" aria-label="Notes from {prettyName(home)}: {scale.map(prettyName).join(', ')}">
  <div class="track" aria-hidden="true">
    {#each majorScale as note, degree (degree)}
      <span
        bind:this={chips[degree]}
        class="chip"
        class:wraps={degree >= 5}
        class:is-home={note === home}
        class:is-relative={note === relativeHome}
        style="--slot: {carouselSlot(degree, mode)}">{prettyName(note)}</span>
    {/each}
  </div>
  <div class="degrees" aria-hidden="true">
    {#each degrees as degree, i (i)}
      <span>{degree}</span>
    {/each}
  </div>
</div>

<style>
  /* Seven slots share whatever width the panel gives, up to 56px each. */
  .carousel {
    --gap: 8px;
    width: 100%;
    max-width: calc(7 * 56px + 6 * 8px);
    overflow: hidden;
    container-type: inline-size;
  }

  .track,
  .degrees {
    --cw: calc((100cqi - 6 * var(--gap)) / 7);
  }

  @container (max-width: 360px) {
    .track,
    .degrees {
      --gap: 5px;
    }
  }

  .track {
    position: relative;
    height: 44px;
  }

  .chip {
    position: absolute;
    top: 0;
    left: calc(var(--slot) * (var(--cw) + var(--gap)));
    width: var(--cw);
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-sm);
    background: var(--surface-subtle);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: clamp(14px, 4.4cqi, 18px);
    font-weight: 600;
    transition:
      left 650ms cubic-bezier(0.4, 0, 0.2, 1),
      background-color 300ms 250ms,
      color 300ms 250ms;
  }

  .chip.wraps {
    transition:
      background-color 300ms 250ms,
      color 300ms 250ms;
  }

  .chip.is-relative {
    background: var(--accent-soft);
  }

  .chip.is-home {
    background: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .degrees {
    display: grid;
    grid-template-columns: repeat(7, var(--cw));
    gap: var(--gap);
    margin-top: var(--space-1);
    font-family: var(--font-display);
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    color: var(--ink-muted);
    text-align: center;
  }

  @media (prefers-reduced-motion: reduce) {
    .chip {
      transition: none;
    }
  }
</style>
