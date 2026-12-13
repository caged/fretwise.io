<script>
  /**
   * Today's routine: legato, triads, then a progression, each on a clock,
   * back to back. The plan changes every day (key, string set, inversion,
   * legato pattern, progression) and the tempos each block reaches are
   * logged in localStorage, so progress shows day to day.
   */
  import { getContext, onMount, tick } from "svelte";
  import { ROOTS, prettyName } from "$lib/theory.js";
  import TopBar from "$lib/practice/TopBar.svelte";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import { presetById } from "$lib/practice/progressions.js";
  import { STRING_SETS, INVERSIONS } from "$lib/practice/triads/drills.js";
  import { WORKOUTS } from "$lib/practice/legato/exercises.js";
  import RoutineStrip from "$lib/practice/routine/RoutineStrip.svelte";
  import LegatoBlock from "$lib/practice/routine/LegatoBlock.svelte";
  import TriadsBlock from "$lib/practice/routine/TriadsBlock.svelte";
  import ProgressionsBlock from "$lib/practice/routine/ProgressionsBlock.svelte";
  import TempoChart from "$lib/practice/routine/TempoChart.svelte";
  import {
    STORE,
    BLOCKS,
    LENGTHS,
    SCALES,
    blockSeconds,
    cleanRun,
    dailyPlan,
    dayEntry,
    dayKey,
    emptyLog,
    history,
    lengthById,
    minutesPractised,
    readLog,
    rollPreset,
    spelledTonic,
    startTempo,
    streak,
  } from "$lib/practice/routine/plan.js";

  const { player } = getContext("app");

  let log = $state(emptyLog());
  let today = $state(dayKey());
  let loaded = $state(false);
  let running = $state(false);

  const entry = $derived(log.days[today]);
  const plan = $derived(entry?.plan);
  const seconds = $derived(blockSeconds(log.settings.length));
  const tonic = $derived(plan ? spelledTonic(plan.key, plan.scale) : "A");
  const blocks = $derived(
    BLOCKS.map((b, i) => ({ id: b.id, title: b.title, seconds: seconds[i], elapsed: entry?.elapsed[i] ?? 0 })),
  );
  const current = $derived(entry?.block ?? 0);
  const finished = $derived(current >= BLOCKS.length);
  const days = $derived(streak(log, today));

  const charts = $derived([
    ...WORKOUTS[0].patterns.map((_, p) => ({
      title: `Legato, pattern ${p + 1}, clean`,
      points: history(log, today, "legato", { pattern: p }),
    })),
    { title: "Triads", points: history(log, today, "triads") },
    { title: "Progressions", points: history(log, today, "progressions") },
  ]);

  // ---- loading and saving ----

  onMount(() => {
    let saved = null;
    try {
      saved = localStorage.getItem(STORE);
    } catch {
      // storage is off; the routine still runs, it just isn't kept
    }
    const next = readLog(saved);
    next.days[today] = dayEntry(next, today);
    log = next;
    loaded = true;
  });

  $effect(() => {
    const text = JSON.stringify(log);
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, text);
    } catch {
      // storage is full or off
    }
  });

  // ---- the clock ----

  onMount(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      if (!running || !entry || finished) return;
      const i = entry.block;
      entry.elapsed[i] = Math.min(seconds[i], entry.elapsed[i] + delta);
      if (entry.elapsed[i] >= seconds[i]) timeUp();
    }, 250);
    return () => clearInterval(id);
  });

  /** A soft three-note chime, so the end of a block is heard over the music. */
  function chime() {
    try {
      player.play([76, 83, 88], 0.14, { ring: true });
    } catch {
      // no audio yet
    }
  }

  function timeUp() {
    running = false;
    entry.block += 1;
    // After the finished block has gone and stopped its music, or its stop damps the chime too.
    tick().then(chime);
  }

  function startClock() {
    if (!entry || finished) return;
    if (entry.elapsed[entry.block] >= seconds[entry.block]) return;
    running = true;
  }

  const toggleClock = () => (running ? (running = false) : startClock());

  function next() {
    running = false;
    entry.block = Math.min(BLOCKS.length, entry.block + 1);
  }

  function pick(index) {
    running = false;
    entry.block = index;
  }

  // ---- the top bar ----

  const one = (options, selected, onselect) => [{ options, selected, onselect }];

  const todaysPlan = $derived(dailyPlan(today, log.settings.scale));
  const keyGroups = $derived(
    one(
      ROOTS.map((r) => ({ id: r, title: prettyName(r), sub: r === todaysPlan.key ? "Today's key" : undefined })),
      plan?.key,
      (id) => (entry.plan.key = id),
    ),
  );
  const scaleGroups = $derived(
    one(SCALES, log.settings.scale, (id) => {
      log.settings.scale = id;
      entry.plan.scale = id;
      if (presetById(entry.plan.preset).mode !== id) entry.plan.preset = dailyPlan(today, id).preset;
    }),
  );
  const setGroups = $derived(
    one(
      STRING_SETS.map((s) => ({ id: s.id, title: s.short, sub: s.names })),
      plan?.set,
      (id) => (entry.plan.set = id),
    ),
  );
  const inversionGroups = $derived(
    one(
      INVERSIONS.map((i) => ({ id: i.id, title: i.title })),
      plan?.inversion,
      (id) => (entry.plan.inversion = id),
    ),
  );
  const patternGroups = $derived(
    one(
      WORKOUTS[0].patterns.map((_, i) => ({ id: String(i), title: `Pattern ${i + 1}` })),
      String(entry?.legato.pattern ?? 0),
      (id) => {
        const pattern = Number(id);
        if (pattern === entry.legato.pattern) return;
        entry.plan.pattern = pattern;
        entry.legato = { pattern, bpm: startTempo(log, "legato", today, pattern), clean: null };
      },
    ),
  );
  const lengthGroups = $derived(
    one(
      LENGTHS.map((l) => ({ id: l.id, title: l.title, sub: l.minutes.join(" · ") + " min" })),
      log.settings.length,
      (id) => (log.settings.length = id),
    ),
  );

  const dateLabel = $derived(
    new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }),
  );
