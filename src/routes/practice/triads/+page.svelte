<script>
  import { getContext, onMount } from "svelte";
  import { ROOTS, ordinal, prettyName } from "$lib/theory.js";
  import { emitNoteOn } from "$lib/noteEvents.js";
  import Icon from "$lib/practice/Icon.svelte";
  import PracticeNav from "$lib/practice/PracticeNav.svelte";
  import Segmented from "$lib/ui/Segmented.svelte";
  import ChordDiagram from "$lib/ui/ChordDiagram.svelte";
  import NeckStrip from "$lib/practice/triads/NeckStrip.svelte";
  import { createTransport } from "$lib/practice/transport.js";
  import {
    DRILLS,
    QUALITIES,
    STRING_SETS,
    INVERSIONS,
    INVERSION_SHORT,
    SOUNDS,
    buildDrill,
    chordName,
    drillById,
    nearest,
    playableInversion,
    triadShape,
  } from "$lib/practice/triads/drills.js";

  const { player } = getContext("app");

  const STORE = "fretwise.triads";
  const MIN_BPM = 30;
  const MAX_BPM = 200;
  const STEP = 10;

  let drillId = $state(DRILLS[0].id);
  let root = $state("C");
  let quality = $state("major");
  let set = $state(STRING_SETS[0].id);
  let inversion = $state("root");
  let sound = $state("strum");
  let click = $state(true);
  let countIn = $state(true);
  /** Tempo and best smooth tempo per drill: { around: { bpm, best } } */
  let tempos = $state({});

  let playing = $state(false);
  let position = $state(null);
  /** The bar shown when stopped (the one a click on the sequence picked). */
  let picked = $state(0);
  let loaded = $state(false);

  const drill = $derived(drillById(drillId));
  const uses = $derived(new Set(drill.uses));
  const bars = $derived(buildDrill({ drill: drillId, root, quality, set, inversion, sound }));
  const bpm = $derived(tempos[drillId]?.bpm ?? drill.startBpm);
  const best = $derived(tempos[drillId]?.best ?? null);

  const liveBar = $derived(playing && position && !position.countIn ? position.bar : null);
  const barIndex = $derived(Math.min(liveBar ?? picked, Math.max(0, bars.length - 1)));
  const current = $derived(bars[barIndex] ?? null);
  const upcoming = $derived(bars.length > 1 ? bars[(barIndex + 1) % bars.length] : null);
  const beat = $derived(position ? position.beat : -1);

  /** Every shape of the chosen chord: a row per inversion, a column per string set. */
  const library = $derived.by(() => {
    const name = chordName(root, quality);
    return INVERSIONS.map((inv) => ({
      ...inv,
      shapes: STRING_SETS.map((s) => ({ set: s, voicing: nearest(triadShape(name, s.id, inv.id), 7) })),
    }));
  });

  const qualityOptions = QUALITIES.map((q) => ({ value: q.id, label: q.short ?? q.title }));
  const setOptions = STRING_SETS.map((s) => ({ value: s.id, label: s.short }));
  const inversionOptions = INVERSIONS.map((i) => ({ value: i.id, label: INVERSION_SHORT[i.id] }));
  const soundOptions = SOUNDS.map((s) => ({ value: s.id, label: s.title }));

  /** Root-position diminished doesn't fit on the low strings, so drills fall back to an inversion that does. */
  const usedInversion = $derived(
    uses.has("inversion") && drillId !== "quality"
      ? playableInversion(root, quality, drillId === "sets" ? STRING_SETS[0].id : set, inversion)
      : inversion,
  );

  const setInfo = $derived(STRING_SETS.find((s) => s.id === set));
  const shapeName = (v) => `${INVERSION_SHORT[v.inversion]}, strings ${STRING_SETS.find((s) => s.id === v.set).short}`;
  const fretName = (v) => `${ordinal(v.low)} fret`;

  const summary = $derived.by(() => {
    const q = QUALITIES.find((x) => x.id === quality).title.toLowerCase();
    const inv = INVERSIONS.find((i) => i.id === usedInversion).title.toLowerCase();
    const strings = `strings ${setInfo.short} (${setInfo.names})`;
    switch (drillId) {
      case "around":
        return `${prettyName(root)} ${q}, ${inv} on ${strings}, then the same shape in every key.`;
      case "climb":
        return `${prettyName(chordName(root, quality))} on ${strings}, from its lowest shape up the neck and back.`;
      case "nearest":
        return `${q[0].toUpperCase() + q.slice(1)} triads on ${strings}, starting from ${prettyName(root)} in ${inv}.`;
      case "quality":
        return `${prettyName(root)}, ${inv} on ${strings}, changing quality in place.`;
      default:
        return `${prettyName(chordName(root, quality))}, ${inv}, on each string set in turn.`;
    }
  });

  // ---- remembering where you got to ----

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      if (DRILLS.some((d) => d.id === saved.drillId)) drillId = saved.drillId;
      if (ROOTS.includes(saved.root)) root = saved.root;
      if (QUALITIES.some((q) => q.id === saved.quality)) quality = saved.quality;
      if (STRING_SETS.some((s) => s.id === saved.set)) set = saved.set;
      if (INVERSIONS.some((i) => i.id === saved.inversion)) inversion = saved.inversion;
      if (SOUNDS.some((s) => s.id === saved.sound)) sound = saved.sound;
      if (typeof saved.click === "boolean") click = saved.click;
      if (typeof saved.countIn === "boolean") countIn = saved.countIn;
      if (saved.tempos && typeof saved.tempos === "object") tempos = saved.tempos;
    } catch {
      // nothing saved, or storage is off
    }
    loaded = true;
  });

  $effect(() => {
    const data = { drillId, root, quality, set, inversion, sound, click, countIn, tempos };
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(data));
    } catch {
      // storage is full or off; the page still works
    }
  });

  function setTempo(value, { smooth = false } = {}) {
    const next = Math.max(MIN_BPM, Math.min(MAX_BPM, value));
    const record = tempos[drillId] ?? { bpm, best: null };
    tempos[drillId] = { bpm: next, best: smooth ? Math.max(record.best ?? 0, bpm) : record.best };
  }

  /** "That was smooth": log this tempo as a best and go up 10. */
  const stepUp = () => setTempo(bpm + STEP, { smooth: true });
  const stepDown = () => setTempo(bpm - STEP);
  const restart = () => setTempo(drill.startBpm);

  // ---- playback ----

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
    transport.setBars(bars);
    return () => {
      cancelAnimationFrame(frame);
      transport?.stop();
      transport = null;
    };
  });

  $effect(() => transport?.setTempo(bpm));
  $effect(() => transport?.setClick(click));
  $effect(() => transport?.setCountIn(countIn));
  // A new drill, chord or shape: swap the bars and, if it's playing, start
  // again from the top without a count-in.
  $effect(() => {
    const next = bars;
    if (!transport) return;
    transport.setBars(next);
    picked = 0;
    if (transport.playing) transport.seek(0);
  });

  function toggle() {
    if (transport.playing) {
      transport.stop();
      playing = false;
      position = null;
    } else {
      transport.play(picked);
      playing = true;
      follow();
    }
  }

  function jump(index) {
    picked = index;
    if (transport?.playing) transport.seek(index);
  }

  /** Pick a shape from the library: drill it on its string set and inversion. */
  function choose(inv, setId) {
    inversion = inv;
    set = setId;
  }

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
  <title>Triad shapes practice · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<PracticeNav />

