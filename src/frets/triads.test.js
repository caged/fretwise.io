import { describe, it, expect } from 'vitest';
import { Note } from 'tonal';
import { triadInversions, triadFor, degreeLabel, stringSets, commonTriads } from './triads.js';

const STANDARD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

describe('triadFor', () => {
  it('accepts the four triad qualities', () => {
    for (const name of ['C', 'C#m', 'Bdim', 'Ebaug']) expect(triadFor(name), name).not.toBeNull();
  });

  it('rejects chords that are not plain triads', () => {
    for (const name of ['C7', 'Csus4', 'C5', 'C#m/A', 'Cadd9', 'nonsense']) expect(triadFor(name), name).toBeNull();
  });
});

describe('degreeLabel', () => {
  it('labels root, thirds and fifths', () => {
    expect(['1P', '3M', '3m', '5P', '5d', '5A'].map(degreeLabel)).toEqual(['R', '3', '♭3', '5', '♭5', '♯5']);
  });
});

describe('stringSets', () => {
  it('lists the four sets on six strings, numbered the guitarist’s way', () => {
    expect(stringSets(6).map((s) => s.label)).toEqual(['Strings 6–4', 'Strings 5–3', 'Strings 4–2', 'Strings 3–1']);
  });
});

describe('triadInversions', () => {
  const groups = triadInversions('C#m');

  it('gives three inversions with four string sets each', () => {
    expect(groups.map((g) => g.title)).toEqual(['Root position', 'First inversion', 'Second inversion']);
    expect(groups.map((g) => g.bass)).toEqual(['C#', 'E', 'G#']);
    for (const group of groups) expect(group.shapes).toHaveLength(4);
  });

  it('sounds exactly the triad, with the right note in the bass and in close voicing', () => {
    for (const group of groups) {
      for (const { shape } of group.shapes) {
        expect(shape.midi).toHaveLength(3);
        expect(shape.midi.map((m) => Note.pitchClass(Note.fromMidiSharps(m)))).toEqual(shape.notes);
        expect(Note.get(shape.notes[0]).chroma).toBe(Note.get(group.bass).chroma);
        // close voicing: the whole triad fits inside an octave
        expect(shape.midi[2] - shape.midi[0]).toBeLessThan(12);
      }
    }
  });

  it('frets each note where the tuning says it is', () => {
    for (const group of groups) {
      for (const { shape } of group.shapes) {
        const sounding = shape.fingers
          .map(([stringNumber, fret]) => ({ s: 6 - stringNumber, fret }))
          .filter(({ fret }) => fret !== 'x')
          .map(({ s, fret }) => Note.midi(STANDARD[s]) + (fret === 0 ? 0 : fret + shape.position - 1));
        expect(sounding).toEqual(shape.midi);
      }
    }
  });

  it('labels dots by degree and marks the root', () => {
    const [root] = groups;
    const { shape } = root.shapes.find((s) => s.set === 'Strings 3–1');
    expect(shape.labels.filter(Boolean)).toEqual(['R', '♭3', '5']);
    expect(shape.roles.filter(Boolean)).toEqual(['root', 'chord', 'chord']);
  });

  it('is empty for chords that are not triads', () => {
    expect(triadInversions('C#m7')).toEqual([]);
  });
});

describe('commonTriads', () => {
  it('lists strings 3–1 then 4–2, each set walking up the neck', () => {
    const list = commonTriads('Am');
    expect(list.map((t) => t.set)).toEqual([...Array(3).fill('Strings 3–1'), ...Array(3).fill('Strings 4–2')]);
    for (const set of ['Strings 3–1', 'Strings 4–2']) {
      const frets = list.filter((t) => t.set === set).map((t) => t.shape.lowestFret);
      expect(frets).toEqual([...frets].sort((a, b) => a - b));
      expect(new Set(list.filter((t) => t.set === set).map((t) => t.inversion))).toEqual(new Set(['root', 'first', 'second']));
    }
  });

  it('labels each shape with its string set and inversion', () => {
    const [first] = commonTriads('Am');
    expect(first.chip).toBe('3–1 · Root');
    expect(first.title).toBe('Strings 3–1, root position');
    expect(first.shape.midi.map((m) => Note.pitchClass(Note.fromMidi(m)))).toEqual(['A', 'C', 'E']);
  });

  it('takes other string sets', () => {
    expect(new Set(commonTriads('C', ['Strings 5–3']).map((t) => t.set))).toEqual(new Set(['Strings 5–3']));
  });

  it('gives nothing for chords that are not plain triads', () => {
    expect(commonTriads('C7')).toEqual([]);
  });
});
