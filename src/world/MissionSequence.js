// Timed subtitle and camera beats share the game clock. Finishing and
// skipping enter the same handoff; cancelling never enters gameplay.
export class MissionSequence {
  constructor(beats, show, render, finish) {
    this.beats = beats;
    this.show = show;
    this.render = render;
    this.finish = finish;
    this.index = 0;
    this.elapsed = 0;
    this.active = true;
    this.show(beats[0]);
    this.render(beats[0], 0);
  }

  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;
    while (this.elapsed >= this.beats[this.index].duration) {
      this.elapsed -= this.beats[this.index].duration;
      if (++this.index === this.beats.length) { this.skip(); return; }
      this.show(this.beats[this.index]);
    }
    const beat = this.beats[this.index];
    this.render(beat, this.elapsed / beat.duration, dt);
  }

  skip() {
    if (!this.active) return;
    this.cancel();
    this.finish();
  }

  cancel() { this.active = false; }
}

export const C9_RECAP = [
  { shot: 'street', duration: 10, speaker: 'FIELD RECORD', text: 'Vardona was evacuated after a contamination report that did not add up. The Dominion Front occupied the city in the aftermath.' },
  { shot: 'street', duration: 10, speaker: 'FIELD RECORD', text: 'The Helios Core is an experimental neural-energy device. Intelligence officer Maya Rook went missing while tracing it.' },
  { shot: 'station', duration: 11, speaker: 'FIELD RECORD', text: 'Her encrypted signal led Vale to Metro Line C-9 and the Orpheus Facility beneath Vardona. It could be live, a recording, or a trap.' },
  { shot: 'station', duration: 7, speaker: 'MAYA ROOK / DISTORTED', text: 'If you come looking for me, do not trust your own memories.', cue: 'radio' },
];

export const C9_OPENING = [
  { shot: 'street', duration: 4, speaker: 'FIELD RECORD', text: 'BROKEN DISTRICT • METRO LINE C-9 • 02:10 AM', cue: 'rain' },
  { shot: 'stairs', duration: 4, speaker: 'VALE', text: 'Line C-9 ahead. They sealed it during the evacuation.', cue: 'rail' },
  { shot: 'station', duration: 5, speaker: 'EVACUATION MANIFEST', text: 'FINAL TRAIN — PASSENGER: ARIN VALE. MEDICAL TRANSFER: ORPHEUS.' },
  { shot: 'board', duration: 3, speaker: 'VALE', text: 'That’s my name. I wasn’t here.' },
  { shot: 'ride', duration: 5, speaker: 'VALE', text: 'No driver. Something’s in the rear carriage.', cue: 'rail' },
  { shot: 'crash', duration: 2, speaker: 'TRAIN SYSTEM', text: 'Emergency braking. Line obstruction.', cue: 'crash' },
];

export function signalOpening(withRecap) {
  return withRecap ? [...C9_RECAP, ...C9_OPENING] : C9_OPENING;
}
