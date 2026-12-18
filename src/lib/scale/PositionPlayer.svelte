<script>
  /**
   * Plays a scale position up and back down at a set tempo, for learning the
   * notes in that position. Small enough to sit on the settings line: one
   * button that steps play → loop → stop, and a stacked tempo stepper whose
   * number can be typed into. `active` lists the cells of the
   * note sounding now, so the fretboard can hold a highlight on it.
   */
  import { getContext, onDestroy, untrack } from "svelte";
  import Icon from "$lib/practice/Icon.svelte";
  import { MIN_BPM, MAX_BPM } from "$lib/practice/jam/state.js";
  import { createPositionLoop } from "./positionLoop.js";

  /**
   * `notes` in playing order, low to high; `cells` are the board cells each
   * pitch sits in (one for a position, every one for the whole neck).
   * @type {{ notes: Array<{ midi: number, cells: string[] }>, active?: string[]|null }}
   */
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
  /** @type {"idle"|"once"|"loop"} */
  let mode = $state("idle");

  $effect(() => {
    localStorage.setItem(STORE, JSON.stringify({ bpm }));
  });

  const { player } = getContext("app");
  const loop = createPositionLoop({
    audio: player,
    onStep: (step) => (active = step ? notes[step.index].cells : null),
    onEnd: () => (mode = "idle"),
  });

  // A new position (or key, scale, tuning) stops whatever was playing.
  $effect(() => {
    // One cell: light just that spot. Several: leave it to the board, which
    // lights every place that pitch sits.
    loop.setNotes(notes.map(({ midi, cells }) => ({ midi, source: cells.length === 1 ? { cells } : undefined })));
    untrack(() => {
      if (loop.playing) loop.stop();
      mode = "idle";
    });
  });
  $effect(() => loop.setBpm(bpm));
  onDestroy(() => loop.stop());

  // One button, three steps: play (once up and down) → loop (keep going) → stop.
  // The icon shows what the next press does, like any play/stop button.
  const NEXT = {
    idle: { icon: "play", label: "Play this position up and down once" },
    once: { icon: "loop", label: "Keep looping up and down" },
    loop: { icon: "stop", label: "Stop" },
  };

  function cycle() {
    if (mode === "idle") {
      loop.setLoop(false);
      loop.start();
      if (loop.playing) mode = "once";
    } else if (mode === "once" && loop.playing) {
      loop.setLoop(true);
      mode = "loop";
    } else {
      loop.stop();
      mode = "idle";
    }
  }

  const nudge = (delta) => (bpm = clamp(bpm + delta));

  // The number is typeable. What's typed is a draft until Enter or leaving
  // the box, then it's clamped to 40–200; Escape (or nothing usable) puts the
  // tempo back. Up/Down still step by 10, or by 1 with Shift.
  let draft = $state(null);
  let field;

  function commit() {
    if (draft === null) return;
    const typed = parseInt(draft, 10);
    if (Number.isFinite(typed)) bpm = clamp(typed);
    draft = null;
  }

  function onKeydown(event) {
    const dir = { ArrowUp: 1, ArrowDown: -1, PageUp: 1, PageDown: -1 }[event.key];
    if (dir) {
      event.preventDefault();
      commit();
      nudge(dir * (event.shiftKey && event.key.startsWith("Arrow") ? 1 : 10));
    } else if (event.key === "Enter") {
      event.preventDefault();
      commit();
      field.select();
    } else if (event.key === "Escape") {
      draft = null;
      field.blur();
    }
  }
</script>

<div class="position-player" role="group" aria-label="Play this position">
  <button
    type="button"
    class="play"
    class:is-playing={mode !== "idle"}
    data-mode={mode}
    aria-label={NEXT[mode].label}
    title={NEXT[mode].label}
    onclick={cycle}>
    <Icon name={NEXT[mode].icon} size={18} />
  </button>
  <div class="tempo">
    <label class="bpm">
      <input
        bind:this={field}
        type="text"
        inputmode="numeric"
        maxlength="3"
        autocomplete="off"
        role="spinbutton"
        aria-label="Tempo in BPM"
        aria-valuenow={bpm}
        aria-valuemin={MIN_BPM}
        aria-valuemax={MAX_BPM}
        aria-valuetext="{bpm} BPM"
        title="Type a tempo ({MIN_BPM}–{MAX_BPM}), or use ↑/↓"
        value={draft ?? String(bpm)}
        oninput={(e) => (draft = e.currentTarget.value.replace(/\D/g, "").slice(0, 3))}
        onfocus={(e) => e.currentTarget.select()}
        onblur={commit}
        onkeydown={onKeydown} />
      <span aria-hidden="true">BPM</span>
    </label>
    <span class="arrows">
      <button type="button" tabindex="-1" aria-label="10 BPM faster" title="10 BPM faster" onclick={() => nudge(10)}>
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 5l4-4 4 4" /></svg>
      </button>
      <button type="button" tabindex="-1" aria-label="10 BPM slower" title="10 BPM slower" onclick={() => nudge(-10)}>
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
      </button>
    </span>
  </div>
</div>

<style>
  .position-player {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .play {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: var(--control-md);
    height: var(--control-md);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--accent);
    color: var(--on-accent);
    cursor: pointer;
  }

  /* While it plays, a ring says so; the icon is the next press. */
  .play.is-playing::after {
    content: "";
    position: absolute;
    inset: -4px;
    border: 2px solid var(--accent);
    border-radius: 50%;
    opacity: 0.35;
  }

  .play[data-mode="loop"]::after {
    opacity: 0.7;
  }

  .tempo {
    display: flex;
    align-items: stretch;
    height: var(--control-md);
    box-sizing: border-box;
    border: 1px solid var(--line);
    border-radius: var(--radius-md, 8px);
    background: var(--surface);
    overflow: hidden;
  }

  .tempo:hover {
    border-color: var(--line-control);
  }

  .bpm {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 40px;
    padding: 0 var(--space-1);
    cursor: text;
  }

  .bpm input {
    width: 3ch;
    padding: 0;
    border: 0;
    background: none;
    text-align: center;
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 18px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    outline: none;
    cursor: text;
  }

  .bpm span {
    font-size: 9px;
    line-height: 10px;
    letter-spacing: 0.5px;
    color: var(--ink-muted);
  }

  .arrows {
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--line);
  }

  .arrows button {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-muted);
    cursor: pointer;
  }

  .arrows button + button {
    border-top: 1px solid var(--line);
  }

  .arrows button:hover {
    background: var(--surface-subtle);
    color: var(--ink);
  }

  .arrows svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .play:focus-visible,
  .tempo:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
