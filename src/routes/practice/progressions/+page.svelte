<script>
  /**
   * Chord progressions, full screen: a key and progression are ready to play
   * the moment the page opens (random, unless the link names them), every
   * setting lives in the top bar, and the URL always links back to this setup.
   */
  import { getContext, onMount, untrack } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { afterNavigate, replaceState } from "$app/navigation";
  import { emitNoteOn } from "$lib/noteEvents.js";
  import { buildSession } from "$lib/practice/session.js";
  import { createTransport } from "$lib/practice/transport.js";
  import { practiceKeys } from "$lib/practice/keys.js";
  import { presetById, keyFor } from "$lib/practice/progressions.js";
  import { prettyName } from "$lib/theory.js";
  import TabLine from "$lib/practice/TabLine.svelte";
  import JamBar from "$lib/practice/jam/JamBar.svelte";
  import JamChords from "$lib/practice/jam/JamChords.svelte";
  import PlayerPanel from "$lib/practice/player/PlayerPanel.svelte";
  import {
    DEFAULTS,
    fromParams,
    toParams,
    randomState,
    reroll,
    sessionSettings,
    clampBpm,
    MIN_BPM,
    MAX_BPM,
  } from "$lib/practice/jam/state.js";
  import { rowTracker } from "$lib/practice/jam/rows.js";
  import { reportTempo } from "$lib/practice/routine/run.svelte.js";

  const { player } = getContext("app");

  /** Rows of tab on screen: the line before, the one playing and the next ones. */
  const LINES_SHOWN = 4;

  let state = $state({ ...DEFAULTS });
  let click = $state(true);
  let ready = $state(false);
  /** SvelteKit's router is up (replaceState throws before then). */
  let routed = $state(false);
  let playing = $state(false);
  let position = $state(null);
  let bar = $state(0);

  const session = $derived(buildSession(sessionSettings(state)));
  const current = $derived(session.bars[bar] ?? session.bars[0]);
  const lineIndex = $derived(
    Math.max(0, session.lines.findIndex((line) => line.bars.some((b) => b.index === current?.index))),
  );
  const track = rowTracker(LINES_SHOWN);
  const view = $derived(track(session, lineIndex));
  const rows = $derived(view.rows);
  const playingLine = $derived(rows[view.active]?.line);
  // Every chord of the pass that's playing, not just this line's: a 12-bar
  // blues opens with four bars of one chord.
  const passBars = $derived(session.bars.filter((b) => b.pass === current?.pass));
  const beat = $derived(position && playing ? position.beat : -1);
  const countingIn = $derived(Boolean(position && playing && position.countIn));
  const playhead = $derived(
    position && !position.countIn ? { bar: position.bar, slots: position.slot + position.progress } : { bar: current?.index ?? 0, slots: 0 },
  );
  // The tab grows with the screen, up to a size where it still reads as tab.
  const stageWidth = $derived(Math.round((36 + (playingLine?.bars.length ?? 4) * 276) * 1.3));

  const title = $derived.by(() => {
    const preset = presetById(state.preset);
    return `${preset.title} in ${prettyName(keyFor(state.key, preset).name)}`;
  });

  let transport = null;
  let frame = 0;

  function follow() {
    cancelAnimationFrame(frame);
    const step = () => {
      if (!transport) return;
      position = transport.position();
      playing = transport.playing;
      if (position && !position.countIn) bar = position.bar;
      if (playing) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  onMount(() => {
    Object.assign(state, fromParams(new URLSearchParams(window.location.search)) ?? randomState());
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
    transport.setCountIn(true);
    ready = true;
    return () => {
      cancelAnimationFrame(frame);
      transport?.stop();
      transport = null;
    };
  });

  afterNavigate(() => (routed = true));

  // The address bar always holds a link to this exact setup.
  $effect(() => {
    if (!ready || !routed) return;
    replaceState(`${window.location.pathname}?${toParams(state)}`, {});
  });

  $effect(() => transport?.setBars(session.bars));
  $effect(() => transport?.setTempo(state.bpm));
  // While a routine runs, it logs the tempo this page is at.
  $effect(() => {
    if (ready) reportTempo("progressions", state.bpm);
  });
  $effect(() => transport?.setClick(click));

  // Any change in the top bar stops the music and goes back to the first bar.
  const setup = $derived([state.key, state.preset, state.style, state.play, state.strum, state.arpeggio].join("|"));
  let lastSetup = null;
  $effect(() => {
    const now = setup;
    if (!ready) return;
    if (lastSetup !== null && now !== lastSetup) untrack(stop);
    lastSetup = now;
  });

  function toggle() {
    if (!transport) return;
    if (transport.playing) {
      transport.pause();
      playing = false;
      position = null;
    } else {
      transport.play(bar);
      playing = true;
      follow();
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    transport?.stop();
    playing = false;
    position = null;
    bar = 0;
  }

  function seek(index) {
    bar = index;
    position = null;
    transport?.seek(index);
    if (transport?.playing) follow();
  }

  function newProgression() {
    Object.assign(state, reroll(state));
  }

  const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** The line before last slides up and off, so the rows under it move up one. */
  function leave(node) {
    const style = getComputedStyle(node);
    const height = parseFloat(style.height);
    const pad = parseFloat(style.paddingBottom);
    const opacity = +style.opacity;
    return {
      duration: still() ? 0 : 450,
      easing: cubicOut,
      css: (t, u) =>
        `overflow: hidden; height: ${t * height}px; padding-bottom: ${t * pad}px; opacity: ${t * opacity}; ` +
        `transform: translateY(${-u * 40}px);`,
    };
  }

  /** A new line comes up faint from below. */
  function arrive(node) {
    const opacity = +getComputedStyle(node).opacity;
    return {
      delay: still() ? 0 : 150,
      duration: still() ? 0 : 450,
      easing: cubicOut,
      css: (t) => `opacity: ${t * opacity}; transform: translateY(${(1 - t) * 16}px);`,
    };
  }

  const handleKeys = practiceKeys({
    toggle,
    faster: () => (state.bpm = clampBpm(state.bpm + 10)),
    slower: () => (state.bpm = clampBpm(state.bpm - 10)),
  });
</script>

<svelte:head>
  <title>{ready ? `${title} · ` : ""}Chord progressions · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

<div class="jam">
  {#if ready}
    <JamBar bind:state onreroll={newProgression} />

    <div class="stage-scroll">
      <div class="stage" style="max-width: {stageWidth}px">
        <h1 class="visually-hidden">{title}</h1>
        <div class="top" style="padding-left: {(34 / (36 + (playingLine?.bars.length ?? 4) * 276)) * 100}%">
          <JamChords bars={passBars} {current} beat={countingIn ? -1 : beat} onseek={seek} />
          <PlayerPanel bind:bpm={state.bpm} bind:click {playing} {beat} countIn={countingIn} min={MIN_BPM} max={MAX_BPM} onplay={toggle} />
        </div>
        <div class="tab">
          <!-- A new key or progression swaps the rows at once; only playing moves them. -->
          {#key session}
            {#each rows as row, k (row.key)}
              <div class="row" class:played={k < view.active} class:upcoming={k > view.active} in:arrive out:leave>
                <TabLine
                  bars={row.line.bars}
                  playhead={k === view.active ? playhead : null}
                  label="Tab, line {k + 1}"
                  onseek={seek}
                  fit
                />
              </div>
            {/each}
          {/key}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .jam {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    /* Halfway between the subtle gray and white. */
    --tab-ground: color-mix(in srgb, var(--surface-subtle) 50%, var(--surface));
    background: var(--tab-ground);
  }

  .stage-scroll {
    flex: 1 1 auto;
    overflow-x: auto;
    padding: var(--space-6) var(--space-12) var(--space-12);
  }

  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 600px;
    margin: 0 auto;
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4) var(--space-6);
  }

  .tab {
    display: flex;
    flex-direction: column;
  }

  /* Spacing is padding, not gap, so a leaving row can fold it away. */
  .row {
    padding-bottom: var(--space-8);
    transition: opacity 450ms ease;
  }

  .row.played {
    opacity: 0.55;
  }

  .row.upcoming {
    opacity: 0.4;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 720px) {
    .stage-scroll {
      padding: var(--space-4);
    }
  }
</style>
