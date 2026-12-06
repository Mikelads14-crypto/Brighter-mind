import type { GameModeId } from '../types/app';

export interface LevelTierInfo {
  name: string;
  coinReward: number;
  gemReward: number;
  xpReward: number;
}

export function getLevelTier(level: number): LevelTierInfo {
  if (level <= 100) {
    return {
      name: 'Novice',
      coinReward: 40 + Math.floor(level * 0.2),
      gemReward: 3,
      xpReward: 90 + level,
    };
  }
  if (level <= 300) {
    return {
      name: 'Explorer',
      coinReward: 60 + Math.floor((level - 100) * 0.15),
      gemReward: 4,
      xpReward: 160 + Math.floor(level * 0.5),
    };
  }
  if (level <= 600) {
    return {
      name: 'Master',
      coinReward: 85 + Math.floor((level - 300) * 0.1),
      gemReward: 6,
      xpReward: 240 + Math.floor(level * 0.4),
    };
  }
  return {
    name: 'Grandmaster',
    coinReward: 120 + Math.floor((level - 600) * 0.1),
    gemReward: 8,
    xpReward: 350 + Math.floor(level * 0.35),
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(mode: string, level: number): () => number {
  let a = hashSeed(`${mode}:${level}:brightmind`);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ============================================================================
// 1. WORD SWIPE 1000-LEVEL GENERATOR (Progressive 5x5 -> 6x6 -> 7x7 -> 8x8 -> 9x9)
// ============================================================================

const SWIPE_WORDS_EASY = [
  'STAR', 'MOON', 'WIND', 'FIRE', 'WAVE', 'TREE', 'GOLD', 'SNOW', 'RAIN', 'LEAF',
  'MIND', 'CODE', 'PLAY', 'QUIZ', 'GRID', 'TILE', 'GEMS', 'COIN', 'PATH', 'TIME',
  'BLUE', 'CYAN', 'PINE', 'SHIP', 'BOAT', 'LAMP', 'BOOK', 'SEED', 'PEAK', 'GLOW',
  'RING', 'KING', 'SONG', 'ECHO', 'DAWN', 'DUSK', 'MIST', 'SALT', 'IRON', 'CLAY',
  'FROST', 'STORM', 'SPARK', 'PEARL', 'CROWN', 'RIVER', 'CLOUD', 'FLAME', 'PRISM', 'ORBIT',
  'COMET', 'CORAL', 'OCEAN', 'STONE', 'LIGHT', 'MAPLE', 'PULSE', 'QUEST', 'LUNAR', 'SOLAR',
];

const SWIPE_WORDS_MEDIUM = [
  'PLANET', 'PUZZLE', 'GALAXY', 'CIPHER', 'ZENITH', 'QUARTZ', 'WINTER', 'BEACON',
  'ORCHID', 'COBALT', 'SUMMIT', 'VECTOR', 'FOSSIL', 'CANOPY', 'NEBULA', 'BRIDGE',
  'SPARKS', 'PRISMS', 'FROSTY', 'AURORA', 'ANCHOR', 'CASTLE', 'FOREST', 'RIVERS',
  'BRIGHT', 'SILVER', 'CORALS', 'STREAM', 'MEADOW', 'MIRAGE', 'COMETS', 'ORBITS',
  'VORTEX', 'MATRIX', 'SONNET', 'RIDDLE', 'BREEZE', 'VALLEY', 'SHADOW', 'FLAMES',
];

const SWIPE_WORDS_HARD = [
  'QUANTUM', 'HORIZON', 'ECLIPSE', 'CRYSTAL', 'COMPASS', 'LANTERN', 'GLACIER', 'PHOENIX',
  'LABYRINTH', 'SPECTRUM', 'MOMENTUM', 'CATALYST', 'RADIANT', 'TRIUMPH', 'HARMONY',
  'EVERGREEN', 'SNOWFALL', 'STARLIGHT', 'THUNDER', 'MONARCH', 'DIAMOND', 'ISOTOPE',
  'NEUTRON', 'GRAVITY', 'SOLSTICE', 'ODYSSEY', 'PARADOX', 'PINNACLE', 'VELOCITY',
  'SAPPHIRE', 'EMERALD', 'ALCHEMY', 'DYNAMOS', 'TEMPEST', 'KINGDOM', 'FORTUNE',
];

export interface GeneratedWordSwipeLevel {
  level: number;
  gridSize: number;
  grid: string[];
  targetWords: string[];
  wordPaths: Record<string, number[]>;
  tier: LevelTierInfo;
}

export function getWordSwipeGridSize(level: number): number {
  const clamped = Math.min(1000, Math.max(1, level));
  if (clamped <= 20) return 5;
  if (clamped <= 60) return 6;
  if (clamped <= 150) return 7;
  if (clamped <= 350) return 8;
  return 9;
}

const STRAIGHT_DIRECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1],   // Horizontal Left -> Right
  [0, -1],  // Horizontal Backwards (Right -> Left)
  [1, 0],   // Vertical Top -> Bottom
  [-1, 0],  // Vertical Backwards (Bottom -> Top)
  [1, 1],   // Diagonal Down-Right
  [-1, -1], // Diagonal Backwards (Up-Left)
  [1, -1],  // Diagonal Down-Left
  [-1, 1],  // Diagonal Backwards (Up-Right)
];

const BACKWARD_DIRECTIONS: ReadonlyArray<[number, number]> = STRAIGHT_DIRECTIONS.filter(
  ([dr, dc]) => dr < 0 || dc < 0,
);

export function generateWordSwipeLevel(level: number): GeneratedWordSwipeLevel {
  const clamped = Math.min(1000, Math.max(1, level));
  const tier = getLevelTier(clamped);
  const gridSize = getWordSwipeGridSize(clamped);

  let targetCount = 5;
  let pool = SWIPE_WORDS_EASY;

  if (gridSize === 6) {
    targetCount = 6;
    pool = [...SWIPE_WORDS_EASY, ...SWIPE_WORDS_MEDIUM];
  } else if (gridSize === 7) {
    targetCount = 7;
    pool = [...SWIPE_WORDS_EASY.slice(20), ...SWIPE_WORDS_MEDIUM, ...SWIPE_WORDS_HARD.slice(0, 14)];
  } else if (gridSize === 8) {
    targetCount = 8;
    pool = [...SWIPE_WORDS_MEDIUM, ...SWIPE_WORDS_HARD.slice(0, 26)];
  } else if (gridSize === 9) {
    targetCount = 9;
    pool = [...SWIPE_WORDS_MEDIUM.slice(10), ...SWIPE_WORDS_HARD];
  }

  let bestGrid: Array<string | null> = Array(gridSize * gridSize).fill(null);
  let bestPlaced: string[] = [];
  let bestPaths: Record<string, number[]> = {};

  for (let attempt = 0; attempt < 4; attempt++) {
    const rng = createRng('word-swipe', clamped * 10 + attempt);
    const totalCells = gridSize * gridSize;
    const grid: Array<string | null> = Array(totalCells).fill(null);
    const placedWords: string[] = [];
    const wordPaths: Record<string, number[]> = {};
    const candidates = shuffleWithRng(pool, rng).filter((w) => w.length <= gridSize);

    const tryPlaceStraightWord = (word: string, preferBackwards: boolean): boolean => {
      const startCells = shuffleWithRng(
        Array.from({ length: totalCells }, (_, i) => i),
        rng,
      );
      const dirs = preferBackwards
        ? [
            ...shuffleWithRng([...BACKWARD_DIRECTIONS], rng),
            ...shuffleWithRng(
              STRAIGHT_DIRECTIONS.filter(([dr, dc]) => dr >= 0 && dc >= 0),
              rng,
            ),
          ]
        : shuffleWithRng([...STRAIGHT_DIRECTIONS], rng);

      for (const startIdx of startCells) {
        const startR = Math.floor(startIdx / gridSize);
        const startC = startIdx % gridSize;

        for (const [dr, dc] of dirs) {
          const endR = startR + dr * (word.length - 1);
          const endC = startC + dc * (word.length - 1);
          if (endR < 0 || endR >= gridSize || endC < 0 || endC >= gridSize) continue;

          let valid = true;
          const cells: number[] = [];
          for (let k = 0; k < word.length; k++) {
            const r = startR + dr * k;
            const c = startC + dc * k;
            const idx = r * gridSize + c;
            const existing = grid[idx];
            if (existing !== null && existing !== word[k]) {
              valid = false;
              break;
            }
            cells.push(idx);
          }

          if (valid) {
            cells.forEach((cellIdx, k) => {
              grid[cellIdx] = word[k];
            });
            wordPaths[word] = cells;
            return true;
          }
        }
      }
      return false;
    };

    for (const word of candidates) {
      if (placedWords.length >= targetCount) break;
      const preferBackwards = placedWords.length % 2 === 1;
      if (tryPlaceStraightWord(word, preferBackwards)) {
        placedWords.push(word);
      }
    }

    if (placedWords.length < targetCount) {
      const extras = shuffleWithRng(
        [...SWIPE_WORDS_EASY, ...SWIPE_WORDS_MEDIUM, ...SWIPE_WORDS_HARD],
        rng,
      ).filter((w) => !placedWords.includes(w) && w.length <= gridSize);
      for (const word of extras) {
        if (placedWords.length >= targetCount) break;
        if (tryPlaceStraightWord(word, placedWords.length % 2 === 1)) {
          placedWords.push(word);
        }
      }
    }

    if (placedWords.length > bestPlaced.length) {
      bestPlaced = placedWords;
      bestGrid = grid;
      bestPaths = wordPaths;
    }
    if (bestPlaced.length >= targetCount) break;
  }

  const fillRng = createRng('word-swipe-fill', clamped);
  const decoyAlphabet = 'AEIOURSTLNCDMPBGHKWY';
  const filledGrid = bestGrid.map((ch) => {
    if (ch !== null) return ch;
    return decoyAlphabet[Math.floor(fillRng() * decoyAlphabet.length)];
  });

  return {
    level: clamped,
    gridSize,
    grid: filledGrid,
    targetWords: bestPlaced,
    wordPaths: bestPaths,
    tier,
  };
}

// ============================================================================
// 2. SLIDING PUZZLE 1000-LEVEL GENERATOR (3x3 -> 4x4 -> 5x5)
// ============================================================================

export interface GeneratedPuzzleLevel {
  level: number;
  size: number;
  board: number[];
  parMoves: number;
  tier: LevelTierInfo;
}

export function generateSlidingPuzzleLevel(level: number): GeneratedPuzzleLevel {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('puzzles', clamped);
  const tier = getLevelTier(clamped);

  const size = clamped <= 40 ? 3 : clamped <= 350 ? 4 : 5;
  const total = size * size;
  const board = Array.from({ length: total }, (_, i) => (i === total - 1 ? 0 : i + 1));

  const scrambleSteps =
    size === 3
      ? 14 + clamped
      : size === 4
        ? 30 + Math.floor((clamped - 40) * 0.3)
        : 75 + Math.floor((clamped - 350) * 0.15);

  let emptyIdx = total - 1;
  let prevIdx = -1;

  for (let s = 0; s < scrambleSteps; s++) {
    const r = Math.floor(emptyIdx / size);
    const c = emptyIdx % size;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(emptyIdx - size);
    if (r < size - 1) neighbors.push(emptyIdx + size);
    if (c > 0) neighbors.push(emptyIdx - 1);
    if (c < size - 1) neighbors.push(emptyIdx + 1);
    const filtered = neighbors.filter((n) => n !== prevIdx);
    const pick = filtered[Math.floor(rng() * filtered.length)] ?? neighbors[0];
    [board[emptyIdx], board[pick]] = [board[pick], board[emptyIdx]];
    prevIdx = emptyIdx;
    emptyIdx = pick;
  }

  // Ensure scrambled board is never already in solved state
  const isAlreadySolved = board.every((v, idx) => (idx === total - 1 ? v === 0 : v === idx + 1));
  if (isAlreadySolved) {
    const swapA = emptyIdx >= size ? emptyIdx - size : emptyIdx + size;
    [board[emptyIdx], board[swapA]] = [board[swapA], board[emptyIdx]];
  }

  return {
    level: clamped,
    size,
    board,
    parMoves: scrambleSteps * 2,
    tier,
  };
}

// ============================================================================
// 3. UNSCRAMBLE 1000-LEVEL GENERATOR
// ============================================================================

export interface UnscrambleWordEntry {
  word: string;
  hint: string;
  category: string;
  decoys: string[];
}

const UNSCRAMBLE_POOL: Array<{ word: string; hint: string; category: string }> = [
  { word: 'STAR', hint: 'Luminous ball of plasma in space', category: 'Astronomy' },
  { word: 'COIN', hint: 'Circular piece of minted currency', category: 'Economy' },
  { word: 'PRISM', hint: 'Splits white light into a spectrum', category: 'Physics' },
  { word: 'FROST', hint: 'Thin ice crystals formed on cold surfaces', category: 'Weather' },
  { word: 'ORBIT', hint: 'Curved path around a planet or star', category: 'Space' },
  { word: 'COMET', hint: 'Icy solar system body with a glowing tail', category: 'Astronomy' },
  { word: 'SPARK', hint: 'Tiny glowing particle from fire or electricity', category: 'Physics' },
  { word: 'ATLAS', hint: 'Bound collection of geographical maps', category: 'Geography' },
  { word: 'GALAXY', hint: 'System of billions of stars and dust', category: 'Astronomy' },
  { word: 'CIPHER', hint: 'Algorithm for encrypting secret text', category: 'Logic' },
  { word: 'ZENITH', hint: 'Highest point in the celestial sphere', category: 'Vocabulary' },
  { word: 'QUARTZ', hint: 'Crystalline mineral used in precision clocks', category: 'Geology' },
  { word: 'NEBULA', hint: 'Vast interstellar cloud of glowing gas', category: 'Space' },
  { word: 'BEACON', hint: 'Guiding tower or signal light', category: 'Navigation' },
  { word: 'VECTOR', hint: 'Quantity with magnitude and direction', category: 'Math' },
  { word: 'ORCHID', hint: 'Intricate flowering botanical family', category: 'Botany' },
  { word: 'COBALT', hint: 'Deep blue metallic chemical element', category: 'Chemistry' },
  { word: 'SUMMIT', hint: 'Highest peak of a mountain range', category: 'Geography' },
  { word: 'FOSSIL', hint: 'Mineralized trace of ancient life', category: 'Paleontology' },
  { word: 'CANOPY', hint: 'High leafy roof of a rainforest', category: 'Ecology' },
  { word: 'SONNET', hint: 'Fourteen-line structured poem', category: 'Literature' },
  { word: 'MATRIX', hint: 'Rectangular grid of numbers or symbols', category: 'Math' },
  { word: 'QUANTUM', hint: 'Discrete packet of energy in physics', category: 'Physics' },
  { word: 'ECLIPSE', hint: 'One celestial body casting a shadow on another', category: 'Astronomy' },
  { word: 'HORIZON', hint: 'Apparent line where sky meets land or sea', category: 'Geography' },
  { word: 'GLACIER', hint: 'Slow-moving river of dense ancient ice', category: 'Earth' },
  { word: 'COMPASS', hint: 'Magnetic instrument pointing toward north', category: 'Navigation' },
  { word: 'CRYSTAL', hint: 'Solid with atoms arranged in a repeating lattice', category: 'Chemistry' },
  { word: 'SPECTRUM', hint: 'Continuous band of colors or wavelengths', category: 'Optics' },
  { word: 'MOMENTUM', hint: 'Product of an object’s mass and velocity', category: 'Physics' },
  { word: 'CATALYST', hint: 'Substance speeding up a chemical reaction', category: 'Chemistry' },
  { word: 'SOLSTICE', hint: 'Day of the year with longest or shortest daylight', category: 'Astronomy' },
  { word: 'LABYRINTH', hint: 'Intricate winding maze of passages', category: 'Mythology' },
  { word: 'STARLIGHT', hint: 'Illumination arriving from distant suns', category: 'Space' },
  { word: 'EVERGREEN', hint: 'Tree keeping green needles all winter', category: 'Botany' },
  { word: 'EQUINOX', hint: 'Day when daylight and night are nearly equal', category: 'Astronomy' },
  { word: 'PARADOX', hint: 'Statement that seems contradictory yet holds truth', category: 'Logic' },
  { word: 'ALGORITHM', hint: 'Step-by-step procedure for solving a problem', category: 'Computing' },
  { word: 'TECTONIC', hint: 'Relating to large-scale motion of Earth’s crust', category: 'Geology' },
  { word: 'MOLECULE', hint: 'Two or more atoms chemically bonded together', category: 'Chemistry' },
];

export function generateUnscrambleLevel(level: number): {
  level: number;
  words: UnscrambleWordEntry[];
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('unscramble', clamped);
  const tier = getLevelTier(clamped);

  const minLen = clamped <= 80 ? 4 : clamped <= 300 ? 6 : 7;
  const maxLen = clamped <= 80 ? 6 : clamped <= 300 ? 8 : 10;
  const filtered = UNSCRAMBLE_POOL.filter(
    (w) => w.word.length >= minLen && w.word.length <= maxLen,
  );
  const pool = filtered.length >= 6 ? filtered : UNSCRAMBLE_POOL;
  const count = clamped <= 100 ? 4 : clamped <= 400 ? 5 : 6;
  const decoyCount = clamped < 200 ? 0 : clamped < 600 ? 1 : 2;
  const decoyChars = 'RSTLNEAOI';

  const picked = shuffleWithRng(pool, rng).slice(0, count);
  const words = picked.map((item) => {
    const decoys: string[] = [];
    for (let i = 0; i < decoyCount; i++) {
      decoys.push(decoyChars[Math.floor(rng() * decoyChars.length)]);
    }
    return { ...item, decoys };
  });

  return { level: clamped, words, tier };
}

// ============================================================================
// 4. MATH SPRINT 1000-LEVEL GENERATOR
// ============================================================================

export interface MathQuestionItem {
  prompt: string;
  answer: number;
  options: number[];
}

export function generateMathLevel(level: number): {
  level: number;
  questions: MathQuestionItem[];
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('math', clamped);
  const tier = getLevelTier(clamped);
  const count = clamped <= 100 ? 6 : clamped <= 400 ? 8 : 10;

  const questions: MathQuestionItem[] = [];
  for (let i = 0; i < count; i++) {
    let prompt = '';
    let answer = 0;

    if (clamped <= 60) {
      const mode = Math.floor(rng() * 3);
      if (mode === 0) {
        const a = 10 + Math.floor(rng() * (25 + clamped));
        const b = 10 + Math.floor(rng() * (20 + clamped));
        prompt = `${a} + ${b} = ?`;
        answer = a + b;
      } else if (mode === 1) {
        const b = 8 + Math.floor(rng() * 30);
        const a = b + 12 + Math.floor(rng() * 45);
        prompt = `${a} − ${b} = ?`;
        answer = a - b;
      } else {
        const a = 3 + Math.floor(rng() * 9);
        const b = 3 + Math.floor(rng() * 9);
        prompt = `${a} × ${b} = ?`;
        answer = a * b;
      }
    } else if (clamped <= 300) {
      const mode = Math.floor(rng() * 4);
      if (mode === 0) {
        const a = 45 + Math.floor(rng() * 180);
        const b = 25 + Math.floor(rng() * 140);
        prompt = `${a} + ${b} = ?`;
        answer = a + b;
      } else if (mode === 1) {
        const a = 6 + Math.floor(rng() * 14);
        const b = 4 + Math.floor(rng() * 12);
        prompt = `${a} × ${b} = ?`;
        answer = a * b;
      } else if (mode === 2) {
        const b = 4 + Math.floor(rng() * 11);
        const q = 6 + Math.floor(rng() * 18);
        prompt = `${b * q} ÷ ${b} = ?`;
        answer = q;
      } else {
        const a = 3 + Math.floor(rng() * 9);
        const b = 3 + Math.floor(rng() * 9);
        const c = 5 + Math.floor(rng() * 20);
        prompt = `${a} × ${b} + ${c} = ?`;
        answer = a * b + c;
      }
    } else if (clamped <= 650) {
      const mode = Math.floor(rng() * 3);
      if (mode === 0) {
        const base = 6 + Math.floor(rng() * 14);
        const add = 5 + Math.floor(rng() * 35);
        prompt = `${base}² + ${add} = ?`;
        answer = base * base + add;
      } else if (mode === 1) {
        const pct = [10, 15, 20, 25, 30, 50][Math.floor(rng() * 6)];
        const whole = (2 + Math.floor(rng() * 18)) * 20;
        prompt = `${pct}% of ${whole} = ?`;
        answer = Math.round((pct / 100) * whole);
      } else {
        const a = 12 + Math.floor(rng() * 16);
        const b = 6 + Math.floor(rng() * 12);
        const c = 4 + Math.floor(rng() * 25);
        prompt = `${a} × ${b} − ${c} = ?`;
        answer = a * b - c;
      }
    } else {
      // Algebra & multi-step equations for levels 651-1000
      const mode = Math.floor(rng() * 2);
      if (mode === 0) {
        const coeff = 3 + Math.floor(rng() * 8);
        const x = 4 + Math.floor(rng() * 16);
        const c = 5 + Math.floor(rng() * 25);
        prompt = `Solve x: ${coeff}x + ${c} = ${coeff * x + c}`;
        answer = x;
      } else {
        const a = 14 + Math.floor(rng() * 18);
        const b = 11 + Math.floor(rng() * 14);
        const c = 10 + Math.floor(rng() * 30);
        prompt = `(${a} × ${b}) + ${c} = ?`;
        answer = a * b + c;
      }
    }

    const opts = new Set<number>([answer]);
    while (opts.size < 4) {
      const spread = Math.max(4, Math.floor(Math.abs(answer) * 0.15) + 3);
      const offset = (1 + Math.floor(rng() * spread)) * (rng() > 0.5 ? 1 : -1);
      const candidate = answer + offset;
      if (candidate > 0 || answer <= 0) opts.add(candidate);
    }

    questions.push({
      prompt,
      answer,
      options: shuffleWithRng(Array.from(opts), rng),
    });
  }

  return { level: clamped, questions, tier };
}

// ============================================================================
// 5. RIDDLES, SCIENCE, VOCABULARY, QUIZZES 1000-LEVEL GENERATOR
// ============================================================================

export interface GeneratedChoiceQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  hint: string;
  explanation: string;
}

