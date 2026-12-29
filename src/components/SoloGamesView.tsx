import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Dices,
  FlaskConical,
  Gem,
  Grid3X3,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  Palette,
  Puzzle,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  Snowflake,
  Sparkles,
  Timer,
  Trophy,
  Type,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrightRunDash3D } from './BrightRunDash3D';
import { MusicBar } from './MusicBar';
import { Chess3DGame } from './games/Chess3DGame';
import { LudoGame } from './games/LudoGame';
import { Monopoly3DGame } from './games/Monopoly3DGame';
import { Scrabble3DGame } from './games/Scrabble3DGame';
import { WaterSortGame } from './games/WaterSortGame';
import { MemoryMatrixGame } from './games/MemoryMatrixGame';
import { WordSearchGame } from './games/WordSearchGame';
import { isRealEnglishWord } from '../data/englishWords';
import { isSoundEnabled, playSound, setSoundEnabled } from '../data/gamesContent';
import {
  generateChoiceLevel,
  generateColorCheckLevel,
  generateMathLevel,
  generateSlidingPuzzleLevel,
  generateUnscrambleLevel,
  generateWordSwipeLevel,
  getLevelModeSummary,
  getLevelTier,
} from '../data/levelGenerator';
import { PURCHASABLE_GAMES } from '../data/themes';
import type { GameModeId, PurchasableGameId } from '../types/app';

const MODE_LABELS: Record<GameModeId, { title: string; short: string; subtitle: string }> = {
  'word-swipe': {
    title: 'Word Swipe',
    short: 'Word Swipe',
    subtitle: 'Boxless progressive 5×5 (Lv 1–50) to 14×14, plus Lv.1200 Tetraficult 15×15 across 24 world topics — flip the board anytime!',
  },
  'color-check': {
    title: 'Color Check',
    short: 'Color Check',
    subtitle: 'Sharpen perception across 1,000 timed, dynamic levels of Stroop ink vs. word checks and shrinking odd-shade grids.',
  },
  runner: {
    title: 'BrightRun Dash 3D',
    short: '3D Runner',
    subtitle: 'Realistic Endless 2027 City Run — 2 hearts, illuminated skyline, wet asphalt boulevard, fireworks, Magnet & Shield pickups, and auto-resume.',
  },
  'water-sort': {
    title: 'Water Sort 1000',
    short: 'Water Sort',
    subtitle: 'Sort colored liquid tubes across 1,000 levels: 100 Easy, 200 Medium, 300 Hard & 400 Trifficult.',
  },
  ludo: {
    title: 'Ludo Arena',
    short: 'Ludo',
    subtitle: 'Classic 4-color board (Red, Green, Yellow, Blue) with 1–4 humans vs bots on phone, tablet, or desktop.',
  },
  chess: {
    title: 'Chess 3D',
    short: 'Chess 3D',
    subtitle: 'Play 3D Chess vs smart AI or pass-and-play with unlockable Plus, Pro & Ultra board styles.',
  },
  scrabble: {
    title: 'Scrabble 3D',
    short: 'Scrabble 3D',
    subtitle: '3D crossword board with 1–4 players vs bots and customizable wooden, crystal & neon board styles.',
  },
  monopoly: {
    title: 'Monopoly 3D',
    short: 'Monopoly 3D',
    subtitle: '3D property empire (4–5 players with bots or pass-and-play on phones & tablets).',
  },
  puzzles: {
    title: 'Sliding Tile Puzzle',
    short: 'Puzzles',
    subtitle: 'Order the tiles sequentially across 3×3, 4×4, and 5×5 boards.',
  },
  unscramble: {
    title: 'Unscramble Words',
    short: 'Unscramble',
    subtitle: '6,000-word bank with scrambled letter tiles and decoy letters at higher levels.',
  },
  math: {
    title: 'Math Sprint',
    short: 'Math',
    subtitle: '6,000-question bank progressing from mental arithmetic into percentages and algebra.',
  },
  riddles: {
    title: 'Riddles Challenge',
    short: 'Riddles',
    subtitle: 'Solve lateral-thinking riddles to advance through 1,000 levels.',
  },
  science: {
    title: 'Science Lab',
    short: 'Science',
    subtitle: '6,200-question STEM bank spanning physics, chemistry, biology, and Earth science.',
  },
  vocabulary: {
    title: 'Vocabulary Builder',
    short: 'Vocabulary',
    subtitle: '6,200-question vocabulary bank covering definitions, synonyms, antonyms, Greek/Latin roots, and confusable pairs.',
  },
  quizzes: {
    title: 'Grand Quiz Mix',
    short: 'Quizzes',
    subtitle: 'World knowledge, geometry, and sequence challenges.',
  },
  'memory-matrix': {
    title: 'Pattern Matrix',
    short: 'Pattern Matrix',
    subtitle: 'Visual working-memory & sequence recall grids scaling from 3×3 to 6×6 across 1,000 levels.',
  },
  'word-search': {
    title: 'Word Search Crossword',
    short: 'Word Search',
    subtitle: 'Crossword letter boxes paired with an interactive letter circle across 1,000 levels — fit to screen with zero scrolling.',
  },
};