</script>

<svelte:head>
  <title>Today's routine · Fretwise</title>
</svelte:head>

<div class="page">
  <TopBar>
    {#if plan}
      <Picker label="Key" value={prettyName(tonic)} groups={keyGroups} columns={3} />
      <Picker label="Scale" value={SCALES.find((s) => s.id === plan.scale)?.title ?? ""} groups={scaleGroups} />
      <Picker label="Legato" value="Pattern {entry.legato.pattern + 1}" groups={patternGroups} />
      <Picker label="Strings" value={STRING_SETS.find((s) => s.id === plan.set)?.short ?? ""} groups={setGroups} />
      <Picker label="Inversion" value={INVERSIONS.find((i) => i.id === plan.inversion)?.title ?? ""} groups={inversionGroups} />
      <Picker label="Length" value={lengthById(log.settings.length).title} groups={lengthGroups} />
    {/if}
  </TopBar>

  <div class="stage-scroll">
    <div class="content">
      <h1>Today's routine <span>{dateLabel}</span></h1>

      {#if entry}
        <RoutineStrip {blocks} {current} {running} streak={days} ontoggle={toggleClock} onnext={next} onpick={pick} />

        <div class="block">
          {#key current}
            {#if current === 0}
              <LegatoBlock
                {tonic}
                scale={plan.scale}
                pattern={entry.legato.pattern}
                bind:bpm={entry.legato.bpm}
                bind:click={log.settings.click}
                onstart={startClock}
                onclean={(bpm) => (entry.legato = cleanRun(entry.legato, bpm))} />
            {:else if current === 1}
              <TriadsBlock
                {tonic}
                scale={plan.scale}
                set={plan.set}
                inversion={plan.inversion}
                bind:bpm={entry.triads.bpm}
                bind:click={log.settings.click}
                onstart={startClock} />
            {:else if current === 2}
              <ProgressionsBlock
                {tonic}
                preset={plan.preset}
                set={plan.set}
                bind:bpm={entry.progressions.bpm}
                bind:click={log.settings.click}
                onstart={startClock}
                onreroll={() => (entry.plan.preset = rollPreset(entry.plan.preset, plan.scale))} />
            {:else}
              <section class="done" aria-label="Today">
                <div class="stat">
                  <span class="fw-label">Legato, pattern {entry.legato.pattern + 1}</span>
                  <b>{entry.legato.clean ?? "–"}</b>
                  <span class="fw-muted">{entry.legato.clean ? "BPM clean" : "No clean run yet"}</span>
                </div>
                <div class="stat">
                  <span class="fw-label">Triads</span>
                  <b>{entry.triads.bpm}</b>
                  <span class="fw-muted">BPM</span>
                </div>
                <div class="stat">
                  <span class="fw-label">Progressions</span>
                  <b>{entry.progressions.bpm}</b>
                  <span class="fw-muted">BPM</span>
                </div>
                <div class="stat">
                  <span class="fw-label">Practised</span>
                  <b>{minutesPractised(entry)}</b>
                  <span class="fw-muted">minutes</span>
                </div>
              </section>
            {/if}
          {/key}
        </div>

        <section class="log" aria-labelledby="log-title">
          <h2 id="log-title">Tempo log <span>last two weeks</span></h2>
          <div class="charts">
            {#each charts as chart (chart.title)}
              <TempoChart title={chart.title} points={chart.points} />
            {/each}
          </div>
        </section>
      {/if}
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
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 1480px;
    margin: 0 auto;
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
  }

  h1 span,
  h2 span {
    margin-left: var(--space-2);
    color: var(--ink-muted);
    font-weight: 500;
  }

  .block {
    min-width: 0;
  }

  .done {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--space-3);
    padding-top: var(--space-4);
  }

  .stat {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-4) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .stat b {
    font-family: var(--font-display);
    font-size: 40px;
    line-height: 44px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .log {
    margin-top: var(--space-8);
    padding-top: var(--space-8);
    border-top: 1px solid var(--line);
  }

  h2 {
    margin: 0 0 var(--space-4);
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  h2 span {
    font-size: 15px;
    letter-spacing: 0;
  }

  .charts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-3);
  }

  @media (max-width: 720px) {
    .stage-scroll {
      padding: var(--space-4);
    }
  }
</style>
