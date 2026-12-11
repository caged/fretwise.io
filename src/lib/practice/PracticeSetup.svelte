<script>
  /**
   * The Practice page's setup screen: key and progression, voicing, the
   * routine of strum → arpeggio → mixed, tempo and click, with a summary
   * of the session and a tab preview of its first pass.
   */
  import ChordDiagram from "../ui/ChordDiagram.svelte";
  import Icon from "./Icon.svelte";
  import MiniTab from "./MiniTab.svelte";
  import TabLine from "./TabLine.svelte";
  import { ROOTS, prettyName } from "../theory.js";
  import { PRESETS, MODE_LABELS, presetById, progressionChords, keyFor } from "./progressions.js";
  import {
    VOICING_STYLES,
    STYLE_TITLES,
    openVoicing,
    barreVoicing,
    nearestTriad,
    triadInversion,
    TRIAD_SETS,
  } from "./voicings.js";
  import {
    STAGES,
    STRUM_PATTERNS,
    ARPEGGIO_PATTERNS,
    MIXED_PATTERNS,
    barsDuration,
    clock,
  } from "./session.js";

  let {
    settings = $bindable(),
    bpm = $bindable(),
    click = $bindable(),
    countIn = $bindable(),
    loop = $bindable(),
    session,
    listening = false,
    playhead = null,
    onstart,
    onlisten,
  } = $props();

  const MIN_PASSES = 1;
  const MAX_PASSES = 8;
  const PATTERNS = { strum: STRUM_PATTERNS, arpeggio: ARPEGGIO_PATTERNS, mixed: MIXED_PATTERNS };

  const preset = $derived(presetById(settings.preset));
  const key = $derived(keyFor(settings.key, preset));
  const keyLine = $derived(`${prettyName(key.name)} · ${key.scale.map(prettyName).join(" ")}`);

  /** The key's home chord, to show each voicing style on. */
  const tonicChord = $derived(key.tonic + (preset.mode === "minor" ? "m" : preset.mode === "blues" ? "7" : ""));
  const stylePreviews = $derived({
    triads: TRIAD_SETS.map((set) => nearestTriad(tonicChord, null, set)),
    inversions: ["root", "first", "second"].map((inv) => triadInversion(tonicChord, inv)),
    open: [openVoicing(tonicChord)],
    barre: [barreVoicing(tonicChord)],
    mix: [openVoicing(tonicChord), nearestTriad(tonicChord), barreVoicing(tonicChord)],
  });

  // One diagram per chord of the first pass.
  const firstPass = $derived(session.bars.filter((bar) => bar.pass === 0));
  const summaryChords = $derived([...new Map(firstPass.map((bar) => [bar.chord, bar.voicing])).values()]);

  const routineLine = $derived(
    STAGES.filter((stage) => settings.stages[stage.id].on)
      .map((stage, i) => `${i ? stage.title.toLowerCase() : stage.title} ×${settings.stages[stage.id].passes}`)
      .join(", ") || "Nothing on",
  );

  const previewLines = $derived(session.lines.filter((line) => line.bars[0].pass === 0));
  const previewLine = $derived(previewLines[0]);
  const previewMeta = $derived.by(() => {
    if (!previewLine) return "";
    const style = STYLE_TITLES[settings.style].toLowerCase();
    if (previewLine.stage === "arpeggio") {
      const p = ARPEGGIO_PATTERNS.find((x) => x.id === settings.stages.arpeggio.pattern);
      return `Arpeggio: ${p.short.toLowerCase()}, ${style}`;
    }
    const p = STRUM_PATTERNS.find((x) => x.id === settings.stages.strum.pattern);
    return `Strum pattern ${p.title}, ${style}`;
  });

  const anyStage = $derived(STAGES.some((stage) => settings.stages[stage.id].on));

  function passes(stageId, delta) {
    const stage = settings.stages[stageId];
    stage.passes = Math.max(MIN_PASSES, Math.min(MAX_PASSES, stage.passes + delta));
  }

  const nudgeTempo = (delta) => (bpm = Math.max(40, Math.min(200, bpm + delta)));
</script>

<section class="hero">
  <p class="eyebrow">Practice</p>
  <h1 class="fw-display">Chord progressions</h1>
  <p class="fw-lead">
    Pick a key and a progression. Fretwise plays it strummed, then as arpeggios, then mixes the two, with the
    tab and chord names in front of you.
  </p>
</section>

