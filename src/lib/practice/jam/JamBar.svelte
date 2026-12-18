<script>
  /**
   * The progression page's top bar: a new random key and progression and
   * the pickers for every setting.
   */
  import TopBar from "../TopBar.svelte";
  import Picker from "./Picker.svelte";
  import VoicingGlyph from "./VoicingGlyph.svelte";
  import DiceButton from "../DiceButton.svelte";
  import { ROOTS, prettyName } from "../../theory.js";
  import { PRESETS, GENRES, presetById, progressionChords, keyFor } from "../progressions.js";
  import { VOICING_STYLES, STYLE_TITLES } from "../voicings.js";
  import { STRUM_PATTERNS, ARPEGGIO_PATTERNS } from "../session.js";
  import { PLAY_MODES } from "./state.js";

  let { state = $bindable(), onreroll } = $props();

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
  <DiceButton label="Random key and progression" onroll={onreroll} />
  <Picker label="Key" value={keyName} groups={keyGroups} />
  <Picker label="Progression" value={preset.title} groups={progressionGroups} columns={3} />
  <Picker label="Voicing" value={STYLE_TITLES[state.style]} groups={voicingGroups} glyph={voicingGlyph} />
  <Picker label="Play" value={playTitle} groups={playGroups} columns={3} />
</TopBar>

