<script>
  import { getContext } from "svelte";
  import Button from "./Button.svelte";
  import ChordDiagram from "./ChordDiagram.svelte";
  import { prettyName } from "../theory.js";

  /**
   * A FeatureCard holding one chord shape: the diagram in the media well with
   * a play icon in its top-right corner, then eyebrow, title, a description
   * line and a Positions link.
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

  function play() {
    if (shape?.midi) player.play(shape.midi, 15, { source: shape });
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
    {#if href}
      <a class="cs-card__media chord-media" {href} aria-label="{pretty}, all positions">{@render media()}</a>
    {:else}
      <div class="cs-card__media chord-media">{@render media()}</div>
    {/if}
    {#if shape?.midi}
      <button type="button" class="play" aria-label="Play {label}" title="Play" onclick={play}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4.4v7.2L12 8z" /></svg>
      </button>
    {/if}
  </div>
  {#if eyebrow}<p class="cs-card__eyebrow">{eyebrow}</p>{/if}
  <h3 class="cs-card__title">{heading}</h3>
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

  .play {
    position: absolute;
    top: var(--space-3);
    right: var(--space-3);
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
    color: var(--surface);
  }

  .play:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .play:active {
    transform: scale(0.94);
  }

  .chord-media {
    aspect-ratio: 1 / 1;
    align-items: center;
    text-decoration: none;
  }

  a.chord-media:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .diagram {
    width: 62%;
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