const EXTRA_RIDDLES: Omit<GeneratedChoiceQuestion, 'id'>[] = [
  {
    prompt: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?',
    options: ['A painting', 'A map', 'A mirage', 'A compass'],
    answerIndex: 1,
    hint: 'Travelers use me to navigate roads and oceans.',
    explanation: 'A map represents places symbolically without real buildings or water.',
  },
  {
    prompt: 'I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?',
    options: ['An echo', 'A shadow', 'A flute', 'A whisper'],
    answerIndex: 0,
    hint: 'Shout inside a canyon and listen.',
    explanation: 'An echo is reflected sound traveling through air.',
  },
  {
    prompt: 'The more of me you take, the more you leave behind. What am I?',
    options: ['Photos', 'Footsteps', 'Minutes', 'Coins'],
    answerIndex: 1,
    hint: 'Look behind you after walking in fresh snow.',
    explanation: 'Every step forward leaves a footprint behind.',
  },
  {
    prompt: 'What has keys that open no locks, space without a room, and lets you enter without stepping inside?',
    options: ['A piano', 'A keyboard', 'A journal', 'A safe'],
    answerIndex: 1,
    hint: 'You type words with me.',
    explanation: 'A keyboard has letter keys, a spacebar, and an Enter key.',
  },
  {
    prompt: 'What belongs to you, yet everyone else uses it far more than you do?',
    options: ['Your voice', 'Your name', 'Your shadow', 'Your calendar'],
    answerIndex: 1,
    hint: 'People say it whenever they call out to you.',
    explanation: 'Others address you by your name more often than you say it yourself.',
  },
  {
    prompt: 'I am tall when I am young, and I am short when I am old. What am I?',
    options: ['A glacier', 'A candle', 'A pine tree', 'A bridge'],
    answerIndex: 1,
    hint: 'Light my wick and watch my wax.',
    explanation: 'A candle burns shorter over time.',
  },
  {
    prompt: 'I have hands, yet I can never clap or hold anything. What am I?',
    options: ['A statue', 'A clock', 'A windmill', 'A glove'],
    answerIndex: 1,
    hint: 'Check me to know the hour.',
    explanation: 'A clock has hour, minute, and second hands.',
  },
  {
    prompt: 'What gets wetter the more it dries?',
    options: ['A sponge', 'A towel', 'A river', 'A cloud'],
    answerIndex: 1,
    hint: 'Found hanging in every bathroom.',
    explanation: 'A towel absorbs moisture while drying things off.',
  },
  {
    prompt: 'What has a neck without a head, two arms without hands, and a body without legs?',
    options: ['A guitar', 'A shirt', 'A river', 'A teapot'],
    answerIndex: 1,
    hint: 'You wear it over your shoulders.',
    explanation: 'A shirt has a neck opening, sleeves (arms), and torso.',
  },
  {
    prompt: 'Forward I am heavy, but backward I am not. What word am I?',
    options: ['STONE', 'TON', 'IRON', 'GOLD'],
    answerIndex: 1,
    hint: 'Read the three-letter weight unit backward.',
    explanation: 'TON spelled backward is NOT.',
  },
  {
    prompt: 'What travels around the entire world while staying in one corner?',
    options: ['A satellite', 'A postage stamp', 'A compass needle', 'A lighthouse'],
    answerIndex: 1,
    hint: 'Stuck to the top-right corner of an envelope.',
    explanation: 'A postage stamp stays in the corner of a letter traveling worldwide.',
  },
  {
    prompt: 'I have four legs in the morning, two at noon, and three in the evening. What am I?',
    options: ['A sphinx', 'A human', 'A shadow', 'A wolf'],
    answerIndex: 1,
    hint: 'Think of stages of life: baby, adult, elder with a cane.',
    explanation: 'The classic Riddle of the Sphinx describes a human life.',
  },
];

