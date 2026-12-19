<script>
  import { getContext, onMount } from "svelte";
  import { ROOTS, prettyName } from "$lib/theory.js";
  import TopBar from "$lib/practice/TopBar.svelte";
  import DiceButton from "$lib/practice/DiceButton.svelte";
  import { roll } from "$lib/practice/roll.js";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import PlayerPanel from "$lib/practice/player/PlayerPanel.svelte";
  import LickTab from "$lib/practice/licks/LickTab.svelte";
  import { createLoop } from "$lib/practice/legato/loop.js";
  import { practiceKeys } from "$lib/practice/keys.js";
  import { LICKS, buildLick, countInFor, lickBarEvents, lickById } from "$lib/practice/licks/licks.js";
  import { lines } from "$lib/practice/licks/layout.js";

  const { player } = getContext("app");

  const STORE = "fretwise.licks";
  const MIN_BPM = 20;
  const MAX_BPM = 240;
  const STEP = 10;

  let lickId = $state(LICKS[0].id);
  let tonic = $state(LICKS[0].key);
  /** Backing band level, 0–0.6. */
  let mix = $state(0.3);
  let click = $state(false);
  let countIn = $state(true);
  /** Tempo per lick: { [id]: bpm } */
  let tempos = $state({});

  let playing = $state(false);
  let position = $state(null);
  let loaded = $state(false);

  const lick = $derived(lickById(lickId));
  const built = $derived(buildLick({ lick: lickId, tonic }));
  const tabLines = $derived(lines(built.bars));
  const bpm = $derived(tempos[lickId] ?? lick.bpm);

  const currentBar = $derived(position && !position.countIn ? (built.bars[position.bar] ?? null) : null);
  // The dots count the bar's beats from its downbeat, so a pickup lights the last beat.
  const beat = $derived(position ? Math.floor((currentBar?.offset ?? 0) + position.beat + 1e-6) : -1);
  const pendingTempo = $derived(playing && position && position.bpm !== bpm);
  const lineIndex = $derived(currentBar ? tabLines.findIndex((l) => l.bars.some((b) => b.index === currentBar.index)) : -1);

  // ---- the top bar's pickers ----

  const lickGroups = $derived([
    { options: LICKS.map((l) => ({ id: l.id, title: l.title, sub: `In ${prettyName(l.key)}, ${l.meter}` })), selected: lickId, onselect: pickLick },
  ]);
  const keyGroups = $derived([
    { options: ROOTS.map((root) => ({ id: root, title: prettyName(root) })), selected: tonic, onselect: (id) => (tonic = id) },
  ]);

  /** A lick from the menu opens in the key it was taught in. */
  function pickLick(id) {
    lickId = id;
    tonic = lickById(id).key;
  }

  /** A random lick and key. */
  function reroll() {
    ({ lickId, tonic } = roll({ lickId, tonic }, { lickId: LICKS.map((l) => l.id), tonic: ROOTS }));
  }

  // ---- remembering where you got to ----

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      if (LICKS.some((l) => l.id === saved.lickId)) lickId = saved.lickId;
      if (ROOTS.includes(saved.tonic)) tonic = saved.tonic;
      if (typeof saved.click === "boolean") click = saved.click;
      if (Number.isFinite(saved.mix)) mix = Math.max(0, Math.min(0.6, saved.mix));
      if (saved.tempos && typeof saved.tempos === "object") tempos = saved.tempos;
    } catch {
      // nothing saved, or storage is off
    }
    const params = new URLSearchParams(window.location.search);
    if (LICKS.some((l) => l.id === params.get("lick"))) lickId = params.get("lick");
    if (ROOTS.includes(params.get("key"))) tonic = params.get("key");
    loaded = true;
  });

  $effect(() => {
    const data = { lickId, tonic, click, mix, tempos };
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // storage is full or off; the page still works
    }
  });

  function setTempo(value) {
    tempos[lickId] = Math.max(MIN_BPM, Math.min(MAX_BPM, value));
  }

  const stepUp = () => setTempo(bpm + STEP);
  const stepDown = () => setTempo(bpm - STEP);

  // ---- playback ----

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
      events: lickBarEvents,
      countIn: (bar) => countInFor(built.bars, bar),
    });
    loop.setBars(built.bars);
    return () => {
      cancelAnimationFrame(frame);
      loop?.stop();
      loop = null;
    };
  });

  $effect(() => loop?.setTempo(bpm));
  $effect(() => loop?.setClick(click));
  $effect(() => loop?.setCountIn(countIn));
  // The band's level; only once something has played, so the page doesn't start audio on its own.
  $effect(() => {
    const level = mix;
    if (playing) player.band().volume(level);
  });
  // A new lick or key stops and goes back to the pickup.
  $effect(() => {
    const bars = built.bars;
    loop?.stop();
    playing = false;
    position = null;
    loop?.setBars(bars);
  });

  function toggle() {
    if (loop.playing) {
      loop.pause();
      playing = false;
      position = null;
    } else {
      loop.play();
      playing = true;
      follow();
    }
  }

  const handleKeys = practiceKeys({ toggle: () => loop && toggle(), faster: stepUp, slower: stepDown });
