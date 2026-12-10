import { describe, it, expect } from 'vitest';
import { chordIndexForRoot, commonChordsForRoot, relatedChords, chordSymbol } from './chordIndex.js';
import { getChordFingerings, getChordVariations } from './chordFingerings.js';
import { ROOTS } from '../lib/theory.js';

describe('chordSymbol', () => {
  it('writes major and minor the short way', () => {
    expect(chordSymbol('C#', 'major')).toBe('C#');
    expect(chordSymbol('C#', 'minor')).toBe('C#m');
    expect(chordSymbol('C#', 'm/A')).toBe('C#m/A');
    expect(chordSymbol('Eb', 'maj7#5')).toBe('Ebmaj7#5');
  });
});

describe('chordIndexForRoot', () => {
  it('lists every chords-db chord type for C# in six families', () => {
    const index = chordIndexForRoot('C#');
    expect(index.total).toBe(69);
    expect(index.families.map((f) => f.title)).toEqual([
      'Major, minor and power chords',
      'Suspended',
      'Sixths and sevenths',
      'Extended',
      'Added tones',
      'Slash chords'
    ]);
    expect(index.families.map((f) => f.chords.length)).toEqual([5, 5, 17, 15, 3, 24]);
    const listed = index.families.flatMap((f) => f.chords);
    expect(listed).toHaveLength(69);
  });

  it('accepts flat and Unicode spellings of the root', () => {
    expect(chordIndexForRoot('Db').total).toBe(69);
    expect(chordIndexForRoot('C♯').total).toBe(69);
  });

  it('returns nothing for a root it cannot read', () => {
    expect(chordIndexForRoot('H')).toEqual({ total: 0, families: [] });
  });

  it.each(ROOTS)('links every %s chord to its own chords-db entry', (root) => {
    const { families } = chordIndexForRoot(root);
    for (const { chords } of families) {
      for (const { name, suffix } of chords) {
        const found = getChordFingerings(name);
        expect(found, name).not.toBeNull();
        expect(found.name.endsWith(suffix), `${name} → ${found.name}`).toBe(true);
      }
    }
  });
});

describe('getChordFingerings with chords-db spellings', () => {
  it('finds slash chords instead of their root-position chord', () => {
    expect(getChordFingerings('C#m/A').name).toBe('Csharpm/A');
    expect(getChordFingerings('C#/E').name).toBe('Csharp/E');
  });

  it('finds a slash chord whose bass is spelled the other way', () => {
    // chords-db spells C's slash bass as C#
    expect(getChordFingerings('C/Db').name).toBe('C/C#');
  });

  it('finds suffixes Tonal cannot parse', () => {
    expect(getChordFingerings('C#mmaj7').name).toBe('Csharpmmaj7');
    expect(getChordFingerings('Ebadd11').name).toBe('Ebadd11');
    expect(getChordFingerings('Fsus2sus4').name).toBe('Fsus2sus4');
  });

  it('reads Unicode accidentals', () => {
    expect(getChordFingerings('C♯m').name).toBe('Csharpminor');
    expect(getChordFingerings('B♭7').name).toBe('Bb7');
  });

  it('carries finger numbers through to the diagram format', () => {
    const [first] = getChordVariations('C#m').positions;
    expect(first.fingerNumbers).toHaveLength(6);
    expect(first.fingerNumbers.every((n) => Number.isInteger(n))).toBe(true);
  });
});

describe('commonChordsForRoot', () => {
  it('gives the eight card chords in order', () => {
    expect(commonChordsForRoot('C#').map((c) => c.name)).toEqual([
      'C#',
      'C#m',
      'C#7',
      'C#maj7',
      'C#m7',
      'C#sus4',
      'C#dim',
      'C#aug'
    ]);
  });
});

describe('relatedChords', () => {
  it('suggests minor colours for a minor chord and skips the chord itself', () => {
    const related = relatedChords('C#m');
    expect(related).toEqual(['C#', 'C#m7', 'C#m9', 'C#m6', 'C#madd9', 'C#sus4']);
  });

  it('suggests major colours for a major chord', () => {
    const related = relatedChords('G');
    expect(related[0]).toBe('Gm');
    expect(related).not.toContain('G');
    expect(related).toHaveLength(6);
  });

  it('returns nothing for nonsense', () => {
    expect(relatedChords('xyz')).toEqual([]);
  });
});

describe('finger numbers in other tunings', () => {
  const DROP_D = ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  const HALF_DOWN = ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'];

  it('drops them when strings shift by different amounts', () => {
    // F's first barre shape: the low string moves two frets in Drop D, the
    // rest stay put, so the barre's finger 1 no longer covers both.
    const shapes = getChordVariations('F', DROP_D).positions;
    const moved = shapes.find((shape) => shape.fingers.find(([string]) => string === 6)?.[1] !== 'x');
    expect(moved.fingerNumbers).toBeUndefined();
  });

  it('keeps them when every string shifts together', () => {
    const [first] = getChordVariations('C#m', HALF_DOWN).positions;
    expect(first.fingerNumbers).toEqual(getChordVariations('C#m').positions[0].fingerNumbers);
  });
});