const EXTRA_SCIENCE: Omit<GeneratedChoiceQuestion, 'id'>[] = [
  {
    prompt: 'Which gas makes up roughly 78% of Earth’s dry atmosphere?',
    options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'],
    answerIndex: 1,
    hint: 'Atomic number 7.',
    explanation: 'Dry air is ~78% nitrogen and ~21% oxygen.',
  },
  {
    prompt: 'Which organelle produces most of a eukaryotic cell’s ATP energy?',
    options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Lysosome'],
    answerIndex: 2,
    hint: 'Powerhouse of the cell.',
    explanation: 'Mitochondria synthesize ATP through cellular respiration.',
  },
  {
    prompt: 'What optical effect makes a clear daytime sky look blue?',
    options: ['Doppler shift', 'Rayleigh scattering', 'Total internal reflection', 'Diffraction'],
    answerIndex: 1,
    hint: 'Shorter wavelengths scatter more strongly off air molecules.',
    explanation: 'Rayleigh scattering scatters blue wavelengths across the sky.',
  },
  {
    prompt: 'What is the chemical symbol for Tungsten?',
    options: ['Tu', 'Tg', 'W', 'Tn'],
    answerIndex: 2,
    hint: 'Derived from Wolfram.',
    explanation: 'Tungsten uses the symbol W (atomic number 74).',
  },
  {
    prompt: 'Roughly how long does sunlight take to reach Earth?',
    options: ['8 seconds', '8 minutes', '2 hours', '1 day'],
    answerIndex: 1,
    hint: 'About 500 seconds across 150 million km.',
    explanation: 'Sunlight takes ~8 minutes and 20 seconds to reach Earth.',
  },
  {
    prompt: 'Which pure metal is liquid at standard room temperature (20 °C)?',
    options: ['Gallium', 'Mercury', 'Lithium', 'Lead'],
    answerIndex: 1,
    hint: 'Used in classic barometers and thermometers.',
    explanation: 'Mercury melts at -38.8 °C.',
  },
  {
    prompt: 'What particle carries a negative electric charge in an atom?',
    options: ['Proton', 'Neutron', 'Electron', 'Photon'],
    answerIndex: 2,
    hint: 'Orbits outside the atomic nucleus.',
    explanation: 'Electrons carry a -1 elementary charge.',
  },
  {
    prompt: 'What is the SI unit of electrical resistance?',
    options: ['Volt', 'Watt', 'Ohm', 'Ampere'],
    answerIndex: 2,
    hint: 'Represented by the Greek letter Omega (Ω).',
    explanation: 'Electrical resistance is measured in Ohms (Ω).',
  },
];

