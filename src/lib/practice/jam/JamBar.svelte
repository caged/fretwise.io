<script>
  /**
   * The progression page's top bar: a new random key and progression and
   * the pickers for every setting.
   */
  import Picker from "./Picker.svelte";
  import VoicingGlyph from "./VoicingGlyph.svelte";
  import Dice from "./Dice.svelte";
  import { ROOTS, prettyName } from "../../theory.js";
  import { PRESETS, GENRES, presetById, progressionChords, keyFor } from "../progressions.js";
  import { VOICING_STYLES, STYLE_TITLES } from "../voicings.js";
  import { STRUM_PATTERNS, ARPEGGIO_PATTERNS } from "../session.js";
  import { PLAY_MODES } from "./state.js";

  let { state = $bindable(), onreroll } = $props();

  let dice;
  function reroll() {
    dice?.roll();
    onreroll();
  }

  const preset = $derived(presetById(state.preset));
  const keyName = $derived(prettyName(keyFor(state.key, preset).tonic));

  const keyGroups = $derived([
    {
      options: ROOTS.map((root) => ({ id: root, title: prettyName(root) })),
      selected: state.key,
      onselect: (id) => (state.key = id),
    },
  ]);

  const progressionGroups = $derived(
    GENRES.map((genre) => ({
      title: genre.title,
      options: PRESETS.filter((p) => p.genre === genre.id).map((p) => ({
        id: p.id,
        title: p.title,
        sub: progressionChords(state.key, p).map(prettyName).join(" · "),
      })),
      selected: state.preset,
      onselect: (id) => (state.preset = id),
    })),
  );

  /** Whole chords first, then the smaller shapes, then the mix of them. */
  const VOICING_ORDER = ["open", "barre", "triads", "inversions", "mix"];

  const voicingGroups = $derived([
    {
      options: VOICING_ORDER.map((id) => VOICING_STYLES.find((v) => v.id === id)).map((v) => ({ id: v.id, title: STYLE_TITLES[v.id] })),
      selected: state.style,
      onselect: (id) => (state.style = id),
    },
  ]);

  const playGroups = $derived([
    { title: "Play", options: PLAY_MODES, selected: state.play, onselect: (id) => (state.play = id) },
    { title: "Strum pattern", options: STRUM_PATTERNS, selected: state.strum, onselect: (id) => (state.strum = id) },
    {
      title: "Arpeggio pattern",
      options: ARPEGGIO_PATTERNS.map((p) => ({ id: p.id, title: p.short })),
      selected: state.arpeggio,
      onselect: (id) => (state.arpeggio = id),
    },
  ]);

  const playTitle = $derived(PLAY_MODES.find((m) => m.id === state.play)?.title ?? "");
</script>

{#snippet voicingGlyph(option)}
  <VoicingGlyph style={option.id} />
{/snippet}

<header class="bar">
  <a class="home" href="/practice" aria-label="Back to practice" title="Back to practice">
    <svg viewBox="0 0 100 100" width="28" height="28" aria-hidden="true">
      <path
        fill="var(--accent)"
        d="M45 94C42 94 40 92 37 88C26 73 8 52 8 30C8 12 26 4 50 4C74 4 92 12 92 30C92 35 88 37 82 37H50C45 37 42 40 42 44C42 48 45 50 49 50H67C72 50 74 53 73 57C72 60 69 62 65 62H50C45 62 42 65 42 70C42 78 45 85 48 89C50 92 48 94 45 94Z" />
    </svg>
  </a>

  <div class="pickers">
    <button type="button" class="round" aria-label="Random key and progression" title="Random key and progression" onclick={reroll}>
      <Dice bind:this={dice} />
    </button>
    <Picker label="Key" value={keyName} groups={keyGroups} />
    <Picker label="Progression" value={preset.title} groups={progressionGroups} columns={3} />
    <Picker label="Voicing" value={STYLE_TITLES[state.style]} groups={voicingGroups} glyph={voicingGlyph} />
    <Picker label="Play" value={playTitle} groups={playGroups} columns={3} />
  </div>
</header>

<style>
  .bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
    min-height: 76px;
    box-sizing: border-box;
    padding: var(--space-3) var(--space-6);
    border-bottom: 1px solid var(--line);
    background: var(--surface);
  }

  .home {
    display: inline-flex;
    align-items: center;
    height: 40px;
    padding-right: var(--space-4);
    margin-right: var(--space-1);
    border-right: 1px solid var(--line);
  }

  .pickers {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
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

  .round:hover {
    border-color: var(--line-control);
  }













  .round:focus-visible,
  .home:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .bar {
      padding: var(--space-3) var(--space-4);
    }
  }
</style>
