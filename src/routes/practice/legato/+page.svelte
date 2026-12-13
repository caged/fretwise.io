<script>
  import { getContext, onMount, tick } from "svelte";
  import { ROOTS, ordinal, prettyName } from "$lib/theory.js";
  import TopBar from "$lib/practice/TopBar.svelte";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import LegatoTab from "$lib/practice/legato/LegatoTab.svelte";
  import PlayerPanel from "$lib/practice/player/PlayerPanel.svelte";
  import { createLoop } from "$lib/practice/legato/loop.js";
  import { practiceKeys } from "$lib/practice/keys.js";
  import { reportTempo } from "$lib/practice/routine/run.svelte.js";
  import {
    WORKOUTS,
    LADDER,
    SCALES,
    TECHNIQUES,
    STRING_NAMES,
    buildWorkout,
    workoutById,
    rootFret,
  } from "$lib/practice/legato/exercises.js";

  const { player } = getContext("app");

  const STORE = "fretwise.legato";
  const MIN_BPM = 20;
  const MAX_BPM = 240;
  const STEP = LADDER.step;

  let workoutId = $state(WORKOUTS[0].id);
  let tonic = $state("A");
  let scale = $state("minor");
  let technique = $state("legato");
  /** Backing band level, 0–0.6. */
  let mix = $state(0.3);
  let click = $state(false);
  let countIn = $state(true);
  /** Tempo per workout and technique: { "workout:legato": { bpm } } */
  let tempos = $state({});

  let playing = $state(false);
  let position = $state(null);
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

  // ---- the top bar's pickers ----

  const workoutGroups = $derived([
    { options: WORKOUTS.map((w) => ({ id: w.id, title: w.title, sub: w.blurb })), selected: workoutId, onselect: (id) => (workoutId = id) },
  ]);
  const keyGroups = $derived([
    { options: ROOTS.map((root) => ({ id: root, title: prettyName(root) })), selected: tonic, onselect: (id) => (tonic = id) },
  ]);
  const scaleGroups = $derived([{ options: SCALES, selected: scale, onselect: (id) => (scale = id) }]);
  const techniqueGroups = $derived([
    { options: TECHNIQUES.map((t) => ({ id: t.id, title: t.title, sub: t.blurb })), selected: technique, onselect: (id) => (technique = id) },
  ]);

  // ---- remembering where you got to ----

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      if (WORKOUTS.some((w) => w.id === saved.workoutId)) workoutId = saved.workoutId;
      if (ROOTS.includes(saved.tonic)) tonic = saved.tonic;
      if (SCALES.some((s) => s.id === saved.scale)) scale = saved.scale;
      if (TECHNIQUES.some((t) => t.id === saved.technique)) technique = saved.technique;
      if (typeof saved.click === "boolean") click = saved.click;
      if (Number.isFinite(saved.mix)) mix = Math.max(0, Math.min(0.6, saved.mix));
      if (saved.workouts && typeof saved.workouts === "object") tempos = saved.workouts;
    } catch {
      // nothing saved, or storage is off
    }
    // A link (the routine's) can name the key and scale.
    const params = new URLSearchParams(window.location.search);
    if (ROOTS.includes(params.get("key"))) tonic = params.get("key");
    if (SCALES.some((s) => s.id === params.get("scale"))) scale = params.get("scale");
    loaded = true;
  });

  $effect(() => {
    // Tempos are saved under `workouts`, so ones from the older exercises don't carry over.
    const data = { workoutId, tonic, scale, technique, click, mix, workouts: tempos };
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // storage is full or off; the page still works
    }
  });

  // While a routine runs, it logs the tempo this page is at.
  $effect(() => reportTempo("legato", bpm));

  function setTempo(value) {
    tempos[slot] = { bpm: Math.max(MIN_BPM, Math.min(MAX_BPM, value)) };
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
  // A new workout, key or technique starts over from the count-in.
  $effect(() => {
    const bars = built.bars;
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

  const lineLabel = (pattern) => `${workout.title}, pattern ${pattern.number}, ${pattern.title.toLowerCase()}`;

  const handleKeys = practiceKeys({ toggle: () => loop && toggle(), faster: stepUp, slower: stepDown });
</script>

<svelte:head>
  <title>Legato · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<div class="page">
  <TopBar>
    {#if WORKOUTS.length > 1}
      <Picker label="Exercise" value={workout.title} groups={workoutGroups} />
    {/if}
    <Picker label="Key" value={prettyName(tonic)} groups={keyGroups} />
    <Picker label="Scale" value={SCALES.find((s) => s.id === scale).title} groups={scaleGroups} />
    <Picker label="Technique" value={techniqueInfo.title} groups={techniqueGroups} />
  </TopBar>

  <div class="stage-scroll">
    <div class="stage">
      <div class="top">
        <div class="heading">
          <h1>{workout.title} <span>in {keyName}</span></h1>
          <p class="fw-muted">
            Three notes per string from the {ordinal(rootFret(tonic))} fret on the low {STRING_NAMES[0]} ({fretRange}).
            {techniqueInfo.blurb}
          </p>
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

      <section class="tab" aria-label="Tab" bind:this={tabEl}>
        {#each built.patterns as pattern, i (pattern.number)}
          <div class="line" class:is-now={i === lineIndex} data-line={i}>
            <h2 class="line-title">Pattern {pattern.number}</h2>
            <LegatoTab
              bars={pattern.bars}
              reps={pattern.reps}
              rep={i === lineIndex ? currentBar.rep : -1}
              playhead={i === lineIndex && position ? { bar: currentBar.tabIndex, beat: position.beat } : null}
              label={lineLabel(pattern)} />
          </div>
        {/each}
      </section>

      <aside class="notes" aria-label="How to play it">
        <div class="legend">
          <h3>Reading the tab</h3>
          <dl>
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
            <dd>Triplets and sextuplets: three notes in the time of two, six in the time of four.</dd>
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

  h3 {
    margin: 0 0 var(--space-3);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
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
    gap: var(--space-8);
    min-width: 0;
  }

  .line {
    scroll-margin-top: 200px;
  }

  .line-title {
    margin: 0 0 var(--space-1);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
  }

  .line.is-now .line-title {
    color: var(--accent-ink);
  }

  .notes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: var(--space-6) var(--space-12);
    padding: var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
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