const EXTRA_VOCAB: Omit<GeneratedChoiceQuestion, 'id'>[] = [
  {
    prompt: 'Which word is closest in meaning to "ephemeral"?',
    options: ['Eternal', 'Short-lived', 'Fragile', 'Luminous'],
    answerIndex: 1,
    hint: 'Lasting for only a brief moment.',
    explanation: 'Ephemeral means short-lived or transitory.',
  },
  {
    prompt: 'What does "ubiquitous" mean?',
    options: ['Present everywhere', 'Deeply hidden', 'Unusually loud', 'Strictly forbidden'],
    answerIndex: 0,
    hint: 'Found in every place at once.',
    explanation: 'Ubiquitous means seeming to appear everywhere.',
  },
  {
    prompt: 'Choose the best antonym for "lucid":',
    options: ['Clear', 'Obscure', 'Bright', 'Concise'],
    answerIndex: 1,
    hint: 'Lucid means crystal-clear.',
    explanation: 'Obscure means hard to understand or unclear.',
  },
  {
    prompt: 'What does a "pragmatic" person focus on?',
    options: ['Practical results', 'Dramatic flair', 'Pure fantasy', 'Indecision'],
    answerIndex: 0,
    hint: 'Grounded in real-world usefulness.',
    explanation: 'Pragmatic means dealing with problems sensibly and practically.',
  },
  {
    prompt: 'Which word means "to make something less severe or painful"?',
    options: ['Amplify', 'Mitigate', 'Provoke', 'Prolong'],
    answerIndex: 1,
    hint: 'Reduce the impact of a storm or risk.',
    explanation: 'Mitigate means to lessen severity or harm.',
  },
  {
    prompt: 'What does "candid" mean?',
    options: ['Secretive', 'Truthful and straightforward', 'Overly ornate', 'Hesitant'],
    answerIndex: 1,
    hint: 'Speaking honestly without spin.',
    explanation: 'Candid means open, frank, and sincere.',
  },
  {
    prompt: 'Which word is a synonym for "tenacious"?',
    options: ['Persistent', 'Indifferent', 'Fragile', 'Brief'],
    answerIndex: 0,
    hint: 'Holding fast and refusing to give up.',
    explanation: 'Tenacious means determined and persistent.',
  },
  {
    prompt: 'What does "ambiguous" describe?',
    options: ['Crystal clear', 'Open to more than one meaning', 'Completely silent', 'Strictly numerical'],
    answerIndex: 1,
    hint: 'Unclear because two interpretations fit.',
    explanation: 'Ambiguous means having multiple possible interpretations.',
  },
];

