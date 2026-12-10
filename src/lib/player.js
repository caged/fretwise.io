import { delay as pauseFor } from "./utils";
import { getGuitarNotesHowl } from "./audioResources";
import { emitNoteOn } from "./noteEvents";

export default function player() {
  function player() {}

  const sound = getGuitarNotesHowl();
  let loaded = false;

  sound.on("load", async () => {
    loaded = true;
  });

  player.volume = (vol) => sound.volume(vol);

  // `source` rides along on each note-on event so the view that asked for
  // the sound can light its own dots (see noteEvents.js).
  player.play = async function (midi, delay = 0, { source } = {}) {
    if (!loaded) console.error("Sound file not loaded...");

    const notes = [...midi].map(String);
    for (let index = 0; index < notes.length; index++) {
      sound.play(notes[index]);
      emitNoteOn({ midi: Number(notes[index]), index, source });
      await pauseFor(delay);
    }
  };

  return player;
}
