import { describe, it, expect } from 'vitest';
import { Scale } from 'tonal';
import {
  prettyName,
  normalizeChordInput,
  ordinal,
  intervalRole,
  romanNumeral,
  scaleTriads,
  diminishedLast,
  intervalWords,
  describeChord,
  positionTitle,
  positionsPhrase,
  spellMidi,
  stringNotes,
  withNoteLabels,
  keysForChord,
  rootSpelling,
  tuningPhrase
} from './theory.js';
import { getChordVariations } from '../frets/chordFingerings.js';

const STANDARD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

describe('prettyName', () => {
  it('uses Unicode accidentals on roots, basses and altered degrees', () => {
    expect(prettyName('C#m')).toBe('C♯m');
    expect(prettyName('Bbm7b5')).toBe('B♭m7♭5');
    expect(prettyName('C#m/Ab')).toBe('C♯m/A♭');
    expect(prettyName('C#maj7#5')).toBe('C♯maj7♯5');
  });

  it('leaves letters that are not accidentals alone', () => {
    expect(prettyName('Cdim')).toBe('Cdim');
    expect(prettyName('Csus4')).toBe('Csus4');
    expect(prettyName('Cadd9')).toBe('Cadd9');
  });
});

describe('normalizeChordInput', () => {
  it('turns typed chord names into route spellings', () => {
    expect(normalizeChordInput(' c♯m7 ')).toBe('C#m7');
    expect(normalizeChordInput('B♭/D')).toBe('Bb/D');
  });
});

describe('ordinal', () => {
  it('handles the teens', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
  });
});

describe('intervalRole', () => {
  it('splits root, triad tones and other scale tones', () => {
    expect(intervalRole('1P')).toBe('root');
    expect(intervalRole('3m')).toBe('third');
    expect(intervalRole('5P')).toBe('fifth');
    expect(intervalRole('7m')).toBe('tone');
    expect(intervalRole(null)).toBe('off');
  });
});

describe('romanNumeral', () => {
  it('marks quality the usual way', () => {
    expect(romanNumeral(0, 'Major')).toBe('I');
    expect(romanNumeral(1, 'Minor')).toBe('ii');
    expect(romanNumeral(6, 'Diminished')).toBe('vii°');
    expect(romanNumeral(2, 'Augmented')).toBe('III+');
  });
});

describe('diminishedLast', () => {
  it('moves the diminished chord of C minor to the end', () => {
    expect(diminishedLast(scaleTriads(Scale.get('C minor'))).map((t) => t.numeral)).toEqual([
      'i', 'III', 'iv', 'v', 'VI', 'VII', 'ii°',
    ]);
  });

  it('leaves major, where vii° is already last, unchanged', () => {
    const triads = scaleTriads(Scale.get('G major'));
    expect(diminishedLast(triads)).toEqual(triads);
  });

  it('keeps a diminished tonic first', () => {
    const order = diminishedLast(scaleTriads(Scale.get('B locrian'))).map((t) => t.numeral);
    expect(order[0]).toBe('i°');
    expect(order).toHaveLength(7);
  });
});

describe('scaleTriads', () => {
  it('names the chords of C minor', () => {
    const triads = scaleTriads(Scale.get('C minor'));
    expect(triads.map((t) => `${t.numeral} ${t.fn} ${t.name}`)).toEqual([
      'i Tonic Cm',
      'ii° Supertonic Ddim',
      'III Mediant Eb',
      'iv Subdominant Fm',
      'v Dominant Gm',
      'VI Submediant Ab',
      'VII Subtonic Bb'
    ]);
    expect(triads[0].notes).toEqual(['C', 'Eb', 'G']);
  });

  it('calls the seventh degree of major the leading tone', () => {
    const triads = scaleTriads(Scale.get('G major'));
    expect(triads[6]).toMatchObject({ name: 'F#dim', numeral: 'vii°', fn: 'Leading tone' });
  });

  it('is empty for scales without a mode', () => {
    expect(scaleTriads(Scale.get('C minor pentatonic'))).toEqual([]);
  });
});