const EXTRA_QUIZZES: Omit<GeneratedChoiceQuestion, 'id'>[] = [
  {
    prompt: 'Which ocean is the deepest on Earth, containing the Mariana Trench?',
    options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Southern Ocean'],
    answerIndex: 2,
    hint: 'Largest ocean by area.',
    explanation: 'The Challenger Deep lies in the western Pacific Ocean.',
  },
  {
    prompt: 'Which continent spans all four hemispheres (North, South, East, West)?',
    options: ['Asia', 'South America', 'Africa', 'Australia'],
    answerIndex: 2,
    hint: 'Crossed by both the Equator and Prime Meridian.',
    explanation: 'Africa lies in all four hemispheres.',
  },
  {
    prompt: 'In geometry, what is the sum of interior angles in any hexagon?',
    options: ['540°', '600°', '720°', '900°'],
    answerIndex: 2,
    hint: '(n − 2) × 180° for n = 6.',
    explanation: '(6 − 2) × 180° = 720°.',
  },
  {
    prompt: 'Which instrument measures atmospheric air pressure?',
    options: ['Anemometer', 'Barometer', 'Hygrometer', 'Spectrometer'],
    answerIndex: 1,
    hint: 'Used in weather forecasting.',
    explanation: 'A barometer measures air pressure.',
  },
  {
    prompt: 'Who painted "The Starry Night" in 1889?',
    options: ['Claude Monet', 'Vincent van Gogh', 'Pablo Picasso', 'Paul Cézanne'],
    answerIndex: 1,
    hint: 'Famous Dutch Post-Impressionist.',
    explanation: 'Vincent van Gogh painted The Starry Night at Saint-Rémy.',
  },
  {
    prompt: 'How many prime numbers exist between 10 and 20?',
    options: ['3', '4', '5', '6'],
    answerIndex: 1,
    hint: 'Check 11, 13, 17, 19.',
    explanation: 'There are 4 primes: 11, 13, 17, and 19.',
  },
];

