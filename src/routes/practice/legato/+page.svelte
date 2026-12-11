<script>
  import { getContext, onMount, tick } from "svelte";
  import { ROOTS, ordinal, prettyName } from "$lib/theory.js";
  import Icon from "$lib/practice/Icon.svelte";
  import PracticeNav from "$lib/practice/PracticeNav.svelte";
  import Segmented from "$lib/ui/Segmented.svelte";
  import LegatoTab, { tabLines } from "$lib/practice/legato/LegatoTab.svelte";
  import { createLoop } from "$lib/practice/legato/loop.js";
  import {
    EXERCISES,
    SCALES,
    TECHNIQUES,
    DIVISIONS,
    STRING_NAMES,
    buildExercise,
    exerciseById,
    rootFret,
  } from "$lib/practice/legato/exercises.js";

  const { player } = getContext("app");

  const STORE = "fretwise.legato";
  const MIN_BPM = 30;
  const MAX_BPM = 240;
  const STEP = 10;

  let exerciseId = $state(EXERCISES[0].id);
  let tonic = $state("A");
  let scale = $state("minor");
  let technique = $state("legato");
  let backing = $state(true);
  /** Backing band level, 0–0.6. */
  let mix = $state(0.3);
  let click = $state(false);
  let countIn = $state(true);
  /** Tempo and best smooth tempo per exercise and technique: { "ladder:legato": { bpm, best } } */
  let tempos = $state({});

  let playing = $state(false);
  let position = $state(null);
  let loaded = $state(false);

  const exercise = $derived(exerciseById(exerciseId));
  const built = $derived(buildExercise({ exercise: exerciseId, tonic, scale, technique }));
  const lines = $derived(tabLines(built.bars));
  const slot = $derived(`${exerciseId}:${technique}`);
  const bpm = $derived(tempos[slot]?.bpm ?? exercise.startBpm);
  const best = $derived(tempos[slot]?.best ?? null);
  const techniqueInfo = $derived(TECHNIQUES.find((t) => t.id === technique));
  const keyName = $derived(`${prettyName(tonic)} ${scale}`);
  const fretRange = $derived.by(() => {
    const frets = built.shape.flat().map((n) => n.fret);
    return `frets ${Math.min(...frets)}–${Math.max(...frets)}`;
  });

  // `?? null`: right after switching to a shorter exercise the playhead can
  // still point past its last bar until the loop restarts.
  const currentBar = $derived(position && !position.countIn ? (built.bars[position.bar] ?? null) : null);
  const beat = $derived(position ? Math.floor(position.beat) : -1);
  const pendingTempo = $derived(playing && position && position.bpm !== bpm);
  const status = $derived.by(() => {
    if (!playing) return `${built.bars.length} bars, on repeat`;
    if (!position) return "Starting…";
    if (position.countIn) return `Count-in, beat ${beat + 1}`;
    if (!currentBar) return "Starting…";
    return `${DIVISIONS[currentBar.div].title} · ${prettyName(currentBar.chord)}`;
  });

  const scaleOptions = SCALES.map((s) => ({ value: s.id, label: s.title }));
  const techniqueOptions = TECHNIQUES.map((t) => ({ value: t.id, label: t.title }));

  // ---- remembering where you got to ----

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      if (EXERCISES.some((e) => e.id === saved.exerciseId)) exerciseId = saved.exerciseId;
      if (ROOTS.includes(saved.tonic)) tonic = saved.tonic;
      if (SCALES.some((s) => s.id === saved.scale)) scale = saved.scale;
      if (TECHNIQUES.some((t) => t.id === saved.technique)) technique = saved.technique;
      if (typeof saved.backing === "boolean") backing = saved.backing;
      if (typeof saved.click === "boolean") click = saved.click;
      if (Number.isFinite(saved.mix)) mix = Math.max(0, Math.min(0.6, saved.mix));
      if (saved.tempos && typeof saved.tempos === "object") tempos = saved.tempos;
    } catch {
      // nothing saved, or storage is off
    }
    loaded = true;
  });

  $effect(() => {
    const data = { exerciseId, tonic, scale, technique, backing, click, mix, tempos };
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // storage is full or off; the page still works
    }
  });

  function setTempo(value, { smooth = false } = {}) {
    const next = Math.max(MIN_BPM, Math.min(MAX_BPM, value));
    const record = tempos[slot] ?? { bpm, best: null };
    tempos[slot] = {
      bpm: next,
      best: smooth ? Math.max(record.best ?? 0, bpm) : record.best,
    };
  }

  /** "That was smooth": log this tempo as a best and go up 10. */
  const stepUp = () => setTempo(bpm + STEP, { smooth: true });
  const stepDown = () => setTempo(bpm - STEP);
  const restart = () => setTempo(exercise.startBpm);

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
  // A new exercise, key or technique starts over from the count-in.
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
      loop.play();
      playing = true;
      follow();
    }
  }

  // Keep the line that's playing in view.
  let tabEl = $state();
  const lineIndex = $derived(currentBar ? lines.findIndex((l) => l.includes(currentBar)) : -1);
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

  const lineLabel = (line) => {
    const first = line[0].index + 1;
    const last = line.at(-1).index + 1;
    const divs = [...new Set(line.map((b) => DIVISIONS[b.div].long))].join(", then ");
    return `${first === last ? `Bar ${first}` : `Bars ${first}–${last}`} · ${divs}`;
  };

  const handleKeys = (event) => {
    if (event.target.closest("input, select, textarea, button, a")) return;
    if (event.key === " ") {
      event.preventDefault();
      toggle();
    } else if (event.key === "+" || event.key === "=") {
      stepUp();
    } else if (event.key === "-") {
      stepDown();
    }
  };
