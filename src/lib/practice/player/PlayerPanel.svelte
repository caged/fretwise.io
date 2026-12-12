<script>
  /**
   * The player every practice page shares, styled after the chord
   * progression jam page: play, beat dots, −10 / BPM / +10 and round
   * toggles for the click (and the count-in, when the page offers it).
   * Change the look here and every practice page follows.
   *
   * `status` is an optional snippet shown after the play button (what's
   * playing); `extra` is one shown after the toggles (a backing level).
   */
  import PlayButton from "./PlayButton.svelte";
  import BeatDots from "./BeatDots.svelte";
  import TempoControl from "./TempoControl.svelte";
  import RoundToggle from "./RoundToggle.svelte";

  let {
    bpm = $bindable(),
    click = $bindable(),
    countInOn = $bindable(),
    playing = false,
    beat = -1,
    countIn = false,
    step = 10,
    min = 20,
    max = 240,
    hint = "",
    onplay,
    status,
    extra,
  } = $props();
</script>

<section class="player" aria-label="Player">
  <div class="lead">
    <PlayButton {playing} onclick={onplay} />
    {#if status}<div class="status">{@render status()}</div>{/if}
    <BeatDots {beat} {countIn} />
  </div>
  <TempoControl bind:bpm {step} {min} {max} {hint} />
  <div class="toggles">
    <RoundToggle bind:pressed={click} icon="metronome" label="Click" />
    {#if countInOn !== undefined}
      <RoundToggle bind:pressed={countInOn} icon="timer" label="Count-in" />
    {/if}
    {@render extra?.()}
  </div>
</section>

<style>
  .player {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    min-height: 104px;
    box-sizing: border-box;
    padding: var(--space-3) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .lead,
  .toggles {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .lead {
    flex: none;
    gap: var(--space-6);
    margin-right: var(--space-2);
  }

  .status {
    min-width: 150px;
  }

  /* On a phone the play button, status and beat dots may wrap. */
  @media (max-width: 560px) {
    .lead {
      flex: 1 1 100%;
      flex-wrap: wrap;
      gap: var(--space-3) var(--space-6);
      margin-right: 0;
    }

    .status {
      min-width: 0;
    }
  }
</style>
