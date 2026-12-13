<script>
  /**
   * The routine's legato block: one pattern of the legato workout on a loop
   * over the backing band. Mark each pass clean or not; three clean in a
   * row and `onclean` raises the tempo.
   */
  import { getContext, onMount } from "svelte";
  import { prettyName } from "../../theory.js";
  import { practiceKeys, isTyping } from "../keys.js";
  import { createLoop } from "../legato/loop.js";
  import { WORKOUTS, buildWorkout } from "../legato/exercises.js";
  import LegatoTab from "../legato/LegatoTab.svelte";
  import PlayerPanel from "../player/PlayerPanel.svelte";
  import Icon from "../Icon.svelte";
  import BlockTop from "./BlockTop.svelte";
  import { BLOCKS, BPM_RANGE, CLEAN_TO_RAISE, STEP } from "./plan.js";

  let { tonic, scale, pattern = 0, bpm = $bindable(), click = $bindable(), onstart, onclean } = $props();

  const { player } = getContext("app");
  const BACKING = 0.3;
  const { min, max } = BPM_RANGE.legato;

  const workout = WORKOUTS[0];
  const built = $derived(buildWorkout({ workout: workout.id, tonic, scale, technique: "legato" }));
  const tabBars = $derived(built.patterns[pattern]?.bars ?? []);
  // One pass is the pattern once through; the loop plays it over and over.
  const loopBars = $derived(
    built.bars
      .filter((b) => b.pattern === pattern && b.rep === 0)
      .map((b, i) => ({ ...b, index: i, rep: 0, reps: 1, notes: b.notes.map((n) => ({ ...n, bar: i })) })),
  );

  let playing = $state(false);
  let position = $state(null);
  /** Clean passes in a row at this tempo. */
  let clean = $state(0);
  /** Just went up a step: the dots flash. */
  let raised = $state(false);

  const currentBar = $derived(position && !position.countIn ? (loopBars[position.bar] ?? null) : null);
  const beat = $derived(position ? Math.floor(position.beat) : -1);
  const pendingTempo = $derived(playing && position && position.bpm !== bpm);

  let loop = null;
  let frame = 0;

  function follow() {
    cancelAnimationFrame(frame);
    const step = () => {
      if (!loop) return;
      position = loop.position();
      playing = loop.playing;
      if (playing) frame = requestAnimationFrame(step);
      else position = null;
    };
    frame = requestAnimationFrame(step);
  }

  onMount(() => {
    loop = createLoop({
      audio: {
        time: () => player.time(),
        play: (midi, gap, options) => player.play(midi, gap, options),
        click: (options) => player.click(options),
        prepare: (midi) => player.prepare(midi),
        stop: () => player.stop(),
        band: () => player.band(),
        lead: () => player.lead(),
      },
    });
    loop.setCountIn(true);
    loop.setBars(loopBars);
    return () => {
      cancelAnimationFrame(frame);
      loop?.stop();
      loop = null;
    };
  });

  $effect(() => loop?.setTempo(bpm));
  $effect(() => loop?.setClick(click));
  // A new pattern, key or scale is a new exercise: start over, and the clean count with it.
  $effect(() => {
    const bars = loopBars;
    position = null;
    clean = 0;
    loop?.setBars(bars);
  });

  function toggle() {
    if (!loop) return;
    if (loop.playing) {
      loop.pause();
      playing = false;
      position = null;
    } else {
      player.band().volume(BACKING);
      loop.play();
      playing = true;
      follow();
      onstart?.();
    }
  }

  function markClean() {
    clean += 1;
    if (clean >= CLEAN_TO_RAISE) {
      clean = 0;
      onclean?.(bpm);
      raised = true;
      setTimeout(() => (raised = false), 1200);
    }
  }

  const markMissed = () => (clean = 0);

  const nudge = (delta) => {
    bpm = Math.max(min, Math.min(max, bpm + delta));
    clean = 0;
  };

  const keys = practiceKeys({ toggle, faster: () => nudge(STEP), slower: () => nudge(-STEP) });

  function onkeydown(event) {
    keys(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
    if (event.key === "c" || event.key === "C") markClean();
    else if (event.key === "x" || event.key === "X") markMissed();
  }
</script>

<svelte:window {onkeydown} />

<BlockTop title="{workout.title}, pattern {pattern + 1}" sub="in {prettyName(tonic)} {scale}" rule={BLOCKS[0].rule}>
  {#snippet aside()}
    <div class="clean" class:raised role="group" aria-label="Clean passes">
      <span class="dots" aria-label="{clean} of {CLEAN_TO_RAISE} clean in a row">
        {#each Array(CLEAN_TO_RAISE) as _, i (i)}
          <span class="dot" class:on={raised || i < clean}></span>
        {/each}
      </span>
      <button type="button" class="pill good" onclick={markClean} title="Clean pass (C)">
        <Icon name="check" size={16} /> Clean
      </button>
      <button type="button" class="pill" onclick={markMissed} title="Not clean (X)">Missed</button>
    </div>
  {/snippet}
  <PlayerPanel
    bind:bpm={() => bpm, (v) => nudge(v - bpm)}
    bind:click
    {playing}
    {beat}
    countIn={Boolean(position?.countIn)}
    step={STEP}
    {min}
    {max}
    hint={pendingTempo ? "next bar" : ""}
    onplay={toggle} />
</BlockTop>

<section class="tab" aria-label="Tab">
  <LegatoTab
    bars={tabBars}
    playhead={currentBar && position ? { bar: currentBar.tabIndex, beat: position.beat } : null}
    label="{workout.title}, pattern {pattern + 1}" />
</section>

<style>
  .clean {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-top: var(--space-1);
  }

  .dots {
    display: inline-flex;
    gap: var(--space-2);
    margin-right: var(--space-1);
  }

  .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 1.5px solid var(--line-control);
    transition:
      background 200ms ease,
      border-color 200ms ease;
  }

  .dot.on {
    background: var(--accent);
    border-color: var(--accent);
  }

  .raised .dot.on {
    box-shadow: 0 0 0 4px var(--accent-soft);
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }

  .pill:hover {
    border-color: var(--line-control);
  }

  .pill.good {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .pill:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .tab {
    min-width: 0;
    padding-top: var(--space-4);
  }
</style>
