import type { MusicTrackId } from '../types/app';

export interface MusicTrackMeta {
  id: MusicTrackId;
  title: string;
  badge: string;
  subtitle: string;
  src: string | null;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'stuck-in-loop',
    title: 'Stuck in the Loop',
    badge: 'Top Pick',
    subtitle: 'High-energy synth-pop studio track',
    src: '/assets/aistudio/The_Silent_Door_b34bd6bb.mp3',
  },
  {
    id: 'saltwater-sleigh',
    title: 'Saltwater Sleigh',
    badge: 'Seasonal',
    subtitle: 'Breezy coastal winter instrumental',
    src: '/assets/aistudio/Saltwater_Sleigh_ee9d1d6e.mp3',
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    badge: 'Festive',
    subtitle: 'Bright celesta & sleigh chime arrangement',
    src: null,
  },
  {
    id: 'merry-christmas',
    title: 'Merry Christmas',
    badge: 'Festive',
    subtitle: 'Warm holiday bell & brass waltz loop',
    src: null,
  },
  {
    id: 'joy-to-the-world',
    title: 'Joy to the World',
    badge: 'Festive',
    subtitle: 'Uplifting festive carol synth chimes',
    src: null,
  },
];

// MIDI-to-Hz helper
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Note steps [midi, beats]
type MelodyStep = [number, number];

const MELODIES: Record<Exclude<MusicTrackId, 'stuck-in-loop' | 'saltwater-sleigh'>, { bpm: number; notes: MelodyStep[] }> = {
  'jingle-bells': {
    bpm: 132,
    notes: [
      [76, 1], [76, 1], [76, 2],
      [76, 1], [76, 1], [76, 2],
      [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
      [77, 1], [77, 1], [77, 1.5], [77, 0.5],
      [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
      [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    ],
  },
  'merry-christmas': {
    bpm: 126,
    notes: [
      [67, 1],
      [72, 1], [72, 0.5], [74, 0.5], [72, 0.5], [71, 0.5],
      [69, 1], [69, 1], [69, 1],
      [74, 1], [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5],
      [71, 1], [67, 1], [67, 1],
      [76, 1], [76, 0.5], [77, 0.5], [76, 0.5], [74, 0.5],
      [72, 1], [69, 1], [67, 0.5], [67, 0.5],
      [69, 1], [74, 1], [71, 1], [72, 3],
    ],
  },
  'joy-to-the-world': {
    bpm: 118,
    notes: [
      [84, 1.5], [83, 0.75], [81, 0.25], [79, 1.5], [77, 0.5],
      [76, 1], [74, 1], [72, 1.5], [79, 0.5],
      [81, 1.5], [81, 0.5], [83, 1.5], [83, 0.5], [84, 2.5],
      [84, 0.5], [84, 0.5], [83, 0.5], [81, 0.5], [79, 0.5],
      [79, 0.75], [77, 0.25], [76, 1], [74, 1], [72, 2],
    ],
  },
};

class MusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private currentTrack: MusicTrackId = 'stuck-in-loop';
  private playing = false;
  private volume = 0.45;
  private stepIdx = 0;
  private listeners = new Set<() => void>();

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  getState() {
    return {
      trackId: this.currentTrack,
      playing: this.playing,
      volume: this.volume,
    };
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
    this.emit();
  }

  private stopAllPlayback() {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private scheduleSynthStep() {
    if (!this.playing) return;
    if (this.currentTrack === 'stuck-in-loop' || this.currentTrack === 'saltwater-sleigh') return;
    const song = MELODIES[this.currentTrack];
    if (!song) return;

    const AudioCtor =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        : null;
    if (!AudioCtor) return;
    if (!this.ctx) this.ctx = new AudioCtor();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const [midi, beats] = song.notes[this.stepIdx % song.notes.length];
    this.stepIdx = (this.stepIdx + 1) % song.notes.length;

    const beatSec = 60 / song.bpm;
    const durSec = Math.max(0.12, beats * beatSec);
    const now = this.ctx.currentTime;

    const playVoice = (freq: number, wave: OscillatorType, gainAmt: number, decay = durSec) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainAmt * this.volume, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + decay + 0.03);
    };

    // Lead celesta + soft warm harmony third/bass
    playVoice(midiToFreq(midi), 'triangle', 0.16, durSec * 0.95);
    playVoice(midiToFreq(midi - 12), 'sine', 0.08, durSec * 0.85);

    this.timer = setTimeout(() => {
      this.scheduleSynthStep();
    }, durSec * 1000);
  }

  play(trackId?: MusicTrackId) {
    if (trackId) {
      this.currentTrack = trackId;
      this.stepIdx = 0;
    }
    this.stopAllPlayback();
    this.playing = true;

    const meta = MUSIC_TRACKS.find((t) => t.id === this.currentTrack) || MUSIC_TRACKS[0];
    if (meta.src && typeof Audio !== 'undefined') {
      if (!this.audioEl) {
        this.audioEl = new Audio();
        this.audioEl.loop = true;
      }
      if (!this.audioEl.src.endsWith(meta.src)) {
        this.audioEl.src = meta.src;
      }
      this.audioEl.volume = this.volume;
      this.audioEl.play().catch(() => {});
    } else {
      this.scheduleSynthStep();
    }
    this.emit();
  }

  pause() {
    this.playing = false;
    this.stopAllPlayback();
    this.emit();
  }

  toggle() {
    if (this.playing) {
      this.pause();
    } else {
      this.play();
    }
  }

  selectTrack(trackId: MusicTrackId, autoPlay = true) {
    this.currentTrack = trackId;
    this.stepIdx = 0;
    if (autoPlay || this.playing) {
      this.play(trackId);
    } else {
      this.emit();
    }
  }

  nextTrack() {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === this.currentTrack);
    const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length];
    this.selectTrack(next.id, true);
  }
}

export const musicEngine = new MusicEngine();
