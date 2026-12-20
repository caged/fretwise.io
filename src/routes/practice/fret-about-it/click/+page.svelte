<script>
  /**
   * Beat the Click: a metronome ticks and each question must be answered
   * before the 4th beat ends. Five right in a row raise the tempo 10 BPM;
   * a miss drops it 10. After every answer the key is shown with the
   * answer lit, for about two seconds, before the next question.
   */
  import { getContext, onDestroy, onMount } from "svelte";
  import TopBar from "$lib/practice/TopBar.svelte";
  import DiceButton from "$lib/practice/DiceButton.svelte";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import PlayButton from "$lib/practice/player/PlayButton.svelte";
  import BeatDots from "$lib/practice/player/BeatDots.svelte";
  import AnswerRow from "$lib/practice/fret/AnswerRow.svelte";
  import ModePicker from "$lib/practice/fret/ModePicker.svelte";
  import { practiceKeys } from "$lib/practice/keys.js";
  import { roll } from "$lib/practice/roll.js";
  import { KEYS, TOPICS, answerView, chordMidi, keyLabel, randomQuestion } from "$lib/practice/fret/questions.js";
  import { best, load, record, save, weakest } from "$lib/practice/fret/progress.js";

  const { player } = getContext("app");

  const START_BPM = 60;
  const MIN_BPM = 40;
  const MAX_BPM = 240;
  const BEATS = 4;
  const RUN = 5;
  /** How long the answer screen stays up, at least. */
  const SHOW_MS = 2000;

  const KEY_SETS = [
    { id: "all", title: "All 24" },
    { id: "major", title: "Major keys" },
    { id: "minor", title: "Minor keys" },
    { id: "weak", title: "My weak keys" },
  ];

  let topic = $state("all");
  let keySet = $state("all");
  /** Keys named in the link (the start page's weak-key drill). */
  let linkKeys = $state(null);

  let progress = $state(load());
  let running = $state(false);
  let bpm = $state(START_BPM);
  let beat = $state(-1);
  let run = $state(0);
  let score = $state(0);
  let delta = $state(0);
  let question = $state(null);
  /** The picked choice, or -1 when time ran out; null while asking. */
  let picked = $state(null);
  let shownAt = 0;

  const view = $derived(question && picked !== null ? answerView(question) : null);
  const right = $derived(question && picked === question.answer);
  const topicTitle = $derived(topic === "all" ? "All topics" : TOPICS.find((t) => t.id === topic).title);

  const keyPool = $derived.by(() => {
    if (linkKeys) return linkKeys;
    if (keySet === "major" || keySet === "minor") return KEYS.filter((k) => k.scale === keySet).map((k) => k.id);
    if (keySet === "weak") return weakest(progress, 8, 1);
    return null;
  });
  const keyTitle = $derived(linkKeys ? `${linkKeys.length} weak keys` : KEY_SETS.find((k) => k.id === keySet).title);

  const topicGroups = $derived([
    {
      options: [{ id: "all", title: "All topics" }, ...TOPICS],
      selected: topic,
      onselect: (id) => {
        topic = id;
        reset();
      },
    },
  ]);
  const keyGroups = $derived([
    {
      options: KEY_SETS,
      selected: linkKeys ? "" : keySet,
      onselect: (id) => {
        keySet = id;
        linkKeys = null;
        reset();
      },
    },
  ]);

  function ask() {
    question = randomQuestion({ topics: topic === "all" ? null : [topic], keys: keyPool });
    picked = null;
    beat = 0;
  }

  // ---- the clock ----

  let timer = 0;
  let nextAt = 0;
  const beatMs = () => 60000 / bpm;

  function tick() {
    if (!running) return;
    if (picked !== null && performance.now() - shownAt >= SHOW_MS) ask();
    // The click keeps time through the answer screen too.
    player.click({ accent: picked === null && beat === 0 });
    nextAt += beatMs();
    timer = setTimeout(advance, Math.max(0, nextAt - performance.now()));
  }

  function advance() {
    if (!running) return;
    if (picked === null) {
      if (beat >= BEATS - 1) {
        answer(-1);
      } else {
        beat += 1;
      }
    }
    tick();
  }

  function start() {
    if (!question) ask();
    running = true;
    nextAt = performance.now();
    tick();
  }

  function pause() {
    running = false;
    clearTimeout(timer);
  }

  const toggle = () => (running ? pause() : start());

  function reset() {
    pause();
    question = null;
    picked = null;
    beat = -1;
    run = 0;
    score = 0;
    delta = 0;
    bpm = START_BPM;
  }

  function answer(index) {
    if (!question || picked !== null || !running) return;
    picked = index;
    shownAt = performance.now();
    const ok = index === question.answer;
    progress = record(progress, question.key.id, ok);
    if (ok) {
      score += 1;
      run += 1;
      delta = 0;
      if (run === RUN) {
        run = 0;
        bpm = Math.min(MAX_BPM, bpm + 10);
        delta = 10;
      }
    } else {
      run = 0;
      const was = bpm;
      bpm = Math.max(MIN_BPM, bpm - 10);
      delta = bpm - was;
    }
    progress = best(progress, "click", bpm);
    save(progress);
    if (question.chord) player.play(chordMidi(question.chord), 15);
  }

  function onkey(event) {
    if (/^[1-4]$/.test(event.key) && question && picked === null && running) {
      event.preventDefault();
      answer(Number(event.key) - 1);
      return;
    }
    practiceKeys({ toggle })(event);
  }

  function reroll() {
    const next = roll({ topic }, { topic: TOPICS.map((t) => t.id) });
    topic = next.topic;
    reset();
  }

  onMount(() => {
    progress = load();
    const keys = new URLSearchParams(window.location.search).get("keys");
    const ids = keys?.split(",").filter((id) => KEYS.some((k) => k.id === id));
    if (ids?.length) linkKeys = ids;
  });

  onDestroy(() => clearTimeout(timer));
