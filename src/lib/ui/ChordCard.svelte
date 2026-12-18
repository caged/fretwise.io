<script>
  import { getContext } from "svelte";
  import Button from "./Button.svelte";
  import ChordDiagram from "./ChordDiagram.svelte";
  import { prettyName } from "../theory.js";
  import { pressHold } from "../pressHold.js";

  /**
   * A FeatureCard holding one chord shape. The media well has a header row,
   * the card's title on the left and a play icon on the right, over the
   * diagram. Below come the eyebrow, a description line and a Positions link.
   *
   * `href` links the diagram and adds a "Positions" link; leave it out on the
   * chord's own page. `tone="gold"` marks the one card to look at first.
   */
  let {
    chordName,
    shape,
    eyebrow = "",
    title = undefined,
    href = undefined,
    tone = undefined,
    stringNotes = [],
    diagramLabel = undefined,
    children,
  } = $props();

  const { player } = getContext("app");
  const pretty = $derived(prettyName(chordName));
  const heading = $derived(title ?? pretty);
  const label = $derived(diagramLabel ?? `${pretty} chord diagram`);

  // Tap the play icon to strum; hold it to arpeggiate, low string first,
  // with every note left ringing.
  function strum() {
    if (shape?.midi) player.play(shape.midi, 15, { source: shape });
  }

  function arpeggiate() {
    if (shape?.midi) player.play(shape.midi, 170, { source: shape, ring: true });
  }
</script>

{#snippet media()}
  {#if shape}
    <div class="diagram"><ChordDiagram {shape} {label} {stringNotes} /></div>
  {:else}
    <p class="empty">No shape in this tuning</p>
  {/if}
{/snippet}

<article class="cs-card" class:cs-card--gold={tone === "gold"} class:cs-card--blue={tone === "blue"}>
  <div class="media-wrap">
    <div class="card-head">
      <h3 class="cs-card__title head-title">{heading}</h3>
      {#if shape?.midi}
        <button
          type="button"
          class="play"
          aria-label="Play {label}"
          aria-description="Hold to play the notes one at a time"
          title="Tap to strum, hold to arpeggiate"
          use:pressHold={{ onTap: strum, onHold: arpeggiate }}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4.4v7.2L12 8z" /></svg>
        </button>
      {/if}
    </div>
    {#if href}
      <a class="cs-card__media chord-media" {href} aria-label="{pretty}, all positions">{@render media()}</a>
    {:else}
      <div class="cs-card__media chord-media">{@render media()}</div>
    {/if}
  </div>
  {#if eyebrow}<p class="cs-card__eyebrow eyebrow">{eyebrow}</p>{/if}
  {#if children}<p class="cs-card__desc">{@render children()}</p>{/if}
  {#if href}
    <div class="actions">
      <Button variant="link" {href}>Positions</Button>
    </div>
  {/if}
</article>

<style>
  .media-wrap {
    position: relative;
  }

  /* Header row laid over the top of the media well. It lets clicks through
     to the diagram link everywhere but the play button. */
  .card-head {
    position: absolute;
    top: var(--space-3);
    left: var(--space-4);
    right: var(--space-3);
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 40px;
    pointer-events: none;
  }

  .head-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .eyebrow {
    margin-bottom: 0;
  }

  .play {
    flex: none;
    pointer-events: auto;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s,
      border-color 0.15s;
  }

  /* Triangle centroid sits on the circle's centre (optical centring); the
     round-joined stroke softens the corners. */
  .play svg {
    width: 16px;
    height: 16px;
    fill: currentColor;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linejoin: round;
  }

  .play:hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }

  .play:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .play {
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  /* While a press is deciding between tap and hold, a ring fills in so a
     hold has something to show for it. */
  .play:global(.is-pressing) {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
    transition:
      box-shadow 0.35s linear,
      border-color 0.1s;
  }

  .play:active {
    transform: scale(0.94);
  }

  .chord-media {
    aspect-ratio: 1 / 1;
    align-items: center;
    text-decoration: none;
    transition: background-color 0.2s ease;
  }

  /* Hovering anywhere on the card tints the well and lifts the diagram a touch. */
  @media (hover: hover) {
    .cs-card:hover .chord-media {
      background-color: color-mix(in srgb, var(--surface-subtle), var(--ink) 4%);
    }

    .cs-card:hover .diagram {
      transform: scale(1.03);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .diagram {
      transition: none;
    }

    .cs-card:hover .diagram {
      transform: none;
    }
  }

  a.chord-media:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .diagram {
    width: 62%;
    transition: transform 0.2s ease;
  }

  .empty {
    margin: 0;
    padding: var(--space-4);
    text-align: center;
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
  }

  .actions {
    display: flex;
    gap: var(--space-4);
    align-items: center;
    flex-wrap: wrap;
  }
</style>