<div class="layout">
  <div class="steps">
    <section aria-labelledby="step-key">
      <div class="step-head">
        <h2 id="step-key"><span>1</span> Key and progression</h2>
        <p>Chord names follow the key. Minor and blues progressions switch the key to minor or dominant chords for you.</p>
      </div>
      <div class="key-row">
        <div class="fw-field">
          <label for="practice-key">Key</label>
          <select id="practice-key" class="fw-select" bind:value={settings.key}>
            {#each ROOTS as root (root)}
              <option value={root}>{prettyName(root)}</option>
            {/each}
          </select>
        </div>
        <span class="fw-muted key-line">{keyLine}</span>
      </div>
      <div class="grid grid--3">
        {#each PRESETS as option (option.id)}
          <button
            type="button"
            class="fw-option"
            aria-pressed={settings.preset === option.id}
            onclick={() => (settings.preset = option.id)}>
            <span class="option-head">
              <span class="option-title">{option.title}</span>
              <span class="fw-tag">{MODE_LABELS[option.mode]}</span>
            </span>
            <span class="option-chords">{progressionChords(settings.key, option).map(prettyName).join(" · ")}</span>
            <span class="fw-muted">{option.blurb}</span>
          </button>
        {/each}
      </div>
    </section>

    <section aria-labelledby="step-voicing">
      <div class="step-head">
        <h2 id="step-voicing"><span>2</span> Voicing</h2>
        <p>How each chord is fingered. Shown here for {prettyName(tonicChord)}.</p>
      </div>
      <div class="grid grid--5">
        {#each VOICING_STYLES as style (style.id)}
          <button
            type="button"
            class="fw-option voicing"
            aria-pressed={settings.style === style.id}
            onclick={() => (settings.style = style.id)}>
            <span class="voicing-title">{style.title}</span>
            <MiniTab voicings={stylePreviews[style.id]} label="{style.title} for {prettyName(tonicChord)}" />
            <span class="fw-muted">{style.blurb}</span>
          </button>
        {/each}
      </div>
    </section>

    <section aria-labelledby="step-routine">
      <div class="step-head">
        <h2 id="step-routine"><span>3</span> Routine</h2>
        <p>Stages play in order. Turn one off to skip it.</p>
      </div>
      {#each STAGES as stage, i (stage.id)}
        {@const config = settings.stages[stage.id]}
        <div class="stage-row" class:is-off={!config.on}>
          <span class="stage-number">{i + 1}</span>
          <div class="stage-text">
            <span class="stage-title">{stage.title}</span>
            <span class="fw-muted">{stage.blurb}</span>
          </div>
          <select class="fw-select" aria-label="{stage.title} pattern" bind:value={config.pattern} disabled={!config.on}>
            {#each PATTERNS[stage.id] as pattern (pattern.id)}
              <option value={pattern.id}>{pattern.title}</option>
            {/each}
          </select>
          <div class="passes" role="group" aria-label="{stage.title} passes">
            <button
              type="button"
              class="fw-icon-btn fw-icon-btn--sm"
              aria-label="Fewer passes"
              disabled={!config.on || config.passes <= MIN_PASSES}
              onclick={() => passes(stage.id, -1)}><Icon name="minus" /></button>
            <span aria-live="polite">×{config.passes}</span>
            <button
              type="button"
              class="fw-icon-btn fw-icon-btn--sm"
              aria-label="More passes"
              disabled={!config.on || config.passes >= MAX_PASSES}
              onclick={() => passes(stage.id, 1)}><Icon name="plus" /></button>
          </div>
          <input type="checkbox" class="fw-switch" role="switch" aria-label="Include {stage.title.toLowerCase()}" bind:checked={config.on} />
        </div>
      {/each}
    </section>

    <section aria-labelledby="step-tempo">
      <div class="step-head">
        <h2 id="step-tempo"><span>4</span> Tempo and click</h2>
        <p>Start slow. You can change both while it plays.</p>
      </div>
      <div class="tempo">
        <label for="setup-tempo" class="fw-label">Tempo</label>
        <button type="button" class="fw-icon-btn fw-icon-btn--sm" aria-label="Slower" onclick={() => nudgeTempo(-5)}><Icon name="minus" /></button>
        <input id="setup-tempo" class="fw-range" type="range" min="40" max="200" bind:value={bpm} />
        <button type="button" class="fw-icon-btn fw-icon-btn--sm" aria-label="Faster" onclick={() => nudgeTempo(5)}><Icon name="plus" /></button>
        <span class="bpm">{bpm} BPM</span>
      </div>
      <div class="switches">
        <label><input type="checkbox" class="fw-switch" role="switch" bind:checked={click} /><span class="fw-label">Click track</span></label>
        <label><input type="checkbox" class="fw-switch" role="switch" bind:checked={countIn} /><span class="fw-label">One-bar count-in</span></label>
        <label><input type="checkbox" class="fw-switch" role="switch" bind:checked={loop} /><span class="fw-label">Loop</span></label>
      </div>
    </section>
  </div>

  <aside class="summary" aria-label="Session summary">
    <div>
      <p class="fw-muted summary-eyebrow">Your session</p>
      <p class="summary-title">{preset.title} in {prettyName(key.tonic)}</p>
    </div>
    <div class="summary-chords">
      {#each summaryChords as voicing (voicing.name)}
        <div class="summary-chord">
          <span>{prettyName(voicing.name)}</span>
          <ChordDiagram shape={voicing.shape} label="{prettyName(voicing.name)} chord diagram" />
        </div>
      {/each}
    </div>
    <dl>
      <dt>Voicing</dt>
      <dd>{STYLE_TITLES[settings.style]}</dd>
      <dt>Routine</dt>
      <dd>{routineLine}</dd>
      <dt>Length</dt>
      <dd>{session.bars.length} bars, about {clock(barsDuration(session.bars.length, bpm))}</dd>
      <dt>Tempo</dt>
      <dd>{bpm} BPM, click {click ? "on" : "off"}</dd>
    </dl>
    <div class="summary-actions">
      <button type="button" class="cs-btn cs-btn--primary cs-btn--lg" disabled={!anyStage} onclick={onstart}>
        <Icon name="play" size={14} /> Start practice
      </button>
      <button type="button" class="cs-btn cs-btn--secondary" disabled={!anyStage} onclick={onlisten}>
        {listening ? "Stop listening" : "Listen first"}
      </button>
    </div>
  </aside>
</div>

{#if previewLine}
  <section class="preview" aria-labelledby="preview-title">
    <div class="preview-head">
      <h2 id="preview-title">Preview: first pass</h2>
      <span class="fw-muted">{previewMeta}</span>
    </div>
    {#each previewLines as line, i (i)}
      <div class="preview-line">
        <TabLine
          bars={line.bars}
          playhead={listening && playhead && line.bars.some((b) => b.index === playhead.bar) ? playhead : null}
          showTechnique={settings.style === "mix" || line.stage === "mixed"}
          label="Tab preview of the first pass, line {i + 1}" />
      </div>
    {/each}
  </section>
{/if}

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

  .layout {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-12);
    align-items: flex-start;
    margin-top: var(--space-12);
  }

  .steps {
    flex: 999 1 640px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
  }

  .step-head {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-bottom: var(--space-4);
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

  h2 span {
    color: var(--ink-muted);
    margin-right: 4px;
  }

  .step-head p {
    margin: 0;
    font-size: 16px;
    line-height: 22px;
    color: var(--ink-body);
  }

  .key-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: flex-end;
    margin-bottom: var(--space-6);
  }

  .key-line {
    padding-bottom: 10px;
  }

  .grid {
    display: grid;
    gap: var(--space-3);
  }

  .grid--3 {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  }

  .grid--5 {
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  }

  .option-head {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .option-title {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 24px;
    font-weight: 600;
    color: var(--ink);
  }

  .option-chords {
    font-size: 16px;
    line-height: 22px;
    color: var(--ink);
  }

  .voicing {
    gap: var(--space-3);
  }

  .voicing-title,
  .stage-title {
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
    color: var(--ink);
  }

  .stage-row {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr) auto auto auto;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4) 0;
    border-top: 1px solid var(--line);
  }

  .stage-row.is-off .stage-text,
  .stage-row.is-off .stage-number {
    opacity: 0.5;
  }

  .stage-number {
    display: inline-flex;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--surface-inverse);
    color: var(--on-inverse);
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
  }

  .stage-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .passes {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .passes span {
    min-width: 28px;
    text-align: center;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }

  @media (max-width: 767px) {
    .stage-row {
      grid-template-columns: 32px minmax(0, 1fr) auto;
    }

    .stage-row select {
      grid-column: 2 / -1;
    }

    .stage-row .passes {
      grid-column: 2;
    }
  }

  .tempo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }

  .bpm {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    min-width: 64px;
  }

  .switches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-8);
    margin-top: var(--space-8);
  }

  .switches label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    cursor: pointer;
  }

  .summary {
    flex: 1 1 260px;
    position: sticky;
    top: var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    padding: var(--space-6);
    border-radius: var(--radius-lg);
    background: var(--surface-subtle);
  }

  .summary-eyebrow {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 600;
  }

  .summary-title {
    margin: var(--space-2) 0 0;
    font-family: var(--font-display);
    font-size: 26px;
    line-height: 30px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  .summary-chords {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .summary-chord {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
  }

  .summary-chord :global(svg) {
    max-width: 64px;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    font-size: 16px;
    line-height: 22px;
  }

  dt {
    color: var(--ink-muted);
    font-size: 14px;
  }

  dd {
    margin: 0;
    color: var(--ink);
  }

  .summary-actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .preview {
    margin-top: var(--space-16);
    padding-top: var(--space-8);
    border-top: 1px solid var(--line);
  }

  .preview-line + .preview-line {
    margin-top: var(--space-6);
  }

  .preview-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-6);
  }
</style>