const ELEMENTS_DATA = [
  { sym: 'H', name: 'Hydrogen', num: 1 },
  { sym: 'He', name: 'Helium', num: 2 },
  { sym: 'C', name: 'Carbon', num: 6 },
  { sym: 'N', name: 'Nitrogen', num: 7 },
  { sym: 'O', name: 'Oxygen', num: 8 },
  { sym: 'Ne', name: 'Neon', num: 10 },
  { sym: 'Na', name: 'Sodium', num: 11 },
  { sym: 'Fe', name: 'Iron', num: 26 },
  { sym: 'Cu', name: 'Copper', num: 29 },
  { sym: 'Ag', name: 'Silver', num: 47 },
  { sym: 'Au', name: 'Gold', num: 79 },
];

export function generateChoiceLevel(
  mode: 'riddles' | 'science' | 'vocabulary' | 'quizzes',
  level: number,
): {
  level: number;
  questions: GeneratedChoiceQuestion[];
  passTarget: number;
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng(mode, clamped);
  const tier = getLevelTier(clamped);
  const count = clamped <= 100 ? 5 : clamped <= 400 ? 6 : 7;

  const questions: GeneratedChoiceQuestion[] = [];

  if (mode === 'science') {
    const bank = shuffleWithRng(EXTRA_SCIENCE, rng).slice(0, count - 2);
    bank.forEach((item, idx) => questions.push({ ...item, id: `sci-${clamped}-${idx}` }));

    // Procedural Physics speed question
    const speed = 15 + Math.floor(rng() * 45);
    const hrs = 2 + Math.floor(rng() * 6);
    const dist = speed * hrs;
    const distSet = new Set<number>([dist]);
    let dDelta = 10;
    while (distSet.size < 4) {
      const cand = dist + (distSet.size % 2 === 1 ? speed : -Math.min(dist - 5, dDelta));
      if (cand > 0 && !distSet.has(cand)) {
        distSet.add(cand);
      } else {
        distSet.add(dist + dDelta);
      }
      dDelta += 12;
    }
    const distOpts = shuffleWithRng(Array.from(distSet).map((d) => `${d} km`), rng);
    questions.push({
      id: `sci-proc-dist-${clamped}`,
      prompt: `A spacecraft probe drifts at ${speed} km/h for ${hrs} hours. How far does it travel?`,
      options: distOpts,
      answerIndex: distOpts.indexOf(`${dist} km`),
      hint: 'Distance = Speed × Time.',
      explanation: `${speed} × ${hrs} = ${dist} km.`,
    });

    // Procedural Chemistry element question
    const elem = ELEMENTS_DATA[Math.floor(rng() * ELEMENTS_DATA.length)];
    const otherElems = shuffleWithRng(
      ELEMENTS_DATA.filter((e) => e.name !== elem.name),
      rng,
    ).slice(0, 3);
    const elemOpts = shuffleWithRng([elem.name, ...otherElems.map((e) => e.name)], rng);
    questions.push({
      id: `sci-proc-elem-${clamped}`,
      prompt: `Which element has chemical symbol "${elem.sym}" and atomic number ${elem.num}?`,
      options: elemOpts,
      answerIndex: elemOpts.indexOf(elem.name),
      hint: `Symbol starts with ${elem.sym[0]}.`,
      explanation: `${elem.name} has symbol ${elem.sym} and atomic number ${elem.num}.`,
    });
  } else if (mode === 'quizzes') {
    const bank = shuffleWithRng(EXTRA_QUIZZES, rng).slice(0, count - 2);
    bank.forEach((item, idx) => questions.push({ ...item, id: `quiz-${clamped}-${idx}` }));

    // Procedural Number Sequence Puzzle
    const start = 3 + Math.floor(rng() * 9);
    const step = 3 + Math.floor(rng() * 7) + Math.floor(clamped / 150);
    const seq = [start, start + step, start + step * 2, start + step * 3, start + step * 4];
    const ans = start + step * 5;
    const seqSet = new Set<number>([ans, ans + 2, ans - step, ans + step]);
    let sExtra = 4;
    while (seqSet.size < 4) {
      seqSet.add(ans + sExtra);
      sExtra += 3;
    }
    const seqOpts = shuffleWithRng(Array.from(seqSet).map((n) => `${n}`), rng);
    questions.push({
      id: `quiz-seq-${clamped}`,
      prompt: `What number comes next in the sequence: ${seq.join(', ')}, __?`,
      options: seqOpts,
      answerIndex: seqOpts.indexOf(`${ans}`),
      hint: `Check the constant difference (+${step}).`,
      explanation: `Each term increases by ${step}, so ${seq[4]} + ${step} = ${ans}.`,
    });

    // Procedural Polygon Angle Sum
    const sides = 5 + Math.floor(rng() * 5); // 5 to 9
    const polyNames: Record<number, string> = {
      5: 'pentagon',
      6: 'hexagon',
      7: 'heptagon',
      8: 'octagon',
      9: 'nonagon',
    };
    const angleSum = (sides - 2) * 180;
    const angleSet = new Set<number>([angleSum, angleSum - 180, angleSum + 180, angleSum + 360]);
    const angleOpts = shuffleWithRng(Array.from(angleSet).map((deg) => `${deg}°`), rng);
    questions.push({
      id: `quiz-poly-${clamped}`,
      prompt: `What is the sum of interior angles of a ${polyNames[sides]} (${sides} sides)?`,
      options: angleOpts,
      answerIndex: angleOpts.indexOf(`${angleSum}°`),
      hint: 'Use (n − 2) × 180°.',
      explanation: `(${sides} − 2) × 180° = ${angleSum}°.`,
    });
  } else if (mode === 'riddles') {
    const bank = shuffleWithRng(EXTRA_RIDDLES, rng).slice(0, count);
    bank.forEach((item, idx) => questions.push({ ...item, id: `rid-${clamped}-${idx}` }));
  } else {
    const bank = shuffleWithRng(EXTRA_VOCAB, rng).slice(0, count);
    bank.forEach((item, idx) => questions.push({ ...item, id: `voc-${clamped}-${idx}` }));
  }

  const passTarget = Math.ceil(questions.length * (clamped > 300 ? 0.7 : 0.6));
  return { level: clamped, questions: shuffleWithRng(questions, rng), passTarget, tier };
}

