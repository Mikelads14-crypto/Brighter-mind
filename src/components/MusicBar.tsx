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
        className={`flex flex-wrap items-center gap-2 border bm-border-hairline rounded-lg px-2.5 py-1.5 text-xs ${className}`}
        style={{ backgroundColor: 'var(--bm-well-bg)', color: 'var(--bm-text)' }}
      >
        <button
          type="button"
          onClick={() => musicEngine.toggle()}
          className="bm-btn-accent inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold cursor-pointer"
          title={state.playing ? 'Pause music' : 'Play music'}
        >
          {state.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{state.playing ? 'Pause' : 'Play'}</span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <Music className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--bm-accent)' }} />
          <select
            aria-label="Select gameplay music track"
            value={state.trackId}
            onChange={(e) => musicEngine.selectTrack(e.target.value as MusicTrackId, true)}
            className="bm-input max-w-[180px] px-2 py-1 text-xs font-semibold outline-none cursor-pointer"
          >
            {MUSIC_TRACKS.map((track) => (
              <option key={track.id} value={track.id} className="bg-slate-900 text-white">
                {track.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => musicEngine.nextTrack()}
          className="bm-control p-1.5 cursor-pointer"
          title="Next track"
          aria-label="Next track"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleToggleMute}
          className="bm-control p-1.5 cursor-pointer"
          title={state.volume > 0 ? 'Mute' : 'Unmute'}
          aria-label={state.volume > 0 ? 'Mute' : 'Unmute'}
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
          className="w-14 accent-[var(--bm-accent)] cursor-pointer"
        />
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`} style={{ color: 'var(--bm-text)' }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium opacity-65">Soundtrack · {currentMeta.badge}</p>
          <p className="font-display text-sm font-bold truncate mt-0.5">{currentMeta.title}</p>
          <p className="text-xs opacity-65 truncate mt-0.5">{currentMeta.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => musicEngine.toggle()}
          className="bm-btn-accent h-9 w-9 inline-flex items-center justify-center shrink-0 cursor-pointer"
          title={state.playing ? 'Pause music' : 'Play music'}
          aria-label={state.playing ? 'Pause music' : 'Play music'}
        >
          {state.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => musicEngine.nextTrack()}
          className="bm-control h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
          title="Next track"
        >
          <SkipForward className="h-3.5 w-3.5" />
          <span>Next</span>
        </button>
        <button
          type="button"
          onClick={handleToggleMute}
          className="bm-control h-8 w-8 inline-flex items-center justify-center cursor-pointer shrink-0"
          title={state.volume > 0 ? 'Mute' : 'Unmute'}
          aria-label={state.volume > 0 ? 'Mute' : 'Unmute'}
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
          className="flex-1 min-w-0 accent-[var(--bm-accent)] cursor-pointer"
        />
      </div>

      <div className="divide-y bm-border-hairline border-t bm-border-hairline">
        {MUSIC_TRACKS.map((track, idx) => {
          const active = track.id === state.trackId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => musicEngine.selectTrack(track.id, true)}
              className="w-full py-2 flex items-center justify-between gap-2 text-left text-xs transition cursor-pointer hover:opacity-100"
              style={active ? { color: 'var(--bm-accent)' } : { color: 'var(--bm-text)', opacity: 0.72 }}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="font-mono-num text-[11px] opacity-65 shrink-0">0{idx + 1}</span>
                <span className={`truncate ${active ? 'font-bold' : 'font-medium'}`}>{track.title}</span>
              </span>
              <span className="text-[11px] opacity-65 shrink-0">{active && state.playing ? 'Playing' : track.badge}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
