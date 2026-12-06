import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Gem,
  Heart,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RUNNER_CHARACTERS } from '../data/themes';
import { drawRunnerCharacter } from './RunnerCharacterPreview';
import { isSoundEnabled, playSound, setSoundEnabled } from '../data/gamesContent';
import {
  generateChoiceLevel,
  generateColorCheckLevel,
  generateMathLevel,
  generateRunnerLevel,
  generateSlidingPuzzleLevel,
  generateUnscrambleLevel,
  generateWordSwipeLevel,
  getLevelModeSummary,
  getLevelTier,
} from '../data/levelGenerator';
import type { GameModeId } from '../types/app';

const MODE_LABELS: Record<GameModeId, { title: string; short: string; subtitle: string }> = {
  'word-swipe': {
    title: 'Word Swipe',
    short: 'Word Swipe',
    subtitle: 'Boxless progressive 5×5 to 9×9 grids — swipe horizontally, vertically, diagonally & backwards with no timer.',
  },
  'color-check': {
    title: 'Color Check',
    short: 'Color Check',
    subtitle: 'Sharpen perception across 1,000 levels of Stroop ink vs. word checks and odd-shade grids.',
  },
  runner: {
    title: 'BrightRun Dash',
    short: 'Running Game',
    subtitle: 'Jump, double-jump, and slide past obstacles while collecting coins and gems to reach the target distance.',
  },
  puzzles: {
    title: 'Sliding Tile Puzzle',
    short: 'Puzzles',
    subtitle: 'Order the tiles sequentially across 3×3, 4×4, and 5×5 boards.',
  },
  unscramble: {
    title: 'Unscramble Words',
    short: 'Unscramble',
    subtitle: 'Reorder scrambled tiles — watch out for decoy letters at higher levels.',
  },
  math: {
    title: 'Math Sprint',
    short: 'Math',
    subtitle: 'Mental arithmetic progressing into percentages and algebra.',
  },
  riddles: {
    title: 'Riddles Challenge',
    short: 'Riddles',
    subtitle: 'Solve lateral-thinking riddles to advance through 1,000 levels.',
  },
  science: {
    title: 'Science Lab',
    short: 'Science',
    subtitle: 'Physics, chemistry, biology, and dynamic STEM problems.',
  },
  vocabulary: {
    title: 'Vocabulary Builder',
    short: 'Vocabulary',
    subtitle: 'Synonyms, antonyms, and precise word meanings.',
  },
  quizzes: {
    title: 'Grand Quiz Mix',
    short: 'Quizzes',
    subtitle: 'World knowledge, geometry, and sequence challenges.',
  },
};

