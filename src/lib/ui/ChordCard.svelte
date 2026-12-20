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
   *
   * `slides` (two or more of `{ shape, chip, label }`) turns the well into a
   * carousel: swipe it, use the small arrows in its corner, or press ← and →
   * while the mouse is over the card, to step through other shapes for the
   * chord. A chip names the one showing, and the play icon plays that one.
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
    slides = undefined,
    children,
  } = $props();

  const { player } = getContext("app");
  const pretty = $derived(prettyName(chordName));
  const heading = $derived(title ?? pretty);
  const label = $derived(diagramLabel ?? `${pretty} chord diagram`);

  const hasSlides = $derived((slides?.length ?? 0) > 1);
  let index = $state(0);
  const at = $derived(hasSlides ? Math.min(index, slides.length - 1) : 0);
  const current = $derived(hasSlides ? slides[at].shape : shape);

  function step(by) {
    index = Math.max(0, Math.min(slides.length - 1, at + by));
  }

  // A sideways drag of more than SWIPE pixels steps one slide. The click
  // that ends a swipe is swallowed so it doesn't follow the diagram's link.
  const SWIPE = 30;
  let startX = null;
  let swiped = false;

  function pointerDown(event) {
    if (!hasSlides) return;
    startX = event.clientX;
    swiped = false;
    // Keep getting the pointer's events if a mouse drag leaves the well, so
    // the release still counts.
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function pointerUp(event) {
    if (startX == null) return;
    const dx = event.clientX - startX;
    startX = null;
    if (Math.abs(dx) > SWIPE) {
      swiped = true;
      step(dx < 0 ? 1 : -1);
    }
  }

  // While the mouse is over the card, ← and → step its shapes too. Keys
  // typed into a field, or pressed with a modifier, are left alone.
  let hovered = false;

  function stepWithKeys(event) {
    if (!hovered || !hasSlides || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  }

  function swallowSwipeClick(event) {
    if (swiped) {
      event.preventDefault();
      swiped = false;
    }
  }

  // Tap the play icon to strum; hold it to arpeggiate, low string first,
  // with every note left ringing.
  function strum() {
    if (current?.midi) player.play(current.midi, 15, { source: current });
  }

  function arpeggiate() {
    if (current?.midi) player.play(current.midi, 170, { source: current, ring: true });
  }
</script>

{#snippet media()}
  {#if hasSlides}
    <div class="track" style:transform="translateX({-at * 100}%)">
      {#each slides as slide, i (i)}
        <div class="slide" aria-hidden={i !== at}>
          <div class="diagram"><ChordDiagram shape={slide.shape} label={slide.label} /></div>
        </div>
      {/each}
    </div>
  {:else if shape}
    <div class="diagram"><ChordDiagram {shape} {label} {stringNotes} /></div>
  {:else}
    <p class="empty">No shape in this tuning</p>
  {/if}
{/snippet}

<svelte:window onkeydown={stepWithKeys} />

<article
  class="cs-card"
  class:cs-card--gold={tone === "gold"}
  class:cs-card--blue={tone === "blue"}
  onmouseenter={() => (hovered = true)}
  onmouseleave={() => (hovered = false)}>
  <div class="media-wrap">
    <div class="card-head">
      <h3 class="cs-card__title head-title">{heading}</h3>
      {#if current?.midi}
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
      <a
        class="cs-card__media chord-media"
        class:swipeable={hasSlides}
        {href}
        aria-label="{pretty}, all positions"
        draggable="false"
        onpointerdown={pointerDown}
        onpointerup={pointerUp}
        onpointercancel={() => (startX = null)}
        onclick={swallowSwipeClick}>{@render media()}</a>
    {:else}
      <div
        class="cs-card__media chord-media"
        class:swipeable={hasSlides}
        onpointerdown={pointerDown}
        onpointerup={pointerUp}
        onpointercancel={() => (startX = null)}>
        {@render media()}
      </div>
    {/if}
    {#if hasSlides}
      <div class="card-foot">
        <span class="chip" class:triad={at > 0} aria-live="polite">{slides[at].chip}</span>
        <div class="steps">
          <button type="button" class="step" aria-label="Previous shape" disabled={at === 0} onclick={() => step(-1)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
          </button>
          <button
            type="button"
            class="step"
            aria-label="Next shape"
            disabled={at === slides.length - 1}
            onclick={() => step(1)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
          </button>
        </div>
      </div>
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

  /* Carousel: the track slides one well-width per shape. */
  .swipeable {
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-user-drag: none;
  }

  .track {
    display: flex;
    width: 100%;
    height: 100%;
    transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  .slide {
    flex: 0 0 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Chip and arrows along the bottom of the well. Like the header, it lets
     clicks through to the diagram link everywhere but its buttons. */
  .card-foot {
    position: absolute;
    left: var(--space-3);
    right: var(--space-3);
    bottom: var(--space-3);
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    pointer-events: none;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    height: 26px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
  }

  .chip.triad {
    border-color: transparent;
    background: var(--accent-soft);
    color: var(--accent-ink);
  }

  .steps {
    display: flex;
    gap: 6px;
  }

  .step {
    pointer-events: auto;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    touch-action: manipulation;
  }

  .step svg {
    width: 12px;
    height: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .step:hover:not(:disabled) {
    border-color: var(--ink);
  }

  .step:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .step:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .track {
      transition: none;
    }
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
