<script>
  import { getContext, onMount } from "svelte";
  import { ROOTS, ordinal, prettyName } from "$lib/theory.js";
  import { emitNoteOn } from "$lib/noteEvents.js";
  import TopBar from "$lib/practice/TopBar.svelte";
  import DiceButton from "$lib/practice/DiceButton.svelte";
  import { roll } from "$lib/practice/roll.js";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import ChordDiagram from "$lib/ui/ChordDiagram.svelte";
  import NeckStrip from "$lib/practice/triads/NeckStrip.svelte";
  import PlayerPanel from "$lib/practice/player/PlayerPanel.svelte";
  import { createTransport } from "$lib/practice/transport.js";
  import { practiceKeys } from "$lib/practice/keys.js";
  import { reportTempo } from "$lib/practice/routine/run.svelte.js";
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
    keyScale,
    keyTonic,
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
  /** Tempo per drill: { around: { bpm } } */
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

  // ---- the top bar's pickers ----

  const group = (options, selected, onselect) => [{ options, selected, onselect }];
  const drillGroups = $derived(group(DRILLS.map((d) => ({ id: d.id, title: d.title, sub: d.blurb })), drillId, (id) => (drillId = id)));
  const rootGroups = $derived(group(ROOTS.map((r) => ({ id: r, title: prettyName(r) })), root, (id) => (root = id)));
  const qualityGroups = $derived(group(QUALITIES.map((q) => ({ id: q.id, title: q.title })), quality, (id) => (quality = id)));
  /** "Through the key" reads the quality as a major or minor key. */
  const keyGroups = $derived(
    group(
      QUALITIES.filter((q) => q.id === "major" || q.id === "minor").map((q) => ({ id: q.id, title: q.title })),
      keyScale(quality),
      (id) => (quality = id),
    ),
  );
  // A key is major or minor, so the drill doesn't keep a diminished or augmented quality.
  $effect(() => {
    if (uses.has("key") && keyScale(quality) !== quality) quality = keyScale(quality);
  });
  const keyName = $derived(`${prettyName(keyTonic(root, keyScale(quality)))} ${keyScale(quality)}`);
  const setGroups = $derived(group(STRING_SETS.map((x) => ({ id: x.id, title: x.short, sub: x.names })), set, (id) => (set = id)));
  const inversionGroups = $derived(group(INVERSIONS.map((i) => ({ id: i.id, title: i.title })), inversion, (id) => (inversion = id)));
  const soundGroups = $derived(group(SOUNDS.map((x) => ({ id: x.id, title: x.title })), sound, (id) => (sound = id)));

  /** Root-position diminished doesn't fit on the low strings, so drills fall back to an inversion that does. */
  const usedInversion = $derived(
    uses.has("inversion") && drillId !== "quality"
      ? playableInversion(root, quality, drillId === "sets" ? STRING_SETS[0].id : set, inversion)
      : inversion,
  );

  const shapeName = (v) => `${INVERSION_SHORT[v.inversion]}, strings ${STRING_SETS.find((s) => s.id === v.set).short}`;
  const fretName = (v) => `${ordinal(v.low)} fret`;

  /** A random exercise, with random settings for whatever it uses (the sound stays). */
  function reroll() {
    const next = roll({ drillId }, { drillId: DRILLS.map((d) => d.id) });
    const used = new Set(drillById(next.drillId).uses);
    const choices = { root: ROOTS };
    if (used.has("quality")) choices.quality = QUALITIES.map((q) => q.id);
    if (used.has("key")) choices.quality = ["major", "minor"];
    if (used.has("set")) choices.set = STRING_SETS.map((x) => x.id);
    if (used.has("inversion")) choices.inversion = INVERSIONS.map((i) => i.id);
    const settings = roll({}, choices);
    drillId = next.drillId;
    root = settings.root;
    if (settings.quality) quality = settings.quality;
    if (settings.set) set = settings.set;
    if (settings.inversion) inversion = settings.inversion;
  }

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
    // A link (the routine's) can name the drill and the shape: ?drill=key&root=A&quality=minor&strings=3-1&inversion=root
    const params = new URLSearchParams(window.location.search);
    const strings = params.get("strings")?.replace("-", "–");
    if (DRILLS.some((d) => d.id === params.get("drill"))) drillId = params.get("drill");
    if (ROOTS.includes(params.get("root"))) root = params.get("root");
    if (QUALITIES.some((q) => q.id === params.get("quality"))) quality = params.get("quality");
    if (STRING_SETS.some((x) => x.short === strings)) set = STRING_SETS.find((x) => x.short === strings).id;
    if (INVERSIONS.some((i) => i.id === params.get("inversion"))) inversion = params.get("inversion");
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

  // While a routine runs, it logs the tempo this page is at.
  $effect(() => reportTempo("triads", bpm));

  function setTempo(value) {
    tempos[drillId] = { bpm: Math.max(MIN_BPM, Math.min(MAX_BPM, value)) };
  }

  const stepUp = () => setTempo(bpm + STEP);
  const stepDown = () => setTempo(bpm - STEP);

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
      // Pause on the bar that's playing; play picks up from there.
      if (liveBar !== null) picked = liveBar;
      transport.pause();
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

  const handleKeys = practiceKeys({ toggle, faster: stepUp, slower: stepDown });