export function SoloGamesView() {
  const {
    activeGameMode,
    activeDailyId,
    isAdmin,
    isSuperAdmin,
    launchGame,
    recordGameCompletion,
    spendCoinsForHint,
    user,
  } = useApp();

  const [mode, setMode] = useState<GameModeId>(activeGameMode || 'word-swipe');
  const unlockedLevel = user.gameLevels?.[mode] ?? 1;
  const allLevelsUnlocked = isSuperAdmin;
  const effectiveMaxLevel = allLevelsUnlocked ? 1000 : unlockedLevel;
  const [selectedLevel, setSelectedLevel] = useState<number>(
    allLevelsUnlocked ? 1 : Math.min(1000, Math.max(1, unlockedLevel)),
  );
  const [levelInput, setLevelInput] = useState<string>(
    String(allLevelsUnlocked ? 1 : Math.min(1000, Math.max(1, unlockedLevel))),
  );
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(!isSoundEnabled());
  const [runKey, setRunKey] = useState(0);

  const [summary, setSummary] = useState<{
    won: boolean;
    score: number;
    coinsEarned: number;
    gemsEarned: number;
    xpEarned: number;
    label: string;
    playedLevel: number;
  } | null>(null);

  useEffect(() => {
    if (activeGameMode) {
      setMode(activeGameMode);
      const lv = allLevelsUnlocked ? 1 : user.gameLevels?.[activeGameMode] ?? 1;
      setSelectedLevel(lv);
      setLevelInput(String(lv));
      setLockNotice(null);
      setSummary(null);
      setRunKey((k) => k + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGameMode]);

  const switchMode = (nextMode: GameModeId) => {
    setMode(nextMode);
    const lv = allLevelsUnlocked ? 1 : user.gameLevels?.[nextMode] ?? 1;
    setSelectedLevel(lv);
    setLevelInput(String(lv));
    setLockNotice(null);
    setSummary(null);
    setRunKey((k) => k + 1);
    launchGame(nextMode, null);
  };

  const applyLevel = (lv: number, bypassLock = false) => {
    const requested = Math.min(1000, Math.max(1, Math.floor(lv) || 1));
    if (!allLevelsUnlocked && !bypassLock && requested > unlockedLevel) {
      setLockNotice(
        `Level ${requested} is locked. Complete Level ${unlockedLevel} first to unlock Level ${unlockedLevel + 1}.`,
      );
      setLevelInput(String(selectedLevel));
      return;
    }
    setLockNotice(null);
    setSelectedLevel(requested);
    setLevelInput(String(requested));
    setSummary(null);
    setRunKey((k) => k + 1);
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundEnabled(!next);
  };

  const handleFinish = async (
    gameType: string,
    score: number,
    won: boolean,
    coinsEarned: number,
    gemsEarned: number,
    xpEarned: number,
    label: string,
  ) => {
    playSound(won ? 'win' : 'error');
    setSummary({
      won,
      score,
      coinsEarned,
      gemsEarned,
      xpEarned,
      label,
      playedLevel: selectedLevel,
    });
    await recordGameCompletion({
      gameType,
      score,
      won,
      coinsEarned,
      gemsEarned,
      xpEarned,
      dailyChallengeId: activeDailyId,
      completedLevel: selectedLevel,
    });
  };

  const tier = getLevelTier(selectedLevel);
  const isWordSwipe = mode === 'word-swipe';

  return (
    <div className="space-y-5 pb-10">
      {/* Mode Switcher Bar */}
      <div className="bm-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full">
          {(Object.keys(MODE_LABELS) as GameModeId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => switchMode(id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                mode === id ? 'bm-btn-accent' : 'bm-control'
              }`}
            >
              {MODE_LABELS[id].short}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-num text-xs inline-flex items-center gap-1 font-semibold">
            <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
            {user.coins}
          </span>
          <span className="font-mono-num text-xs inline-flex items-center gap-1 font-semibold">
            <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
            {user.gems}
          </span>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="min-h-[40px] min-w-[40px] rounded-xl bm-control flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 1,000-Level Progression Strip */}
      <div className="bm-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
              <span>{getLevelModeSummary(mode, selectedLevel)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {allLevelsUnlocked
                  ? 'Admin All-Access · Lv.1–1,000 Unlocked'
                  : isAdmin
                    ? `Executive Admin · Unlocked up to Lv.${unlockedLevel} / 1,000`
                    : `Unlocked up to Lv.${unlockedLevel} / 1,000`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-lg sm:text-xl font-bold">
                Level {selectedLevel} <span className="opacity-65 font-normal text-sm">/ 1,000</span>
              </h2>
              <span className="text-xs font-mono-num opacity-80">
                Reward: +{tier.coinReward} Coins · +{tier.gemReward} Gems
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedLevel <= 1}
              onClick={() => applyLevel(selectedLevel - 1)}
              aria-label="Previous level"
              className="min-h-[40px] min-w-[40px] rounded-xl bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyLevel(Number(levelInput));
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="number"
                min={1}
                max={effectiveMaxLevel}
                value={levelInput}
                onChange={(e) => setLevelInput(e.target.value)}
                aria-label={`Jump to unlocked level 1 to ${effectiveMaxLevel}`}
                className="w-20 min-h-[40px] px-2.5 rounded-xl bm-input font-mono-num text-xs text-center focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3 rounded-xl bm-control text-xs font-semibold cursor-pointer"
              >
                Go
              </button>
            </form>

            <button
              type="button"
              disabled={selectedLevel >= effectiveMaxLevel}
              onClick={() => applyLevel(selectedLevel + 1)}
              aria-label={
                selectedLevel >= effectiveMaxLevel && !allLevelsUnlocked
                  ? 'Complete current level to unlock next level'
                  : 'Next level'
              }
              title={
                selectedLevel >= effectiveMaxLevel && !allLevelsUnlocked
                  ? 'Complete current level first to unlock'
                  : 'Next level'
              }
              className="min-h-[40px] min-w-[40px] rounded-xl bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              {!allLevelsUnlocked && selectedLevel >= unlockedLevel && selectedLevel < 1000 ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>

            <div className="hidden sm:flex items-center gap-1 pl-2 border-l bm-border-hairline">
              {[1, 100, 300, 600, 1000].map((lv) => {
                const locked = !allLevelsUnlocked && lv > unlockedLevel;
                return (
                  <button
                    key={lv}
                    type="button"
                    disabled={locked}
                    onClick={() => applyLevel(lv)}
                    title={locked ? `Complete up to Level ${lv - 1} to unlock` : `Play Level ${lv}`}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-mono-num inline-flex items-center gap-1 transition ${
                      selectedLevel === lv
                        ? 'bm-btn-accent font-bold cursor-pointer'
                        : locked
                          ? 'bm-well opacity-45 cursor-not-allowed'
                          : 'bm-control cursor-pointer'
                    }`}
                  >
                    {locked && <Lock className="w-3 h-3" />}
                    <span>{lv}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {lockNotice && (
          <p className="text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
            {lockNotice}
          </p>
        )}
      </div>

      {/* Main Game Container (Word Swipe always keeps crisp alabaster/white light canvas) */}
      <div
        className={`rounded-3xl p-5 sm:p-8 max-w-5xl mx-auto transition-colors ${
          isWordSwipe
            ? 'bg-slate-50 text-slate-900 border border-slate-200 shadow-2xl'
            : 'bm-card'
        }`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b ${
            isWordSwipe ? 'border-slate-200' : 'bm-border-hairline'
          }`}
        >
          <div>
            <p className={`text-xs font-medium ${isWordSwipe ? 'text-slate-500' : 'opacity-75'}`}>
              {activeDailyId ? 'Daily Quest Active · ' : ''}Level {selectedLevel} of 1,000 · {tier.name} Tier
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
              {MODE_LABELS[mode].title}
            </h1>
            <p className={`text-xs sm:text-sm mt-0.5 ${isWordSwipe ? 'text-slate-600' : 'opacity-80'}`}>
              {MODE_LABELS[mode].subtitle}
            </p>
          </div>

          {summary && (
            <button
              type="button"
              onClick={() => applyLevel(summary.playedLevel)}
              className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
                isWordSwipe
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bm-btn-accent'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Replay Lv.{summary.playedLevel}</span>
            </button>
          )}
        </div>

        {summary ? (
          <div className="py-8 text-center space-y-6">
            <h2 className="font-display text-3xl font-extrabold">{summary.label}</h2>
            <p
              className={`font-mono-num text-4xl font-bold ${
                isWordSwipe ? 'text-violet-700' : ''
              }`}
              style={!isWordSwipe ? { color: 'var(--bm-accent)' } : undefined}
            >
              {summary.score} pts
            </p>
            <div className="flex items-center justify-center gap-6 text-sm font-mono-num">
              <span className="inline-flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-500" />+{summary.coinsEarned} Coins
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gem className="w-4 h-4 text-cyan-500" />+{summary.gemsEarned} Gems
              </span>
              <span>+{summary.xpEarned} XP</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {summary.won && summary.playedLevel < 1000 && (
                <button
                  type="button"
                  onClick={() => applyLevel(summary.playedLevel + 1, true)}
                  className={`min-h-[48px] px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer ${
                    isWordSwipe
                      ? 'bg-violet-600 text-white hover:bg-violet-700'
                      : 'bm-btn-accent'
                  }`}
                >
                  <span>Next Level (Lv.{summary.playedLevel + 1})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => applyLevel(summary.playedLevel)}
                className={`min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm cursor-pointer ${
                  isWordSwipe
                    ? 'bg-slate-200 text-slate-900 hover:bg-slate-300'
                    : 'bm-control'
                }`}
              >
                Retry Level {summary.playedLevel}
              </button>
            </div>
          </div>
        ) : mode === 'word-swipe' ? (
          <WordSwipeGame
            key={`ws-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(15)}
          />
        ) : mode === 'color-check' ? (
          <ColorCheckGame
            key={`cc-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'runner' ? (
          <RunnerGame
            key={`run-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'puzzles' ? (
          <SlidingPuzzleGame
            key={`puz-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'unscramble' ? (
          <UnscrambleGame
            key={`uns-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(15)}
          />
        ) : mode === 'math' ? (
          <MathSprintGame
            key={`math-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : (
          <MultipleChoiceGame
            key={`${mode}-${selectedLevel}-${runKey}`}
            mode={mode}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(10)}
          />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Word Swipe — Progressive 5x5..9x9 Light Canvas, Boxless Letters & Boxless Word List
// ---------------------------------------------------------------------------

interface FoundWordPath {
  word: string;
  cells: number[];
  paletteIdx: number;
}

const FOUND_PALETTES = [
  {
    stroke: '#059669',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800',
    icon: 'text-emerald-600',
    letterHighlight: 'bg-emerald-500/20 text-emerald-950 font-black rounded-full',
  },
  {
    stroke: '#0284c7',
    dot: 'bg-sky-600',
    text: 'text-sky-800',
    icon: 'text-sky-600',
    letterHighlight: 'bg-sky-500/20 text-sky-950 font-black rounded-full',
  },
  {
    stroke: '#d97706',
    dot: 'bg-amber-600',
    text: 'text-amber-900',
    icon: 'text-amber-600',
    letterHighlight: 'bg-amber-500/25 text-amber-950 font-black rounded-full',
  },
  {
    stroke: '#e11d48',
    dot: 'bg-rose-600',
    text: 'text-rose-800',
    icon: 'text-rose-600',
    letterHighlight: 'bg-rose-500/20 text-rose-950 font-black rounded-full',
  },
  {
    stroke: '#4f46e5',
    dot: 'bg-indigo-600',
    text: 'text-indigo-800',
    icon: 'text-indigo-600',
    letterHighlight: 'bg-indigo-500/20 text-indigo-950 font-black rounded-full',
  },
  {
    stroke: '#0d9488',
    dot: 'bg-teal-600',
    text: 'text-teal-800',
    icon: 'text-teal-600',
    letterHighlight: 'bg-teal-500/20 text-teal-950 font-black rounded-full',
  },
];

function buildStraightPath(startIdx: number, endIdx: number, gridSize: number): number[] {
  if (startIdx === endIdx) return [startIdx];
  const r1 = Math.floor(startIdx / gridSize);
  const c1 = startIdx % gridSize;
  const r2 = Math.floor(endIdx / gridSize);
  const c2 = endIdx % gridSize;
  const dr = r2 - r1;
  const dc = c2 - c1;

  const angle = Math.atan2(dr, dc);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  const stepR = Math.round(Math.sin(snapped));
  const stepC = Math.round(Math.cos(snapped));
  if (stepR === 0 && stepC === 0) return [startIdx];

  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const cells: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const r = r1 + stepR * k;
    const c = c1 + stepC * k;
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) break;
    cells.push(r * gridSize + c);
  }
  return cells;
}

function cellsToSvgPoints(cells: number[], gridSize: number): string {
  return cells
    .map((idx) => {
      const r = Math.floor(idx / gridSize);
      const c = idx % gridSize;
      const x = ((c + 0.5) / gridSize) * 100;
      const y = ((r + 0.5) / gridSize) * 100;
      return `${x},${y}`;
    })
    .join(' ');
}

function WordSwipeGame({
  level,
  onComplete,
  onSpendHint,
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
  onSpendHint: () => boolean;
}) {
  const levelData = useMemo(() => generateWordSwipeLevel(level), [level]);
  const [path, setPath] = useState<number[]>([]);
  const [foundPaths, setFoundPaths] = useState<FoundWordPath[]>([]);
  const [dragging, setDragging] = useState(false);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [lastFoundWord, setLastFoundWord] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState(
    'Drag in straight lines horizontally, vertically, diagonally, or backwards.',
  );

  const completedRef = useRef(false);
  const dragMovedRef = useRef(false);
  const startTileRef = useRef<number | null>(null);

  useEffect(() => {
    setPath([]);
    setFoundPaths([]);
    setHintCell(null);
    setLastFoundWord(null);
    completedRef.current = false;
  }, [levelData]);

  const foundWords = useMemo(() => foundPaths.map((fp) => fp.word), [foundPaths]);

  const cellPaletteMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const entry of foundPaths) {
      for (const cell of entry.cells) {
        map.set(cell, entry.paletteIdx);
      }
    }
    return map;
  }, [foundPaths]);

  const score = useMemo(
    () => foundWords.reduce((acc, w) => acc + w.length * 40, 0),
    [foundWords],
  );

  const checkWord = (wordPath: number[]) => {
    if (wordPath.length < 3) {
      setPath([]);
      setStatusMsg('Connect at least 3 letters in a straight line.');
      return;
    }
    const forward = wordPath.map((i) => levelData.grid[i]).join('');
    const backward = [...forward].reverse().join('');
    const matched = levelData.targetWords.includes(forward)
      ? forward
      : levelData.targetWords.includes(backward)
        ? backward
        : null;

    setPath([]);
    if (!matched) {
      playSound('error');
      setStatusMsg(`"${forward}" is not in this level's word list.`);
      return;
    }
    if (foundWords.includes(matched)) {
      setStatusMsg(`"${matched}" was already found!`);
      return;
    }

    playSound('success');
    const nextFoundEntry: FoundWordPath = {
      word: matched,
      cells: [...wordPath],
      paletteIdx: foundPaths.length % FOUND_PALETTES.length,
    };
    const nextFoundPaths = [...foundPaths, nextFoundEntry];
    setFoundPaths(nextFoundPaths);
    setHintCell(null);
    setLastFoundWord(matched);
    setStatusMsg(
      `Found "${matched}"! (${nextFoundPaths.length}/${levelData.targetWords.length} complete)`,
    );

    if (nextFoundPaths.length === levelData.targetWords.length && !completedRef.current) {
      completedRef.current = true;
      const finalScore = nextFoundPaths.reduce((acc, f) => acc + f.word.length * 40, 0) + level * 5;
      setTimeout(() => {
        onComplete(
          'word-swipe',
          finalScore,
          true,
          levelData.tier.coinReward,
          levelData.tier.gemReward,
          levelData.tier.xpReward,
          `Level ${level} Complete!`,
        );
      }, 550);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startTileRef.current === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tileAttr = el?.getAttribute('data-tile-index');
    if (tileAttr !== null && tileAttr !== undefined) {
      const idx = Number(tileAttr);
      if (Number.isInteger(idx)) {
        if (idx !== startTileRef.current) {
          dragMovedRef.current = true;
        }
        setPath(buildStraightPath(startTileRef.current, idx, levelData.gridSize));
      }
    }
  };

  const revealFirstLetter = () => {
    const remaining = levelData.targetWords.filter((w) => !foundWords.includes(w));
    if (remaining.length === 0) return;
    if (!onSpendHint()) {
      setStatusMsg('Need 15 Coins to reveal a starting letter.');
      return;
    }
    const targetWord = remaining[0];
    const startCell = levelData.wordPaths[targetWord]?.[0];
    if (typeof startCell === 'number') {
      setHintCell(startCell);
      setStatusMsg(`Hint: Highlighted the first letter of "${targetWord}".`);
    }
  };

  const svgPoints = useMemo(
    () => cellsToSvgPoints(path, levelData.gridSize),
    [levelData.gridSize, path],
  );

  const currentWord = path.map((i) => levelData.grid[i]).join('');
  const letterTextClass =
    levelData.gridSize <= 5
      ? 'text-xl sm:text-2xl'
      : levelData.gridSize <= 6
        ? 'text-lg sm:text-xl'
        : levelData.gridSize <= 7
          ? 'text-base sm:text-lg'
          : 'text-sm sm:text-base';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Boxless Open Letter Canvas (Progressive 5x5..9x9, No Timer) */}
      <div className="lg:col-span-7 flex flex-col items-center space-y-4">
        <div className="w-full max-w-lg flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-700">
            {levelData.gridSize}×{levelData.gridSize} Grid · {foundPaths.length}/{levelData.targetWords.length} Found
          </span>
          <span className="font-mono-num text-xs font-semibold text-slate-500">
            No Timer · Boxless Canvas
          </span>
        </div>

        {/* Obvious Found Confirmation Banner */}
        {lastFoundWord && (
          <div
            role="status"
            className="w-full max-w-lg px-4 py-2.5 rounded-2xl bg-emerald-600 text-white shadow-md flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2 font-display font-extrabold text-sm sm:text-base">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>WORD FOUND: {lastFoundWord}</span>
            </span>
            <span className="font-mono-num text-xs font-bold">
              {levelData.targetWords.length - foundPaths.length} left
            </span>
          </div>
        )}

        {/* Open Live Word Readout (No Box Border) */}
        <div className="w-full max-w-lg min-h-[42px] px-2 py-1.5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-display text-xl sm:text-2xl font-extrabold tracking-[0.18em] text-violet-700">
            {currentWord || 'SWIPE LETTERS'}
          </span>
          <span className="font-mono-num text-xs font-semibold text-slate-500">
            {score} pts
          </span>
        </div>

        {/* Interactive Open Letter Sheet — ZERO boxes around individual letters */}
        <div
          onPointerMove={handlePointerMove}
          onPointerUp={() => {
            if (dragging) {
              setDragging(false);
              if (dragMovedRef.current && path.length >= 3) {
                checkWord(path);
              }
              dragMovedRef.current = false;
              startTileRef.current = null;
            }
          }}
          onPointerLeave={() => {
            if (dragging) {
              setDragging(false);
              if (dragMovedRef.current && path.length >= 3) {
                checkWord(path);
              }
              dragMovedRef.current = false;
              startTileRef.current = null;
            }
          }}
          className="relative w-full max-w-lg p-3 sm:p-4 rounded-3xl bg-white shadow-sm touch-none select-none"
        >
          {/* SVG Layer for Continuous Colored Strokes Through Found & Active Words */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-3 sm:inset-4 w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] h-[calc(100%-1.5rem)] sm:h-[calc(100%-2rem)] pointer-events-none z-10"
          >
            {foundPaths.map((entry) => (
              <polyline
                key={entry.word}
                fill="none"
                stroke={FOUND_PALETTES[entry.paletteIdx].stroke}
                strokeOpacity="0.32"
                strokeWidth={Math.max(4.5, 40 / levelData.gridSize)}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={cellsToSvgPoints(entry.cells, levelData.gridSize)}
              />
            ))}
            {path.length >= 2 && (
              <polyline
                fill="none"
                stroke="#7c3aed"
                strokeOpacity="0.45"
                strokeWidth={Math.max(3.6, 34 / levelData.gridSize)}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={svgPoints}
              />
            )}
          </svg>

          <div
            className="grid gap-1 relative z-20"
            style={{
              gridTemplateColumns: `repeat(${levelData.gridSize}, minmax(0, 1fr))`,
            }}
          >
            {levelData.grid.map((letter, idx) => {
              const isSelected = path.includes(idx);
              const foundPaletteIdx = cellPaletteMap.get(idx);
              const isFoundCell = foundPaletteIdx !== undefined;
              const isHinted = hintCell === idx;

              let tileClass = 'text-slate-900 hover:bg-slate-100 rounded-full';
              if (isSelected) {
                tileClass = 'bg-violet-600 text-white rounded-full shadow-md scale-105';
              } else if (isFoundCell) {
                tileClass = FOUND_PALETTES[foundPaletteIdx].letterHighlight;
              } else if (isHinted) {
                tileClass = 'bg-amber-200 text-amber-950 rounded-full ring-2 ring-amber-500';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  data-tile-index={idx}
                  onPointerDown={(e) => {
                    e.currentTarget.releasePointerCapture?.(e.pointerId);
                    if (path.length === 1 && path[0] !== idx) {
                      const snapped = buildStraightPath(path[0], idx, levelData.gridSize);
                      setPath(snapped);
                      setDragging(false);
                      dragMovedRef.current = false;
                      startTileRef.current = null;
                      playSound('tap');
                      return;
                    }
                    setDragging(true);
                    dragMovedRef.current = false;
                    startTileRef.current = idx;
                    setPath([idx]);
                    playSound('tap');
                  }}
                  className={`aspect-square font-display font-extrabold flex items-center justify-center transition duration-150 cursor-pointer select-none ${letterTextClass} ${tileClass}`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full max-w-lg">
          <button
            type="button"
            onClick={() => checkWord(path)}
            disabled={path.length < 3}
            className="flex-1 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm cursor-pointer disabled:opacity-45"
          >
            Submit Word
          </button>
          <button
            type="button"
            onClick={() => setPath([])}
            className="min-h-[44px] px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={revealFirstLetter}
            className="min-h-[44px] px-3.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hint (15c)</span>
          </button>
        </div>

        <p className="text-xs text-slate-600 text-center min-h-[18px] font-medium">{statusMsg}</p>
      </div>

      {/* Right: Boxless Clean Word List (Zero Rectangular Boxes Around Words) */}
      <div className="lg:col-span-5 pt-1 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">Words to Find</h3>
            <p className="text-xs text-slate-500">
              Horizontal, vertical, diagonal, and backwards.
            </p>
          </div>
          <span className="font-mono-num text-sm font-bold text-violet-700">
            {foundPaths.length}/{levelData.targetWords.length}
          </span>
        </div>

        <ul className="grid grid-cols-2 gap-x-6 gap-y-3 py-1">
          {levelData.targetWords.map((word) => {
            const foundEntry = foundPaths.find((fp) => fp.word === word);
            const palette = foundEntry ? FOUND_PALETTES[foundEntry.paletteIdx] : null;
            return (
              <li
                key={word}
                className={`flex items-center gap-2 text-sm sm:text-base font-mono-num font-bold tracking-wide transition ${
                  palette ? `${palette.text}` : 'text-slate-800'
                }`}
              >
                {foundEntry ? (
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${palette?.icon || 'text-emerald-600'}`} />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" aria-hidden="true" />
                )}
                <span className={`truncate ${foundEntry ? 'line-through opacity-75' : ''}`}>
                  {word}
                </span>
              </li>
            );
          })}
        </ul>

        <p className="pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
          Tip: Drag directly over open letters in a straight line (forward or backwards), or tap the first letter then the last letter and click Submit Word.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Color Check Game — 1,000 Levels (Stroop Ink/Word + Odd Shade Grid)
// ---------------------------------------------------------------------------
function ColorCheckGame({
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
  const levelData = useMemo(() => generateColorCheckLevel(level), [level]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<'right' | 'wrong' | null>(null);
  const [pickedOption, setPickedOption] = useState<string | number | null>(null);

  const round = levelData.rounds[roundIdx];

  const advance = (isCorrect: boolean) => {
    const nextScore = score + (isCorrect ? 130 : 0);
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    setScore(nextScore);
    setCorrectCount(nextCorrect);
    setFeedback(isCorrect ? 'right' : 'wrong');
    playSound(isCorrect ? 'success' : 'error');

    setTimeout(() => {
      if (roundIdx + 1 >= levelData.rounds.length) {
        const won = nextCorrect >= levelData.passTarget;
        onComplete(
          'color-check',
          nextScore,
          won,
          won ? levelData.tier.coinReward : 15,
          won ? levelData.tier.gemReward : 1,
          won ? levelData.tier.xpReward : 35,
          won
            ? `Level ${level} Color Check Passed (${nextCorrect}/${levelData.rounds.length})!`
            : `Scored ${nextCorrect}/${levelData.rounds.length} — Need ${levelData.passTarget} to Pass`,
        );
      } else {
        setRoundIdx((i) => i + 1);
        setFeedback(null);
        setPickedOption(null);
      }
    }, 520);
  };

  return (
    <div className="space-y-6 max-w-lg mx-auto text-center">
      <div className="flex items-center justify-between text-xs opacity-80">
        <span>
          Check {roundIdx + 1} of {levelData.rounds.length} (Pass: {levelData.passTarget})
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      {round.kind === 'stroop' ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider font-semibold opacity-75">
              {round.askFor === 'ink' ? 'Tap the INK COLOR shown below' : 'Tap the WORD MEANING shown below'}
            </p>
            <div className="py-8 px-4 rounded-2xl bm-well flex flex-col items-center justify-center gap-2">
              <span
                className="font-display text-4xl sm:text-5xl font-extrabold tracking-wider"
                style={{ color: round.inkColor.hex }}
              >
                {round.wordColor.label.toUpperCase()}
              </span>
              <span className="text-[11px] opacity-65">
                {round.askFor === 'ink' ? 'Ignore what the word spells!' : 'Ignore the paint color!'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {round.options.map((opt) => {
              const isPicked = pickedOption === opt.id;
              const isAnswer = opt.id === round.answerId;
              let statusCls = 'bm-control';
              if (feedback !== null) {
                if (isAnswer) statusCls = 'bg-emerald-500 text-slate-950 border-emerald-400';
                else if (isPicked) statusCls = 'bg-red-500 text-white border-red-400';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={feedback !== null}
                  onClick={() => {
                    setPickedOption(opt.id);
                    advance(opt.id === round.answerId);
                  }}
                  className={`min-h-[56px] px-4 rounded-xl border font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition cursor-pointer ${statusCls}`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: opt.hex }}
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wider font-semibold opacity-75">
              Shade Perception Check
            </p>
            <h2 className="font-display text-xl font-bold">Spot the Odd Color Tile</h2>
          </div>

          <div
            className="grid gap-2.5 max-w-xs mx-auto p-3 rounded-2xl bm-well"
            style={{ gridTemplateColumns: `repeat(${round.gridSize}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: round.gridSize * round.gridSize }, (_, idx) => {
              const isOdd = idx === round.oddIndex;
              const isPicked = pickedOption === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={feedback !== null}
                  aria-label={`Color tile ${idx + 1}`}
                  onClick={() => {
                    setPickedOption(idx);
                    advance(isOdd);
                  }}
                  className={`aspect-square rounded-xl transition cursor-pointer flex items-center justify-center ${
                    feedback !== null && isOdd
                      ? 'ring-4 ring-emerald-400 scale-105'
                      : feedback !== null && isPicked && !isOdd
                        ? 'ring-4 ring-red-500'
                        : 'hover:scale-[1.03]'
                  }`}
                  style={{ backgroundColor: isOdd ? round.oddColor : round.baseColor }}
                >
                  {feedback !== null && isOdd && <Check className="w-6 h-6 text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {feedback && (
        <p
          role="status"
          className="text-sm font-bold"
          style={{ color: feedback === 'right' ? 'var(--bm-success-color)' : '#ef4444' }}
        >
          {feedback === 'right' ? 'Sharp Eye! +130 pts' : 'Missed! Watch closely next round.'}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. BrightRun Dash — Interactive 60fps Canvas Running Game (1,000 Levels)
// ---------------------------------------------------------------------------

interface RunnerObstacle {
  x: number;
  w: number;
  h: number;
  yOffset: number; // 0 for ground, > 0 for flying
  kind: 'ground' | 'flying';
}

interface RunnerCoinPickup {
  x: number;
  yOffset: number;
  isGem: boolean;
  collected: boolean;
}

function RunnerGame({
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
  const { user, setActiveTab } = useApp();
  const activeRunnerId = user.activeRunner || 'volt-sprinter';
  const activeRunnerObj =
    RUNNER_CHARACTERS.find((c) => c.id === activeRunnerId) || RUNNER_CHARACTERS[0];
  const levelData = useMemo(() => generateRunnerLevel(level), [level]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [hud, setHud] = useState({
    distance: 0,
    hearts: 3,
    coinsCollected: 0,
    gemsCollected: 0,
  });

  const stateRef = useRef({
    running: false,
    playerY: 0,
    vy: 0,
    jumpsUsed: 0,
    slideTimer: 0,
    invulnTimer: 0,
    distance: 0,
    hearts: 3,
    coinsCollected: 0,
    gemsCollected: 0,
    obstacles: [] as RunnerObstacle[],
    pickups: [] as RunnerCoinPickup[],
    spawnTimer: 600,
    pickupTimer: 400,
    ended: false,
  });

  const triggerJump = () => {
    const s = stateRef.current;
    if (!s.running || s.ended) return;
    if (s.jumpsUsed < 2) {
      s.vy = s.jumpsUsed === 0 ? 540 : 470;
      s.jumpsUsed += 1;
      s.slideTimer = 0;
      playSound('tap');
    }
  };

  const triggerSlide = () => {
    const s = stateRef.current;
    if (!s.running || s.ended) return;
    if (s.playerY > 4) {
      s.vy = Math.min(s.vy, -360);
    }
    s.slideTimer = 0.55;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!stateRef.current.running) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        triggerSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    s.running = true;
    s.playerY = 0;
    s.vy = 0;
    s.jumpsUsed = 0;
    s.slideTimer = 0;
    s.invulnTimer = 0;
    s.distance = 0;
    s.hearts = 3;
    s.coinsCollected = 0;
    s.gemsCollected = 0;
    s.obstacles = [];
    s.pickups = [];
    s.spawnTimer = 650;
    s.pickupTimer = 350;
    s.ended = false;

    const W = 720;
    const H = 290;
    const groundY = 236;
    const playerX = 96;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTick = 0;

    const step = (now: number) => {
      const dt = Math.min(0.045, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;

      // Physics
      s.vy -= 1480 * dt;
      s.playerY += s.vy * dt;
      if (s.playerY <= 0) {
        s.playerY = 0;
        s.vy = 0;
        s.jumpsUsed = 0;
      }
      if (s.slideTimer > 0) s.slideTimer = Math.max(0, s.slideTimer - dt);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);

      const speed = levelData.baseSpeed + Math.min(90, s.distance * 0.14);
      s.distance += (speed * dt) / 28;

      // Spawn obstacles
      s.spawnTimer -= dt * 1000;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = levelData.spawnIntervalMs * (0.78 + Math.random() * 0.44);
        const flying = levelData.allowFlying && Math.random() < 0.34;
        if (flying) {
          s.obstacles.push({
            x: W + 40,
            w: 44,
            h: 28,
            yOffset: 42,
            kind: 'flying',
          });
        } else {
          const tall = Math.random() < 0.45;
          s.obstacles.push({
            x: W + 40,
            w: levelData.allowDouble && Math.random() < 0.3 ? 46 : 30,
            h: tall ? 52 : 36,
            yOffset: 0,
            kind: 'ground',
          });
        }
      }

      // Spawn Coins & Gems
      s.pickupTimer -= dt * 1000;
      if (s.pickupTimer <= 0) {
        s.pickupTimer = 700 + Math.random() * 550;
        const isGem = Math.random() < 0.18;
        s.pickups.push({
          x: W + 30,
          yOffset: Math.random() < 0.5 ? 24 : 84,
          isGem,
          collected: false,
        });
      }

      const playerH = s.slideTimer > 0 ? 28 : 50;
      const playerW = s.slideTimer > 0 ? 40 : 30;
      const pLeft = playerX + 4;
      const pRight = playerX + playerW - 4;
      const pBottom = groundY - s.playerY;
      const pTop = pBottom - playerH;

      // Move obstacles & check collisions
      for (const obs of s.obstacles) {
        obs.x -= speed * dt;
        const oLeft = obs.x + 3;
        const oRight = obs.x + obs.w - 3;
        const oBottom = groundY - obs.yOffset;
        const oTop = oBottom - obs.h;

        if (
          s.invulnTimer <= 0 &&
          pRight > oLeft &&
          pLeft < oRight &&
          pBottom > oTop &&
          pTop < oBottom
        ) {
          s.hearts -= 1;
          s.invulnTimer = 1.05;
          playSound('error');
          if (s.hearts <= 0 && !s.ended) {
            s.ended = true;
            s.running = false;
            setHud({
              distance: Math.floor(s.distance),
              hearts: 0,
              coinsCollected: s.coinsCollected,
              gemsCollected: s.gemsCollected,
            });
            onComplete(
              'runner',
              Math.floor(s.distance) * 3 + s.coinsCollected * 15,
              false,
              10 + s.coinsCollected,
              s.gemsCollected,
              30,
              `Out of Hearts at ${Math.floor(s.distance)}m (Target: ${levelData.targetDistance}m)`,
            );
            return;
          }
        }
      }
      s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);

      // Move pickups & collect
      for (const pk of s.pickups) {
        pk.x -= speed * dt;
        if (!pk.collected) {
          const pkY = groundY - pk.yOffset;
          const distSq =
            (pk.x - (playerX + playerW / 2)) ** 2 + (pkY - (pTop + playerH / 2)) ** 2;
          if (distSq < 34 * 34) {
            pk.collected = true;
            playSound('success');
            if (pk.isGem) s.gemsCollected += 1;
            else s.coinsCollected += 1;
          }
        }
      }
      s.pickups = s.pickups.filter((p) => !p.collected && p.x > -20);

      // Check win target
      if (s.distance >= levelData.targetDistance && !s.ended) {
        s.ended = true;
        s.running = false;
        const totalCoins = levelData.tier.coinReward + s.coinsCollected * 2;
        const totalGems = levelData.tier.gemReward + s.gemsCollected;
        const finalScore =
          levelData.targetDistance * 4 + s.coinsCollected * 20 + s.gemsCollected * 50 + s.hearts * 60;
        onComplete(
          'runner',
          finalScore,
          true,
          totalCoins,
          totalGems,
          levelData.tier.xpReward,
          `Level ${level} Finish Reached (${levelData.targetDistance}m)!`,
        );
        return;
      }

      // Draw Sky
      const grad = ctx.createLinearGradient(0, 0, 0, groundY);
      grad.addColorStop(0, levelData.skyTop);
      grad.addColorStop(1, levelData.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Parallax Distant Peaks
      const shift = (s.distance * 8) % 240;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let mx = -shift; mx < W + 240; mx += 240) {
        ctx.beginPath();
        ctx.moveTo(mx, groundY);
        ctx.lineTo(mx + 120, groundY - 95);
        ctx.lineTo(mx + 240, groundY);
        ctx.closePath();
        ctx.fill();
      }

      // Ground
      ctx.fillStyle = levelData.groundColor;
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, groundY, W, 5);

      // Finish line marker as player approaches target
      const metersRemaining = levelData.targetDistance - s.distance;
      if (metersRemaining < 22) {
        const finishX = playerX + metersRemaining * 28;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(finishX, groundY - 120, 8, 120);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('FINISH', finishX - 18, groundY - 128);
      }

      // Pickups
      for (const pk of s.pickups) {
        const py = groundY - pk.yOffset;
        ctx.beginPath();
        ctx.arc(pk.x, py, 10, 0, Math.PI * 2);
        ctx.fillStyle = pk.isGem ? '#22d3ee' : '#facc15';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      // Obstacles
      for (const obs of s.obstacles) {
        const oy = groundY - obs.yOffset - obs.h;
        ctx.fillStyle = obs.kind === 'flying' ? '#f97316' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(obs.x, oy, obs.w, obs.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Player Character (equipped Shop runner sprite)
      const blinkSkip = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 14) % 2 === 0;
      if (!blinkSkip) {
        drawRunnerCharacter(
          ctx,
          activeRunnerId,
          playerX,
          pTop,
          playerW,
          playerH,
          s.slideTimer > 0,
          s.distance * 1.4,
        );
      }

      hudTick += 1;
      if (hudTick % 4 === 0) {
        setHud({
          distance: Math.floor(s.distance),
          hearts: s.hearts,
          coinsCollected: s.coinsCollected,
          gemsCollected: s.gemsCollected,
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      s.running = false;
    };
  }, [activeRunnerId, level, levelData, onComplete, phase]);

  const progressPct = Math.min(100, Math.round((hud.distance / levelData.targetDistance) * 100));

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* HUD Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">{levelData.trackName}</span>
          <span aria-hidden="true">·</span>
          <span className="opacity-80">{activeRunnerObj.name}</span>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="text-xs font-semibold underline underline-offset-4 opacity-85 hover:opacity-100 cursor-pointer"
          >
            Shop Characters
          </button>
          <span className="inline-flex items-center gap-1" aria-label={`${hud.hearts} hearts remaining`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${i < hud.hearts ? 'fill-red-500 text-red-500' : 'opacity-25'}`}
              />
            ))}
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono-num">
          <span>
            {hud.distance}m / {levelData.targetDistance}m
          </span>
          <span className="inline-flex items-center gap-1">
            <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />+{hud.coinsCollected}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />+{hud.gemsCollected}
          </span>
        </div>
      </div>

      {/* Distance Bar */}
      <div className="h-2.5 rounded-full bm-well overflow-hidden">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--bm-accent)' }}
        />
      </div>

      {/* Canvas Viewport */}
      <div className="relative rounded-2xl overflow-hidden border bm-border-hairline shadow-lg bg-slate-950">
        <canvas
          ref={canvasRef}
          width={720}
          height={290}
          onClick={() => {
            if (phase === 'playing') triggerJump();
          }}
          className="w-full h-auto block touch-manipulation cursor-pointer"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              {levelData.trackName} · Lv.{level}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 max-w-md">
              Sprint {levelData.targetDistance}m as <strong>{activeRunnerObj.name}</strong> while jumping (double-jump enabled!) and sliding past obstacles. Press <strong>Space / Up</strong> to Jump and <strong>Down</strong> to Slide.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="bm-btn-accent min-h-[48px] px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Start Run</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="px-5 min-h-[48px] rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition cursor-pointer"
              >
                Switch Runner
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile & Touch Controls */}
      <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          className="min-h-[52px] rounded-xl bm-btn-accent font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Jump / Double Jump</span>
        </button>
        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerSlide();
          }}
          className="min-h-[52px] rounded-xl bm-control font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <ArrowDown className="w-4 h-4" />
          <span>Slide / Duck</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Sliding Puzzle (3x3, 4x4, 5x5 across 1,000 levels)
// ---------------------------------------------------------------------------
function SlidingPuzzleGame({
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
  const levelData = useMemo(() => generateSlidingPuzzleLevel(level), [level]);
  const [tiles, setTiles] = useState<number[]>(() => [...levelData.board]);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    setTiles([...levelData.board]);
    setMoves(0);
  }, [levelData]);

  const isSolved = (board: number[]) => {
    for (let i = 0; i < board.length - 1; i++) {
      if (board[i] !== i + 1) return false;
    }
    return board[board.length - 1] === 0;
  };

  const moveTile = (idx: number) => {
    const emptyIdx = tiles.indexOf(0);
    const size = levelData.size;
    const r1 = Math.floor(idx / size);
    const c1 = idx % size;
    const r2 = Math.floor(emptyIdx / size);
    const c2 = emptyIdx % size;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

    playSound('tap');
    const next = [...tiles];
    [next[idx], next[emptyIdx]] = [next[emptyIdx], next[idx]];
    const nextMoves = moves + 1;
    setTiles(next);
    setMoves(nextMoves);

    if (isSolved(next)) {
      const score = Math.max(150, 800 - nextMoves * 4 + level);
      onComplete(
        'puzzles',
        score,
        true,
        levelData.tier.coinReward,
        levelData.tier.gemReward,
        levelData.tier.xpReward,
        `Level ${level} Puzzle Solved!`,
      );
    }
  };

  const colsClass =
    levelData.size === 3 ? 'grid-cols-3' : levelData.size === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <div className="space-y-6 flex flex-col items-center">
      <div className="flex items-center justify-between w-full max-w-md text-sm">
        <span className="font-mono-num">
          {levelData.size}×{levelData.size} Board · Moves: {moves}
        </span>
        <button
          type="button"
          onClick={() => {
            setTiles([...levelData.board]);
            setMoves(0);
          }}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Board
        </button>
      </div>

      <div className={`grid ${colsClass} gap-2 w-full max-w-md p-3 rounded-2xl bm-well`}>
        {tiles.map((val, idx) => {
          if (val === 0) {
            return <div key={idx} className="aspect-square rounded-xl bm-well opacity-50" />;
          }
          const inPlace = val === idx + 1;
          return (
            <button
              key={val}
              type="button"
              onClick={() => moveTile(idx)}
              className={`aspect-square rounded-xl font-display font-bold flex items-center justify-center transition duration-150 cursor-pointer active:scale-95 ${
                levelData.size === 5 ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
              } ${
                inPlace ? 'bm-btn-accent shadow-md' : 'bm-control'
              }`}
            >
              {val}
            </button>
          );
        })}
      </div>
      <p className="text-xs opacity-75 text-center">
        Order tiles 1 through {levelData.size * levelData.size - 1} to unlock Level {Math.min(1000, level + 1)}.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Unscramble Words (1,000 levels + decoy tiles on advanced levels)
// ---------------------------------------------------------------------------
function UnscrambleGame({
  level,
  onComplete,
  onSpendHint,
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
  onSpendHint: () => boolean;
}) {
  const levelData = useMemo(() => generateUnscrambleLevel(level), [level]);
  const [round, setRound] = useState(0);
  const item = levelData.words[round];

  const [pool, setPool] = useState<string[]>([]);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const combined = [...item.word.split(''), ...item.decoys].sort(() => Math.random() - 0.5);
    if (combined.join('') === item.word) combined.reverse();
    setPool(combined);
    setPickedIndices([]);
    setFeedback(null);
  }, [item]);

  const handleCheck = (guessStr: string) => {
    if (guessStr.length !== item.word.length) return;
    if (guessStr === item.word) {
      playSound('success');
      const nextScore = score + 130;
      setScore(nextScore);
      setFeedback('Correct!');
      setTimeout(() => {
        if (round + 1 >= levelData.words.length) {
          onComplete(
            'unscramble',
            nextScore,
            true,
            levelData.tier.coinReward,
            levelData.tier.gemReward,
            levelData.tier.xpReward,
            `Level ${level} Unscrambled!`,
          );
        } else {
          setRound((r) => r + 1);
        }
      }, 600);
    } else {
      playSound('error');
      setFeedback('Not quite — tap slots to rearrange.');
    }
  };

  const togglePoolTile = (idx: number) => {
    if (pickedIndices.includes(idx) || pickedIndices.length >= item.word.length) return;
    playSound('tap');
    const next = [...pickedIndices, idx];
    setPickedIndices(next);
    if (next.length === item.word.length) {
      handleCheck(next.map((i) => pool[i]).join(''));
    }
  };

  const revealHint = () => {
    if (!onSpendHint()) {
      setFeedback('Need 15 Coins for a letter hint.');
      return;
    }
    const nextPos = pickedIndices.length;
    if (nextPos >= item.word.length) return;
    const neededLetter = item.word[nextPos];
    const matchIdx = pool.findIndex(
      (ch, idx) => ch === neededLetter && !pickedIndices.includes(idx),
    );
    if (matchIdx !== -1) {
      togglePoolTile(matchIdx);
    }
  };

  return (
    <div className="space-y-6 text-center max-w-lg mx-auto">
      <div className="flex items-center justify-between text-xs opacity-80">
        <span>
          Word {round + 1} of {levelData.words.length} · {item.category}
          {item.decoys.length > 0 ? ` · ${item.decoys.length} Decoy Tile(s)` : ''}
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      <p className="text-sm sm:text-base opacity-90">Clue: {item.hint}</p>

      <div className="flex items-center justify-center gap-2 flex-wrap">
        {item.word.split('').map((_, slotIdx) => {
          const poolIdx = pickedIndices[slotIdx];
          const ch = poolIdx !== undefined ? pool[poolIdx] : '';
          return (
            <button
              key={slotIdx}
              type="button"
              onClick={() => {
                if (poolIdx !== undefined) {
                  setPickedIndices((prev) => prev.slice(0, slotIdx));
                }
              }}
              className="w-11 h-13 sm:w-12 sm:h-14 rounded-xl bm-well font-display text-2xl font-bold flex items-center justify-center cursor-pointer"
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-2.5 flex-wrap pt-2">
        {pool.map((ch, idx) => {
          const used = pickedIndices.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={used}
              onClick={() => togglePoolTile(idx)}
              className={`w-11 h-13 sm:w-12 sm:h-14 rounded-xl font-display text-2xl font-bold flex items-center justify-center transition cursor-pointer ${
                used
                  ? 'opacity-20 bm-well cursor-default'
                  : 'bm-btn-accent hover:brightness-105 active:scale-95'
              }`}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => setPickedIndices([])}
          className="min-h-[42px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Clear
        </button>
        <button
          type="button"
          onClick={() => {
            setPool((prev) => [...prev].sort(() => Math.random() - 0.5));
            setPickedIndices([]);
          }}
          className="min-h-[42px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" /> Shuffle
        </button>
        <button
          type="button"
          onClick={revealHint}
          className="min-h-[42px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" /> Hint (15 Coins)
        </button>
      </div>

      {feedback && <p className="text-sm font-semibold">{feedback}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Math Sprint (1,000 dynamic levels)
// ---------------------------------------------------------------------------
function MathSprintGame({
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
  const levelData = useMemo(() => generateMathLevel(level), [level]);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const question = levelData.questions[round];
  const passNeeded = Math.ceil(levelData.questions.length * 0.65);

  const chooseOption = (opt: number) => {
    if (picked !== null) return;
    setPicked(opt);
    const isCorrect = opt === question.answer;
    playSound(isCorrect ? 'success' : 'error');
    const nextScore = score + (isCorrect ? 110 : 0);
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    setScore(nextScore);
    setCorrectCount(nextCorrect);

    setTimeout(() => {
      if (round + 1 >= levelData.questions.length) {
        const won = nextCorrect >= passNeeded;
        onComplete(
          'math',
          nextScore,
          won,
          won ? levelData.tier.coinReward : 15,
          won ? levelData.tier.gemReward : 1,
          won ? levelData.tier.xpReward : 35,
          won
            ? `Level ${level} Passed (${nextCorrect}/${levelData.questions.length})!`
            : `Scored ${nextCorrect}/${levelData.questions.length} — Need ${passNeeded} to Pass`,
        );
      } else {
        setRound((r) => r + 1);
        setPicked(null);
      }
    }, 520);
  };

  return (
    <div className="space-y-6 max-w-md mx-auto text-center">
      <div className="flex items-center justify-between text-xs opacity-80">
        <span>
          Equation {round + 1} of {levelData.questions.length} (Need {passNeeded})
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      <div className="py-8 px-4 rounded-2xl bm-well">
        <p className="font-mono-num text-2xl sm:text-3xl font-bold">{question.prompt}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {question.options.map((opt) => {
          const isPicked = picked === opt;
          const isRight = opt === question.answer;
          let cls = 'bm-control';
          if (picked !== null) {
            if (isRight) cls = 'bg-emerald-500 text-slate-950 border-emerald-400';
            else if (isPicked) cls = 'bg-red-500 text-white border-red-400';
          }
          return (
            <button
              key={opt}
              type="button"
              onClick={() => chooseOption(opt)}
              className={`min-h-[56px] rounded-xl font-mono-num text-xl font-bold border transition cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Multiple Choice Decks (Riddles, Science, Vocabulary, Quizzes — 1,000 levels)
// ---------------------------------------------------------------------------
function MultipleChoiceGame({
  mode,
  level,
  onComplete,
  onSpendHint,
}: {
  mode: 'riddles' | 'science' | 'vocabulary' | 'quizzes';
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
  onSpendHint: () => boolean;
}) {
  const levelData = useMemo(() => generateChoiceLevel(mode, level), [mode, level]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const current = levelData.questions[index];

  const choose = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const right = optIdx === current.answerIndex;
    if (right) {
      playSound('success');
      setScore((s) => s + 110);
      setCorrectCount((c) => c + 1);
    } else {
      playSound('error');
    }
  };

  const next = () => {
    if (index + 1 >= levelData.questions.length) {
      const won = correctCount >= levelData.passTarget;
      onComplete(
        mode,
        score,
        won,
        won ? levelData.tier.coinReward : 15,
        won ? levelData.tier.gemReward : 1,
        won ? levelData.tier.xpReward : 35,
        won
          ? `Level ${level} Complete (${correctCount}/${levelData.questions.length})!`
          : `Scored ${correctCount}/${levelData.questions.length} — Need ${levelData.passTarget}`,
      );
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setShowHint(false);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between text-xs opacity-80">
        <span>
          Question {index + 1} of {levelData.questions.length} (Pass: {levelData.passTarget})
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      <h2 className="font-display text-xl sm:text-2xl font-bold leading-snug">
        {current.prompt}
      </h2>

      {showHint && (
        <div className="rounded-xl p-3.5 bm-well text-xs sm:text-sm opacity-90">
          Hint: {current.hint}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {current.options.map((opt, idx) => {
          const isPicked = selected === idx;
          const isRight = idx === current.answerIndex;
          let cls = 'bm-control';
          if (selected !== null) {
            if (isRight) cls = 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
            else if (isPicked) cls = 'bg-red-500 text-white border-red-400';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => choose(idx)}
              className={`min-h-[54px] px-4 py-3 rounded-xl border text-left text-sm sm:text-base flex items-center justify-between gap-2 transition cursor-pointer ${cls}`}
            >
              <span>{opt}</span>
              {selected !== null && isRight && <Check className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>

      {selected !== null ? (
        <div className="rounded-2xl p-4 bm-well flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm opacity-90">{current.explanation}</p>
          <button
            type="button"
            onClick={next}
            className="bm-btn-accent min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {index + 1 >= levelData.questions.length ? 'Finish Level' : 'Next Question'}
          </button>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={showHint}
            onClick={() => {
              if (onSpendHint()) setShowHint(true);
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Reveal Hint (10 Coins)</span>
          </button>
        </div>
      )}
    </div>
  );
}