const GAME_TUTORIALS: Record<GameModeId, { goal: string; controls: string; tip: string }> = {
  'word-swipe': {
    goal: 'Connect adjacent letters (horizontally, vertically, or diagonally) to find every target word in the grid.',
    controls: 'Drag across tiles or tap letters in order. Use Flip Board to rotate tricky perspectives and Shuffle/Hint when stuck.',
    tip: 'Extra valid English words go straight into your Bonus Basket for extra coins! Reach Level 1200 for the 15×15 Tetraficult board.',
  },
  'color-check': {
    goal: 'Beat the countdown timer across fast Stroop checks and odd-shade hue grids before time runs out.',
    controls: 'Read carefully whether the prompt asks for the INK color or the WORD text, or tap the single tile with a slightly different shade.',
    tip: 'Grid size grows from 3×3 to 5×5 with tighter timers as levels climb — focus on edge tiles first.',
  },
  runner: {
    goal: 'Sprint endlessly down the illuminated 2027 city boulevard, dodge barriers, and collect Coins, Gems & rare Frost Coins.',
    controls: 'Use Arrow Keys / A & D or swipe Left/Right to change lanes, Space / Up / swipe Up to jump, and Down to slide.',
    tip: 'You have 2 hearts plus Magnet & Shield pickups — leave anytime mid-run and resume cleanly right where you stopped.',
  },
  'water-sort': {
    goal: 'Pour colored liquid layers between glass flasks until every flask contains only one solid color.',
    controls: 'Tap a source flask to lift its top layer, then tap a matching color flask or an empty flask to pour.',
    tip: 'Work toward freeing an empty flask early across Easy, Medium, Hard & Trifficult stages.',
  },
  ludo: {
    goal: 'Move all 4 tokens out of your yard, around the full circuit, and safely into the central home triangle.',
    controls: 'Tap Roll Dice, then select a highlighted pawn to advance. Mix 1–4 human players and bots anytime.',
    tip: 'Rolling a 6 grants a bonus roll and deploys a pawn from base — capture opponents on non-star squares.',
  },
  chess: {
    goal: 'Trap the opponent’s King in checkmate on the 3D chessboard.',
    controls: 'Click or tap any piece to highlight legal moves, then tap a destination square. Drag to orbit the 3D board.',
    tip: 'In offline mode, use the Replay controls after a match to step back and inspect every move.',
  },
  scrabble: {
    goal: 'Form intersecting English words on bonus multiplier squares to outscore rivals.',
    controls: 'Place tiles onto the 3D grid along a row or column connected to existing words, then submit your turn.',
    tip: 'Save high-value letters (Q, Z, J, X) for Double or Triple Letter squares.',
  },
  monopoly: {
    goal: 'Buy properties, build complete color sets, collect rent, and outlast opponents to win the board.',
    controls: 'Roll dice, choose to purchase unowned deeds or auction, and manage upgrades from your player tray.',
    tip: 'Railroads and mid-board orange/red sets trigger frequent landings from Jail.',
  },
  puzzles: {
    goal: 'Slide numbered tiles into strict ascending order with the empty space at the bottom-right.',
    controls: 'Tap any tile next to the open slot to slide it smoothly into place.',
    tip: 'Solve the top row and leftmost column first on 4×4 and 5×5 boards.',
  },
  unscramble: {
    goal: 'Rebuild the secret English word from scrambled letter tiles.',
    controls: 'Tap scrambled letters in order into your answer bar, or tap placed tiles to undo.',
    tip: 'Watch for decoy letters on higher levels and use the Category hint or Reveal Hint when stumped.',
  },
  math: {
    goal: 'Solve mental arithmetic, ratios, percentages, and algebra sprints cleanly before the timer runs out.',
    controls: 'Tap the correct numeric choice as quickly as possible.',
    tip: 'Eliminate wrong magnitude options first on multiplication and percentage questions.',
  },
  riddles: {
    goal: 'Decode classic wordplay and lateral-thinking riddles across 1,000 levels.',
    controls: 'Select the best answer from 4 choices; use Reveal Hint (10 Coins) if a clue helps.',
    tip: 'Think figuratively — most riddles hinge on double meanings or everyday objects.',
  },
  science: {
    goal: 'Answer 6 STEM questions per stage across physics, chemistry, biology, and Earth & space science.',
    controls: 'Choose the accurate scientific answer; read the instant explanation after every pick.',
    tip: 'Pass threshold starts at 60% early on and steps up to 70% above Level 300.',
  },
  vocabulary: {
    goal: 'Master 6,200 English vocabulary challenges covering definitions, synonyms, antonyms, roots & confusables.',
    controls: 'Pick the sharpest word or root meaning out of 4 options to build level mastery.',
    tip: 'Watch Greek/Latin root hints and context clues carefully when choosing between close pairs.',
  },
  quizzes: {
    goal: 'Conquer world geography, history, sequences, and polygon geometry challenges.',
    controls: 'Select the right choice out of 4 to reach the stage pass target.',
    tip: 'For sequences, check the step difference first; for polygons, apply (n − 2) × 180°.',
  },
  'memory-matrix': {
    goal: 'Memorize glowing gold tiles and exact step sequences, then tap them cleanly from memory.',
    controls: 'Watch the grid during the memorize phase (or tap Ready Now), then tap matching cells. Use Hint Tile (10 Coins) to flash a target.',
    tip: 'Group glowing tiles into simple shapes or corner anchors on 5×5 and 6×6 grids!',
  },
  'word-search': {
    goal: 'Use the letters inside the circle wheel to form every intersecting word in the crossword boxes.',
    controls: 'Drag across letters in the circle (or tap letters + Go, or type on your keyboard) to fill matching crossword boxes. Tap any blank box + Hint (10c) to reveal a letter.',
    tip: 'Use Shuffle in the center of the circle to spot fresh letter patterns, and collect extra real English words for Bonus Coins!',
  },
};

const MODE_ICONS: Record<GameModeId, typeof Grid3X3> = {
  'word-swipe': Grid3X3,
  'color-check': Palette,
  runner: Wind,
  'water-sort': FlaskConical,
  ludo: Dices,
  chess: Crown,
  scrabble: Type,
  monopoly: Building2,
  puzzles: Puzzle,
  unscramble: Shuffle,
  math: Calculator,
  riddles: Lightbulb,
  science: FlaskConical,
  vocabulary: BookOpen,
  quizzes: Trophy,
  'memory-matrix': Brain,
  'word-search': Search,
};

type GameCategory = 'all' | 'word' | 'boards' | 'action' | 'quiz';

const GAME_CATEGORY_OPTIONS: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'word', label: 'Word' },
  { id: 'boards', label: '3D Boards' },
  { id: 'action', label: 'Action & Logic' },
  { id: 'quiz', label: 'Quiz & STEM' },
];

const GAME_CATEGORIES: Record<GameModeId, Exclude<GameCategory, 'all'>> = {
  'word-swipe': 'word',
  'word-search': 'word',
  unscramble: 'word',
  vocabulary: 'word',
  chess: 'boards',
  ludo: 'boards',
  scrabble: 'boards',
  monopoly: 'boards',
  runner: 'action',
  'water-sort': 'action',
  'color-check': 'action',
  puzzles: 'action',
  math: 'quiz',
  riddles: 'quiz',
  science: 'quiz',
  quizzes: 'quiz',
  'memory-matrix': 'action',
};

const ORDERED_GAME_IDS = Object.keys(MODE_LABELS) as GameModeId[];