</script>

<svelte:head>
  <title>Beat the Click · Fret About It · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={onkey} />

<TopBar scroll>
  <DiceButton label="Roll a random topic" onroll={reroll} />
  <ModePicker mode="click" />
  <Picker label="Topic" value={topicTitle} groups={topicGroups} />
  <Picker label="Keys" value={keyTitle} groups={keyGroups} />
</TopBar>

<main class="stage">
  <div class="top">
    <section class="player" aria-label="Player">
      <PlayButton playing={running} onclick={toggle} />
      <BeatDots beat={picked === null ? beat : -1} />
      <span class="divider" aria-hidden="true"></span>
      <span class="stat">
        <b>{bpm}</b>
        <span>BPM{#if delta}&nbsp;<em class:up={delta > 0}>{delta > 0 ? `+${delta}` : `−${-delta}`}</em>{/if}</span>
      </span>
      <span class="run">
        <span class="pips" role="img" aria-label="{run} of {RUN} toward the next +10 BPM">
          {#each Array(RUN) as _, i (i)}<i class:on={i < run}></i>{/each}
        </span>
        <span class="small">next +10</span>
      </span>
      <span class="divider" aria-hidden="true"></span>
      <span class="stat"><b>{score}</b><span>score</span></span>
      <span class="stat"><b>{progress.best.click ?? "–"}</b><span>best BPM</span></span>
    </section>
  </div>

  <section class="card" aria-live="polite">
    {#if !question}
      <div class="intro">
        <h1 class="q">Beat the Click</h1>
        <p>Answer before the 4th beat. Five right in a row adds 10 BPM, a miss drops 10.</p>
        <button type="button" class="go" onclick={start}>Start</button>
      </div>
    {:else}
      {#if picked === null}
        <div class="window" aria-hidden="true">
          {#each Array(BEATS) as _, i (i)}<i class:on={i <= beat}></i>{/each}
        </div>
      {/if}
      <div class="ask">
        <span class="context">{question.context}</span>
        <h1 class="q">{question.prompt}</h1>
      </div>
      <div class="choices">
        {#each question.choices as choice, i (choice)}
          <button
            type="button"
            class="choice"
            class:is-right={picked !== null && i === question.answer}
            class:is-wrong={picked === i && i !== question.answer}
            class:is-dim={picked !== null && i !== question.answer && i !== picked}
            disabled={picked !== null || !running}
            onclick={() => answer(i)}>
            <kbd>{i + 1}</kbd>{choice}
          </button>
        {/each}
      </div>
      {#if view}
        <div class="explain">
          {#if picked === -1}<p class="late">Too slow. It's {question.choices[question.answer]}.</p>{/if}
          <AnswerRow cells={view.cells} label={keyLabel(question.key)} />
          {#if view.line}<p class="line">{view.line}</p>{/if}
        </div>
      {/if}
    {/if}
  </section>
</main>

<style>
  .stage {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-height: calc(100vh - 77px);
    box-sizing: border-box;
    padding: var(--space-6) var(--space-12) var(--space-12);
    background: var(--surface-subtle);
  }

  .top {
    display: flex;
    justify-content: flex-end;
  }

  .player {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
    box-sizing: border-box;
    padding: var(--space-4) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .divider {
    width: 1px;
    align-self: stretch;
    background: var(--line);
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 58px;
  }

  .stat b {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .stat span,
  .small {
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  .stat em {
    font-style: normal;
    font-weight: 600;
    color: var(--accent-ink, var(--accent));
  }

  .run {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .pips {
    display: flex;
    gap: 6px;
  }

  .pips i {
    display: block;
    width: 14px;
    height: 14px;
    border-radius: 4px;
    background: var(--line);
  }

  .pips i.on {
    background: var(--accent);
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-8);
    padding: var(--space-12);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .window {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    width: 100%;
    max-width: 760px;
  }

  .window i {
    height: 6px;
    border-radius: 3px;
    background: var(--line);
  }

  .window i.on {
    background: var(--accent);
  }

  .ask,
  .intro {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    text-align: center;
  }

  .intro p {
    max-width: 440px;
    margin: 0;
    color: var(--ink-body);
  }

  .context {
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 14px;
    border-radius: var(--radius-pill);
    background: var(--surface-subtle);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink-body);
  }

  .q {
    margin: 0;
    font-family: var(--font-display);
    font-size: 44px;
    line-height: 52px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  .go {
    height: 52px;
    margin-top: var(--space-3);
    padding: 0 var(--space-8);
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    cursor: pointer;
  }

  .choices {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
    width: 100%;
    max-width: 760px;
  }

  .choice {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 96px;
    padding: 0 var(--space-2);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-lg);
    background: var(--surface);
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
    touch-action: manipulation;
  }

  .choice:disabled {
    cursor: default;
  }

  .choice:not(:disabled):hover {
    border-color: var(--line-control);
  }

  .choice kbd {
    position: absolute;
    left: 12px;
    top: 10px;
    font-family: var(--font-body);
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }

  .choice.is-right {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .choice.is-wrong {
    border: 2px solid var(--accent);
    color: var(--ink-muted);
    text-decoration: line-through;
    text-decoration-thickness: 2px;
  }

  .choice.is-dim {
    color: var(--line-control);
    border-color: var(--line);
  }

  .choice:focus-visible,
  .go:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .explain {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    max-width: 760px;
    padding-top: var(--space-6);
    border-top: 1px solid var(--line);
  }

  .line,
  .late {
    margin: 0;
    color: var(--ink-body);
  }

  .late {
    font-family: var(--font-display);
    font-weight: 600;
    color: var(--ink);
  }

  @media (max-width: 720px) {
    .stage {
      gap: var(--space-4);
      padding: var(--space-4) var(--space-4) var(--space-8);
    }

    .player {
      width: 100%;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
    }

    .divider {
      display: none;
    }

    .stat {
      min-width: 40px;
    }

    .stat b {
      font-size: 18px;
      line-height: 22px;
    }

    .card {
      gap: var(--space-6);
      padding: var(--space-6) var(--space-4);
    }

    .q {
      font-size: 30px;
      line-height: 36px;
    }

    .choices {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .choice {
      height: 76px;
      font-size: 24px;
    }
  }
</style>
