<script>
  import { getContext } from "svelte";
  import Button from "./Button.svelte";
  import ChordDiagram from "./ChordDiagram.svelte";
  import { prettyName } from "../theory.js";

  /**
   * A FeatureCard holding one chord shape: the diagram in the media well,
   * eyebrow, title, a description line and Play / Positions actions.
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
    if (shape?.midi) player.play(shape.midi, 15);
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
  {#if href}
    <a class="cs-card__media chord-media" {href} aria-label="{pretty}, all positions">{@render media()}</a>
  {:else}
    <div class="cs-card__media chord-media">{@render media()}</div>
  {/if}
  {#if eyebrow}<p class="cs-card__eyebrow">{eyebrow}</p>{/if}
  <h3 class="cs-card__title">{heading}</h3>
  {#if children}<p class="cs-card__desc">{@render children()}</p>{/if}
  <div class="actions">
    <Button variant="secondary" aria-label="Play {pretty}" disabled={!shape?.midi} onclick={play}>Play</Button>
    {#if href}
      <Button variant="link" {href}>Positions</Button>
    {/if}
  </div>
</article>

<style>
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