// ============================================================================
// 6. COLOR CHECK 1000-LEVEL GENERATOR (Stroop Word/Ink + Odd-Shade Grid)
// ============================================================================

export interface ColorSwatchDef {
  id: string;
  label: string;
  hex: string;
}

export const COLOR_PALETTE: ColorSwatchDef[] = [
  { id: 'crimson', label: 'Red', hex: '#ef4444' },
  { id: 'cobalt', label: 'Blue', hex: '#2563eb' },
  { id: 'emerald', label: 'Green', hex: '#16a34a' },
  { id: 'amber', label: 'Gold', hex: '#eab308' },
  { id: 'violet', label: 'Purple', hex: '#9333ea' },
  { id: 'tangerine', label: 'Orange', hex: '#f97316' },
];

export interface ColorStroopRound {
  kind: 'stroop';
  askFor: 'ink' | 'word';
  wordColor: ColorSwatchDef;
  inkColor: ColorSwatchDef;
  options: ColorSwatchDef[];
  answerId: string;
}

export interface ColorShadeRound {
  kind: 'shade';
  gridSize: number;
  baseColor: string;
  oddColor: string;
  oddIndex: number;
  baseLabel: string;
}

export type ColorCheckRound = ColorStroopRound | ColorShadeRound;

export function generateColorCheckLevel(level: number): {
  level: number;
  rounds: ColorCheckRound[];
  passTarget: number;
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('color-check', clamped);
  const tier = getLevelTier(clamped);
  const count = clamped <= 100 ? 5 : clamped <= 400 ? 6 : 7;

  const rounds: ColorCheckRound[] = [];
  for (let i = 0; i < count; i++) {
    const isShade = i % 2 === 1;
    if (!isShade) {
      const shuffled = shuffleWithRng(COLOR_PALETTE, rng);
      const wordColor = shuffled[0];
      const inkColor = shuffled[1];
      const askFor: 'ink' | 'word' = rng() > 0.45 ? 'ink' : 'word';
      const answerColor = askFor === 'ink' ? inkColor : wordColor;
      const optionPool = shuffleWithRng(
        [
          wordColor,
          inkColor,
          ...shuffled.slice(2).filter((c) => c.id !== wordColor.id && c.id !== inkColor.id),
        ].slice(0, 4),
        rng,
      );
      rounds.push({
        kind: 'stroop',
        askFor,
        wordColor,
        inkColor,
        options: optionPool,
        answerId: answerColor.id,
      });
    } else {
      const gridSize = clamped <= 180 ? 3 : 4;
      const hue = Math.floor(rng() * 360);
      const sat = 65 + Math.floor(rng() * 20);
      const baseLight = 44 + Math.floor(rng() * 14);
      // Higher levels narrow the shade difference while keeping clear perceptual distinction (>= 9%)
      const delta = Math.max(9, 24 - Math.floor(clamped / 65));
      const oddLight = baseLight + (rng() > 0.5 ? delta : -delta);
      const oddIndex = Math.floor(rng() * (gridSize * gridSize));
      rounds.push({
        kind: 'shade',
        gridSize,
        baseColor: `hsl(${hue}, ${sat}%, ${baseLight}%)`,
        oddColor: `hsl(${hue}, ${sat}%, ${oddLight}%)`,
        oddIndex,
        baseLabel: `Hue ${hue}°`,
      });
    }
  }

  const passTarget = Math.ceil(rounds.length * (clamped > 300 ? 0.72 : 0.6));
  return { level: clamped, rounds, passTarget, tier };
}

