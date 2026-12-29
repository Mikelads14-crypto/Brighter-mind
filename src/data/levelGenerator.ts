import type { GameModeId } from '../types/app';
import { COMMON_ENGLISH_WORDS, WORLD_TOPICS_SWIPE_BANKS } from './englishWords';
import {
  pickMathQuestions,
  pickScienceQuestions,
  pickUnscrambleWords,
  pickVocabularyQuestions,
} from './questionBanks';

export interface LevelTierInfo {
  name: string;
  coinReward: number;
  gemReward: number;
  xpReward: number;
}

export function getLevelTier(level: number): LevelTierInfo {
  if (level >= 1200) {
    return {
      name: 'Tetraficult',
      coinReward: 360,
      gemReward: 5,
      xpReward: 780,
    };
  }
  if (level <= 100) {
    return {
      name: 'Novice',
      coinReward: 60 + Math.floor(level * 0.28),
      gemReward: level % 3 === 0 ? 2 : 1,
      xpReward: 95 + level,
    };
  }
  if (level <= 300) {
    return {
      name: 'Explorer',
      coinReward: 90 + Math.floor((level - 100) * 0.22),
      gemReward: level % 2 === 0 ? 2 : 1,
      xpReward: 165 + Math.floor(level * 0.5),
    };
  }
  if (level <= 600) {
    return {
      name: 'Master',
      coinReward: 135 + Math.floor((level - 300) * 0.16),
      gemReward: 2,
      xpReward: 250 + Math.floor(level * 0.4),
    };
  }
  return {
    name: 'Grandmaster',
    coinReward: 190 + Math.floor((level - 600) * 0.14),
    gemReward: 3,
    xpReward: 360 + Math.floor(level * 0.35),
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
// 1. WORD SWIPE 1200-LEVEL GENERATOR (Lv 1-50: 5x5, 51-100: 6x6, ..., 14x14, Lv 1200 Tetraficult: 15x15)
// ============================================================================


export interface GeneratedWordSwipeLevel {
  level: number;
  topicName: string;
  gridSize: number;
  grid: string[];
  targetWords: string[];
  wordPaths: Record<string, number[]>;
  tier: LevelTierInfo;
}

export function getWordSwipeGridSize(level: number): number {
  const clamped = Math.min(1200, Math.max(1, Math.floor(level) || 1));
  if (clamped >= 1200) return 15;
  return Math.min(14, 5 + Math.floor((clamped - 1) / 50));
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
  const clamped = Math.min(1200, Math.max(1, level));
  const tier = getLevelTier(clamped);
  const gridSize = getWordSwipeGridSize(clamped);

  const topicCount = WORLD_TOPICS_SWIPE_BANKS.length;
  const primaryIdx = (clamped - 1) % topicCount;
  const secondaryIdx = (primaryIdx + 7 + Math.floor((clamped - 1) / topicCount)) % topicCount;
  const primaryBank = WORLD_TOPICS_SWIPE_BANKS[primaryIdx];
  const secondaryBank = WORLD_TOPICS_SWIPE_BANKS[secondaryIdx];

  const cycleShift = (Math.floor((clamped - 1) / topicCount) * 5) % primaryBank.words.length;
  const rotatedPrimary = [
    ...primaryBank.words.slice(cycleShift),
    ...primaryBank.words.slice(0, cycleShift),
  ];

  const targetCount = clamped >= 1200 ? 15 : Math.min(12, gridSize);
  const pool = Array.from(new Set([...rotatedPrimary, ...secondaryBank.words]));

  let bestGrid: Array<string | null> = Array(gridSize * gridSize).fill(null);
  let bestPlaced: string[] = [];
  let bestPaths: Record<string, number[]> = {};

  for (let attempt = 0; attempt < 4; attempt++) {
    const rng = createRng('word-swipe', clamped * 10 + attempt);
    const totalCells = gridSize * gridSize;
    const grid: Array<string | null> = Array(totalCells).fill(null);
    const placedWords: string[] = [];
    const wordPaths: Record<string, number[]> = {};

    const primaryFittable = shuffleWithRng(
      rotatedPrimary.filter((w) => w.length <= gridSize),
      rng,
    );
    const secondaryFittable = shuffleWithRng(
      secondaryBank.words.filter((w) => w.length <= gridSize && !primaryFittable.includes(w)),
      rng,
    );
    const candidates = [...primaryFittable, ...secondaryFittable];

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
      const fallbackWords = shuffleWithRng(
        pool.filter((w) => !placedWords.includes(w) && w.length <= gridSize),
        rng,
      );
      for (const word of fallbackWords) {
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
    topicName: primaryBank.topic,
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

export function generateUnscrambleLevel(level: number): {
  level: number;
  words: UnscrambleWordEntry[];
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('unscramble', clamped);
  const tier = getLevelTier(clamped);

  const minLen = clamped <= 80 ? 4 : clamped <= 300 ? 5 : 6;
  const maxLen = clamped <= 80 ? 6 : clamped <= 300 ? 8 : 10;
  const count = clamped <= 100 ? 4 : clamped <= 400 ? 5 : 6;
  const decoyCount = clamped < 200 ? 0 : clamped < 600 ? 1 : 2;
  const decoyChars = 'RSTLNEAOI';

  const picked = pickUnscrambleWords(clamped, count, minLen, maxLen, rng);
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
// 4. MATH SPRINT 1000-LEVEL GENERATOR (6,000-Question Bank)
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

  const picked = pickMathQuestions(clamped, count, rng);
  const questions: MathQuestionItem[] = picked.map((q) => ({
    prompt: q.prompt,
    answer: q.answer,
    options: q.options,
  }));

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
    const sciQuestions = pickScienceQuestions(clamped, count, rng);
    sciQuestions.forEach((item) => questions.push(item));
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
    const pickedVocab = pickVocabularyQuestions(clamped, count, rng);
    pickedVocab.forEach((item) => questions.push(item));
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
  timeLimitSec: number;
  dynamicMotion: boolean;
}

export interface ColorShadeRound {
  kind: 'shade';
  gridSize: number;
  baseColor: string;
  oddColor: string;
  oddIndex: number;
  baseLabel: string;
  timeLimitSec: number;
  dynamicMotion: boolean;
}

export type ColorCheckRound = ColorStroopRound | ColorShadeRound;

export function generateColorCheckLevel(level: number): {
  level: number;
  rounds: ColorCheckRound[];
  passTarget: number;
  roundTimeSec: number;
  difficultyLabel: string;
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, level));
  const rng = createRng('color-check', clamped);
  const tier = getLevelTier(clamped);
  const count = clamped <= 100 ? 5 : clamped <= 400 ? 6 : 8;
  const roundTimeSec = Math.max(4.5, Number((11.5 - Math.min(7, clamped * 0.011)).toFixed(1)));
  const dynamicMotion = clamped >= 15;
  const difficultyLabel =
    clamped <= 60 ? 'Warmup' : clamped <= 220 ? 'Dynamic Pulse' : clamped <= 550 ? 'Chromatic Precision' : 'Hyper Focus';

  const rounds: ColorCheckRound[] = [];
  for (let i = 0; i < count; i++) {
    const isShade = i % 2 === 1;
    if (!isShade) {
      const shuffled = shuffleWithRng(COLOR_PALETTE, rng);
      const wordColor = shuffled[0];
      const inkColor = shuffled[1];
      const askFor: 'ink' | 'word' = rng() > 0.42 ? 'ink' : 'word';
      const answerColor = askFor === 'ink' ? inkColor : wordColor;
      const optionCount = clamped >= 350 ? 6 : 4;
      const optionPool = shuffleWithRng(
        [
          wordColor,
          inkColor,
          ...shuffled.slice(2).filter((c) => c.id !== wordColor.id && c.id !== inkColor.id),
        ].slice(0, optionCount),
        rng,
      );
      rounds.push({
        kind: 'stroop',
        askFor,
        wordColor,
        inkColor,
        options: optionPool,
        answerId: answerColor.id,
        timeLimitSec: roundTimeSec,
        dynamicMotion,
      });
    } else {
      const gridSize = clamped <= 100 ? 3 : clamped <= 400 ? 4 : 5;
      const hue = Math.floor(rng() * 360);
      const sat = 65 + Math.floor(rng() * 20);
      const baseLight = 44 + Math.floor(rng() * 14);
      // Higher levels narrow the shade difference from 24% down to 4% lightness delta
      const delta = Math.max(4, Math.round(24 - Math.min(20, clamped / 35)));
      const oddLight = baseLight + (rng() > 0.5 ? delta : -delta);
      const oddIndex = Math.floor(rng() * (gridSize * gridSize));
      rounds.push({
        kind: 'shade',
        gridSize,
        baseColor: `hsl(${hue}, ${sat}%, ${baseLight}%)`,
        oddColor: `hsl(${hue}, ${sat}%, ${oddLight}%)`,
        oddIndex,
        baseLabel: `Hue ${hue}° (±${delta}%)`,
        timeLimitSec: roundTimeSec,
        dynamicMotion,
      });
    }
  }

  const passTarget = Math.ceil(rounds.length * (clamped > 300 ? 0.72 : 0.6));
  return { level: clamped, rounds, passTarget, roundTimeSec, difficultyLabel, tier };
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

export interface MemoryMatrixRound {
  kind: 'pattern' | 'sequence';
  gridSize: number;
  targets: number[];
  memorizeMs: number;
}

export function generateMemoryMatrixLevel(level: number): {
  level: number;
  rounds: MemoryMatrixRound[];
  passTarget: number;
  difficultyLabel: string;
  tier: LevelTierInfo;
} {
  const clamped = Math.min(1000, Math.max(1, Math.floor(level) || 1));
  const rng = createRng('memory-matrix', clamped);
  const tier = getLevelTier(clamped);

  const gridSize = clamped <= 40 ? 3 : clamped <= 160 ? 4 : clamped <= 450 ? 5 : 6;
  const roundCount = clamped <= 80 ? 3 : clamped <= 320 ? 4 : 5;
  const difficultyLabel =
    clamped <= 40 ? 'Spark' : clamped <= 160 ? 'Focus' : clamped <= 450 ? 'Tactician' : 'Grandmaster';

  const maxTargets =
    gridSize === 3 ? 4 : gridSize === 4 ? 7 : gridSize === 5 ? 9 : 12;
  const minTargets =
    gridSize === 3 ? 3 : gridSize === 4 ? 4 : gridSize === 5 ? 6 : 8;

  const rounds: MemoryMatrixRound[] = [];
  const totalCells = gridSize * gridSize;
  const indices = Array.from({ length: totalCells }, (_, idx) => idx);

  for (let i = 0; i < roundCount; i++) {
    const kind: 'pattern' | 'sequence' = clamped >= 8 && i % 2 === 1 ? 'sequence' : 'pattern';
    const progressRatio = Math.min(1, (clamped + i * 25) / 850);
    const rawCount = Math.round(minTargets + (maxTargets - minTargets) * progressRatio);
    const targetCount = Math.min(
      maxTargets,
      Math.max(minTargets, kind === 'sequence' ? Math.max(3, rawCount - 1) : rawCount),
    );
    const shuffled = shuffleWithRng(indices, rng);
    const targets = shuffled.slice(0, targetCount);
    const baseMemorize = kind === 'sequence' ? 2100 + targetCount * 240 : 1900 + targetCount * 200;
    const speedReduction = Math.min(650, Math.floor(clamped * 0.7));
    const memorizeMs = Math.max(1500, baseMemorize - speedReduction);

    rounds.push({
      kind,
      gridSize,
      targets,
      memorizeMs,
    });
  }

  const passTarget = roundCount === 3 ? 2 : roundCount === 4 ? 3 : 4;
  return { level: clamped, rounds, passTarget, difficultyLabel, tier };
}

// ============================================================================
// 8. WORD SEARCH CROSSWORD WHEEL (LETTER CIRCLE + INTERLOCKING CROSSWORD BOXES)
// ============================================================================

export interface CrosswordSlotEntry {
  word: string;
  direction: 'across' | 'down';
  cellKeys: string[];
}

export interface CrosswordBoxCell {
  key: string;
  row: number;
  col: number;
  letter: string;
}

export interface GeneratedWordSearchLevel {
  level: number;
  wheelLetters: string[];
  rows: number;
  cols: number;
  cells: CrosswordBoxCell[];
  targetWords: string[];
  entries: CrosswordSlotEntry[];
  bonusCandidates: string[];
  tier: LevelTierInfo;
}

interface IndexedWord {
  word: string;
  mask: number;
  counts: number[];
}

interface WheelCatalog {
  tierNovice: Array<{ root: string; subWords: string[] }>;
  tierExplorer: Array<{ root: string; subWords: string[] }>;
  tierMaster: Array<{ root: string; subWords: string[] }>;
}

const CURATED_STARTER_WHEELS: string[] = [
  'EARTH', 'STONE', 'PLANT', 'OCEAN', 'LIGHT', 'HEART', 'TRAIN', 'MUSIC', 'SPACE', 'WATER',
];

let cachedWheelCatalog: WheelCatalog | null = null;

function encodeWordProfile(word: string): IndexedWord {
  const counts = new Array<number>(26).fill(0);
  let mask = 0;
  for (let i = 0; i < word.length; i++) {
    const code = word.charCodeAt(i) - 65;
    counts[code]++;
    mask |= 1 << code;
  }
  return { word, mask, counts };
}

function canFormFromCounts(sub: IndexedWord, sup: IndexedWord): boolean {
  if ((sub.mask & sup.mask) !== sub.mask) return false;
  for (let i = 0; i < 26; i++) {
    if (sub.counts[i] > sup.counts[i]) return false;
  }
  return true;
}

function getWheelCatalog(): WheelCatalog {
  if (cachedWheelCatalog) return cachedWheelCatalog;

  const allShort: IndexedWord[] = [];
  for (const raw of COMMON_ENGLISH_WORDS) {
    if (raw.length >= 3 && raw.length <= 7 && /^[A-Z]+$/.test(raw)) {
      allShort.push(encodeWordProfile(raw));
    }
  }

  const tierNovice: Array<{ root: string; subWords: string[] }> = [];
  const tierExplorer: Array<{ root: string; subWords: string[] }> = [];
  const tierMaster: Array<{ root: string; subWords: string[] }> = [];

  const rootPool = allShort.filter((w) => w.word.length >= 5 && w.word.length <= 7);
  // Deterministic priority so curated familiar words lead first
  const curatedSet = new Set(CURATED_STARTER_WHEELS);
  rootPool.sort((a, b) => {
    const ac = curatedSet.has(a.word) ? 0 : 1;
    const bc = curatedSet.has(b.word) ? 0 : 1;
    if (ac !== bc) return ac - bc;
    if (a.word.length !== b.word.length) return a.word.length - b.word.length;
    return a.word.localeCompare(b.word);
  });

  for (const rootProfile of rootPool) {
    const subWords: string[] = [];
    for (let i = 0; i < allShort.length; i++) {
      const candidate = allShort[i];
      if (candidate.word.length > rootProfile.word.length) continue;
      if (canFormFromCounts(candidate, rootProfile)) {
        subWords.push(candidate.word);
      }
    }
    if (subWords.length < 5) continue;
    const entry = { root: rootProfile.word, subWords };
    if (rootProfile.word.length === 5) {
      tierNovice.push(entry);
    } else if (rootProfile.word.length === 6) {
      tierExplorer.push(entry);
    } else {
      tierMaster.push(entry);
    }
  }

  cachedWheelCatalog = {
    tierNovice,
    tierExplorer: tierExplorer.length > 0 ? tierExplorer : tierNovice,
    tierMaster: tierMaster.length > 0 ? tierMaster : tierExplorer.length > 0 ? tierExplorer : tierNovice,
  };
  return cachedWheelCatalog;
}

function buildCrosswordLayout(
  candidates: string[],
  maxWords: number,
  rng: () => number,
): {
  rows: number;
  cols: number;
  cells: CrosswordBoxCell[];
  entries: CrosswordSlotEntry[];
} | null {
  if (candidates.length === 0) return null;

  const grid = new Map<string, string>();
  const placed: Array<{ word: string; row: number; col: number; direction: 'across' | 'down' }> = [];
  const keyOf = (r: number, c: number) => `${r},${c}`;

  const placeOnGrid = (word: string, row: number, col: number, direction: 'across' | 'down') => {
    const dr = direction === 'down' ? 1 : 0;
    const dc = direction === 'across' ? 1 : 0;
    for (let i = 0; i < word.length; i++) {
      grid.set(keyOf(row + dr * i, col + dc * i), word[i]);
    }
    placed.push({ word, row, col, direction });
  };

  const canPlaceCrossing = (
    word: string,
    startR: number,
    startC: number,
    direction: 'across' | 'down',
  ): { intersections: number; spread: number } | null => {
    const dr = direction === 'down' ? 1 : 0;
    const dc = direction === 'across' ? 1 : 0;

    // Must not extend an existing word right before start or right after end
    if (grid.has(keyOf(startR - dr, startC - dc))) return null;
    if (grid.has(keyOf(startR + dr * word.length, startC + dc * word.length))) return null;

    let intersections = 0;
    let minR = startR;
    let maxR = startR + dr * (word.length - 1);
    let minC = startC;
    let maxC = startC + dc * (word.length - 1);

    for (let i = 0; i < word.length; i++) {
      const r = startR + dr * i;
      const c = startC + dc * i;
      const existing = grid.get(keyOf(r, c));
      if (existing !== undefined) {
        if (existing !== word[i]) return null;
        intersections++;
      } else {
        // Side neighbors perpendicular to word direction must be empty so words don't smear adjacently
        if (grid.has(keyOf(r + dc, c + dr))) return null;
        if (grid.has(keyOf(r - dc, c - dr))) return null;
      }
    }

    if (intersections === 0) return null;

    for (const k of grid.keys()) {
      const [gr, gc] = k.split(',').map(Number);
      if (gr < minR) minR = gr;
      if (gr > maxR) maxR = gr;
      if (gc < minC) minC = gc;
      if (gc > maxC) maxC = gc;
    }

    const width = maxC - minC + 1;
    const height = maxR - minR + 1;
    if (width > 11 || height > 10) return null;
    return { intersections, spread: width + height + Math.abs(width - height) * 0.4 };
  };

  // Anchor longest/primary word horizontally
  placeOnGrid(candidates[0], 0, 0, rng() > 0.25 ? 'across' : 'down');

  const remaining = candidates.slice(1);
  for (let pass = 0; pass < 2 && placed.length < maxWords; pass++) {
    for (const word of remaining) {
      if (placed.length >= maxWords) break;
      if (placed.some((p) => p.word === word)) continue;

      let bestScore = -Infinity;
      let bestMove: { row: number; col: number; direction: 'across' | 'down' } | null = null;

      // Try crossing every existing occupied cell
      for (const [cellKey, cellChar] of grid.entries()) {
        const [cr, cc] = cellKey.split(',').map(Number);
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== cellChar) continue;
          const dirs: Array<'across' | 'down'> =
            rng() > 0.5 ? ['down', 'across'] : ['across', 'down'];
          for (const dir of dirs) {
            const startR = dir === 'down' ? cr - i : cr;
            const startC = dir === 'across' ? cc - i : cc;
            const evalRes = canPlaceCrossing(word, startR, startC, dir);
            if (!evalRes) continue;
            const score = evalRes.intersections * 18 - evalRes.spread + rng() * 0.5;
            if (score > bestScore) {
              bestScore = score;
              bestMove = { row: startR, col: startC, direction: dir };
            }
          }
        }
      }

      if (bestMove) {
        placeOnGrid(word, bestMove.row, bestMove.col, bestMove.direction);
      }
    }
  }

  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;
  for (const k of grid.keys()) {
    const [r, c] = k.split(',').map(Number);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const cells: CrosswordBoxCell[] = [];
  for (const [k, letter] of grid.entries()) {
    const [r, c] = k.split(',').map(Number);
    const nr = r - minR;
    const nc = c - minC;
    cells.push({
      key: `${nr},${nc}`,
      row: nr,
      col: nc,
      letter,
    });
  }
  cells.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  const entries: CrosswordSlotEntry[] = placed.map((p) => {
    const dr = p.direction === 'down' ? 1 : 0;
    const dc = p.direction === 'across' ? 1 : 0;
    const cellKeys: string[] = [];
    for (let i = 0; i < p.word.length; i++) {
      cellKeys.push(`${p.row - minR + dr * i},${p.col - minC + dc * i}`);
    }
    return {
      word: p.word,
      direction: p.direction,
      cellKeys,
    };
  });

  return { rows, cols, cells, entries };
}

export function generateWordSearchLevel(level: number): GeneratedWordSearchLevel {
  const clamped = Math.min(1000, Math.max(1, Math.floor(level) || 1));
  const tier = getLevelTier(clamped);
  const catalog = getWheelCatalog();

  const pool =
    clamped <= 150
      ? catalog.tierNovice
      : clamped <= 550
        ? [...catalog.tierExplorer, ...catalog.tierNovice]
        : [...catalog.tierMaster, ...catalog.tierExplorer, ...catalog.tierNovice];

  const desiredWords = clamped <= 20 ? 4 : clamped <= 100 ? 5 : clamped <= 350 ? 6 : clamped <= 700 ? 7 : 8;
  const rng = createRng('word-search-crossword', clamped);

  let chosenRoot = pool[0];
  let bestLayout: NonNullable<ReturnType<typeof buildCrosswordLayout>> | null = null;

  for (let offset = 0; offset < Math.min(24, pool.length); offset++) {
    const idx = (clamped - 1 + offset * 37) % pool.length;
    const entry = pool[idx];
    const uniqueSubWords = Array.from(new Set(entry.subWords));
    const sorted = [
      entry.root,
      ...shuffleWithRng(
        uniqueSubWords.filter((w) => w !== entry.root && w.length >= 4),
        rng,
      ),
      ...shuffleWithRng(
        uniqueSubWords.filter((w) => w.length === 3),
        rng,
      ),
    ];

    const layout = buildCrosswordLayout(sorted, desiredWords + 1, rng);
    if (!layout) continue;
    if (!bestLayout || layout.entries.length > bestLayout.entries.length) {
      bestLayout = layout;
      chosenRoot = entry;
    }
    if (layout.entries.length >= desiredWords) {
      bestLayout = layout;
      chosenRoot = entry;
      break;
    }
  }

  const finalLayout = bestLayout || {
    rows: 1,
    cols: chosenRoot.root.length,
    cells: chosenRoot.root.split('').map((letter, col) => ({
      key: `0,${col}`,
      row: 0,
      col,
      letter,
    })),
    entries: [
      {
        word: chosenRoot.root,
        direction: 'across' as const,
        cellKeys: chosenRoot.root.split('').map((_, col) => `0,${col}`),
      },
    ],
  };

  const targetWords = finalLayout.entries.map((e) => e.word);
  const targetSet = new Set(targetWords);
  const bonusCandidates = chosenRoot.subWords.filter((w) => !targetSet.has(w));
  const wheelLetters = shuffleWithRng(chosenRoot.root.split(''), rng);

  return {
    level: clamped,
    wheelLetters,
    rows: finalLayout.rows,
    cols: finalLayout.cols,
    cells: finalLayout.cells,
    targetWords,
    entries: finalLayout.entries,
    bonusCandidates,
    tier,
  };
}

export function getLevelModeSummary(mode: GameModeId, level: number): string {
  const tier = getLevelTier(level);
  if (mode === 'word-swipe') {
    const gs = getWordSwipeGridSize(level);
    return level >= 1200 ? `Tetraficult · ${gs}×${gs} Legend` : `${tier.name} · ${gs}×${gs} Topics`;
  }
  if (mode === 'word-search') {
    const letters = level <= 150 ? 5 : level <= 550 ? 6 : 7;
    return `${tier.name} · ${letters}-Letter Crossword`;
  }
  if (mode === 'puzzles') {
    const size = level <= 40 ? '3×3' : level <= 350 ? '4×4' : '5×5';
    return `${tier.name} · ${size} Tiles`;
  }
  if (mode === 'color-check') {
    return `${tier.name} · Dynamic Precision`;
  }
  if (mode === 'memory-matrix') {
    const size = level <= 40 ? '3×3' : level <= 160 ? '4×4' : level <= 450 ? '5×5' : '6×6';
    return `${tier.name} · ${size} Memory Grid`;
  }
  if (mode === 'runner') {
    return 'Endless 3D City Run';
  }
  if (mode === 'water-sort') {
    const bracket =
      level <= 100
        ? 'Easy (1–100)'
        : level <= 300
          ? 'Medium (101–300)'
          : level <= 600
            ? 'Hard (301–600)'
            : 'Trifficult (601–1000)';
    return bracket;
  }
  if (mode === 'ludo') {
    return '4-Color Tactics';
  }
  if (mode === 'chess') {
    return '3D Grandmaster';
  }
  if (mode === 'scrabble') {
    return '3D Word Cross';
  }
  if (mode === 'monopoly') {
    return '3D Tycoon 4–5P';
  }
  return `${tier.name} Tier`;
}

