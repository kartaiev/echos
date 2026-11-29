# Tempo Presets follow Boyer's tempo signatures

Supersedes ADR-0006.

The Tempo Presets now come from John Michael Boyer, "Byzantine Chant: The Received Tradition. A Lesson Book", Lesson IX, Tempo Signature (p. 88), the lesson book the project owner studies from. Melling's table (ADR-0006) put the slow tempo at 80-100 and the fastest from 180; Boyer's is wider at both ends.

Boyer gives, in beats a minute: Slow (Βραδεία) 54-68; Medium (Μέση) and Moderate (Μέτρια) together 72-108, the standard tempo, usually not written; Quick (Ταχεία) 120-200; Very Quick (Ταχυτάτη) 208-320. We take these with two readings:
- **No gaps.** Boyer's ranges leave gaps (68-72, 108-120, 200-208). Each preset runs on to where the next begins, so every tempo the metronome offers names a preset: Bradeia 54-72, Tacheia 120-208.
- **Mesi and Metria split.** Boyer gives them one range. We split it at its middle, 90: Mesi 72-90, Metria 90-120 (running on to Tacheia).

The metronome now reaches 320 chronoi a minute, the top of Very Quick, and that top belongs to Tachytati. The default stays 100, inside Boyer's standard range. Every preset stays `unreviewed` (ADR-0001) until a reviewer signs it off.