describe('describeChord', () => {
  it('describes C#m in words', () => {
    const d = describeChord('C#m');
    expect(d.typeLabel).toBe('Minor chord');
    expect(d.spoken).toBe('C sharp minor');
    expect(d.notes).toEqual(['C#', 'E', 'G#']);
    expect(d.intervalPhrase).toBe('a root, a minor third and a perfect fifth');
  });

  it('names a slash chord by its bass', () => {
    const d = describeChord('C#m/A');
    expect(d.typeLabel).toBe('Minor chord over A');
    expect(d.notes).toEqual(['C#', 'E', 'G#']);
  });

  it('understands chords-db suffixes Tonal spells differently', () => {
    expect(describeChord('C#mmaj7').notes).toEqual(['C#', 'E', 'G#', 'B#']);
  });

  it('still returns a shape for chords Tonal does not know', () => {
    const d = describeChord('C#add11');
    expect(d.known).toBe(false);
    expect(d.tonic).toBe('C#');
  });

  it('uses "an" before vowels', () => {
    expect(intervalWords('5A')).toBe('an augmented fifth');
  });
});

describe('chord shape copy', () => {
  const positions = getChordVariations('C#m', STANDARD).positions;

  it('titles shapes by fret and barre', () => {
    expect(positionTitle(positions[0])).toBe('1st fret');
    expect(positions.slice(1).some((p) => positionTitle(p).endsWith('barre'))).toBe(true);
  });

  it('titles open chords as open position', () => {
    const [openC] = getChordVariations('C', STANDARD).positions;
    expect(positionTitle(openC)).toBe('Open position');
  });

  it('summarises where the shapes sit', () => {
    expect(positionsPhrase(positions, 'Standard')).toMatch(/^Four ways to play it in standard tuning, from the 1st fret up to the \d+th\.$/);
    expect(positionsPhrase([], 'Drop D')).toBe('No shapes for it in Drop D tuning yet.');
  });

  it('spells the sounding notes the way the chord does', () => {
    expect(spellMidi([49, 52, 56, 61], ['C#', 'E', 'G#'])).toEqual(['C#', 'E', 'G#', 'C#']);
  });

  it('works out each string’s note', () => {
    expect(stringNotes(positions[0], STANDARD, ['C#', 'E', 'G#'])).toEqual([null, 'C#', 'E', 'G#', 'C#', null]);
  });

  it('skips string notes when the tuning does not match the shape', () => {
    expect(stringNotes(positions[0], ['B1', ...STANDARD], [])).toEqual([]);
  });
});

describe('keysForChord', () => {
  it('finds the keys that contain C#m, tonic and relative first', () => {
    const keys = keysForChord('C#m').map((k) => `${k.tonic} ${k.mode} ${k.numeral} ${k.fn}`);
    expect(keys.slice(0, 2)).toEqual(['C# minor i Tonic', 'E major vi Relative minor']);
    expect(keys).toContain('A major iii Mediant');
    expect(keys).toContain('B major ii Supertonic');
    expect(keys).toContain('F# minor v Dominant');
  });

  it('matches seventh chords against the keys’ seventh chords', () => {
    const keys = keysForChord('G7');
    expect(keys.map((k) => `${k.tonic} ${k.mode}`)).toContain('C major');
  });

  it('returns nothing for chords outside major and minor keys', () => {
    expect(keysForChord('Csus4')).toEqual([]);
  });
});

describe('small helpers', () => {
  it('respells roots onto the picker', () => {
    expect(rootSpelling('Db')).toBe('C#');
    expect(rootSpelling('G#')).toBe('Ab');
  });

  it('words tunings', () => {
    expect(tuningPhrase('Standard')).toBe('standard tuning');
    expect(tuningPhrase('Drop D')).toBe('Drop D tuning');
  });
});

describe('withNoteLabels', () => {
  const STD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  const am = { fingers: [[6, 'x'], [5, 0], [4, 2], [3, 2], [2, 1], [1, 0]], barres: [], position: 1 };

  it('names each sounding string, root in ink and the rest as chord tones', () => {
    const shape = withNoteLabels(am, STD, 'Am');
    expect(shape.labels).toEqual([null, 'A', 'E', 'A', 'C', 'E']);
    expect(shape.roles).toEqual([null, 'root', 'chord', 'root', 'chord', 'chord']);
  });

  it('draws a barre as separate dots, spelled the way the chord spells them', () => {
    const fSharp = { fingers: [[6, 1], [5, 3], [4, 3], [3, 2], [2, 1], [1, 1]], barres: [{ fromString: 6, toString: 1, fret: 1 }], position: 2 };
    const shape = withNoteLabels(fSharp, STD, 'F#');
    expect(shape.barres).toEqual([]);
    expect(shape.labels).toEqual(['F♯', 'C♯', 'F♯', 'A♯', 'C♯', 'F♯']);
  });

  it('leaves the shape alone when it has none or the tuning does not fit', () => {
    expect(withNoteLabels(null, STD, 'Am')).toBeNull();
    expect(withNoteLabels(am, ['B1', ...STD], 'Am')).toBe(am);
  });
});
