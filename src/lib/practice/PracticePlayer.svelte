<script>
  /**
   * The Practice page while a session plays: transport, the routine's stages,
   * the chords of the line that's playing, and the whole session as tab with
   * the playhead on it.
   */
  import { tick } from "svelte";
  import ChordDiagram from "../ui/ChordDiagram.svelte";
  import Icon from "./Icon.svelte";
  import TabLine from "./TabLine.svelte";
  import { prettyName } from "../theory.js";
  import { presetById, keyFor } from "./progressions.js";
  import { STYLE_TITLES } from "./voicings.js";
  import { STAGES, STRUM_PATTERNS, ARPEGGIO_PATTERNS, MIXED_PATTERNS, SLOTS } from "./session.js";

  let {
    settings,
    session,
    bpm = $bindable(),
    click = $bindable(),
    countIn = $bindable(),
    loop = $bindable(),
    position = null,
    bar: currentIndex = 0,
    playing = false,
    ontoggle,
    onstop,
    onseek,
    onsetup,
  } = $props();

  const preset = $derived(presetById(settings.preset));
  const key = $derived(keyFor(settings.key, preset));
  const title = $derived(
    preset.mode === "blues"
      ? `${preset.title} in ${prettyName(key.tonic)}`
      : `${preset.title} in ${prettyName(key.name)}`,
  );

  const bars = $derived(session.bars);
  const current = $derived(bars[currentIndex] ?? bars[0]);
  const countingIn = $derived(Boolean(position?.countIn));
  const enabled = $derived(STAGES.filter((stage) => settings.stages[stage.id].on));
  const stageMeta = $derived(enabled.map((s) => s.title.toLowerCase()).join(", "));

  const patternTitle = (stageId) => {
    const id = settings.stages[stageId].pattern;
    if (stageId === "strum") return STRUM_PATTERNS.find((p) => p.id === id).title;
    if (stageId === "arpeggio") return ARPEGGIO_PATTERNS.find((p) => p.id === id).short;
    return MIXED_PATTERNS.find((p) => p.id === id).title;
  };

  const stageTitle = (id) => STAGES.find((s) => s.id === id).title;

  const status = $derived(
    countingIn
      ? `Count-in, beat ${position.beat + 1}`
      : current
        ? `${stageTitle(current.stage)}, pass ${current.stagePass + 1} of ${current.stagePasses}`
        : "",
  );

  const beat = $derived(position && playing ? position.beat : -1);

  /** Progress through each stage, 0–1. */
  const stages = $derived(
    STAGES.map((stage) => {
      const own = bars.filter((b) => b.stage === stage.id);
      const on = settings.stages[stage.id].on && own.length > 0;
      if (!on || !current) return { ...stage, on, first: null, done: 0, state: "off" };
      const first = own[0].index;
      const last = own.at(-1).index;
      let done = 0;
      if (current.index > last) done = 1;
      else if (current.index >= first) {
        const within = position && !countingIn ? (position.slot + position.progress) / SLOTS : 0;
        done = (current.index - first + within) / own.length;
      }
      const state = current.index > last ? "done" : current.index >= first ? "now" : "next";
      return { ...stage, on, first, done, state };
    }),
  );

  const lines = $derived(session.lines);
  const lineIndex = $derived(lines.findIndex((line) => line.bars.some((b) => b.index === current?.index)));
  const line = $derived(lines[lineIndex]);

  const playhead = $derived(
    position && !countingIn ? { bar: position.bar, slots: position.slot + position.progress } : null,
  );
  const pausedHead = $derived({ bar: current?.index ?? 0, slots: 0 });


  // The heads-up when a new stage starts, with a way back to the last one.
  const firstStage = $derived(enabled[0]?.id);
  const banner = $derived.by(() => {
    if (!current || current.stage === firstStage || current.stagePass !== 0) return null;
    const previous = enabled[enabled.findIndex((s) => s.id === current.stage) - 1];
    const back = previous ? { label: `Repeat ${previous.id === "strum" ? "strumming" : "arpeggios"}`, stage: previous.id } : null;
    const number = enabled.findIndex((s) => s.id === current.stage) + 1;
    if (current.stage === "arpeggio") {
      const how = {
        updown: "bass note on the beat, then up the top strings and back down in eighth notes",
        up: "bass note on the beat, then up the top strings in eighth notes",
        travis: "the thumb alternates bass strings on the beat while the fingers pick the top strings between",
      }[settings.stages.arpeggio.pattern];
      return { number, title: "Now arpeggios", text: `Same chords, one string at a time: ${how}.`, back };
    }
    const how = settings.stages.mixed.pattern === "random" ? "at random, bar by bar" : "every other bar";
    return { number, title: "Now mix them", text: `Strumming and arpeggios swap ${how}. The tab marks each bar.`, back };
  });

  function startOf(stageId) {
    return bars.find((b) => b.stage === stageId)?.index ?? 0;
  }

  // Keep the line that's playing in view as the music moves down the page.
  let tabEl = $state();
  let lastLine = -1;
  $effect(() => {
    const index = lineIndex;
    if (!playing || index === lastLine || !tabEl) {
      lastLine = index;
      return;
    }
    lastLine = index;
    tick().then(() => {
      const el = tabEl.querySelector(`[data-line="${index}"]`);
      if (!el) return;
      const box = el.getBoundingClientRect();
      if (box.top >= 0 && box.bottom <= window.innerHeight) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    });
  });

  const nudgeTempo = (delta) => (bpm = Math.max(40, Math.min(200, bpm + delta)));

  const lineLabel = (l) => {
    const first = l.bars[0].index + 1;
    const last = l.bars.at(-1).index + 1;
    const pass = l.stage === "mixed" ? "" : `Pass ${l.stagePass + 1} of ${l.stagePasses} · `;
    const set = l.bars[0].voicing.set && settings.style === "triads" ? `${l.bars[0].voicing.set.toLowerCase()} · ` : "";
    return `${pass}${set}bars ${first}–${last}`;
  };
