<script>
  import { getContext, onMount, untrack } from "svelte";
  import { emitNoteOn } from "$lib/noteEvents.js";
  import { buildSession, defaultSettings } from "$lib/practice/session.js";
  import { createTransport } from "$lib/practice/transport.js";
  import PracticeSetup from "$lib/practice/PracticeSetup.svelte";
  import PracticePlayer from "$lib/practice/PracticePlayer.svelte";
  import PracticeNav from "$lib/practice/PracticeNav.svelte";
  import { isPlayToggle } from "$lib/practice/keys.js";

  const { player } = getContext("app");

  let settings = $state(defaultSettings());
  let bpm = $state(80);
  let click = $state(true);
  let countIn = $state(true);
  let loop = $state(false);

  /** "setup" or "play" */
  let view = $state("setup");
  let listening = $state(false);
  let playing = $state(false);
  let position = $state(null);
  let bar = $state(0);

  const session = $derived(buildSession(settings));
  const previewBars = $derived(session.bars.filter((b) => b.pass === 0));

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
    transport = createTransport({
      audio: {
        time: () => player.time(),
        play: (midi, gap, options) => player.play(midi, gap, options),
        click: (options) => player.click(options),
        prepare: (midi) => player.prepare(midi),
        stop: () => player.stop(),
      },
      onNote: emitNoteOn,
      onEnd: () => {
        playing = false;
        position = null;
        listening = false;
        bar = 0;
      },
    });
    return () => {
      cancelAnimationFrame(frame);
      transport?.stop();
      transport = null;
    };
  });

  $effect(() => transport?.setTempo(bpm));
  $effect(() => transport?.setClick(click));
  $effect(() => transport?.setCountIn(countIn));
  $effect(() => transport?.setLoop(loop));

  // What the transport plays: the whole session, or the first line to listen to.
  $effect(() => {
    const bars = view === "play" ? session.bars : previewBars;
    transport?.setBars(bars);
  });

  // Changing the setup while listening stops the preview.
  $effect(() => {
    JSON.stringify(settings);
    untrack(() => listening && stopAll());
  });

  function stopAll() {
    transport?.stop();
    listening = false;
    playing = false;
    position = null;
    bar = 0;
  }

  function start() {
    stopAll();
    view = "play";
    transport.setBars(session.bars);
    window.scrollTo({ top: 0 });
    transport.play(0);
    follow();
  }

  function listen() {
    if (listening) return stopAll();
    stopAll();
    transport.setBars(previewBars);
    listening = true;
    transport.play(0);
    follow();
  }

  function toggle() {
    if (transport.playing) {
      transport.pause();
      playing = false;
      position = null;
    } else {
      transport.play(bar);
      follow();
    }
  }

  function seek(index) {
    bar = index;
    position = null;
    transport.seek(index);
    if (transport.playing) follow();
  }

  /** Space bar: start the session from setup, then play or pause it. */
  function handleKeys(event) {
    if (!transport || !isPlayToggle(event)) return;
    event.preventDefault();
    if (view === "setup") start();
    else toggle();
  }

  function setup() {
    stopAll();
    view = "setup";
    window.scrollTo({ top: 0 });
  }
</script>

<svelte:head>
  <title>Practice chord progressions · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={handleKeys} />

{#if view === "setup"}
  <PracticeNav />
  <PracticeSetup
    bind:settings
    bind:bpm
    bind:click
    bind:countIn
    bind:loop
    {session}
    {listening}
    playhead={position && !position.countIn ? { bar: position.bar, slots: position.slot + position.progress } : null}
    onstart={start}
    onlisten={listen} />
{:else}
  <PracticePlayer
    {settings}
    {session}
    bind:bpm
    bind:click
    bind:countIn
    bind:loop
    {position}
    {bar}
    {playing}
    ontoggle={toggle}
    onstop={stopAll}
    onseek={seek}
    onsetup={setup} />
{/if}
