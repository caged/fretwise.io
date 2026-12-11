<script>
  import { getContext, onMount, tick } from "svelte";
  import { ROOTS, ordinal, prettyName } from "$lib/theory.js";
  import Icon from "$lib/practice/Icon.svelte";
  import PracticeNav from "$lib/practice/PracticeNav.svelte";
  import Segmented from "$lib/ui/Segmented.svelte";
  import LegatoTab from "$lib/practice/legato/LegatoTab.svelte";
  import { createLoop } from "$lib/practice/legato/loop.js";
  import { practiceKeys } from "$lib/practice/keys.js";
  import {
    WORKOUTS,
    LADDER,
    SCALES,
    TECHNIQUES,
    DIVISIONS,
    STRING_NAMES,
    buildWorkout,
    workoutById,
    rootFret,
  } from "$lib/practice/legato/exercises.js";

  const { player } = getContext("app");

  const STORE = "fretwise.legato";
  const MIN_BPM = 30;
  const MAX_BPM = 240;
  const STEP = LADDER.step;
  const TOP = LADDER.top;

  let workoutId = $state(WORKOUTS[0].id);
  let tonic = $state("A");
  let scale = $state("minor");
  let technique = $state("legato");
  /** Step up 10 BPM by itself after every round, to the top tempo. */
  let climb = $state(true);
  let backing = $state(true);
  /** Backing band level, 0–0.6. */
  let mix = $state(0.3);
  let click = $state(false);
  let countIn = $state(true);
  /** Tempo per workout and technique: { "ladder:legato": { bpm } } */
  let tempos = $state({});

  let playing = $state(false);
  let position = $state(null);
  /** The tempo a climb finished at, until the next play. */
  let finishedAt = $state(null);
  let loaded = $state(false);

  const workout = $derived(workoutById(workoutId));
  const built = $derived(buildWorkout({ workout: workoutId, tonic, scale, technique }));
  const slot = $derived(`${workoutId}:${technique}`);
  const bpm = $derived(tempos[slot]?.bpm ?? LADDER.start);
  const techniqueInfo = $derived(TECHNIQUES.find((t) => t.id === technique));
  const keyName = $derived(`${prettyName(tonic)} ${scale}`);
  const fretRange = $derived.by(() => {
    const frets = built.shape.flat().map((n) => n.fret);
    return `frets ${Math.min(...frets)}–${Math.max(...frets)}`;
  });

  // `?? null`: right after switching workouts the playhead can still point
  // past the last bar until the loop restarts.
  const currentBar = $derived(position && !position.countIn ? (built.bars[position.bar] ?? null) : null);
  const beat = $derived(position ? Math.floor(position.beat) : -1);
  const pendingTempo = $derived(playing && position && position.bpm !== bpm);
  const lastRep = $derived(currentBar ? currentBar.rep === currentBar.reps - 1 : false);

  const scaleOptions = SCALES.map((s) => ({ value: s.id, label: s.title }));
  const techniqueOptions = TECHNIQUES.map((t) => ({ value: t.id, label: t.title }));

  // ---- remembering where you got to ----

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      if (WORKOUTS.some((w) => w.id === saved.workoutId)) workoutId = saved.workoutId;
      if (ROOTS.includes(saved.tonic)) tonic = saved.tonic;
      if (SCALES.some((s) => s.id === saved.scale)) scale = saved.scale;
      if (TECHNIQUES.some((t) => t.id === saved.technique)) technique = saved.technique;
      if (typeof saved.climb === "boolean") climb = saved.climb;
      if (typeof saved.backing === "boolean") backing = saved.backing;
      if (typeof saved.click === "boolean") click = saved.click;
      if (Number.isFinite(saved.mix)) mix = Math.max(0, Math.min(0.6, saved.mix));
      if (saved.workouts && typeof saved.workouts === "object") tempos = saved.workouts;
    } catch {
      // nothing saved, or storage is off
    }
    loaded = true;
  });

  $effect(() => {
    // Tempos are saved under `workouts`, so ones from the older exercises don't carry over.
    const data = { workoutId, tonic, scale, technique, climb, backing, click, mix, workouts: tempos };
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // storage is full or off; the page still works
    }
  });

  function setTempo(value) {
    tempos[slot] = { bpm: Math.max(MIN_BPM, Math.min(MAX_BPM, value)) };
  }

  const stepUp = () => setTempo(bpm + STEP);
  const stepDown = () => setTempo(bpm - STEP);
  const restart = () => setTempo(LADDER.start);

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

  /** After every round of both patterns: climb a step, or finish at the top. */
  function nextRound() {
    if (!climb) return true;
    if (bpm >= TOP) {
      finishedAt = bpm;
      return false;
    }
    const next = Math.min(TOP, bpm + STEP);
    setTempo(next);
    loop.setTempo(next);
    return true;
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
      onRound: nextRound,
      onEnd: () => {
        playing = false;
        position = null;
      },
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
  $effect(() => loop?.setBacking(backing));
  $effect(() => loop?.setCountIn(countIn));
  // The band's level; only once something has played, so the page doesn't start audio on its own.
  $effect(() => {
    const level = mix;
    if (playing) player.band().volume(level);
  });
  // A new workout, key or technique starts over from the count-in.
  $effect(() => {
    const bars = built.bars;
    position = null;
    loop?.setBars(bars);
  });

  function toggle() {
    if (loop.playing) {
      loop.stop();
      playing = false;
      position = null;
    } else {
      finishedAt = null;
      loop.play();
      playing = true;
      follow();
    }
  }

  // Keep the pattern that's playing in view.
  let tabEl = $state();
  const lineIndex = $derived(currentBar ? currentBar.pattern : -1);
  let lastLine = -1;
  $effect(() => {
    const index = lineIndex;
    if (index < 0 || index === lastLine || !tabEl) return;
    lastLine = index;
    tick().then(() => {
      const el = tabEl?.querySelector(`[data-line="${index}"]`);
      if (!el) return;
      const box = el.getBoundingClientRect();
      if (box.top >= 0 && box.bottom <= window.innerHeight) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    });
  });

  const lineLabel = (pattern) => {
    const divs = [...new Set(pattern.bars.flatMap((b) => b.beats).filter((d) => d > 1))]
      .sort((a, b) => a - b)
      .map((d) => DIVISIONS[d].long);
    return `Pattern ${pattern.number}, ${pattern.title}: ${divs.join(", ")}`;
  };

  const handleKeys = practiceKeys({ toggle: () => loop && toggle(), faster: stepUp, slower: stepDown });
</script>

<svelte:head>
  <title>Legato practice · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<PracticeNav />

<section class="hero">
  <h1 class="fw-display">Legato</h1>
  <p class="fw-lead">
    Two short patterns over a backing band, three reps each, then 10 BPM faster. Start slow and climb.
    Every workout works in any key.
  </p>
</section>

<section class="pick" aria-labelledby="exercise-title">
  <h2 id="exercise-title">Exercise</h2>
  <div class="exercises">
    {#each WORKOUTS as option (option.id)}
      <button
        type="button"
        class="fw-option"
        aria-pressed={workoutId === option.id}
        onclick={() => (workoutId = option.id)}>
        <span class="option-head">
          <span class="option-title">{option.title}</span>
        </span>
        <span class="fw-tag">{option.tag}</span>
        <span class="fw-muted">{option.blurb}</span>
      </button>
    {/each}
  </div>
</section>

<section class="settings" aria-label="Key and technique">
  <div class="fw-field">
    <label for="legato-key">Key</label>
    <select id="legato-key" class="fw-select" bind:value={tonic}>
      {#each ROOTS as root (root)}
        <option value={root}>{prettyName(root)}</option>
      {/each}
    </select>
  </div>
  <div class="setting">
    <span class="fw-label">Scale</span>
    <Segmented options={scaleOptions} bind:value={scale} label="Scale" />
  </div>
  <div class="setting">
    <span class="fw-label">Technique</span>
    <Segmented options={techniqueOptions} bind:value={technique} label="Technique" />
  </div>
  <p class="fw-muted settings-note">
    {keyName}, three notes per string from the {ordinal(rootFret(tonic))} fret on the low {STRING_NAMES[0]} ({fretRange}).
    {techniqueInfo.blurb}
  </p>
</section>

<div class="transport" role="group" aria-label="Playback">
  <div class="transport-main">
    <button type="button" class="fw-play" aria-label={playing ? "Stop" : "Play"} onclick={toggle}>
      <Icon name={playing ? "stop" : "play"} size={22} />
    </button>
    <div class="where" aria-live="polite">
      <span class="where-bar">
        {#if currentBar}Rep {currentBar.rep + 1} of {currentBar.reps}{:else if position?.countIn}Count-in{:else}{workout.title}{/if}
      </span>
      {#if lastRep}
        <span class="last-rep">Last rep</span>
      {:else if finishedAt && !playing}
        <span class="fw-muted">Done at {finishedAt} BPM</span>
      {/if}
    </div>
    <div class="beats" aria-hidden="true">
      {#each Array(4) as _, i (i)}
        <span class="beat" class:is-on={i === beat} class:is-count={position?.countIn && i === beat}></span>
      {/each}
    </div>
  </div>

  <div class="tempo" role="group" aria-label="Tempo">
    <button type="button" class="cs-btn cs-btn--secondary step" aria-label="Slower by {STEP} BPM" onclick={stepDown} disabled={bpm <= MIN_BPM}>−{STEP}</button>
    <div class="bpm" aria-live="polite">
      <span class="bpm-value">{bpm}</span>
      <span class="fw-muted">BPM{#if pendingTempo} · next bar{/if}</span>
    </div>
    <button type="button" class="cs-btn cs-btn--secondary step" aria-label="Faster by {STEP} BPM" onclick={stepUp} disabled={bpm >= MAX_BPM}>+{STEP}</button>
  </div>

  <div class="toggles">
    <button type="button" class="fw-toggle" aria-pressed={climb} onclick={() => (climb = !climb)}><Icon name="plus" /> Climb to {TOP}</button>
    <button type="button" class="fw-toggle" aria-pressed={backing} onclick={() => (backing = !backing)}><Icon name="loop" /> Backing</button>
    <input
      class="fw-range mix"
      type="range"
      min="0"
      max="0.6"
      step="0.05"
      aria-label="Backing volume"
      disabled={!backing}
      bind:value={mix} />
    <button type="button" class="fw-toggle" aria-pressed={click} onclick={() => (click = !click)}><Icon name="metronome" /> Click</button>
    <button type="button" class="fw-toggle" aria-pressed={countIn} onclick={() => (countIn = !countIn)}><Icon name="timer" /> Count-in</button>
  </div>
</div>

<div class="ladder">
  <span class="fw-muted">Start at <strong>{LADDER.start}</strong></span>
  {#if bpm !== LADDER.start}
    <button type="button" class="cs-btn cs-btn--link" onclick={restart}>Back to {LADDER.start} BPM</button>
  {/if}
  <span class="fw-muted keys">Space plays and stops · + and − change the tempo</span>
</div>

<div class="body">
  <section class="tab" aria-labelledby="tab-title" bind:this={tabEl}>
    <div class="tab-head">
      <h2 id="tab-title">{workout.title} in {keyName}</h2>
      <span class="fw-muted">{techniqueInfo.title}</span>
    </div>
    {#each built.patterns as pattern, i (pattern.number)}
      <div class="line" class:is-now={i === lineIndex} data-line={i}>
        <h3 class="line-title">Pattern {pattern.number} <span class="fw-muted">{pattern.title}</span></h3>
        <LegatoTab
          bars={pattern.bars}
          playhead={i === lineIndex && position ? { bar: currentBar.tabIndex, beat: position.beat } : null}
          label={lineLabel(pattern)} />
      </div>
    {/each}
  </section>

  <aside class="notes" aria-label="How to play it">
    <div class="legend">
      <h3>Reading the tab</h3>
      <dl>
        <dt><em>h</em></dt>
        <dd>Hammer on: fret the higher note without picking.</dd>
        <dt><em>p</em></dt>
        <dd>Pull off: flick the finger off to sound the lower note.</dd>
        {#if technique === "alternate"}
          <dt>
            <svg viewBox="0 0 12 10" width="12" aria-label="Downstroke"><path d="M2 9V2H10V9" /></svg>
            <svg viewBox="0 0 12 10" width="12" aria-label="Upstroke"><path d="M2.5 1L6 9L9.5 1" /></svg>
          </dt>
          <dd>Downstroke and upstroke.</dd>
        {:else if technique === "hybrid"}
          <dt><svg viewBox="0 0 12 10" width="12" aria-label="Pick"><path d="M2 9V2H10V9" /></svg> <em class="m">m</em></dt>
          <dd>Pick, or pluck with your middle finger.</dd>
        {/if}
        <dt><span class="trip">3</span> <span class="trip">6</span></dt>
        <dd>Triplets and sextuplets: three or six notes to a beat. The note value changes from beat to beat.</dd>
      </dl>
    </div>
    <div class="tips">
      <h3>Tips</h3>
      <ul>
        {#each workout.tips as tip (tip)}
          <li>{tip}</li>
        {/each}
      </ul>
    </div>
  </aside>
</div>

<style>
  .hero {
    padding-top: var(--space-12);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 720px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  h3 {
    margin: 0 0 var(--space-3);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }

  .pick {
    margin-top: var(--space-12);
  }

  .exercises {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space-4);
    margin-top: var(--space-4);
  }

  .option-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .option-title {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
  }

  .settings {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-4) var(--space-8);
    margin-top: var(--space-8);
  }

  .setting {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .settings-note {
    flex: 1 1 100%;
    margin: 0;
    max-width: var(--measure);
  }

  .transport {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4) var(--space-8);
    margin-top: var(--space-8);
    padding: var(--space-4) var(--space-6);
    border-radius: var(--radius-lg);
    background: var(--surface-subtle);
  }

  @media (min-width: 768px) {
    .transport {
      position: sticky;
      top: 0;
      z-index: 2;
    }
  }

  .transport-main,
  .tempo,
  .toggles {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
  }

  .where {
    display: flex;
    flex-direction: column;
    min-width: 170px;
  }

  .where-bar {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 24px;
    font-weight: 600;
    color: var(--ink);
  }

  .beats {
    display: flex;
    gap: 10px;
  }

  .beat {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--line-strong);
  }

  .beat.is-on {
    background: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-soft);
  }

  .beat.is-count {
    background: var(--ink);
    box-shadow: 0 0 0 4px var(--line);
  }

  .step {
    min-width: 64px;
  }

  .mix {
    width: 80px;
  }

  .bpm {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 76px;
  }

  .bpm-value {
    font-family: var(--font-display);
    font-size: 32px;
    line-height: 34px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .ladder {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-6);
    margin-top: var(--space-3);
    padding: 0 var(--space-2);
  }

  .ladder strong {
    color: var(--ink);
    font-weight: 600;
  }

  .ladder .cs-btn--link {
    font-size: 14px;
    text-decoration: underline;
  }

  .keys {
    margin-left: auto;
  }

  @media (max-width: 767px) {
    .keys {
      display: none;
    }
  }

  .body {
    margin-top: var(--space-12);
    padding-top: var(--space-8);
    border-top: 1px solid var(--line);
  }

  .tab {
    min-width: 0;
  }

  .tab-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-6);
  }

  .line {
    margin-bottom: var(--space-8);
    scroll-margin-top: 140px;
  }

  .line-title {
    margin: 0 0 var(--space-1);
    font-size: 15px;
  }

  .line-title .fw-muted {
    font-family: var(--font-body);
    font-weight: 400;
  }

  .line.is-now .line-title {
    color: var(--accent-ink);
  }

  .last-rep {
    color: var(--accent-ink);
    font-weight: 600;
  }

  .notes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: var(--space-6) var(--space-12);
    margin-top: var(--space-6);
    padding: var(--space-6);
    border-radius: var(--radius-lg);
    background: var(--surface-subtle);
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-2) var(--space-3);
    margin: 0;
    font-size: 15px;
    line-height: 20px;
    color: var(--ink-body);
  }

  dt {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--ink);
    font-family: var(--font-body);
  }

  dt svg {
    fill: none;
    stroke: var(--ink-body);
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  dt .m {
    color: var(--accent-ink);
    font-weight: 600;
  }

  .trip {
    font-size: 12px;
    font-style: italic;
    color: var(--ink-muted);
  }

  dd {
    margin: 0;
  }

  ul {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    font-size: 15px;
    line-height: 21px;
    color: var(--ink-body);
  }
</style>