</script>

<header class="head">
  <div class="head-main">
    <p class="crumbs">
      <button type="button" class="crumb-link" onclick={onsetup}>Practice</button> / Progressions
    </p>
    <h1 class="title">{title}</h1>
    <div class="meta">
      <span class="fw-tag">{STYLE_TITLES[settings.style]}</span>
      <span class="fw-tag">{bpm} BPM</span>
      <span class="fw-muted">{bars.length} bars · {stageMeta}</span>
    </div>
  </div>
  <button type="button" class="cs-btn cs-btn--secondary" onclick={onsetup}><Icon name="edit" /> Change setup</button>
</header>

<div class="transport" role="group" aria-label="Playback">
  <div class="transport-main">
    <button type="button" class="fw-play" aria-label={playing ? "Pause" : "Play"} onclick={ontoggle}>
      <Icon name={playing ? "pause" : "play"} size={22} />
    </button>
    <button type="button" class="fw-icon-btn" aria-label="Stop and go back to bar 1" onclick={onstop}><Icon name="stop" /></button>
    <div class="where" aria-live="polite">
      <span class="where-bar">Bar {(current?.index ?? 0) + 1} of {bars.length}</span>
      <span class="fw-muted">{status}</span>
    </div>
    <div class="beats" aria-hidden="true">
      {#each Array(4) as _, i (i)}
        <span class="beat" class:is-on={i === beat} class:is-past={beat >= 0 && i < beat}></span>
      {/each}
    </div>
  </div>
  <div class="tempo">
    <label for="play-tempo" class="fw-label">Tempo</label>
    <button type="button" class="fw-icon-btn fw-icon-btn--sm" aria-label="Slower" onclick={() => nudgeTempo(-5)}><Icon name="minus" /></button>
    <input id="play-tempo" class="fw-range" type="range" min="40" max="200" bind:value={bpm} />
    <button type="button" class="fw-icon-btn fw-icon-btn--sm" aria-label="Faster" onclick={() => nudgeTempo(5)}><Icon name="plus" /></button>
    <span class="bpm">{bpm} BPM</span>
  </div>
  <div class="toggles">
    <button type="button" class="fw-toggle" aria-pressed={click} onclick={() => (click = !click)}><Icon name="metronome" /> Click</button>
    <button type="button" class="fw-toggle" aria-pressed={countIn} onclick={() => (countIn = !countIn)}><Icon name="timer" /> Count-in</button>
    <button type="button" class="fw-toggle" aria-pressed={loop} onclick={() => (loop = !loop)}><Icon name="loop" /> Loop</button>
  </div>
</div>

{#if banner}
  <div class="banner" role="status">
    <span class="banner-number">{banner.number}</span>
    <div class="banner-text">
      <p class="banner-title">{banner.title}</p>
      <p>{banner.text}</p>
    </div>
    {#if banner.back}
      <button type="button" class="cs-btn cs-btn--secondary" onclick={() => onseek(startOf(banner.back.stage))}>{banner.back.label}</button>
    {/if}
  </div>
{/if}

<ol class="stages">
  {#each stages as stage, i (stage.id)}
    <li class:is-off={!stage.on}>
      <button type="button" class="stage" disabled={!stage.on} onclick={() => onseek(stage.first)}>
        <span class="stage-head">
          {#if stage.state === "done"}
            <span class="stage-icon is-done"><Icon name="check" size={14} /></span>
          {:else}
            <span class="stage-icon" class:is-now={stage.state === "now"}>{i + 1}</span>
          {/if}
          <span class="stage-title">{stage.title}</span>
          {#if stage.state === "now"}<span class="fw-tag fw-tag--accent">Now</span>{/if}
          {#if !stage.on}<span class="fw-tag">Off</span>{/if}
        </span>
        <span class="track"><span style="width: {stage.done * 100}%"></span></span>
        <span class="fw-muted">
          {#if stage.on}{patternTitle(stage.id)} · ×{settings.stages[stage.id].passes}{:else}Skipped{/if}
        </span>
      </button>
    </li>
  {/each}
</ol>

{#if line}
  <section class="chords" aria-labelledby="chords-title">
    <h2 id="chords-title">Chords in this line</h2>
    <div class="chord-grid" style="--cols: {line.bars.length}">
      {#each line.bars as bar (bar.index)}
        {@const isNow = bar.index === current.index}
        {@const isNext = bar.index === current.index + 1}
        <button type="button" class="chord-card" class:is-now={isNow} onclick={() => onseek(bar.index)} aria-label="Play from bar {bar.index + 1}, {prettyName(bar.chord)}">
          <span class="chord-head">
            <span class="chord-name">{prettyName(bar.chord)}</span>
            {#if isNow}<span class="fw-tag fw-tag--accent">Now</span>{:else if isNext}<span class="fw-tag">Next</span>{/if}
          </span>
          <span class="chord-diagram">
            <ChordDiagram shape={bar.voicing.shape} label="{prettyName(bar.chord)}, {bar.voicing.label}" />
          </span>
          <span class="fw-muted">
            Bar {bar.index + 1}{#if settings.style !== "open" || bar.voicing.label !== "Open"} · {bar.voicing.label}{/if}{#if bar.voicing.set}, {bar.voicing.set.toLowerCase()}{/if}
          </span>
        </button>
      {/each}
    </div>
  </section>
{/if}

<section class="tab" aria-labelledby="tab-title" bind:this={tabEl}>
  <div class="tab-head">
    <h2 id="tab-title">Tab</h2>
    <span class="fw-muted">Arrows show strum direction · click a bar to play from it</span>
  </div>
  {#each lines as l, i (i)}
    {@const state = i < lineIndex ? "done" : i === lineIndex ? "now" : "next"}
    <div class="line" class:is-done={state === "done"} data-line={i}>
      <p class="line-head">
        <span class="line-stage">{stageTitle(l.stage)}</span>
        {#if state === "now" && playing}<span class="fw-tag fw-tag--accent">Playing</span>{/if}
        <span class="fw-muted">{lineLabel(l)}{state === "done" ? " · done" : ""}</span>
      </p>
      <TabLine
        bars={l.bars}
        playhead={state === "now" ? (playhead ?? pausedHead) : null}
        showTechnique={settings.style === "mix" || l.stage === "mixed"}
        label="{stageTitle(l.stage)}, {lineLabel(l)}"
        {onseek} />
    </div>
  {/each}
</section>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-6);
    padding-top: var(--space-12);
  }

  .head-main {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }

  .crumbs {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    color: var(--ink);
  }

  .crumb-link {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-body);
    text-decoration: underline;
    cursor: pointer;
  }

  .crumb-link:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 44px;
    line-height: 48px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .meta .fw-muted {
    margin-left: var(--space-2);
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

  /* Keep the controls in reach while the tab scrolls, where there's room. */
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
    min-width: 140px;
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

  .beat.is-past {
    background: var(--ink-muted);
  }

  .tempo .fw-range {
    width: 120px;
  }

  .bpm {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    min-width: 64px;
  }

  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-6);
    margin-top: var(--space-6);
    padding: var(--space-4) var(--space-6);
    border-radius: var(--radius-lg);
    background: var(--accent-soft);
  }

  .banner-number,
  .stage-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 50%;
    font-family: var(--font-display);
    font-weight: 600;
  }

  .banner-number {
    width: 32px;
    height: 32px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 14px;
  }

  .banner-text {
    flex: 1 1 320px;
    min-width: 0;
  }

  .banner-text p {
    margin: 0;
    font-size: 16px;
    line-height: 22px;
    color: var(--ink);
  }

  .banner-title {
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 18px !important;
  }

  .stages {
    list-style: none;
    margin: var(--space-8) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--space-6);
  }

  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
    font: inherit;
    color: inherit;
  }

  .stage:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .stage:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
    border-radius: var(--radius-xs);
  }

  .stage-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .stage-icon {
    width: 22px;
    height: 22px;
    font-size: 12px;
    border: 1.5px solid var(--line-control);
    box-sizing: border-box;
    color: var(--ink-body);
  }

  .stage-icon.is-now {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }

  .stage-icon.is-done {
    border-color: var(--surface-inverse);
    background: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .stage-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }

  .track {
    display: block;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
    overflow: hidden;
  }

  .track span {
    display: block;
    height: 100%;
    background: var(--accent);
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

  .chords {
    margin-top: var(--space-12);
  }

  .chord-grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--space-4);
    margin-top: var(--space-4);
  }

  @media (max-width: 767px) {
    .chord-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .chord-card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
    text-align: left;
    font: inherit;
    color: inherit;
    cursor: pointer;
    min-width: 0;
  }

  .chord-card:hover {
    border-color: var(--line-control);
  }

  .chord-card.is-now {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }

  .chord-card:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .chord-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .chord-name {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 600;
    color: var(--ink);
  }

  .chord-diagram {
    display: block;
    width: 100%;
    max-width: 120px;
    margin: 0 auto;
  }

  .tab {
    margin-top: var(--space-12);
    padding-top: var(--space-8);
    border-top: 1px solid var(--line);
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

  .line.is-done {
    opacity: 0.6;
  }

  .line-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin: 0 0 var(--space-2);
  }

  .line-stage {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
