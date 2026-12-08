import { useEffect, useMemo, useState } from 'react';
import { Beaker, PlusCircle, RotateCcw, Undo2 } from 'lucide-react';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { MusicBar } from '../MusicBar';

const WATER_COLORS = [
  { id: 'ruby', name: 'Ruby', hex: '#ef4444' },
  { id: 'cobalt', name: 'Cobalt', hex: '#3b82f6' },
  { id: 'emerald', name: 'Emerald', hex: '#22c55e' },
  { id: 'amber', name: 'Amber', hex: '#facc15' },
  { id: 'violet', name: 'Violet', hex: '#a855f7' },
  { id: 'cyan', name: 'Cyan', hex: '#06b6d4' },
  { id: 'coral', name: 'Coral', hex: '#fb7185' },
  { id: 'orange', name: 'Tangerine', hex: '#f97316' },
  { id: 'lime', name: 'Lime', hex: '#84cc16' },
  { id: 'indigo', name: 'Indigo', hex: '#6366f1' },
  { id: 'teal', name: 'Teal', hex: '#14b8a6' },
  { id: 'magenta', name: 'Magenta', hex: '#ec4899' },
];

const TUBE_CAP = 4;

function createSeededRng(level: number): () => number {
  let a = (level * 2654435761 + 1013904223) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getWaterSortDifficulty(level: number): {
  label: 'Easy' | 'Medium' | 'Hard' | 'Trifficult';
  colorCount: number;
  emptyCount: number;
} {
  if (level <= 100) {
    return { label: 'Easy', colorCount: level <= 35 ? 3 : 4, emptyCount: 2 };
  }
  if (level <= 300) {
    return { label: 'Medium', colorCount: level <= 200 ? 5 : 6, emptyCount: 2 };
  }
  if (level <= 600) {
    return { label: 'Hard', colorCount: level <= 450 ? 7 : 8, emptyCount: 2 };
  }
  return {
    label: 'Trifficult',
    colorCount: level <= 750 ? 9 : level <= 900 ? 10 : 11,
    emptyCount: 2,
  };
}

function generateWaterSortBoard(level: number): number[][] {
  const { colorCount, emptyCount } = getWaterSortDifficulty(level);
  const rng = createSeededRng(level);

  const pool: number[] = [];
  for (let c = 0; c < colorCount; c++) {
    for (let k = 0; k < TUBE_CAP; k++) pool.push(c);
  }

  for (let attempt = 0; attempt < 15; attempt++) {
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const tubes: number[][] = [];
    for (let t = 0; t < colorCount; t++) {
      tubes.push(shuffled.slice(t * TUBE_CAP, (t + 1) * TUBE_CAP));
    }
    const anyPreSolved = tubes.some(
      (tube) => tube.length === TUBE_CAP && tube.every((x) => x === tube[0]),
    );
    if (!anyPreSolved || attempt === 14) {
      for (let e = 0; e < emptyCount; e++) tubes.push([]);
      return tubes;
    }
  }
  return [];
}

function isTubeComplete(tube: number[]): boolean {
  return tube.length === TUBE_CAP && tube.every((c) => c === tube[0]);
}

function canPour(src: number[], dst: number[]): boolean {
  if (src.length === 0 || dst.length >= TUBE_CAP) return false;
  if (dst.length === 0) {
    // Avoid futile moving a uniform half-full/full tube into an empty tube unless splitting needed
    return !src.every((c) => c === src[0]);
  }
  return src[src.length - 1] === dst[dst.length - 1];
}

export function WaterSortGame({
  level,
  onComplete,
}: {
  level: number;
  onComplete: (
    gameType: string,
    score: number,
    won: boolean,
    coins: number,
    gems: number,
    xp: number,
    label: string,
  ) => void;
}) {
  const difficulty = useMemo(() => getWaterSortDifficulty(level), [level]);
  const tier = useMemo(() => getLevelTier(level), [level]);
  const initialTubes = useMemo(() => generateWaterSortBoard(level), [level]);

  const [tubes, setTubes] = useState<number[][]>(initialTubes);
  const [history, setHistory] = useState<number[][][]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [extraTubeUsed, setExtraTubeUsed] = useState(false);

  useEffect(() => {
    setTubes(initialTubes.map((t) => [...t]));
    setHistory([]);
    setSelectedIdx(null);
    setMoves(0);
    setExtraTubeUsed(false);
  }, [initialTubes, level]);

  const handleTubeClick = (idx: number) => {
    if (selectedIdx === null) {
      if (tubes[idx].length === 0 || isTubeComplete(tubes[idx])) return;
      setSelectedIdx(idx);
      playSound('tap');
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    const src = tubes[selectedIdx];
    const dst = tubes[idx];
    if (!canPour(src, dst)) {
      if (dst.length > 0 && !isTubeComplete(dst)) {
        setSelectedIdx(idx);
        playSound('tap');
      } else {
        setSelectedIdx(null);
        playSound('error');
      }
      return;
    }

    const topColor = src[src.length - 1];
    let pourCount = 0;
    for (let i = src.length - 1; i >= 0; i--) {
      if (src[i] === topColor) pourCount++;
      else break;
    }
    const availableSpace = TUBE_CAP - dst.length;
    const actualPour = Math.min(pourCount, availableSpace);

    const snapshot = tubes.map((t) => [...t]);
    const nextTubes = tubes.map((t) => [...t]);
    for (let k = 0; k < actualPour; k++) {
      const popped = nextTubes[selectedIdx].pop();
      if (popped !== undefined) nextTubes[idx].push(popped);
    }

    setHistory((prev) => [...prev, snapshot]);
    setTubes(nextTubes);
    setSelectedIdx(null);
    setMoves((m) => m + 1);
    playSound('tap');

    const solved = nextTubes.every((t) => t.length === 0 || isTubeComplete(t));
    if (solved) {
      playSound('success');
      const bonus = difficulty.label === 'Trifficult' ? 85 : difficulty.label === 'Hard' ? 50 : difficulty.label === 'Medium' ? 25 : 10;
      const score = Math.max(200, 1200 - moves * 12 + bonus * 4);
      onComplete(
        'water-sort',
        score,
        true,
        tier.coinReward + bonus,
        tier.gemReward + (difficulty.label === 'Trifficult' ? 4 : 1),
        tier.xpReward + bonus * 2,
        `Water Sort Lv.${level} (${difficulty.label}) sorted in ${moves + 1} pours!`,
      );
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTubes(prev);
    setSelectedIdx(null);
    playSound('tap');
  };

  const handleRestart = () => {
    setTubes(initialTubes.map((t) => [...t]));
    setHistory([]);
    setSelectedIdx(null);
    setMoves(0);
    setExtraTubeUsed(false);
  };

  const handleAddExtraTube = () => {
    if (extraTubeUsed) return;
    setTubes((prev) => [...prev, []]);
    setExtraTubeUsed(true);
    playSound('success');
  };

  const completedCount = tubes.filter(isTubeComplete).length;

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-black text-cyan-300">
            <Beaker className="w-3.5 h-3.5" />
            {difficulty.label} Bracket · Level {level} / 1000
          </span>
          <p className="text-xs opacity-75 mt-1">
            Sort each color into its own flask ({completedCount}/{difficulty.colorCount} complete) · Pours: {moves}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3.5 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={extraTubeUsed}
            onClick={handleAddExtraTube}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 px-3.5 py-2 text-xs font-bold text-amber-300 disabled:opacity-40 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            {extraTubeUsed ? '+1 Flask Added' : '+1 Empty Flask'}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="bm-card rounded-2xl border border-white/15 p-3.5 sm:p-7">
        <div className="flex flex-wrap items-end justify-center gap-2.5 sm:gap-5 min-h-[220px] sm:min-h-[250px]">
          {tubes.map((tube, idx) => {
            const isSel = selectedIdx === idx;
            const complete = isTubeComplete(tube);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTubeClick(idx)}
                aria-label={`Bottle ${idx + 1} with ${tube.length} layers`}
                className={`relative flex flex-col-reverse justify-start w-12 sm:w-16 h-36 sm:h-48 rounded-b-3xl rounded-t-lg border-2 p-1 transition-all cursor-pointer ${
                  isSel
                    ? '-translate-y-4 border-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.45)]'
                    : complete
                      ? 'border-emerald-400 bg-emerald-500/10'
                      : 'border-white/35 bg-white/5 hover:border-white/60'
                }`}
              >
                {/* Glass rim */}
                <div className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 w-[112%] h-2 rounded-full border border-white/35 bg-white/10" />
                {tube.map((colorIdx, layerIdx) => {
                  const col = WATER_COLORS[colorIdx % WATER_COLORS.length];
                  return (
                    <div
                      key={layerIdx}
                      className="w-full h-[23%] rounded-sm transition-all duration-200 border-t border-white/25"
                      style={{
                        backgroundColor: col.hex,
                        borderBottomLeftRadius: layerIdx === 0 ? '18px' : '4px',
                        borderBottomRightRadius: layerIdx === 0 ? '18px' : '4px',
                      }}
                    />
                  );
                })}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