export function SoloGamesView() {
  const {
    activeGameMode,
    activeDailyId,
    canUseGame,
    exitGame,
    isSuperAdmin,
    launchGame,
    openTutorial,
    recordGameCompletion,
    spendCoinsForHint,
    t,
    unlockGame,
    user,
  } = useApp();

  const [mode, setMode] = useState<GameModeId>(activeGameMode || 'word-swipe');
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [showGameDrawer, setShowGameDrawer] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [launcherCategory, setLauncherCategory] = useState<GameCategory>('all');
  const [launcherSearch, setLauncherSearch] = useState('');
  const fullscreenShellRef = useRef<HTMLDivElement | null>(null);
  const maxModeLevel = mode === 'word-swipe' ? 1200 : 1000;
  const unlockedLevel = user.gameLevels?.[mode] ?? 1;
  const allLevelsUnlocked = isSuperAdmin;
  const effectiveMaxLevel = allLevelsUnlocked ? maxModeLevel : Math.min(maxModeLevel, unlockedLevel);
  const [selectedLevel, setSelectedLevel] = useState<number>(
    allLevelsUnlocked ? 1 : Math.min(maxModeLevel, Math.max(1, unlockedLevel)),
  );
  const [levelInput, setLevelInput] = useState<string>(
    String(allLevelsUnlocked ? 1 : Math.min(maxModeLevel, Math.max(1, unlockedLevel))),
  );
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(!isSoundEnabled());
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [runKey, setRunKey] = useState(0);

  const [summary, setSummary] = useState<{
    won: boolean;
    score: number;
    coinsEarned: number;
    gemsEarned: number;
    frostCoinsEarned: number;
    xpEarned: number;
    label: string;
    playedLevel: number;
  } | null>(null);

  const lastAccountUidRef = useRef<string>(user.uid);
  const lastSyncedUnlockedRef = useRef<number>(unlockedLevel);

  useEffect(() => {
    const clampedUnlocked = Math.min(maxModeLevel, Math.max(1, unlockedLevel));
    if (lastAccountUidRef.current !== user.uid) {
      lastAccountUidRef.current = user.uid;
      lastSyncedUnlockedRef.current = clampedUnlocked;
      const lv = allLevelsUnlocked ? 1 : clampedUnlocked;
      setSelectedLevel(lv);
      setLevelInput(String(lv));
      setLockNotice(null);
      setUnlockNotice(null);
      setSummary(null);
      setRunKey((k) => k + 1);
      return;
    }

    if (clampedUnlocked !== lastSyncedUnlockedRef.current) {
      const prevSynced = lastSyncedUnlockedRef.current;
      lastSyncedUnlockedRef.current = clampedUnlocked;
      if (!allLevelsUnlocked && !summary && (selectedLevel === prevSynced || selectedLevel > clampedUnlocked)) {
        setSelectedLevel(clampedUnlocked);
        setLevelInput(String(clampedUnlocked));
        setLockNotice(null);
        setRunKey((k) => k + 1);
      }
    }
  }, [allLevelsUnlocked, maxModeLevel, selectedLevel, summary, unlockedLevel, user.uid]);

  useEffect(() => {
    if (activeGameMode) {
      const nextMax = activeGameMode === 'word-swipe' ? 1200 : 1000;
      const nextUnlocked = Math.min(nextMax, Math.max(1, user.gameLevels?.[activeGameMode] ?? 1));
      setMode(activeGameMode);
      lastSyncedUnlockedRef.current = nextUnlocked;
      const lv = allLevelsUnlocked ? 1 : nextUnlocked;
      setSelectedLevel(lv);
      setLevelInput(String(lv));
      setLockNotice(null);
      setUnlockNotice(null);
      setSummary(null);
      setRunKey((k) => k + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGameMode]);

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!activeGameMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (showGameDrawer) {
          setShowGameDrawer(false);
          return;
        }
        if (showHowToPlay) {
          setShowHowToPlay(false);
          return;
        }
        exitGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGameMode, exitGame, showGameDrawer, showHowToPlay]);

  const toggleNativeFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = fullscreenShellRef.current || document.documentElement;
        await target.requestFullscreen?.();
      }
    } catch {
      // iOS Safari / sandboxed iframes may reject native fullscreen; CSS full-screen remains active.
    }
  };

  const switchMode = (nextMode: GameModeId) => {
    const nextMax = nextMode === 'word-swipe' ? 1200 : 1000;
    const nextUnlocked = Math.min(nextMax, Math.max(1, user.gameLevels?.[nextMode] ?? 1));
    setMode(nextMode);
    lastSyncedUnlockedRef.current = nextUnlocked;
    const lv = allLevelsUnlocked ? 1 : nextUnlocked;
    setSelectedLevel(lv);
    setLevelInput(String(lv));
    setLockNotice(null);
    setUnlockNotice(null);
    setSummary(null);
    setRunKey((k) => k + 1);
    launchGame(nextMode, null);
  };

  const applyLevel = (lv: number, bypassLock = false) => {
    const requested = Math.min(maxModeLevel, Math.max(1, Math.floor(lv) || 1));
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
    frostCoinsEarned = 0,
  ) => {
    playSound(won ? 'win' : 'error');
    setSummary({
      won,
      score,
      coinsEarned,
      gemsEarned,
      frostCoinsEarned,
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
      frostCoinsEarned,
      xpEarned,
      dailyChallengeId: activeDailyId,
      completedLevel: selectedLevel,
    });
  };

  const handleUnlockCurrentGame = async () => {
    const res = await unlockGame(mode as PurchasableGameId);
    if (!res.ok) {
      setUnlockNotice(res.error || 'Unable to unlock this game.');
    } else {
      playSound('win');
      setUnlockNotice(null);
    }
  };

  const tier = getLevelTier(selectedLevel);
  const isWordSwipe = mode === 'word-swipe';
  const isRunner = mode === 'runner';
  const presetLevels = isWordSwipe ? [1, 100, 300, 600, 1000, 1200] : [1, 100, 300, 600, 1000];
  const lockedGameRule = !canUseGame(mode)
    ? PURCHASABLE_GAMES.find((g) => g.id === mode) || null
    : null;

  const currentGameIdx = ORDERED_GAME_IDS.indexOf(mode);
  const prevGameId = ORDERED_GAME_IDS[(currentGameIdx - 1 + ORDERED_GAME_IDS.length) % ORDERED_GAME_IDS.length];
  const nextGameId = ORDERED_GAME_IDS[(currentGameIdx + 1) % ORDERED_GAME_IDS.length];

  // Fast mobile-first Arcade Launcher Grid when no specific game is active
  if (!activeGameMode) {
    const q = launcherSearch.trim().toLowerCase();
    const filteredGames = ORDERED_GAME_IDS.filter((id) => {
      if (launcherCategory !== 'all' && GAME_CATEGORIES[id] !== launcherCategory) return false;
      if (!q) return true;
      return (
        MODE_LABELS[id].title.toLowerCase().includes(q) ||
        MODE_LABELS[id].short.toLowerCase().includes(q) ||
        MODE_LABELS[id].subtitle.toLowerCase().includes(q)
      );
    });

    const flagshipIds: GameModeId[] = ['word-swipe', 'runner'];
    const showFlagship = launcherCategory === 'all' && !q;
    const directoryGames = showFlagship
      ? filteredGames.filter((id) => !flagshipIds.includes(id))
      : filteredGames;

    return (
      <div className="space-y-6 pb-8">
        {/* Clean Editorial Header + Underline Filter Bar */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b bm-border-hairline">
            <div>
              <p className="text-xs font-medium opacity-65">Arcade Directory · 17 Full-Screen Modes</p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">Brighter Mind 2027 Arcade</h1>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono-num font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                {user.coins.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
                {user.gems.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--bm-frost-color)' }} />
                {user.frostCoins.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-5 overflow-x-auto pb-1 sm:pb-0 bm-scroll-touch border-b sm:border-b-0 bm-border-hairline">
              {GAME_CATEGORY_OPTIONS.map((cat) => {
                const active = launcherCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setLauncherCategory(cat.id)}
                    className={`pb-2 text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition border-b-2 ${
                      active ? 'font-bold' : 'font-medium opacity-65 hover:opacity-100 border-transparent'
                    }`}
                    style={active ? { borderColor: 'var(--bm-accent)', color: 'var(--bm-text)' } : undefined}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 opacity-55 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={launcherSearch}
                onChange={(e) => setLauncherSearch(e.target.value)}
                placeholder="Search 16 games..."
                aria-label="Search games"
                className="bm-input w-full min-h-[38px] pl-9 pr-3 text-xs sm:text-sm focus:outline-none"
              />
            </div>
          </div>
        </header>

        {/* Flagship 2-Up Feature Row */}
        {showFlagship && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {flagshipIds.map((id, idx) => {
              const Icon = MODE_ICONS[id];
              const lv = user.gameLevels?.[id] ?? 1;
              const maxLv = id === 'word-swipe' ? 1200 : 1000;
              return (
                <button
                  key={`flag-${id}`}
                  type="button"
                  onClick={() => launchGame(id, null)}
                  className="bm-card-solid bm-rule-gold p-5 sm:p-6 text-left flex flex-col justify-between gap-5 cursor-pointer group hover:brightness-105 transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-[11px] font-mono-num opacity-65">
                        Featured 0{idx + 1} · {id === 'runner' ? 'Realistic 3D City Run' : `Lv.${lv} of ${maxLv}`}
                      </p>
                      <h2 className="font-display text-2xl font-extrabold leading-tight">
                        {MODE_LABELS[id].title}
                      </h2>
                      <p className="text-xs sm:text-sm opacity-75 leading-relaxed line-clamp-2 max-w-md">
                        {MODE_LABELS[id].subtitle}
                      </p>
                    </div>
                    <Icon className="w-6 h-6 shrink-0 mt-1" style={{ color: 'var(--bm-accent)' }} />
                  </div>
                  <span
                    className="text-xs font-bold inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform"
                    style={{ color: 'var(--bm-accent)' }}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>{id === 'runner' ? 'Start 3D Run' : lv > 1 ? `Resume Level ${lv}` : 'Play Full Screen'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {/* Clean Ruled Directory List / 2-Column Grid */}
        {directoryGames.length === 0 && !showFlagship ? (
          <div className="bm-card p-8 text-center space-y-3">
            <p className="font-display text-base font-bold">No matching games found</p>
            <button
              type="button"
              onClick={() => {
                setLauncherCategory('all');
                setLauncherSearch('');
              }}
              className="bm-btn-accent min-h-[40px] px-4 text-xs font-bold cursor-pointer"
            >
              Show All Games
            </button>
          </div>
        ) : (
          <section className="bm-card overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 bm-border-hairline">
              {directoryGames.map((id, idx) => {
                const Icon = MODE_ICONS[id];
                const locked = !canUseGame(id);
                const purchaseRule = PURCHASABLE_GAMES.find((g) => g.id === id);
                const lv = user.gameLevels?.[id] ?? 1;
                const maxLv = id === 'word-swipe' ? 1200 : 1000;
                const num = String(idx + (showFlagship ? 3 : 1)).padStart(2, '0');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => launchGame(id, null)}
                    className="p-4 sm:px-5 sm:py-4 text-left flex items-center justify-between gap-4 border-b bm-border-hairline md:odd:border-r cursor-pointer transition hover:bg-[var(--bm-control-bg)] group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-mono-num text-xs opacity-50 w-5 shrink-0">{num}</span>
                      <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                      <div className="min-w-0">
                        <h3 className="font-display text-sm sm:text-base font-bold leading-snug truncate">
                          {MODE_LABELS[id].title}
                        </h3>
                        <p className="text-xs opacity-65 truncate mt-0.5">
                          {locked && purchaseRule
                            ? `Locked · ${purchaseRule.priceCoins.toLocaleString()} coins`
                            : id === 'runner'
                              ? 'Endless · 2 Hearts · Realistic 2027 City'
                              : `Level ${lv} / ${maxLv} · ${GAME_CATEGORY_OPTIONS.find((c) => c.id === GAME_CATEGORIES[id])?.label || 'Game'}`}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
                      {locked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <>
                          <span className="hidden sm:inline">{lv > 1 && id !== 'runner' ? 'Resume' : 'Play'}</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div
      ref={fullscreenShellRef}
      className={`fixed inset-0 z-50 flex flex-col w-full overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] ${
        isWordSwipe ? 'bm-game-fullscreen-light' : 'bm-game-fullscreen-shell'
      }`}
    >
      {/* Compact Single-Row Full-Screen Game Bar */}
      <header
        className={`shrink-0 h-13 sm:h-14 px-2 sm:px-4 border-b flex items-center justify-between gap-2 ${
          isWordSwipe
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bm-header border-white/10'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={exitGame}
            aria-label="Exit full screen game"
            className={`min-h-[40px] min-w-[40px] px-2 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition ${
              isWordSwipe
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                : 'bm-control'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-extrabold truncate leading-tight">
              {MODE_LABELS[mode].title}
            </h1>
            <p className={`text-[10px] sm:text-[11px] font-mono-num truncate leading-tight ${isWordSwipe ? 'text-slate-500' : 'opacity-75'}`}>
              {activeDailyId ? 'Daily · ' : ''}
              {isRunner
                ? 'Endless 3D · 2 Hearts'
                : `Lv.${selectedLevel}/${maxModeLevel.toLocaleString()} · ${tier.name}`}
              {!isRunner && isWordSwipe && selectedLevel >= 1200 ? ' · 15×15' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-2.5 mr-1.5 text-xs font-mono-num font-semibold">
            <MusicBar compact />
            <span className="inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              {user.coins.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Gem className="w-3.5 h-3.5 text-cyan-500" />
              {user.gems.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Snowflake className="w-3.5 h-3.5 text-sky-400" />
              {user.frostCoins.toLocaleString()}
            </span>
          </div>

          <span className="md:hidden font-mono-num text-[11px] font-bold inline-flex items-center gap-0.5 px-1.5">
            <Coins className="w-3 h-3 text-amber-500" />
            {user.coins >= 1000 ? `${(user.coins / 1000).toFixed(1)}k` : user.coins}
          </span>

          <button
            type="button"
            onClick={() => {
              setShowGameDrawer((v) => !v);
              setShowHowToPlay(false);
            }}
            aria-label="Switch game"
            title="Switch game"
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer transition ${
              isWordSwipe
                ? showGameDrawer
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                : showGameDrawer
                  ? 'bm-btn-accent'
                  : 'bm-control'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer transition ${
              isWordSwipe
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                : 'bm-control'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowHowToPlay((v) => !v);
              setShowGameDrawer(false);
            }}
            aria-label={showHowToPlay ? 'Hide guide' : 'How to play'}
            title="How to Play"
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer transition ${
              isWordSwipe
                ? showHowToPlay
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                : showHowToPlay
                  ? 'bm-btn-accent'
                  : 'bm-control'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleNativeFullscreen()}
            aria-label={isNativeFullscreen ? 'Restore window' : 'Expand full screen'}
            title={isNativeFullscreen ? 'Restore window' : 'Expand full screen'}
            className={`hidden sm:flex min-h-[40px] min-w-[40px] rounded-xl items-center justify-center cursor-pointer transition ${
              isWordSwipe
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                : 'bm-control'
            }`}
          >
            {isNativeFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Collapsible Switch-Game Strip with Quick Prev / Next */}
      {showGameDrawer && (
        <div
          className={`shrink-0 px-2.5 sm:px-4 py-2 border-b space-y-2 ${
            isWordSwipe ? 'bg-slate-100 border-slate-200' : 'bm-well border-white/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => switchMode(prevGameId)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                isWordSwipe ? 'bg-white text-slate-800 border border-slate-200' : 'bm-control'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="truncate max-w-[120px]">{MODE_LABELS[prevGameId].short}</span>
            </button>
            <span className={`text-[11px] font-semibold ${isWordSwipe ? 'text-slate-500' : 'opacity-70'}`}>
              Switch Game
            </span>
            <button
              type="button"
              onClick={() => switchMode(nextGameId)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                isWordSwipe ? 'bg-white text-slate-800 border border-slate-200' : 'bm-control'
              }`}
            >
              <span className="truncate max-w-[120px]">{MODE_LABELS[nextGameId].short}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex items-center gap-1.5 pb-0.5 bm-scroll-touch">
            {ORDERED_GAME_IDS.map((id) => {
              const locked = !canUseGame(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    switchMode(id);
                    setShowGameDrawer(false);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition ${
                    mode === id
                      ? isWordSwipe
                        ? 'bg-blue-700 text-white ring-2 ring-amber-400'
                        : 'bm-btn-accent'
                      : isWordSwipe
                        ? 'bg-white text-slate-800 border border-slate-200'
                        : 'bm-control'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3 opacity-80" />}
                  <span>{MODE_LABELS[id].short}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Slim Level Stepper Bar (hidden for Endless Runner) */}
      {!isRunner && (
        <div
          className={`shrink-0 px-2 sm:px-4 py-1.5 border-b ${
            isWordSwipe ? 'bg-slate-50 border-slate-200 text-slate-800' : 'border-white/10 bg-black/15'
          }`}
        >
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={selectedLevel <= 1}
                onClick={() => applyLevel(selectedLevel - 1)}
                aria-label="Previous level"
                className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-35 ${
                  isWordSwipe ? 'bg-white border border-slate-200 text-slate-800' : 'bm-control'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyLevel(Number(levelInput));
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="number"
                  min={1}
                  max={effectiveMaxLevel}
                  value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value)}
                  aria-label={`Jump to unlocked level 1 to ${effectiveMaxLevel}`}
                  className={`w-16 min-h-[36px] px-1.5 rounded-lg font-mono-num text-xs text-center focus:outline-none ${
                    isWordSwipe ? 'bg-white border border-slate-300 text-slate-900' : 'bm-input'
                  }`}
                />
                <button
                  type="submit"
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    isWordSwipe ? 'bg-slate-200 hover:bg-slate-300 text-slate-900' : 'bm-control'
                  }`}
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
                className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-35 ${
                  isWordSwipe ? 'bg-white border border-slate-200 text-slate-800' : 'bm-control'
                }`}
              >
                {!allLevelsUnlocked && selectedLevel >= unlockedLevel && selectedLevel < maxModeLevel ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`hidden sm:inline text-xs font-mono-num truncate ${isWordSwipe ? 'text-slate-600' : 'opacity-80'}`}>
                {allLevelsUnlocked ? 'All Unlocked' : `Unlocked: ${unlockedLevel}`} · +{tier.coinReward}c +{tier.gemReward}g
              </span>
              <span className={`sm:hidden text-[11px] font-mono-num ${isWordSwipe ? 'text-slate-600' : 'opacity-80'}`}>
                +{tier.coinReward}c
              </span>
              <button
                type="button"
                onClick={() => setShowPresets((v) => !v)}
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  isWordSwipe ? 'bg-slate-200/80 text-slate-800' : 'bm-control'
                }`}
              >
                <span>Jump</span>
                <ChevronDown className={`w-3 h-3 transition ${showPresets ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {showPresets && (
            <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-1.5 pt-2">
              {presetLevels.map((lv) => {
                const locked = !allLevelsUnlocked && lv > unlockedLevel;
                return (
                  <button
                    key={lv}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      applyLevel(lv);
                      setShowPresets(false);
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono-num inline-flex items-center gap-1 transition ${
                      selectedLevel === lv
                        ? isWordSwipe
                          ? 'bg-blue-700 text-white font-bold cursor-pointer'
                          : 'bm-btn-accent font-bold cursor-pointer'
                        : locked
                          ? 'opacity-40 cursor-not-allowed border border-current/20'
                          : isWordSwipe
                            ? 'bg-white border border-slate-200 text-slate-800 cursor-pointer'
                            : 'bm-control cursor-pointer'
                    }`}
                  >
                    {locked && <Lock className="w-3 h-3" />}
                    <span>{lv === 1200 ? '1200★' : `Lv.${lv}`}</span>
                  </button>
                );
              })}
              <span className={`text-[11px] ml-auto ${isWordSwipe ? 'text-slate-500' : 'opacity-70'}`}>
                {getLevelModeSummary(mode, selectedLevel)}
              </span>
            </div>
          )}

          {lockNotice && (
            <p className="max-w-5xl mx-auto text-[11px] font-semibold pt-1" style={{ color: 'var(--bm-accent)' }}>
              {lockNotice}
            </p>
          )}
        </div>
      )}

      {/* Full-Screen Game Playfield */}
      <div
        className={`flex-1 min-h-0 overflow-x-hidden ${
          (isWordSwipe || mode === 'word-search') && !summary && !showHowToPlay && !lockedGameRule
            ? 'relative overflow-hidden'
            : 'overflow-y-auto bm-scroll-touch'
        }`}
      >
        <div
          className={
            (isWordSwipe || mode === 'word-search') && !summary && !showHowToPlay && !lockedGameRule
              ? 'absolute inset-0 w-full max-w-7xl mx-auto flex flex-col p-2 sm:p-3 lg:p-4'
              : 'w-full max-w-6xl mx-auto p-2 sm:p-4 lg:p-5'
          }
        >
          {showHowToPlay && (
            <div
              className={`mb-3 rounded-2xl p-3 sm:p-4 grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 text-xs leading-relaxed ${
                isWordSwipe ? 'bg-slate-100 text-slate-800 border border-slate-200' : 'bm-well'
              }`}
            >
              <div>
                <p className="font-bold uppercase tracking-wider opacity-70 mb-0.5">Goal</p>
                <p>{GAME_TUTORIALS[mode].goal}</p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider opacity-70 mb-0.5">Controls</p>
                <p>{GAME_TUTORIALS[mode].controls}</p>
              </div>
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <p className="font-bold uppercase tracking-wider opacity-70 mb-0.5">Explorer Tip</p>
                  <p>{GAME_TUTORIALS[mode].tip}</p>
                </div>
                <button
                  type="button"
                  onClick={openTutorial}
                  className={`self-start min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    isWordSwipe ? 'bg-slate-900 text-white' : 'bm-btn-accent'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Full Tour</span>
                </button>
              </div>
            </div>
          )}

        {summary ? (
          <div className="py-8 text-center space-y-6">
            <h2 className="font-display text-3xl font-extrabold">{summary.label}</h2>
            <p
              className={`font-mono-num text-4xl font-bold ${
                isWordSwipe ? 'text-blue-700' : ''
              }`}
              style={!isWordSwipe ? { color: 'var(--bm-accent)' } : undefined}
            >
              {summary.score} pts
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-mono-num">
              <span className="inline-flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-500" />+{summary.coinsEarned} Coins
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Gem className="w-4 h-4 text-cyan-500" />+{summary.gemsEarned} Gems
              </span>
              {summary.frostCoinsEarned > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Snowflake className="w-4 h-4 text-sky-400" />+{summary.frostCoinsEarned} Frost
                </span>
              )}
              <span>+{summary.xpEarned} XP</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {!isRunner && summary.won && summary.playedLevel < maxModeLevel && (
                <button
                  type="button"
                  onClick={() => applyLevel(summary.playedLevel + 1, true)}
                  className={`min-h-[48px] px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer ${
                    isWordSwipe
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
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
                {isRunner ? 'Start New Endless Run' : `Retry Level ${summary.playedLevel}`}
              </button>
            </div>
          </div>
        ) : lockedGameRule ? (
          <div className="py-10 px-4 text-center max-w-lg mx-auto space-y-5">
            <div className="w-14 h-14 rounded-2xl bm-well mx-auto flex items-center justify-center">
              <Lock className="w-7 h-7" style={{ color: 'var(--bm-coin-color)' }} />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold">{lockedGameRule.title}</h2>
              <p className="text-sm opacity-80">{lockedGameRule.summary}</p>
            </div>
            {unlockNotice && (
              <div role="alert" className="bm-error-box rounded-xl px-4 py-2.5 text-xs">
                {unlockNotice}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleUnlockCurrentGame}
                className="bm-btn-accent min-h-[46px] px-6 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Coins className="w-4 h-4" />
                <span>Unlock for {lockedGameRule.priceCoins.toLocaleString()} Coins</span>
              </button>
            </div>
          </div>
        ) : mode === 'word-swipe' ? (
          <WordSwipeGame
            key={`ws-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(15)}
            basketTitle={t('wordBasketTitle')}
            basketHint={t('wordBasketHint')}
          />
        ) : mode === 'color-check' ? (
          <ColorCheckGame
            key={`cc-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'memory-matrix' ? (
          <MemoryMatrixGame
            key={`mm-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(10)}
          />
        ) : mode === 'word-search' ? (
          <WordSearchGame
            key={`wsearch-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
            onSpendHint={() => spendCoinsForHint(10)}
          />
        ) : mode === 'runner' ? (
          <BrightRunDash3D
            key={`run-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'water-sort' ? (
          <WaterSortGame
            key={`wsort-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'ludo' ? (
          <LudoGame
            key={`ludo-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'chess' ? (
          <Chess3DGame
            key={`chess-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'scrabble' ? (
          <Scrabble3DGame
            key={`scrabble-${selectedLevel}-${runKey}`}
            level={selectedLevel}
            onComplete={handleFinish}
          />
        ) : mode === 'monopoly' ? (
          <Monopoly3DGame
            key={`monopoly-${selectedLevel}-${runKey}`}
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Word Swipe — Progressive 5x5..14x14 Light Canvas, Boxless Letters & Word List
// ---------------------------------------------------------------------------

interface FoundWordPath {
  word: string;
  cells: number[];
  paletteIdx: number;
}

const FOUND_PALETTES = [
  {
    line: '#10b981',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800',
    icon: 'text-emerald-600',
    letterHighlight: 'text-emerald-950 font-black',
  },
  {
    line: '#0ea5e9',
    dot: 'bg-sky-600',
    text: 'text-sky-800',
    icon: 'text-sky-600',
    letterHighlight: 'text-sky-950 font-black',
  },
  {
    line: '#f59e0b',
    dot: 'bg-amber-600',
    text: 'text-amber-900',
    icon: 'text-amber-600',
    letterHighlight: 'text-amber-950 font-black',
  },
  {
    line: '#f43f5e',
    dot: 'bg-rose-600',
    text: 'text-rose-800',
    icon: 'text-rose-600',
    letterHighlight: 'text-rose-950 font-black',
  },
  {
    line: '#6366f1',
    dot: 'bg-indigo-600',
    text: 'text-indigo-800',
    icon: 'text-indigo-600',
    letterHighlight: 'text-indigo-950 font-black',
  },
  {
    line: '#14b8a6',
    dot: 'bg-teal-600',
    text: 'text-teal-800',
    icon: 'text-teal-600',
    letterHighlight: 'text-teal-950 font-black',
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

function getCellCenterPercent(idx: number, gridSize: number): { x: number; y: number } {
  const r = Math.floor(idx / gridSize);
  const c = idx % gridSize;
  return {
    x: ((c + 0.5) / gridSize) * 100,
    y: ((r + 0.5) / gridSize) * 100,
  };
}

function WordSwipeGame({
  level,
  onComplete,
  onSpendHint,
  basketTitle,
  basketHint,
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
  basketTitle: string;
  basketHint: string;
}) {
  const levelData = useMemo(() => generateWordSwipeLevel(level), [level]);
  const [path, setPath] = useState<number[]>([]);
  const [foundPaths, setFoundPaths] = useState<FoundWordPath[]>([]);
  const [basketWords, setBasketWords] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [dragCursor, setDragCursor] = useState<{ x: number; y: number } | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [lastFoundWord, setLastFoundWord] = useState<string | null>(null);
  const [boardPx, setBoardPx] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState(
    'Drag in straight lines horizontally, vertically, diagonally, or backwards.',
  );

  const completedRef = useRef(false);
  const dragMovedRef = useRef(false);
  const startTileRef = useRef<number | null>(null);
  const pathRef = useRef<number[]>([]);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const side = Math.floor(Math.min(rect.width, rect.height));
      if (side > 0) setBoardPx(side);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const updatePath = (next: number[]) => {
    pathRef.current = next;
    setPath(next);
  };

  useEffect(() => {
    pathRef.current = [];
    setPath([]);
    setFoundPaths([]);
    setBasketWords([]);
    setHintCell(null);
    setLastFoundWord(null);
    setFlipped(false);
    setDragging(false);
    setDragCursor(null);
    dragMovedRef.current = false;
    startTileRef.current = null;
    completedRef.current = false;
  }, [levelData]);

  // Safety cleanup if pointer is released outside window or tab loses focus during a drag
  useEffect(() => {
    if (!dragging) return;
    const onBlur = () => {
      setDragging(false);
      setDragCursor(null);
      dragMovedRef.current = false;
      startTileRef.current = null;
      if (pathRef.current.length < 3) updatePath([]);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [dragging]);

  const totalCells = levelData.grid.length;
  const toVisualCells = (logicalCells: number[]) =>
    flipped ? logicalCells.map((i) => totalCells - 1 - i) : logicalCells;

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
    () =>
      foundWords.reduce((acc, w) => acc + w.length * 40, 0) +
      basketWords.length * 35,
    [basketWords.length, foundWords],
  );

  const checkWord = (wordPath: number[]) => {
    setDragCursor(null);
    if (wordPath.length < 3) {
      updatePath([]);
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

    updatePath([]);
    if (!matched) {
      const extraWord = isRealEnglishWord(forward)
        ? forward
        : isRealEnglishWord(backward)
          ? backward
          : null;
      if (extraWord) {
        if (basketWords.includes(extraWord)) {
          setStatusMsg(`"${extraWord}" is already in your Bonus Word Basket!`);
          return;
        }
        playSound('success');
        setBasketWords((prev) => [...prev, extraWord]);
        setLastFoundWord(`BASKET: ${extraWord}`);
        setStatusMsg(`Added "${extraWord}" to Word Basket! (+5 Coins · +15 XP)`);
        return;
      }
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
      const basketBonusCoins = basketWords.length * 5;
      const basketBonusXp = basketWords.length * 15;
      const finalScore =
        nextFoundPaths.reduce((acc, f) => acc + f.word.length * 40, 0) +
        basketWords.length * 35 +
        level * 5;
      setTimeout(() => {
        onComplete(
          'word-swipe',
          finalScore,
          true,
          levelData.tier.coinReward + basketBonusCoins,
          levelData.tier.gemReward,
          levelData.tier.xpReward + basketBonusXp,
          basketWords.length > 0
            ? `Level ${level} Complete! (+${basketWords.length} Basket Bonus)`
            : `Level ${level} Complete!`,
        );
      }, 550);
    }
  };

  const getTileFromPoint = (clientX: number, clientY: number): number | null => {
    const gridEl = gridRef.current;
    if (gridEl) {
      const rect = gridEl.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        const col = Math.min(
          levelData.gridSize - 1,
          Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * levelData.gridSize)),
        );
        const row = Math.min(
          levelData.gridSize - 1,
          Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * levelData.gridSize)),
        );
        const visIdx = row * levelData.gridSize + col;
        return flipped ? totalCells - 1 - visIdx : visIdx;
      }
    }
    const el = document.elementFromPoint(clientX, clientY);
    const tileBtn = el?.closest?.('[data-tile-index]') as HTMLElement | null;
    const tileAttr = tileBtn?.getAttribute('data-tile-index');
    if (tileAttr !== null && tileAttr !== undefined) {
      const idx = Number(tileAttr);
      if (Number.isInteger(idx)) return idx;
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startTileRef.current === null) return;
    const gridEl = gridRef.current;
    if (gridEl) {
      const rect = gridEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDragCursor({
          x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
          y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
        });
      }
    }
    const idx = getTileFromPoint(e.clientX, e.clientY);
    if (idx !== null) {
      if (idx !== startTileRef.current) {
        dragMovedRef.current = true;
      }
      const next = buildStraightPath(startTileRef.current, idx, levelData.gridSize);
      updatePath(next);
    }
  };

  const finishDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && boardWrapRef.current?.hasPointerCapture?.(e.pointerId)) {
      try {
        boardWrapRef.current.releasePointerCapture(e.pointerId);
      } catch {
        // ignore release error
      }
    }
    if (dragging) {
      setDragging(false);
      setDragCursor(null);
      const latestPath = pathRef.current;
      if (dragMovedRef.current) {
        if (latestPath.length >= 3) {
          checkWord(latestPath);
        } else {
          // Clear sticky short swipe so letters never remain stuck selected
          updatePath([]);
        }
      }
      dragMovedRef.current = false;
      startTileRef.current = null;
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

  const visualPath = useMemo(
    () => (flipped ? path.map((i) => totalCells - 1 - i) : path),
    [flipped, path, totalCells],
  );
  const capsuleWidth = (100 / levelData.gridSize) * 0.66;
  const activeStart =
    visualPath.length >= 1 ? getCellCenterPercent(visualPath[0], levelData.gridSize) : null;
  const activeEnd =
    visualPath.length >= 2
      ? getCellCenterPercent(visualPath[visualPath.length - 1], levelData.gridSize)
      : null;

  const currentWord = path.map((i) => levelData.grid[i]).join('');
  const letterTextClass =
    levelData.gridSize <= 5
      ? 'text-xl sm:text-2xl'
      : levelData.gridSize <= 6
        ? 'text-lg sm:text-xl'
        : levelData.gridSize <= 8
          ? 'text-base sm:text-lg'
          : levelData.gridSize <= 10
            ? 'text-xs sm:text-base'
            : levelData.gridSize <= 13
              ? 'text-[10px] sm:text-sm'
              : 'text-[9px] sm:text-xs leading-none';

  const alignedWidthStyle = boardPx > 0 ? { maxWidth: Math.max(boardPx, 320) } : undefined;

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 grid-rows-[minmax(0,1fr)] gap-2 sm:gap-3 lg:gap-5 overflow-hidden">
      {/* Left / Main Stage: Game box scales dynamically to fit 100% of available height & width */}
      <div className="min-h-0 lg:col-span-7 flex flex-col items-center gap-1.5 sm:gap-2 overflow-hidden">
        {/* Compact Header + Live Word Readout */}
        <div
          style={alignedWidthStyle}
          className="shrink-0 w-full border-b border-slate-200 pb-1.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-display text-base sm:text-xl font-extrabold tracking-[0.14em] text-blue-700 truncate">
              {currentWord || (lastFoundWord ? `FOUND: ${lastFoundWord}` : 'SWIPE LETTERS')}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] sm:text-xs font-mono-num shrink-0">
            <span className="font-semibold text-slate-700 hidden sm:inline">
              {levelData.gridSize}×{levelData.gridSize} · <strong className="text-blue-700">{levelData.topicName}</strong>
              {flipped ? ' · Flipped' : ''}
            </span>
            <span className="font-bold text-slate-700">
              {foundPaths.length}/{levelData.targetWords.length}
            </span>
            <span className="font-semibold text-slate-500">{score} pts</span>
          </div>
        </div>

        {/* Mobile Compact Target Word Strip (Visible on <lg so players never scroll away from the board) */}
        <div style={alignedWidthStyle} className="lg:hidden shrink-0 w-full">
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5">
            <span className="font-semibold text-slate-700 truncate">
              {levelData.gridSize}×{levelData.gridSize} · <strong className="text-blue-700">{levelData.topicName}</strong>
              {flipped ? ' · Flipped' : ''}
            </span>
            {basketWords.length > 0 && (
              <span className="font-mono-num font-bold text-amber-700 shrink-0 ml-2">
                Basket: {basketWords.length} (+{basketWords.length * 5}c)
              </span>
            )}
          </div>
          <ul className="max-h-[60px] overflow-y-auto bm-scroll-touch grid grid-cols-3 gap-x-2 gap-y-0.5 py-0.5">
            {levelData.targetWords.map((word) => {
              const foundEntry = foundPaths.find((fp) => fp.word === word);
              const palette = foundEntry ? FOUND_PALETTES[foundEntry.paletteIdx] : null;
              return (
                <li
                  key={`m-${word}`}
                  className={`flex items-center gap-1 text-[11px] font-mono-num font-bold tracking-wide truncate ${
                    palette ? palette.text : 'text-slate-800'
                  }`}
                >
                  {foundEntry ? (
                    <CheckCircle2 className={`w-3 h-3 shrink-0 ${palette?.icon || 'text-emerald-600'}`} />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" aria-hidden="true" />
                  )}
                  <span className={`truncate ${foundEntry ? 'line-through opacity-70' : ''}`}>
                    {word}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Square Game Box Stage — Measured dynamically to exact largest square that fits */}
        <div ref={stageRef} className="relative flex-1 min-h-0 w-full">
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              ref={boardWrapRef}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              style={boardPx > 0 ? { width: boardPx, height: boardPx } : undefined}
              className={`relative ${boardPx > 0 ? '' : 'w-[min(100%,calc(100dvh-250px))] aspect-square'} ${
                levelData.gridSize >= 14
                  ? 'p-1.5 sm:p-2.5'
                  : levelData.gridSize >= 10
                    ? 'p-2 sm:p-3'
                    : 'p-2.5 sm:p-3.5'
              } rounded-2xl sm:rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80 touch-none select-none overflow-hidden`}
            >
            <div className="relative w-full h-full">
              {/* Background SVG layer (z-10, strictly BEHIND letters at z-20): single pastel bar curved ONLY at its two ends */}
              <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
              >
                {foundPaths.map((entry) => {
                  const vis = toVisualCells(entry.cells);
                  if (vis.length < 2) return null;
                  const p1 = getCellCenterPercent(vis[0], levelData.gridSize);
                  const p2 = getCellCenterPercent(vis[vis.length - 1], levelData.gridSize);
                  return (
                    <line
                      key={entry.word}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={FOUND_PALETTES[entry.paletteIdx].line}
                      strokeOpacity="0.28"
                      strokeWidth={capsuleWidth}
                      strokeLinecap="round"
                    />
                  );
                })}

                {activeStart && activeEnd && (
                  <line
                    x1={activeStart.x}
                    y1={activeStart.y}
                    x2={activeEnd.x}
                    y2={activeEnd.y}
                    stroke="#3b82f6"
                    strokeOpacity="0.28"
                    strokeWidth={capsuleWidth}
                    strokeLinecap="round"
                  />
                )}

                {dragging &&
                  activeStart &&
                  !activeEnd &&
                  dragCursor &&
                  Math.hypot(dragCursor.x - activeStart.x, dragCursor.y - activeStart.y) >= 3 && (
                    <line
                      x1={activeStart.x}
                      y1={activeStart.y}
                      x2={dragCursor.x}
                      y2={dragCursor.y}
                      stroke="#3b82f6"
                      strokeOpacity="0.24"
                      strokeWidth={capsuleWidth * 0.92}
                      strokeLinecap="round"
                    />
                  )}
              </svg>

              <div
                ref={gridRef}
                className="grid w-full h-full relative z-20"
                style={{
                  gridTemplateColumns: `repeat(${levelData.gridSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${levelData.gridSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: totalCells }, (_, visIdx) => {
                  const idx = flipped ? totalCells - 1 - visIdx : visIdx;
                  const letter = levelData.grid[idx];
                  const isSelected = path.includes(idx);
                  const foundPaletteIdx = cellPaletteMap.get(idx);
                  const isFoundCell = foundPaletteIdx !== undefined;
                  const isHinted = hintCell === idx;

                  let tileClass = 'text-slate-900';
                  if (isSelected) {
                    tileClass = 'text-blue-900 font-black scale-110';
                  } else if (isFoundCell) {
                    tileClass = FOUND_PALETTES[foundPaletteIdx].letterHighlight;
                  } else if (isHinted) {
                    tileClass = 'text-amber-600 font-black scale-110';
                  }

                  return (
                    <button
                      key={`${visIdx}-${idx}`}
                      type="button"
                      data-tile-index={idx}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        try {
                          boardWrapRef.current?.setPointerCapture?.(e.pointerId);
                        } catch {
                          // ignore pointer capture error on older browsers
                        }
                        const gridEl = gridRef.current;
                        if (gridEl) {
                          const rect = gridEl.getBoundingClientRect();
                          if (rect.width > 0 && rect.height > 0) {
                            setDragCursor({
                              x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
                              y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
                            });
                          }
                        }
                        const curPath = pathRef.current;
                        if (curPath.length === 1 && curPath[0] !== idx) {
                          const snapped = buildStraightPath(curPath[0], idx, levelData.gridSize);
                          updatePath(snapped);
                          setDragging(false);
                          setDragCursor(null);
                          dragMovedRef.current = false;
                          startTileRef.current = null;
                          playSound('tap');
                          return;
                        }
                        setDragging(true);
                        dragMovedRef.current = false;
                        startTileRef.current = idx;
                        updatePath([idx]);
                        playSound('tap');
                      }}
                      className={`w-full h-full font-display font-extrabold flex items-center justify-center transition-transform duration-75 cursor-pointer select-none bg-transparent ${letterTextClass} ${tileClass}`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* Compact Single-Row Action Bar + Status Line */}
        <div style={alignedWidthStyle} className="shrink-0 w-full space-y-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => checkWord(pathRef.current)}
              disabled={path.length < 3}
              className="flex-1 min-h-[42px] px-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-45"
            >
              Submit
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped((f) => !f);
                updatePath([]);
                setDragCursor(null);
                playSound('tap');
              }}
              className={`min-h-[42px] px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                flipped
                  ? 'bg-amber-100 text-amber-950 border border-amber-400'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{flipped ? 'Unflip' : 'Flip'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                updatePath([]);
                setDragCursor(null);
              }}
              className="min-h-[42px] px-2.5 sm:px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={revealFirstLetter}
              className="min-h-[42px] px-2.5 sm:px-3.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hint 15c</span>
            </button>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-600 text-center truncate font-medium">
            {statusMsg}
          </p>
        </div>
      </div>

      {/* Right Desktop Panel: Words to Find + Bonus Basket (fits inside viewport) */}
      <div className="hidden lg:flex lg:col-span-5 h-full min-h-0 flex-col justify-between gap-3 overflow-hidden pt-1">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 pb-2.5">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">Words to Find</h3>
            <p className="text-xs text-slate-500">
              Horizontal, vertical, diagonal, and backwards.
            </p>
          </div>
          <span className="font-mono-num text-sm font-bold text-blue-700">
            {foundPaths.length}/{levelData.targetWords.length}
          </span>
        </div>

        <ul className="flex-1 min-h-0 overflow-y-auto bm-scroll-touch pr-1 grid grid-cols-2 content-start gap-x-4 gap-y-2.5 py-1">
          {levelData.targetWords.map((word) => {
            const foundEntry = foundPaths.find((fp) => fp.word === word);
            const palette = foundEntry ? FOUND_PALETTES[foundEntry.paletteIdx] : null;
            return (
              <li
                key={word}
                className={`flex items-center gap-2 text-sm font-mono-num font-bold tracking-wide transition ${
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

        <div className="shrink-0 pt-2.5 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-slate-800">{basketTitle}</h4>
            <span className="font-mono-num text-xs font-semibold text-amber-700">
              {basketWords.length} (+{basketWords.length * 5}c · +{basketWords.length * 15} XP)
            </span>
          </div>
          <p className="text-xs text-slate-500">{basketHint}</p>
          {basketWords.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5 max-h-[54px] overflow-y-auto">
              {basketWords.map((bw) => (
                <span
                  key={bw}
                  className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono-num text-xs font-bold"
                >
                  {bw}
                </span>
              ))}
            </div>
          )}
          <p className="pt-2 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            Drag directly over open letters in a straight line, or tap the first and last letters and press Submit.
          </p>
        </div>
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
  const [timeLeft, setTimeLeft] = useState<number>(round.timeLimitSec);

  const advance = (isCorrect: boolean) => {
    if (feedback !== null) return;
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
          won ? levelData.tier.gemReward : 0,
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

  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  useEffect(() => {
    setTimeLeft(round.timeLimitSec);
  }, [roundIdx, round.timeLimitSec]);

  useEffect(() => {
    if (feedback !== null) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(id);
          advanceRef.current(false);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [feedback, roundIdx]);

  const timePct = Math.max(0, Math.min(100, (timeLeft / round.timeLimitSec) * 100));

  return (
    <div className="space-y-5 max-w-lg mx-auto text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-85">
        <span>
          Check {roundIdx + 1} of {levelData.rounds.length} (Pass: {levelData.passTarget})
        </span>
        <span className="px-2 py-0.5 rounded-md bm-well font-semibold">
          {levelData.difficultyLabel}
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      {/* Dynamic Round Countdown Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono-num">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Timer className="w-3.5 h-3.5" style={{ color: timeLeft <= 2 ? '#ef4444' : 'var(--bm-accent)' }} />
            <span>{timeLeft.toFixed(1)}s left</span>
          </span>
          <span className="opacity-70">{round.dynamicMotion ? 'Dynamic Target Active' : 'Steady Mode'}</span>
        </div>
        <div className="bm-well h-2 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-100"
            style={{
              width: `${timePct}%`,
              backgroundColor: timeLeft <= 2 ? '#ef4444' : 'var(--bm-accent)',
            }}
          />
        </div>
      </div>

      {round.kind === 'stroop' ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider font-semibold opacity-75">
              {round.askFor === 'ink' ? 'Tap the INK COLOR shown below' : 'Tap the WORD MEANING shown below'}
            </p>
            <div className="py-8 px-4 rounded-2xl bm-well flex flex-col items-center justify-center gap-2 overflow-hidden">
              <span
                className={`font-display text-4xl sm:text-5xl font-extrabold tracking-wider ${
                  round.dynamicMotion ? 'bm-color-motion' : ''
                }`}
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
              Shade Perception Check · {round.baseLabel}
            </p>
            <h2 className="font-display text-xl font-bold">Spot the Odd Color Tile</h2>
          </div>

          <div
            className={`grid gap-2 sm:gap-2.5 max-w-xs mx-auto p-3 rounded-2xl bm-well ${
              round.dynamicMotion ? 'bm-color-motion' : ''
            }`}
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
          {feedback === 'right'
            ? 'Sharp Eye! +130 pts'
            : timeLeft <= 0
              ? 'Time up! Move faster on the next round.'
              : 'Missed! Watch closely next round.'}
        </p>
      )}
    </div>
  );
}

// 3D BrightRun Dash rendered by ./BrightRunDash3D.tsx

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
          className="min-h-[42px] px-3.5 py-1.5 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
          className="min-h-[44px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Clear
        </button>
        <button
          type="button"
          onClick={() => {
            setPool((prev) => [...prev].sort(() => Math.random() - 0.5));
            setPickedIndices([]);
          }}
          className="min-h-[44px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" /> Shuffle
        </button>
        <button
          type="button"
          onClick={revealHint}
          className="min-h-[44px] px-4 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
          won ? levelData.tier.gemReward : 0,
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
        {question.options.map((opt, optIdx) => {
          const isPicked = picked === opt;
          const isRight = opt === question.answer;
          let cls = 'bm-control';
          if (picked !== null) {
            if (isRight) cls = 'bg-emerald-500 text-slate-950 border-emerald-400';
            else if (isPicked) cls = 'bg-red-500 text-white border-red-400';
          }
          return (
            <button
              key={`mopt-${round}-${optIdx}-${opt}`}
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
        won ? levelData.tier.gemReward : 0,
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
            className="min-h-[44px] px-4 py-2 rounded-xl bm-control text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Reveal Hint (10 Coins)</span>
          </button>
        </div>
      )}
    </div>
  );
}