</script>

<svelte:head>
  <title>Triad shapes · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<div class="page">
<TopBar>
  <DiceButton label="Random exercise" onroll={reroll} />
  <Picker label="Exercise" value={drill.title} groups={drillGroups} />
  <Picker label={drillId === "around" || drillId === "nearest" ? "Start on" : drillId === "key" ? "Key" : "Root"} value={prettyName(root)} groups={rootGroups} />
  {#if uses.has("quality")}
    <Picker label="Quality" value={QUALITIES.find((q) => q.id === quality).title} groups={qualityGroups} />
  {/if}
  {#if uses.has("key")}
    <Picker label="Scale" value={keyScale(quality) === "minor" ? "Minor" : "Major"} groups={keyGroups} />
  {/if}
  {#if uses.has("set")}
    <Picker label="Strings" value={STRING_SETS.find((x) => x.id === set).short} groups={setGroups} />
  {/if}
  {#if uses.has("inversion")}
    <Picker label={drillId === "nearest" ? "First shape" : "Inversion"} value={INVERSIONS.find((i) => i.id === inversion).title} groups={inversionGroups} />
  {/if}
  <Picker label="Sound" value={SOUNDS.find((x) => x.id === sound).title} groups={soundGroups} />
</TopBar>

<div class="stage-scroll">
<div class="content">
<div class="top">
  <div class="heading">
    <h1>{drill.title} <span>{uses.has("key") ? `in ${keyName}` : prettyName(chordName(root, quality))}</span></h1>
    <p class="fw-muted">
      {drill.blurb}
      {#if usedInversion !== inversion}
        {INVERSIONS.find((i) => i.id === inversion).title} {QUALITIES.find((q) => q.id === quality).title.toLowerCase()} is too wide
        a stretch on these strings, so this uses {INVERSIONS.find((i) => i.id === usedInversion).title.toLowerCase()}.
      {/if}
    </p>
  </div>
  <PlayerPanel
    bind:bpm={() => bpm, setTempo}
    bind:click
    bind:countInOn={countIn}
    {playing}
    beat={playing ? beat : -1}
    countIn={Boolean(playing && position?.countIn)}
    step={STEP}
    min={MIN_BPM}
    max={MAX_BPM}
    onplay={toggle} />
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
</div>
</div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    --tab-ground: color-mix(in srgb, var(--surface-subtle) 50%, var(--surface));
    background: var(--tab-ground);
  }

  .stage-scroll {
    flex: 1 1 auto;
    padding: var(--space-6) var(--space-12) var(--space-12);
  }

  .content {
    max-width: 1480px;
    margin: 0 auto;
  }

  /* The player floats: it stays at the top of the window as the page scrolls. */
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
    font-size: 14px;
    line-height: 20px;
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

  .stage {
    display: grid;
    grid-template-columns: minmax(260px, 320px) 1fr;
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
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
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

  /* Wide enough for the longest, "2nd inv · 10th fret", so no card wraps. */
  .bar-meta {
    font-size: 13px;
    white-space: nowrap;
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
    border: 1px solid var(--line);
    background: var(--surface);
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
