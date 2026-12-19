/**
 * The scale across the whole board as one run for the position player, used
 * when no position is picked: every scale pitch on the board, low to high,
 * from the lowest root to the highest so it starts and ends on home. Each
 * pitch lists every cell it sits in, so the board can light them all.
 *
 *   wholeNeck(fretData) // [{ midi: 45, cells: ["5-5", "4-0"] }, ...]
 *
 * With fewer than two roots on the board it keeps every scale pitch.
 *
 * @param {{ strings: Array<Array<{ string: number, fret: number, interval: string|null, note: { midi: number|null } }>> }} fretData
 * @returns {{ midi: number, cells: string[] }[]}
 */
export function wholeNeck(fretData) {
  const byMidi = new Map();
  for (const notes of [...fretData.strings].reverse()) {
    for (const note of notes) {
      if (!note.interval || note.note.midi == null) continue;
      const entry = byMidi.get(note.note.midi) ?? {
        midi: note.note.midi,
        cells: [],
        root: note.interval === "1P",
      };
      entry.cells.push(`${note.string}-${note.fret}`);
      byMidi.set(note.note.midi, entry);
    }
  }
  const run = [...byMidi.values()].sort((a, b) => a.midi - b.midi);
  const first = run.findIndex((n) => n.root);
  const last = run.findLastIndex((n) => n.root);
  const trimmed = first >= 0 && last > first ? run.slice(first, last + 1) : run;
  return trimmed.map(({ midi, cells }) => ({ midi, cells }));
}
