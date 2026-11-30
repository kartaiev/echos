# The Ison's recorded loops

The Ison is sung by two recordings, looped (see `src/audio/isonVox.ts`):

- `src/assets/ison/ison-bass.m4a`: a low male choir on D2 (73.416 Hz). Loop from 0.125 s for 808384 samples
  (16.84 s) at 48 kHz. It sounds an octave below the Degree.
- `src/assets/ison/ison-choir.m4a`: a choir on E3 (164.814 Hz). Loop from 0.125 s for 1099307 samples (22.90 s) at
  48 kHz. It sounds on the Degree.

Both files carry 12000 more samples after the loop (the start of the loop again), so the loop can be read without
running out.

## How they were made

From the original recordings (`.scratch/ison-originals/`, not in the repository), with `makeloop.py` (numpy only):
pitch tracking, varispeed to hold the pitch, slow loudness leveling, a 2 s crossfade at the seam.

```bash
python3 makeloop.py ison-bass-original.wav bass-loop.wav 73.416 2 22
```

```bash
python3 makeloop.py ison-choir-original.wav choir-loop.wav 164.814 1.5 27.5
```

```bash
afconvert -f m4af -d aac -b 128000 choir-loop.wav ison-choir.m4a
```

The script prints the loop length in samples: put it in `loopS` in `isonVox.ts`. Raising a loop by one or two
octaves keeps less of its sound (bass 4.2 and 9.5 dB, choir 4.1 and 7.4 dB, measured offline): `octaveUpGains`
puts that back.
