# The recorded choir Ison (set aside)

The Ison was sung by a recorded bass choir in #94 and #95, then put back to the synthesized voice so it can be
reworked separately. What is kept here:

- `ison-choir.m4a`: the choir drone as a seamless loop at D2 (73.416 Hz), 48 kHz. The loop runs from 0.125 s for
  808384 samples (16.84 s); 12000 more samples follow it so the loop end can be read without running out.
- `makeloop.py`: how the loop was made from the uploaded recording (numpy only): pitch tracking, varispeed to hold
  the pitch at D2, slow loudness leveling, a 2 s crossfade at the seam. Convert the result to m4a with
  `afconvert -f m4af -d aac`.

The code that played it is in the repository's history at merge commit `9bf735a` (#95):

- `src/audio/isonVox.ts`: the loop at playback rates within six semitones, an octave below the Degree, raised by
  octaves with comb-filter taps so it keeps the vowel; the synthesized choir doubling it at the Degree; a leveler per
  voice.
- `src/audio/isonVox.test.ts`: tests for `bassVoicing` and `bassWeight`.
- `src/audio/webAudioOutput.ts`: the Ison on a path of its own (no shared limiter with the Degrees), the choir
  fetched when the audio context is made.
- `vite.config.ts` needs no change: its service worker precaches every built file, the loop included once it is
  imported from `src/`.

`git show 9bf735a:src/audio/isonVox.ts` prints that version.
