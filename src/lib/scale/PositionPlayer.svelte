<script>
  /**
   * Plays a scale position up and back down at a set tempo, for learning the
   * notes in that position: play/stop, a tempo stepper and a repeat toggle,
   * styled like the practice pages' player. `active` is the cell key of the
   * note sounding now, so the fretboard can hold a highlight on it.
   */
  import { getContext, onDestroy, untrack } from "svelte";
  import { cellKey } from "$lib/FretBoard.svelte";
  import Icon from "$lib/practice/Icon.svelte";
  import { MIN_BPM, MAX_BPM } from "$lib/practice/jam/state.js";
  import { createPositionLoop } from "./positionLoop.js";

  /** @type {{ notes: Array<{ note: { midi: number } }>, active?: string|null }} */
  let { notes, active = $bindable(null) } = $props();

  const STORE = "fretwise.positionPlayer";
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORE) ?? "{}");
    } catch {
      return {};
    }
  })();

  const clamp = (n) => Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(n)));
  let bpm = $state(Number.isFinite(saved.bpm) ? clamp(saved.bpm) : 80);
  let repeat = $state(saved.repeat ?? true);
  let playing = $state(false);

  $effect(() => {
    localStorage.setItem(STORE, JSON.stringify({ bpm, repeat }));
  });

  const { player } = getContext("app");
  const loop = createPositionLoop({
    audio: player,
    onStep: (step) => (active = step ? cellKey(notes[step.index]) : null),
    onEnd: () => (playing = false),
  });

  // A new position (or key, scale, tuning) stops whatever was playing.
  $effect(() => {
    loop.setNotes(notes.map((note) => ({ midi: note.note.midi, source: { cells: [cellKey(note)] } })));
    untrack(() => {
      if (loop.playing) {
        loop.stop();
        playing = false;
      }
    });
  });
  $effect(() => loop.setBpm(bpm));
  $effect(() => loop.setLoop(repeat));
  onDestroy(() => loop.stop());

  function toggle() {
    if (loop.playing) {
      loop.stop();
      playing = false;
    } else {
      loop.start();
      playing = loop.playing;
    }
  }

  const nudge = (delta) => (bpm = clamp(bpm + delta));
</script>

<div class="position-player" role="group" aria-label="Play this position">
  <button
    type="button"
    class="play"
    aria-label={playing ? "Stop" : "Play this position up and down"}
    title={playing ? "Stop" : "Play this position up and down"}
    onclick={toggle}>
    <Icon name={playing ? "stop" : "play"} size={18} />
  </button>
  <div class="tempo" role="group" aria-label="Tempo">
    <button type="button" class="step" aria-label="10 BPM slower" onclick={() => nudge(-10)}>−10</button>
    <span class="bpm" aria-live="polite"><b>{bpm}</b><span>BPM</span></span>
    <button type="button" class="step" aria-label="10 BPM faster" onclick={() => nudge(10)}>+10</button>
  </div>
  <button
    type="button"
    class="round"
    aria-pressed={repeat}
    aria-label="Repeat"
    title={repeat ? "Repeating: up and down until you stop" : "Once: up and down, then stop"}
    onclick={() => (repeat = !repeat)}>
    <Icon name="loop" size={18} />
  </button>
</div>

<style>
  .position-player {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .play,
  .round,
  .step {
    height: var(--control-md);
    box-sizing: border-box;
    cursor: pointer;
    flex: none;
  }

  .play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--control-md);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--accent);
    color: var(--on-accent);
    margin-right: var(--space-1);
  }

  .tempo {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .step {
    min-width: 44px;
    padding: 0 var(--space-2);
    border-radius: var(--radius-pill);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
  }

  .bpm {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 44px;
  }

  .bpm b {
    font-family: var(--font-display);
    font-size: 18px;
    line-height: 20px;
    font-weight: 600;
    color: var(--ink);
  }

  .bpm span {
    font-size: 10px;
    line-height: 12px;
    letter-spacing: 0.5px;
    color: var(--ink-muted);
  }

  .round {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--control-md);
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
  }

  .round[aria-pressed="true"] {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .step:hover,
  .round:hover {
    border-color: var(--line-control);
  }

  .play:focus-visible,
  .step:focus-visible,
  .round:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