</script>

<svelte:head>
  <title>Legato practice · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<PracticeNav />

<section class="hero">
  <p class="eyebrow">Practice</p>
  <h1 class="fw-display">Legato</h1>
  <p class="fw-lead">
    Hammer-ons and pull-offs over a backing band. Start slow, loop it until it's smooth, then step up 10 BPM.
    Every exercise works in any key.
  </p>
</section>

<section class="pick" aria-labelledby="exercise-title">
  <h2 id="exercise-title">Exercise</h2>
  <div class="exercises">
    {#each EXERCISES as option, i (option.id)}
      <button
        type="button"
        class="fw-option"
        aria-pressed={exerciseId === option.id}
        onclick={() => (exerciseId = option.id)}>
        <span class="option-head">
          <span class="option-number">{i + 1}</span>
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
        {#if currentBar}Bar {currentBar.index + 1} of {built.bars.length}{:else}{exercise.title}{/if}
      </span>
      <span class="fw-muted">{status}</span>
    </div>
    <div class="beats" aria-hidden="true">
      {#each Array(4) as _, i (i)}
        <span class="beat" class:is-on={i === beat} class:is-count={position?.countIn && i === beat}></span>
      {/each}
    </div>
  </div>

  <div class="tempo" role="group" aria-label="Tempo">
    <button type="button" class="cs-btn cs-btn--secondary step" onclick={stepDown} disabled={bpm <= MIN_BPM}>−{STEP}</button>
    <div class="bpm" aria-live="polite">
      <span class="bpm-value">{bpm}</span>
      <span class="fw-muted">BPM{#if pendingTempo} · next bar{/if}</span>
    </div>
    <button
      type="button"
      class="cs-btn cs-btn--primary step"
      onclick={stepUp}
      disabled={bpm >= MAX_BPM}
      title="Logs this tempo as smooth and goes up 10 BPM">Smooth · +{STEP}</button>
  </div>

  <div class="toggles">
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
  <span class="fw-muted">Start at <strong>{exercise.startBpm}</strong></span>
  <span class="fw-muted">Smooth so far: <strong>{best ? `${best} BPM` : "not yet"}</strong></span>
  {#if bpm !== exercise.startBpm}
    <button type="button" class="cs-btn cs-btn--link" onclick={restart}>Back to {exercise.startBpm} BPM</button>
  {/if}
  <span class="fw-muted keys">Space plays and stops · + and − change the tempo</span>
</div>

<div class="body">
  <section class="tab" aria-labelledby="tab-title" bind:this={tabEl}>
    <div class="tab-head">
      <h2 id="tab-title">{exercise.title} in {keyName}</h2>
      <span class="fw-muted">{TECHNIQUES.find((t) => t.id === technique).title} · loops back to bar 1</span>
    </div>
    {#each lines as line, i (i)}
      <div class="line" data-line={i}>
        <p class="fw-muted line-head">{lineLabel(line)}</p>
        <LegatoTab
          bars={line}
          playhead={i === lineIndex && position ? { bar: position.bar, beat: position.beat } : null}
          label="{exercise.title}, {lineLabel(line)}" />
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
        <dd>Triplets and sextuplets: three or six notes to a beat.</dd>
      </dl>
    </div>
    <div class="tips">
      <h3>Tips</h3>
      <ul>
        {#each exercise.tips as tip (tip)}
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

  .eyebrow {
    margin: 0;
    font-family: var(--font-display);
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    color: var(--accent-ink);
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

  .option-number {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    flex: none;
    border-radius: 50%;
    border: 1.5px solid var(--line-control);
    box-sizing: border-box;
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-body);
  }

  .fw-option[aria-pressed="true"] .option-number {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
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
    margin-bottom: var(--space-6);
    scroll-margin-top: 140px;
  }

  .line-head {
    margin: 0 0 var(--space-1);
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
