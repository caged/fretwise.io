<script>
  /**
   * One line of tab: up to four bars, with the chord name over each bar,
   * strum arrows over strummed bars and fret numbers on six light strings.
   * The bar that is playing gets a tint and a playhead.
   *
   * `bars` come from buildSession (session.js). `playhead` is the global bar
   * index and how far into it the music is, in eighth notes
   * (`{ bar, slots }`, slots 0–8), or null.
   */
  import { prettyName } from "../theory.js";
  import { LEFT, FOOT, stringY, bottomOf } from "./tab/staff.js";
  import TabStaff from "./tab/TabStaff.svelte";
  import TabFret from "./tab/TabFret.svelte";
  import TabChord from "./tab/TabChord.svelte";
  import TabNow from "./tab/TabNow.svelte";
  import TabPlayhead from "./tab/TabPlayhead.svelte";

  let {
    bars = [],
    playhead = null,
    label = "Tab",
    onseek = undefined,
    fit = false,
  } = $props();

  const BAR_W = 276;
  const SLOT_X = 22;
  const SLOT_W = 33.7;
  const TOP = 50;
  /** Height of the drawing: the staff plus a little room under it. */
  const HEIGHT = bottomOf(TOP) + FOOT;

  const width = $derived(LEFT + bars.length * BAR_W + 2);
  const right = $derived(LEFT + bars.length * BAR_W);

  const barX = (i) => LEFT + i * BAR_W;
  const slotX = (i, slot) => barX(i) + SLOT_X + slot * SLOT_W;

  const local = $derived(playhead ? bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? slotX(local, 0) + playhead.slots * SLOT_W : null);
</script>

<div class="tab-scroll" class:fit>
<div class="tab-line">
  <svg viewBox="0 0 {width} {HEIGHT}" role="img" aria-label={label} style={fit ? undefined : `max-width: ${(width / 1140) * 100}%`}>
    {#if local >= 0}
      <TabNow x={barX(local)} width={BAR_W} height={HEIGHT} />
    {/if}

    <TabStaff top={TOP} {right} barlines={Array.from({ length: bars.length + 1 }, (_, i) => barX(i))} />

    {#each bars as bar, i (bar.index)}
      <TabChord x={barX(i) + 14} name={prettyName(bar.chord)} now={i === local} />

      {#each bar.events as event, e (e)}
        {@const x = slotX(i, event.slot)}
        {#each event.notes as note (note.string)}
          <TabFret {x} y={stringY(TOP, note.string)} fret={note.fret} now={i === local} />
        {/each}
        {#if event.dir === "down"}
          <path class="arrow" d="M{x} 28V38M{x - 3} 35L{x} 38L{x + 3} 35" />
        {:else if event.dir === "up"}
          <path class="arrow" d="M{x} 38V28M{x - 3} 31L{x} 28L{x + 3} 31" />
        {/if}
      {/each}
    {/each}

    {#if playX !== null}
      <TabPlayhead x={playX} height={HEIGHT} />
    {/if}
  </svg>

  {#if onseek}
    <div class="seek" style="left: {(LEFT / width) * 100}%; width: {((bars.length * BAR_W) / width) * 100}%; {fit ? '' : `max-width: ${((bars.length * BAR_W) / 1140) * 100}%`}">
      {#each bars as bar (bar.index)}
        <button type="button" aria-label="Play from bar {bar.index + 1}, {prettyName(bar.chord)}" onclick={() => onseek(bar.index)}></button>
      {/each}
    </div>
  {/if}
</div>
</div>

<style>
  /* On a phone the line keeps a readable size and scrolls sideways. */
  .tab-scroll {
    overflow-x: auto;
  }

  .tab-line {
    position: relative;
    min-width: 600px;
  }

  /* Sized by its container (which scrolls instead, on a phone). */
  .fit,
  .fit .tab-line {
    overflow: visible;
    min-width: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .arrow {
    stroke: var(--ink-body);
    stroke-width: 1.25;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .seek {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
  }

  .seek button {
    flex: 1;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    border-radius: var(--radius-md);
  }

  .seek button:hover {
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }

  .seek button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
