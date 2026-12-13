<script>
  /**
   * The routine's triads block: the key's seven triads up one string set
   * and back, one chord a bar, with the chord to name big and the neck
   * showing where the next shape lands.
   */
  import { getContext, onMount } from "svelte";
  import { emitNoteOn } from "../../noteEvents.js";
  import { ordinal, prettyName } from "../../theory.js";
  import { createTransport } from "../transport.js";
  import { practiceKeys } from "../keys.js";
  import { STRING_SETS, INVERSIONS } from "../triads/drills.js";
  import ChordDiagram from "../../ui/ChordDiagram.svelte";
  import NeckStrip from "../triads/NeckStrip.svelte";
  import PlayerPanel from "../player/PlayerPanel.svelte";
  import BlockTop from "./BlockTop.svelte";
  import { BLOCKS, BPM_RANGE, STEP, keyClimb, spelledTonic } from "./plan.js";

  let { tonic, scale, set, inversion, bpm = $bindable(), click = $bindable(), onstart } = $props();

  const { player } = getContext("app");
  const { min, max } = BPM_RANGE.triads;

  const bars = $derived(keyClimb({ key: tonic, scale, set, inversion }));
  const setInfo = $derived(STRING_SETS.find((s) => s.id === set) ?? STRING_SETS[0]);
  const inversionTitle = $derived(INVERSIONS.find((i) => i.id === inversion)?.title ?? "");
  const keyName = $derived(`${prettyName(spelledTonic(tonic, scale))} ${scale}`);

  let playing = $state(false);
  let position = $state(null);
  let picked = $state(0);

  const liveBar = $derived(playing && position && !position.countIn ? position.bar : null);
  const barIndex = $derived(Math.min(liveBar ?? picked, Math.max(0, bars.length - 1)));
  const current = $derived(bars[barIndex] ?? null);
  const upcoming = $derived(bars.length > 1 ? bars[(barIndex + 1) % bars.length] : null);
  const beat = $derived(position && playing ? position.beat : -1);
  const fretName = (v) => `${ordinal(v.low)} fret`;

  let transport = null;
  let frame = 0;

  function follow() {
    cancelAnimationFrame(frame);
    const step = () => {
      if (!transport) return;
      position = transport.position();
      playing = transport.playing;
      if (playing) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  onMount(() => {
    transport = createTransport({
      audio: {
        time: () => player.time(),
        play: (midi, gap, options) => player.play(midi, gap, options),
        click: (options) => player.click(options),
        prepare: (midi) => player.prepare(midi),
        stop: () => player.stop(),
      },
      onNote: emitNoteOn,
    });
    transport.setLoop(true);
    transport.setCountIn(true);
    transport.setBars(bars);
    return () => {
      cancelAnimationFrame(frame);
      transport?.stop();
      transport = null;
    };
  });

  $effect(() => transport?.setTempo(bpm));
  $effect(() => transport?.setClick(click));
  $effect(() => {
    const next = bars;
    if (!transport) return;
    transport.setBars(next);
    picked = 0;
    if (transport.playing) transport.seek(0);
  });

  function toggle() {
    if (!transport) return;
    if (transport.playing) {
      if (liveBar !== null) picked = liveBar;
      transport.pause();
      playing = false;
      position = null;
    } else {
      transport.play(picked);
      playing = true;
      follow();
      onstart?.();
    }
  }

  function jump(index) {
    picked = index;
    if (transport?.playing) transport.seek(index);
  }

  const nudge = (delta) => (bpm = Math.max(min, Math.min(max, bpm + delta)));
  const onkeydown = practiceKeys({ toggle, faster: () => nudge(STEP), slower: () => nudge(-STEP) });
</script>

<svelte:window {onkeydown} />

<BlockTop title="Triads in {keyName}" sub="strings {setInfo.short}, {inversionTitle.toLowerCase()}" rule={BLOCKS[1].rule}>
  <PlayerPanel
    bind:bpm
    bind:click
    {playing}
    {beat}
    countIn={Boolean(playing && position?.countIn)}
    step={STEP}
    {min}
    {max}
    onplay={toggle} />
</BlockTop>

{#if current}
  <section class="stage" aria-label="Now playing">
    <div class="now">
      <p class="now-chord" aria-live="polite">{prettyName(current.chord)}</p>
      <p class="fw-muted">{fretName(current.voicing)}</p>
      {#if upcoming}
        <p class="next"><span class="fw-label">Next</span> {prettyName(upcoming.chord)}</p>
      {/if}
    </div>
    <div class="neck">
      <NeckStrip
        voicing={current.voicing}
        next={upcoming?.voicing}
        label="{prettyName(current.chord)} at the {fretName(current.voicing)}" />
    </div>
  </section>

  <ol class="bars" aria-label="The chords in order">
    {#each bars as bar (bar.index)}
      <li>
        <button type="button" class="bar" class:is-current={bar.index === barIndex} onclick={() => jump(bar.index)}>
          <span class="bar-chord">{prettyName(bar.chord)}</span>
          <ChordDiagram shape={bar.voicing.shape} label="{prettyName(bar.chord)}, {fretName(bar.voicing)}" />
        </button>
      </li>
    {/each}
  </ol>
{/if}

<style>
  p {
    margin: 0;
  }

  .stage {
    display: grid;
    grid-template-columns: minmax(180px, 240px) 1fr;
    gap: var(--space-8);
    align-items: center;
    margin-top: var(--space-4);
    padding: var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  @media (max-width: 900px) {
    .stage {
      grid-template-columns: 1fr;
    }
  }

  .now {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .now-chord {
    font-family: var(--font-display);
    font-size: 64px;
    line-height: 68px;
    font-weight: 600;
    letter-spacing: -1.5px;
    color: var(--ink);
  }

  .next {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    margin-top: var(--space-3);
    color: var(--ink);
    font-family: var(--font-display);
    font-weight: 600;
  }

  .neck {
    min-width: 0;
  }

  .bars {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: var(--space-3);
    margin: var(--space-6) 0 0;
    padding: 0;
    list-style: none;
  }

  .bar {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: 100%;
    box-sizing: border-box;
    padding: var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .bar:hover {
    border-color: var(--line-control);
  }

  .bar.is-current {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }

  .bar:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .bar-chord {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