// ============================================================================
// 7. BRIGHTRUN 1000-LEVEL RUNNING GAME GENERATOR
// ============================================================================

export interface GeneratedRunnerLevel {
  level: number;
  trackName: string;
  targetDistance: number;
  baseSpeed: number;
  spawnIntervalMs: number;
  allowFlying: boolean;
  allowDouble: boolean;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  tier: LevelTierInfo;
}

const RUNNER_TRACKS = [
  { name: 'Frost Glacier Sprint', skyTop: '#0c4a6e', skyBottom: '#bae6fd', ground: '#e0f2fe' },
  { name: 'Paris Twilight Dash', skyTop: '#312e81', skyBottom: '#f97316', ground: '#3b1d5e' },
  { name: 'Halloween Lantern Run', skyTop: '#1e1028', skyBottom: '#9a3412', ground: '#2a1236' },
  { name: 'Santorini Cliff Trail', skyTop: '#0369a1', skyBottom: '#7dd3fc', ground: '#f1f5f9' },
  { name: 'Andean Cloud Path', skyTop: '#064e3b', skyBottom: '#34d399', ground: '#14532d' },
];

export function generateRunnerLevel(level: number): GeneratedRunnerLevel {
  const clamped = Math.min(1000, Math.max(1, level));
  const tier = getLevelTier(clamped);
  const track = RUNNER_TRACKS[(clamped - 1) % RUNNER_TRACKS.length];

  return {
    level: clamped,
    trackName: track.name,
    targetDistance: 220 + Math.min(480, Math.floor(clamped * 0.48)),
    baseSpeed: 280 + Math.min(220, Math.floor(clamped * 0.22)),
    spawnIntervalMs: Math.max(820, 1450 - Math.floor(clamped * 0.6)),
    allowFlying: clamped >= 5,
    allowDouble: clamped >= 15,
    skyTop: track.skyTop,
    skyBottom: track.skyBottom,
    groundColor: track.ground,
    tier,
  };
}

export function getLevelModeSummary(mode: GameModeId, level: number): string {
  const tier = getLevelTier(level);
  if (mode === 'word-swipe') {
    const gs = getWordSwipeGridSize(level);
    return `${tier.name} · ${gs}×${gs} Grid`;
  }
  if (mode === 'puzzles') {
    const size = level <= 40 ? '3×3' : level <= 350 ? '4×4' : '5×5';
    return `${tier.name} · ${size} Tiles`;
  }
  if (mode === 'color-check') {
    return `${tier.name} · Stroop & Shade`;
  }
  if (mode === 'runner') {
    const dist = 220 + Math.min(480, Math.floor(Math.min(1000, Math.max(1, level)) * 0.48));
    return `${tier.name} · ${dist}m Target`;
  }
  return `${tier.name} Tier`;
}