</script>

<svelte:head>
  <title>Licks · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<div class="page">
  <TopBar>
    <DiceButton label="Random lick and key" onroll={reroll} />
    {#if LICKS.length > 1}
      <Picker label="Lick" value={lick.title} groups={lickGroups} />
    {/if}
    <Picker label="Key" value={prettyName(tonic)} groups={keyGroups} columns={3} />
  </TopBar>

  <div class="stage-scroll">
    <div class="stage">
      <div class="top">
        <div class="heading">
          <h1>{lick.title} <span>in {prettyName(tonic)}</span></h1>
          <p class="fw-muted">{lick.blurb} Frets {built.low}–{built.high}.</p>
        </div>
        <PlayerPanel
          bind:bpm={() => bpm, setTempo}
          bind:click
          bind:countInOn={countIn}
          {playing}
          {beat}
          countIn={Boolean(position?.countIn)}
          step={STEP}
          min={MIN_BPM}
          max={MAX_BPM}
          hint={pendingTempo ? "next bar" : ""}
          onplay={toggle}>
          {#snippet extra()}
            <label class="mix-label">
              <span class="fw-muted">Backing</span>
              <input class="fw-range mix" type="range" min="0" max="0.6" step="0.05" aria-label="Backing volume" bind:value={mix} />
            </label>
          {/snippet}
        </PlayerPanel>
      </div>

      <section class="tab" aria-label="Tab">
        {#each tabLines as line, i (line.bars[0].index)}
          <div class="line" class:is-now={i === lineIndex}>
            <LickTab
              {line}
              bars={built.bars}
              final={i === tabLines.length - 1}
              playhead={i === lineIndex && position ? { bar: currentBar.index, beat: position.beat } : null}
              label={`${lick.title} in ${prettyName(tonic)}, line ${i + 1} of ${tabLines.length}`} />
          </div>
        {/each}
      </section>
    </div>
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    /* The jam page's ground: halfway between the subtle gray and white. */
    --tab-ground: color-mix(in srgb, var(--surface-subtle) 50%, var(--surface));
    background: var(--tab-ground);
  }

  .stage-scroll {
    flex: 1 1 auto;
    padding: var(--space-6) var(--space-12) var(--space-12);
  }

  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    max-width: 1480px;
    margin: 0 auto;
  }

  /* The player floats: it stays at the top of the window as the tab scrolls. */
  .top {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4) var(--space-6);
    margin: calc(-1 * var(--space-6)) 0 0;
    padding: var(--space-6) 0 var(--space-4);
    background: var(--tab-ground);
  }

  .heading {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 560px;
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 32px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  h1 span {
    color: var(--ink-muted);
  }

  .heading p {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
  }

  .mix {
    width: 80px;
  }

  .mix-label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 14px;
  }

  .tab {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
  }

  @media (max-width: 720px) {
    .stage-scroll {
      padding: var(--space-4);
    }

    .top {
      position: static;
      margin: 0;
      padding: 0;
    }
  }
</style>
