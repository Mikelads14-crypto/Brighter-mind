import React, { useEffect, useState } from 'react';
import { Music, Pause, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { MUSIC_TRACKS, musicEngine } from '../data/musicPlayer';
import type { MusicTrackId } from '../types/app';

interface MusicBarProps {
  compact?: boolean;
  className?: string;
}

export const MusicBar: React.FC<MusicBarProps> = ({ compact = false, className = '' }) => {
  const [state, setState] = useState(() => musicEngine.getState());
  const [prevVol, setPrevVol] = useState(0.45);

  useEffect(() => {
    return musicEngine.subscribe(() => {
      setState(musicEngine.getState());
    });
  }, []);

  const currentMeta = MUSIC_TRACKS.find((t) => t.id === state.trackId) || MUSIC_TRACKS[0];

  const handleToggleMute = () => {
    if (state.volume > 0) {
      setPrevVol(state.volume);
      musicEngine.setVolume(0);
    } else {
      musicEngine.setVolume(prevVol || 0.45);
    }
  };

  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs ${className}`}
      >
        <button
          type="button"
          onClick={() => musicEngine.toggle()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bm-accent)] px-2.5 py-1 font-bold text-slate-950 transition hover:brightness-110"
          title={state.playing ? 'Pause music' : 'Play music'}
        >
          {state.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{state.playing ? 'Pause' : 'Play'}</span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <Music className="h-3.5 w-3.5 text-[var(--bm-accent)] shrink-0" />
          <select
            aria-label="Select gameplay music track"
            value={state.trackId}
            onChange={(e) => musicEngine.selectTrack(e.target.value as MusicTrackId, true)}
            className="max-w-[190px] rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-xs font-semibold text-white outline-none"
          >
            {MUSIC_TRACKS.map((track) => (
              <option key={track.id} value={track.id} className="bg-slate-900 text-white">
                {track.title} ({track.badge})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => musicEngine.nextTrack()}
          className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/85 hover:bg-white/20"
          title="Next track"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleToggleMute}
          className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/85 hover:bg-white/20"
          title={state.volume > 0 ? 'Mute' : 'Unmute'}
        >
          {state.volume > 0 ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={state.volume}
          onChange={(e) => musicEngine.setVolume(Number(e.target.value))}
          aria-label="Music volume"
          className="w-16 accent-[var(--bm-accent)] cursor-pointer"
        />
      </div>
    );
  }

  return (
    <div className={`bm-card rounded-2xl border border-white/15 p-4 shadow-lg ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bm-accent)]/20 text-[var(--bm-accent)]">
            <Music className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-tight text-white truncate">
                {currentMeta.title}
              </span>
              <span className="rounded-md bg-[var(--bm-accent)]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--bm-accent)]">
                {currentMeta.badge}
              </span>
            </div>
            <p className="text-xs text-white/65 truncate">{currentMeta.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => musicEngine.toggle()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bm-accent)] px-3.5 py-2 text-xs font-black text-slate-950 transition hover:brightness-110"
          >
            {state.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {state.playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => musicEngine.nextTrack()}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15"
            title="Next track"
          >
            <SkipForward className="h-4 w-4" />
            Next
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="rounded-xl border border-white/15 bg-white/10 p-2 text-white hover:bg-white/15"
            title={state.volume > 0 ? 'Mute' : 'Unmute'}
          >
            {state.volume > 0 ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={state.volume}
            onChange={(e) => musicEngine.setVolume(Number(e.target.value))}
            aria-label="Music volume"
            className="w-20 accent-[var(--bm-accent)] cursor-pointer"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {MUSIC_TRACKS.map((track) => {
          const active = track.id === state.trackId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => musicEngine.selectTrack(track.id, true)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-[var(--bm-accent)] text-slate-950'
                  : 'border border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              {track.title}
              <span className={`ml-1 text-[10px] ${active ? 'text-slate-900/80' : 'text-white/50'}`}>
                · {track.badge}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
