<script>
  /**
   * Play, tempo and click, in a panel beside the chord blocks. During the
   * count-in the beat dots are dotted outlines, so it reads apart from the
   * bars that follow.
   */
  import Icon from "../Icon.svelte";
  import { clampBpm } from "./state.js";

  let { bpm = $bindable(), click = $bindable(), playing = false, beat = -1, countIn = false, onplay } = $props();

  const nudge = (delta) => (bpm = clampBpm(bpm + delta));
</script>

<section class="player" aria-label="Player">
  <button type="button" class="play" aria-label={playing ? "Pause" : "Play"} onclick={onplay}>
    <Icon name={playing ? "pause" : "play"} size={24} />
  </button>
  <div class="beats" class:is-count={countIn} aria-hidden="true">
    {#each Array(4) as _, i (i)}
      <span class="beat" class:is-on={i === beat} class:is-past={beat >= 0 && i < beat}></span>
    {/each}
  </div>
  <div class="tempo" role="group" aria-label="Tempo">
    <button type="button" class="step" aria-label="10 BPM slower" onclick={() => nudge(-10)}>−10</button>
    <span class="bpm" aria-live="polite"><b>{bpm}</b><span>BPM</span></span>
    <button type="button" class="step" aria-label="10 BPM faster" onclick={() => nudge(10)}>+10</button>
  </div>
  <button type="button" class="round" aria-pressed={click} aria-label="Click" title="Click" onclick={() => (click = !click)}>
    <Icon name="metronome" size={18} />
  </button>
</section>

<style>
  .player {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: 104px;
    box-sizing: border-box;
    padding: 0 var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .beats {
    display: flex;
    gap: var(--space-2);
    margin-right: var(--space-2);
  }

  .beat {
    width: 10px;
    height: 10px;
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

  .is-count .beat {
    box-sizing: border-box;
    border: 1.5px dotted var(--ink-muted);
    background: none;
    box-shadow: none;
  }

  .is-count .beat.is-on,
  .is-count .beat.is-past {
    border-color: var(--accent);
    background: none;
  }

  .is-count .beat.is-on {
    border-style: dotted;
    transform: scale(1.2);
  }

  .tempo {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .step {
    height: 44px;
    min-width: 52px;
    box-sizing: border-box;
    padding: 0 var(--space-3);
    border-radius: var(--radius-pill);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .step:hover,
  .round:hover {
    border-color: var(--line-control);
  }

  .bpm {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 58px;
  }

  .bpm b {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    color: var(--ink);
  }

  .bpm span {
    font-size: 11px;
    line-height: 14px;
    letter-spacing: 0.5px;
    color: var(--ink-muted);
  }

  .round {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    box-sizing: border-box;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    flex: none;
  }

  .round[aria-pressed="true"] {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    flex: none;
    margin-right: var(--space-3);
  }

  .step:focus-visible,
  .round:focus-visible,
  .play:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
