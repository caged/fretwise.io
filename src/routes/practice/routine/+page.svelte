<script>
  /**
   * Today's routine, before and after: the day's plan (each block is one of
   * the practice pages, opened with these settings), a start button that
   * puts the routine bar over them, and the tempo log.
   */
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { ROOTS, prettyName } from "$lib/theory.js";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import Dice from "$lib/practice/jam/Dice.svelte";
  import { presetById, progressionChords } from "$lib/practice/progressions.js";
  import { STRING_SETS, INVERSIONS, keyTonic } from "$lib/practice/triads/drills.js";
  import TempoChart from "$lib/practice/routine/TempoChart.svelte";
  import { BLOCKS, LENGTHS, SCALES, dailyPlan, history, lengthById, minutesPractised, presetsFor, rollPreset, streak } from "$lib/practice/routine/plan.js";
  import { routine, loadRoutine, saveRoutine, today, startRoutine, endRoutine, running } from "$lib/practice/routine/run.svelte.js";

  onMount(() => {
    loadRoutine();
    today();
  });

  const entry = $derived(routine.loaded ? routine.log.days[routine.today] : null);
  const plan = $derived(entry?.plan);
  const minutes = $derived(lengthById(routine.log.settings.length).minutes);
  const finished = $derived(entry && entry.block >= BLOCKS.length);
  const started = $derived(entry && entry.elapsed.some((s) => s > 0));
  const days = $derived(routine.loaded ? streak(routine.log, routine.today) : 0);
  const keyName = $derived(plan ? `${prettyName(keyTonic(plan.key, plan.scale))} ${plan.scale}` : "");
  const preset = $derived(plan ? presetById(plan.preset) : null);
  const setInfo = $derived(plan ? STRING_SETS.find((s) => s.id === plan.set) : null);
  const inversionTitle = $derived(plan ? (INVERSIONS.find((i) => i.id === plan.inversion)?.title ?? "") : "");

  const charts = $derived(
    routine.loaded ? BLOCKS.map((b) => ({ title: b.title, points: history(routine.log, routine.today, b.id) })) : [],
  );

  // ---- changing the plan ----

  function change(fn) {
    fn(entry.plan);
    saveRoutine();
  }

  const one = (options, selected, onselect) => [{ options, selected, onselect }];
  const todays = $derived(routine.loaded ? dailyPlan(routine.today, routine.log.settings.scale) : null);
  const keyGroups = $derived(
    one(
      ROOTS.map((r) => ({ id: r, title: prettyName(r), sub: r === todays?.key ? "Today's key" : undefined })),
      plan?.key,
      (id) => change((p) => (p.key = id)),
    ),
  );
  const scaleGroups = $derived(
    one(SCALES, plan?.scale, (id) => {
      routine.log.settings.scale = id;
      change((p) => {
        p.scale = id;
        if (presetById(p.preset).mode !== id) p.preset = dailyPlan(routine.today, id).preset;
      });
    }),
  );
  const setGroups = $derived(
    one(
      STRING_SETS.map((s) => ({ id: s.id, title: s.short, sub: s.names })),
      plan?.set,
      (id) => change((p) => (p.set = id)),
    ),
  );
  const inversionGroups = $derived(
    one(
      INVERSIONS.map((i) => ({ id: i.id, title: i.title })),
      plan?.inversion,
      (id) => change((p) => (p.inversion = id)),
    ),
  );
  const progressionGroups = $derived(
    one(
      presetsFor(plan?.scale ?? "minor").map((p) => ({
        id: p.id,
        title: p.title,
        sub: plan ? progressionChords(plan.key, p).map(prettyName).join(" · ") : undefined,
      })),
      plan?.preset,
      (id) => change((p) => (p.preset = id)),
    ),
  );
  const lengthGroups = $derived(
    one(
      LENGTHS.map((l) => ({ id: l.id, title: l.title, sub: l.minutes.join(" · ") + " min" })),
      routine.log.settings.length,
      (id) => {
        routine.log.settings.length = id;
        saveRoutine();
      },
    ),
  );

  let dice = $state();
  function reroll() {
    dice?.roll();
    change((p) => (p.preset = rollPreset(p.preset, p.scale)));
  }

  function start() {
    goto(startRoutine());
  }

  function again() {
    entry.block = 0;
    entry.elapsed = [0, 0, 0];
    start();
  }

  const dateLabel = $derived(
    new Date(`${routine.today}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }),
  );
</script>

<svelte:head>
  <title>Today's routine · Fretwise</title>
</svelte:head>

<section class="hero">
  <h1 class="fw-display">Today's routine</h1>
  <p class="fw-muted date">{dateLabel}{#if days} · {days} {days === 1 ? "day" : "days"} in a row{/if}</p>
</section>

{#if entry}
  <div class="settings">
    <Picker label="Key" value={prettyName(plan.key)} groups={keyGroups} columns={3} />
    <Picker label="Scale" value={SCALES.find((s) => s.id === plan.scale)?.title ?? ""} groups={scaleGroups} />
    <Picker label="Strings" value={setInfo?.short ?? ""} groups={setGroups} />
    <Picker label="Inversion" value={inversionTitle} groups={inversionGroups} />
    <Picker label="Length" value={lengthById(routine.log.settings.length).title} groups={lengthGroups} />
  </div>

  <ol class="plan">
    <li>
      <span class="minutes">{minutes[0]} min</span>
      <span class="what"><b>Legato</b> <span>Legato workout in {keyName}</span></span>
      <span class="fw-muted how">One pattern at a tempo where it's clean. Three clean passes in a row, then go up 10.</span>
    </li>
    <li>
      <span class="minutes">{minutes[1]} min</span>
      <span class="what"><b>Triads</b> <span>Through the key, strings {setInfo?.short}, {inversionTitle.toLowerCase()}</span></span>
      <span class="fw-muted how">The key's seven triads up the string set and back. Say each chord's name as you land on it.</span>
    </li>
    <li>
      <span class="minutes">{minutes[2]} min</span>
      <span class="what"><b>Progressions</b> <span>{preset.title} in {keyName}, triads</span></span>
      <span class="fw-muted how">Play it through twice with the triad shapes, then improvise over it.</span>
      <span class="pick">
        <button type="button" class="dice" aria-label="Roll another progression" title="Roll another progression" onclick={reroll}>
          <Dice bind:this={dice} />
        </button>
        <Picker label="Progression" value={preset.title} groups={progressionGroups} />
      </span>
    </li>
  </ol>

  <div class="actions">
    {#if running()}
      <button type="button" class="start" onclick={start}>Carry on</button>
      <button type="button" class="link" onclick={endRoutine}>End the routine</button>
    {:else if finished}
      <button type="button" class="start" onclick={again}>Start again</button>
    {:else}
      <button type="button" class="start" onclick={start}>{started ? "Carry on" : "Start"}</button>
    {/if}
  </div>

  {#if finished}
    <section class="done" aria-label="Today">
      {#each BLOCKS as block (block.id)}
        <div class="stat">
          <span class="fw-label">{block.title}</span>
          <b>{entry.bpm[block.id] ?? "–"}</b>
          <span class="fw-muted">BPM</span>
        </div>
      {/each}
      <div class="stat">
        <span class="fw-label">Practised</span>
        <b>{minutesPractised(entry)}</b>
        <span class="fw-muted">minutes</span>
      </div>
    </section>
  {/if}

  <section class="log" aria-labelledby="log-title">
    <h2 id="log-title">Tempo log <span>last two weeks</span></h2>
    <div class="charts">
      {#each charts as chart (chart.title)}
        <TempoChart title={chart.title} points={chart.points} />
      {/each}
    </div>
  </section>
{/if}

<style>
  .hero {
    padding-top: var(--space-12);
  }

  .date {
    margin: var(--space-2) 0 0;
    font-size: 15px;
  }

  .settings {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-top: var(--space-8);
  }

  .plan {
    display: flex;
    flex-direction: column;
    margin: var(--space-6) 0 0;
    padding: 0;
    list-style: none;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .plan li {
    display: grid;
    grid-template-columns: 72px 1fr auto;
    align-items: center;
    gap: var(--space-1) var(--space-4);
    padding: var(--space-4) var(--space-6);
  }

  .plan li + li {
    border-top: 1px solid var(--line);
  }

  .minutes {
    grid-row: span 2;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .what {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    font-family: var(--font-display);
    font-size: 18px;
  }

  .what b {
    font-weight: 600;
    color: var(--ink);
  }

  .what span {
    color: var(--ink-muted);
    font-weight: 500;
  }

  .how {
    grid-column: 2;
    font-size: 14px;
  }

  .pick {
    grid-column: 3;
    grid-row: 1 / span 2;
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .dice {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    box-sizing: border-box;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: #f1ece3;
    cursor: pointer;
    flex: none;
  }

  .dice:hover {
    border-color: var(--line-control);
  }

  .dice:focus-visible,
  .start:focus-visible,
  .link:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-6);
    margin-top: var(--space-6);
  }

  .start {
    min-width: 160px;
    height: 52px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--accent);
    color: #fff;
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    cursor: pointer;
  }

  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-muted);
    font: inherit;
    font-size: 15px;
    text-decoration: underline;
    cursor: pointer;
  }

  .done {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: var(--space-3);
    margin-top: var(--space-8);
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
    font-size: 36px;
    line-height: 40px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .log {
    margin-top: var(--space-12);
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
    margin-left: var(--space-2);
    font-size: 15px;
    font-weight: 500;
    letter-spacing: 0;
    color: var(--ink-muted);
  }

  .charts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-3);
  }

  @media (max-width: 720px) {
    .plan li {
      grid-template-columns: 1fr;
    }

    .minutes,
    .how,
    .pick {
      grid-column: 1;
      grid-row: auto;
    }
  }
</style>
