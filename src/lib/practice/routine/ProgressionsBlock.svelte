<script>
  /**
   * The routine's progressions block: a rolled progression in the day's
   * key, strummed with triads on the day's string set. Twice through as
   * written, then it keeps looping for you to improvise over.
   */
  import { getContext, onMount } from "svelte";
  import { emitNoteOn } from "../../noteEvents.js";
  import { prettyName } from "../../theory.js";
  import { buildSession } from "../session.js";
  import { createTransport } from "../transport.js";
  import { practiceKeys } from "../keys.js";
  import { presetById, keyFor } from "../progressions.js";
  import { rowTracker } from "../jam/rows.js";
  import TabLine from "../TabLine.svelte";
  import JamChords from "../jam/JamChords.svelte";
  import Dice from "../jam/Dice.svelte";
  import PlayerPanel from "../player/PlayerPanel.svelte";
  import BlockTop from "./BlockTop.svelte";
  import { BLOCKS, BPM_RANGE, STEP, WRITTEN_PASSES, progressionSettings } from "./plan.js";

  let { tonic, preset, set, bpm = $bindable(), click = $bindable(), onstart, onreroll } = $props();

  const { player } = getContext("app");
  const { min, max } = BPM_RANGE.progressions;
  const LINES_SHOWN = 3;

  const session = $derived(buildSession(progressionSettings({ key: tonic, preset, set })));
  const info = $derived(presetById(preset));
  const keyName = $derived(prettyName(keyFor(tonic, info).name));

  let playing = $state(false);
  let position = $state(null);
  let bar = $state(0);
  /** Times the written passes have come round: from the first, it's improvising. */
  let rounds = $state(0);

  const current = $derived(session.bars[bar] ?? session.bars[0]);
  const lineIndex = $derived(
    Math.max(0, session.lines.findIndex((line) => line.bars.some((b) => b.index === current?.index))),
  );
  const track = rowTracker(LINES_SHOWN);
  const view = $derived(track(session, lineIndex));
  const passBars = $derived(session.bars.filter((b) => b.pass === current?.pass));
  const beat = $derived(position && playing ? position.beat : -1);
  const countingIn = $derived(Boolean(position && playing && position.countIn));
  const playhead = $derived(
    position && !position.countIn ? { bar: position.bar, slots: position.slot + position.progress } : { bar: current?.index ?? 0, slots: 0 },
  );
  const improvising = $derived(rounds > 0);

  let transport = null;
  let frame = 0;

  function follow() {
    cancelAnimationFrame(frame);
    const step = () => {
      if (!transport) return;
      position = transport.position();
      playing = transport.playing;
      if (position && !position.countIn) {
        if (position.bar < bar) rounds += 1;
        bar = position.bar;
      }
      if (playing) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  onMount(() => {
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
    return () => {
      cancelAnimationFrame(frame);
      transport?.stop();
      transport = null;
    };
  });

  $effect(() => transport?.setBars(session.bars));
  $effect(() => transport?.setTempo(bpm));
  $effect(() => transport?.setClick(click));

  // A new progression starts again from the top, played as written.
  let lastSession = null;
  $effect(() => {
    const now = session;
    if (lastSession && now !== lastSession) {
      cancelAnimationFrame(frame);
      transport?.stop();
      playing = false;
      position = null;
      bar = 0;
      rounds = 0;
    }
    lastSession = now;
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
      onstart?.();
    }
  }

  function seek(index) {
    bar = index;
    position = null;
    transport?.seek(index);
    if (transport?.playing) follow();
  }

  let dice;
  function reroll() {
    dice?.roll();
    onreroll?.();
  }

  const nudge = (delta) => (bpm = Math.max(min, Math.min(max, bpm + delta)));
  const onkeydown = practiceKeys({ toggle, faster: () => nudge(STEP), slower: () => nudge(-STEP) });
</script>

<svelte:window {onkeydown} />

<BlockTop title="{info.title}" sub="in {keyName}" rule={BLOCKS[2].rule}>
  {#snippet aside()}
    <div class="aside">
      <button type="button" class="dice" aria-label="Roll another progression" title="Roll another progression" onclick={reroll}>
        <Dice bind:this={dice} />
      </button>
      <ol class="phases" aria-label="Steps">
        <li class:on={!improvising}>Play it {WRITTEN_PASSES === 2 ? "twice" : `${WRITTEN_PASSES} times`}</li>
        <li class:on={improvising}>Improvise</li>
      </ol>
    </div>
  {/snippet}
  <PlayerPanel bind:bpm bind:click {playing} {beat} countIn={countingIn} {min} {max} step={STEP} onplay={toggle} />
</BlockTop>

<div class="chords">
  <JamChords bars={passBars} {current} beat={countingIn ? -1 : beat} onseek={seek} />
</div>

<div class="tab">
  {#key session}
    {#each view.rows as row, k (row.key)}
      <div class="row" class:played={k < view.active} class:upcoming={k > view.active}>
        <TabLine bars={row.line.bars} playhead={k === view.active ? playhead : null} label="Tab, line {k + 1}" onseek={seek} fit />
      </div>
    {/each}
  {/key}
</div>

<style>
  .aside {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-top: var(--space-1);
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

  .dice:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .phases {
    display: flex;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .phases li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
  }

  .phases li::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50%;
    box-sizing: border-box;
    border: 1.5px solid var(--line-control);
  }

  .phases li.on {
    color: var(--ink);
  }

  .phases li.on::before {
    border-color: var(--accent);
    background: var(--accent);
  }

  .chords {
    padding: var(--space-4) 0 var(--space-6);
  }

  .tab {
    display: flex;
    flex-direction: column;
  }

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
</style>
