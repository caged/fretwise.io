<script>
  /**
   * The chords of the progression pass that's playing, side by side as small square
   * blocks. The chord that's sounding is outlined and fills beat by beat;
   * clicking a block plays from its first bar.
   */
  import ChordDiagram from "../../ui/ChordDiagram.svelte";
  import { prettyName } from "../../theory.js";

  let { bars = [], current = null, beat = -1, onseek } = $props();

  // One block per chord: a chord held for two bars gets one block.
  const chords = $derived.by(() => {
    const seen = new Map();
    for (const bar of bars) if (!seen.has(bar.chord)) seen.set(bar.chord, bar);
    return [...seen.values()];
  });
</script>

<div class="chords" role="group" aria-label="Chords">
  {#each chords as bar (bar.chord)}
    {@const isNow = current?.chord === bar.chord}
    <button
      type="button"
      class="chord"
      class:is-now={isNow}
      aria-current={isNow ? "true" : undefined}
      aria-label="Play from {prettyName(bar.chord)}"
      onclick={() => onseek(bar.index)}>
      <span class="name">{prettyName(bar.chord)}</span>
      <span class="diagram">
        <ChordDiagram shape={bar.voicing.shape} label="{prettyName(bar.chord)}, {bar.voicing.label}" />
      </span>
      <span class="beats" aria-hidden="true">
        {#each Array(4) as _, i (i)}
          <span class:is-on={isNow && i <= beat}></span>
        {/each}
      </span>
    </button>
  {/each}
</div>

<style>
  .chords {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .chord {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-1);
    width: 104px;
    height: 104px;
    box-sizing: border-box;
    padding: 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--ink-body);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .chord:hover {
    border-color: var(--line-control);
  }

  .chord.is-now {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
    color: var(--ink);
  }

  .chord:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .name {
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 18px;
    font-weight: 600;
  }

  .diagram {
    display: block;
    flex: 1 1 0;
    min-height: 0;
  }

  /* The diagram fits the space left between the name and the beats. */
  .diagram :global(svg) {
    width: auto;
    height: 100%;
    margin: 0 auto;
  }

  .beats {
    display: flex;
    gap: var(--space-1);
  }

  .beats span {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: var(--line);
  }

  .beats span.is-on {
    background: var(--accent);
  }

</style>