<section class="hero">
  <p class="eyebrow">Practice</p>
  <h1 class="fw-display">Triad shapes</h1>
  <p class="fw-lead">
    Twelve shapes cover every triad: three inversions on each of four string sets. Learn one, then move it around the
    neck in time.
  </p>
</section>

<section class="pick" aria-labelledby="drill-title">
  <h2 id="drill-title">Drill</h2>
  <div class="drills">
    {#each DRILLS as option, i (option.id)}
      <button type="button" class="fw-option" aria-pressed={drillId === option.id} onclick={() => (drillId = option.id)}>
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

<section class="settings" aria-label="Chord and shape">
  <div class="fw-field">
    <label for="triad-root">{drillId === "around" || drillId === "nearest" ? "Start on" : "Root"}</label>
    <select id="triad-root" class="fw-select" bind:value={root}>
      {#each ROOTS as option (option)}
        <option value={option}>{prettyName(option)}</option>
      {/each}
    </select>
  </div>
  {#if uses.has("quality")}
    <div class="setting">
      <span class="fw-label">Quality</span>
      <Segmented options={qualityOptions} bind:value={quality} label="Quality" />
    </div>
  {/if}
  {#if uses.has("set")}
    <div class="setting">
      <span class="fw-label">Strings</span>
      <Segmented options={setOptions} bind:value={set} label="String set" />
    </div>
  {/if}
  {#if uses.has("inversion")}
    <div class="setting">
      <span class="fw-label">{drillId === "nearest" ? "First shape" : "Inversion"}</span>
      <Segmented options={inversionOptions} bind:value={inversion} label="Inversion" />
    </div>
  {/if}
  <div class="setting">
    <span class="fw-label">Sound</span>
    <Segmented options={soundOptions} bind:value={sound} label="How each chord sounds" />
  </div>
  <p class="fw-muted settings-note">
    {summary} One shape a bar, on repeat.
    {#if usedInversion !== inversion}
      {INVERSIONS.find((i) => i.id === inversion).title} {QUALITIES.find((q) => q.id === quality).title.toLowerCase()} is too wide
      a stretch on these strings, so this uses {INVERSIONS.find((i) => i.id === usedInversion).title.toLowerCase()}.
    {/if}
  </p>
</section>

<div class="transport" role="group" aria-label="Playback">
  <div class="transport-main">
    <button type="button" class="fw-play" aria-label={playing ? "Stop" : "Play"} onclick={toggle}>
      <Icon name={playing ? "stop" : "play"} size={22} />
    </button>
    <div class="where" aria-live="polite">
      <span class="where-bar">
        {#if current}{prettyName(current.chord)}{:else}{drill.title}{/if}
      </span>
      <span class="fw-muted">
        {#if playing && position?.countIn}Count-in, beat {position.beat + 1}
        {:else if current}Bar {barIndex + 1} of {bars.length} · {fretName(current.voicing)}{/if}
      </span>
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
      <span class="fw-muted">BPM</span>
    </div>
    <button
      type="button"
      class="cs-btn cs-btn--primary step"
      onclick={stepUp}
      disabled={bpm >= MAX_BPM}
      title="Logs this tempo as smooth and goes up 10 BPM">Smooth · +{STEP}</button>
  </div>

  <div class="toggles">
    <button type="button" class="fw-toggle" aria-pressed={click} onclick={() => (click = !click)}><Icon name="metronome" /> Click</button>
    <button type="button" class="fw-toggle" aria-pressed={countIn} onclick={() => (countIn = !countIn)}><Icon name="timer" /> Count-in</button>
  </div>
</div>

<div class="ladder">
  <span class="fw-muted">Start at <strong>{drill.startBpm}</strong></span>
  <span class="fw-muted">Smooth so far: <strong>{best ? `${best} BPM` : "not yet"}</strong></span>
  {#if bpm !== drill.startBpm}
    <button type="button" class="cs-btn cs-btn--link" onclick={restart}>Back to {drill.startBpm} BPM</button>
  {/if}
  <span class="fw-muted keys">Space plays and stops · + and − change the tempo</span>
</div>

{#if current}
  <section class="stage" aria-label="Now playing">
    <div class="now">
      <div class="now-diagram">
        <ChordDiagram shape={current.voicing.shape} label="{prettyName(current.chord)}, {shapeName(current.voicing)}" />
      </div>
      <div class="now-text">
        <p class="now-chord">{prettyName(current.chord)}</p>
        <p class="fw-muted">{shapeName(current.voicing)}</p>
        <p class="fw-muted">{fretName(current.voicing)}</p>
        {#if upcoming}
          <p class="next">
            <span class="fw-label">Next</span>
            <span>{prettyName(upcoming.chord)} · {fretName(upcoming.voicing)}</span>
          </p>
        {/if}
      </div>
    </div>
    <div class="neck-wrap">
      <NeckStrip
        voicing={current.voicing}
        next={upcoming?.voicing}
        label="{prettyName(current.chord)} at the {fretName(current.voicing)}{upcoming
          ? `, next ${prettyName(upcoming.chord)} at the ${fretName(upcoming.voicing)}`
          : ''}" />
      <p class="fw-muted legend">
        <span class="key-dot root"></span> Root <span class="key-dot chord"></span> 3rd and 5th
        <span class="key-dot ghost"></span> Next shape
      </p>
    </div>
  </section>

  <section class="sequence" aria-labelledby="sequence-title">
    <div class="section-head">
      <h2 id="sequence-title">{drill.title}</h2>
      <span class="fw-muted">{bars.length} bars · loops back to bar 1</span>
    </div>
    <ol class="bars">
      {#each bars as bar (bar.index)}
        <li>
          <button type="button" class="bar" class:is-current={bar.index === barIndex} onclick={() => jump(bar.index)}>
            <span class="bar-head">
              <span class="bar-number">{bar.index + 1}</span>
              <span class="bar-chord">{prettyName(bar.chord)}</span>
            </span>
            <ChordDiagram shape={bar.voicing.shape} label="{prettyName(bar.chord)}, {shapeName(bar.voicing)}" />
            <span class="fw-muted bar-meta">{INVERSION_SHORT[bar.voicing.inversion]} · {fretName(bar.voicing)}</span>
          </button>
        </li>
      {/each}
    </ol>
  </section>
{/if}

<section class="library" aria-labelledby="library-title">
  <div class="section-head">
    <h2 id="library-title">The twelve {prettyName(chordName(root, quality))} shapes</h2>
    <span class="fw-muted">Pick one to drill it</span>
  </div>
  <div class="grid" role="table" aria-label="Triad shapes by inversion and string set">
    <div role="row" class="grid-row grid-head">
      <span role="columnheader"></span>
      {#each STRING_SETS as s (s.id)}
        <span role="columnheader" class="fw-label">Strings {s.short} <span class="fw-muted">{s.names}</span></span>
      {/each}
    </div>
    {#each library as row (row.id)}
      <div role="row" class="grid-row">
        <span role="rowheader" class="row-title">{row.title}</span>
        {#each row.shapes as cell (cell.set.id)}
          <span role="cell">
            {#if cell.voicing}
              <button
                type="button"
                class="shape"
                aria-pressed={set === cell.set.id && inversion === row.id}
                aria-label="{row.title}, strings {cell.set.short}"
                onclick={() => choose(row.id, cell.set.id)}>
                <ChordDiagram shape={cell.voicing.shape} label="{prettyName(cell.voicing.name)}, {row.title}, strings {cell.set.short}" />
                <span class="fw-muted">{fretName(cell.voicing)}</span>
              </button>
            {:else}
              <span class="fw-muted missing">Too wide a stretch to play</span>
            {/if}
          </span>
        {/each}
      </div>
    {/each}
  </div>
</section>

<aside class="notes" aria-label="How to practise it">
  <div>
    <h3>Tips</h3>
    <ul>
      {#each drill.tips as tip (tip)}
        <li>{tip}</li>
      {/each}
    </ul>
  </div>
  <div>
    <h3>Reading the shapes</h3>
    <ul>
      <li>Dots show the chord degree: R is the root, 3 and 5 the third and fifth (♭3, ♭5 and ♯5 in minor, diminished and augmented).</li>
      <li>Root position has the root lowest, 1st inversion the 3rd, 2nd inversion the 5th.</li>
      <li>A number beside a diagram is the fret its top row sits on.</li>
    </ul>
  </div>
</aside>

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

  p {
    margin: 0;
  }

  .pick {
    margin-top: var(--space-12);
  }

  .drills {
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

  .stage {
    display: grid;
    grid-template-columns: minmax(260px, 320px) 1fr;
    gap: var(--space-8);
    align-items: center;
    margin-top: var(--space-8);
    padding: var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
  }

  @media (max-width: 900px) {
    .stage {
      grid-template-columns: 1fr;
    }
  }

  .now {
    display: flex;
    align-items: center;
    gap: var(--space-6);
  }

  .now-diagram {
    width: 150px;
    flex: none;
  }

  .now-text {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .now-chord {
    font-family: var(--font-display);
    font-size: 40px;
    line-height: 44px;
    font-weight: 600;
    letter-spacing: -1px;
    color: var(--ink);
  }

  .next {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: var(--space-3);
    color: var(--ink);
    font-family: var(--font-display);
    font-weight: 600;
  }

  .neck-wrap {
    min-width: 0;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: var(--space-3);
    font-size: 14px;
  }

  .key-dot {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    margin-left: var(--space-3);
  }

  .key-dot:first-child {
    margin-left: 0;
  }

  .key-dot.root {
    background: var(--surface-inverse);
  }

  .key-dot.chord {
    background: var(--accent);
  }

  .key-dot.ghost {
    border: 1.25px dashed var(--ink-muted);
    box-sizing: border-box;
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-6);
  }

  .sequence,
  .library {
    margin-top: var(--space-12);
    padding-top: var(--space-8);
    border-top: 1px solid var(--line);
  }

  .bars {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .bar,
  .shape {
    display: flex;
    flex-direction: column;
    align-items: stretch;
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

  .bar:hover,
  .shape:hover {
    border-color: var(--line-control);
  }

  .bar.is-current,
  .shape[aria-pressed="true"] {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }

  .bar:focus-visible,
  .shape:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .bar-head {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  .bar-number {
    font-size: 12px;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .bar-chord {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
  }

  .bar-meta {
    font-size: 13px;
  }

  .grid {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    overflow-x: auto;
  }

  .grid-row {
    display: grid;
    grid-template-columns: 120px repeat(4, minmax(120px, 1fr));
    gap: var(--space-3);
    align-items: center;
    min-width: 640px;
  }

  .grid-head .fw-label {
    display: flex;
    flex-direction: column;
  }

  .row-title {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
  }

  .shape .fw-muted {
    font-size: 13px;
    text-align: center;
  }

  .missing {
    font-size: 13px;
  }

  .notes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: var(--space-6) var(--space-12);
    margin-top: var(--space-12);
    padding: var(--space-6);
    border-radius: var(--radius-lg);
    background: var(--surface-subtle);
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
