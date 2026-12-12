<script>
  /**
   * The progression page's top bar: a new random key and progression and
   * the pickers for every setting.
   */
  import TopBar from "../TopBar.svelte";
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

<TopBar>
  <button type="button" class="round" aria-label="Random key and progression" title="Random key and progression" onclick={reroll}>
    <Dice bind:this={dice} />
  </button>
  <Picker label="Key" value={keyName} groups={keyGroups} />
  <Picker label="Progression" value={preset.title} groups={progressionGroups} columns={3} />
  <Picker label="Voicing" value={STYLE_TITLES[state.style]} groups={voicingGroups} glyph={voicingGlyph} />
  <Picker label="Play" value={playTitle} groups={playGroups} columns={3} />
</TopBar>

<style>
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

  .round:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
