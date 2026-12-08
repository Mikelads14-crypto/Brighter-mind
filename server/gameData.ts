import {
  getMathQuestionAt,
  getScienceQuestionAt,
  getUnscrambleWordAt,
  MATH_BANK_SIZE,
  SCIENCE_BANK_SIZE,
  UNSCRAMBLE_BANK_SIZE,
} from '../src/data/questionBanks.ts';

export interface ScrambleWordItem {
  word: string;
  hint: string;
  category: string;
}

export interface QuizQuestionItem {
  id: string;
  category: 'science' | 'math' | 'riddle' | 'vocabulary' | 'puzzle';
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const SCRAMBLE_BANK: ScrambleWordItem[] = [
  { word: 'PLANET', hint: 'Orbits a star in space', category: 'Science' },
  { word: 'PUZZLE', hint: 'A brain teaser to solve', category: 'Games' },
  { word: 'GALAXY', hint: 'A massive system of billions of stars', category: 'Astronomy' },
  { word: 'QUARTZ', hint: 'A crystalline mineral used in watches', category: 'Geology' },
  { word: 'CIPHER', hint: 'A secret way of writing in code', category: 'Logic' },
  { word: 'ZENITH', hint: 'The highest point in the sky', category: 'Vocabulary' },
  { word: 'PRISM', hint: 'Splits white light into a rainbow', category: 'Physics' },
  { word: 'VOYAGE', hint: 'A long journey by sea or space', category: 'Vocabulary' },
  { word: 'VECTOR', hint: 'Quantity with magnitude and direction', category: 'Math' },
  { word: 'FOSSIL', hint: 'Preserved remains from ancient life', category: 'Science' },
  { word: 'BEACON', hint: 'A guiding light or signal tower', category: 'Vocabulary' },
  { word: 'NEBULA', hint: 'Glowing cloud of gas and dust in space', category: 'Astronomy' },
  { word: 'RIDDLE', hint: 'A clever question with a hidden answer', category: 'Logic' },
  { word: 'WINTER', hint: 'The coldest season of the year', category: 'Seasons' },
  { word: 'ORCHID', hint: 'A vibrant, intricate flowering plant', category: 'Nature' },
  { word: 'CANOPY', hint: 'High leafy roof of a forest', category: 'Ecology' },
  { word: 'COBALT', hint: 'A deep blue metallic element', category: 'Chemistry' },
  { word: 'SUMMIT', hint: 'The top peak of a mountain', category: 'Geography' },
  { word: 'MATRIX', hint: 'A rectangular grid of numbers', category: 'Math' },
  { word: 'SONNET', hint: 'A fourteen-line poetic form', category: 'Literature' },
];

export const ARENA_QUESTIONS: QuizQuestionItem[] = [
  {
    id: 'sci-1',
    category: 'science',
    question: 'Which planet in our solar system has the strongest gravitational pull at its cloud tops after Jupiter?',
    options: ['Saturn', 'Neptune', 'Earth', 'Venus'],
    answerIndex: 1,
    explanation: 'Neptune has a surface gravity of about 11.15 m/s², slightly higher than Saturn (10.44 m/s²).',
  },
  {
    id: 'sci-2',
    category: 'science',
    question: 'What gas makes up roughly 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Nitrogen', 'Argon', 'Carbon Dioxide'],
    answerIndex: 1,
    explanation: 'Earth’s dry air is ~78% nitrogen, ~21% oxygen, and ~1% argon and trace gases.',
  },
  {
    id: 'sci-3',
    category: 'science',
    question: 'Which organelle is responsible for producing ATP energy in eukaryotic cells?',
    options: ['Ribosome', 'Golgi apparatus', 'Mitochondrion', 'Lysosome'],
    answerIndex: 2,
    explanation: 'Mitochondria generate most of the cell’s supply of ATP via cellular respiration.',
  },
  {
    id: 'rid-1',
    category: 'riddle',
    question: 'I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?',
    options: ['A shadow', 'An echo', 'A cloud', 'A bell'],
    answerIndex: 1,
    explanation: 'An echo bounces sound off surfaces and travels through air.',
  },
  {
    id: 'rid-2',
    category: 'riddle',
    question: 'The more of me you take, the more you leave behind. What am I?',
    options: ['Memories', 'Footsteps', 'Coins', 'Minutes'],
    answerIndex: 1,
    explanation: 'Every step you take leaves a footprint behind you.',
  },
  {
    id: 'rid-3',
    category: 'riddle',
    question: 'What has keys that open no locks, space without a room, and lets you enter without stepping inside?',
    options: ['A piano', 'A keyboard', 'A map', 'A safe'],
    answerIndex: 1,
    explanation: 'A computer keyboard has keys, a space bar, and an Enter key.',
  },
  {
    id: 'vocab-1',
    category: 'vocabulary',
    question: 'Which word is closest in meaning to "ephemeral"?',
    options: ['Permanent', 'Short-lived', 'Mysterious', 'Abundant'],
    answerIndex: 1,
    explanation: 'Ephemeral describes something that lasts for a very short time.',
  },
  {
    id: 'vocab-2',
    category: 'vocabulary',
    question: 'What does "ubiquitous" mean?',
    options: ['Rarely seen', 'Present everywhere', 'Deeply hidden', 'Carefully crafted'],
    answerIndex: 1,
    explanation: 'Ubiquitous means seeming to be everywhere at the same time.',
  },
  {
    id: 'puz-1',
    category: 'puzzle',
    question: 'What number completes the sequence: 2, 6, 12, 20, 30, __?',
    options: ['38', '40', '42', '44'],
    answerIndex: 2,
    explanation: 'Differences increase by 2 each step (+4, +6, +8, +10, +12), so 30 + 12 = 42.',
  },
  {
    id: 'puz-2',
    category: 'puzzle',
    question: 'If 5 machines take 5 minutes to make 5 widgets, how many minutes would 100 machines take to make 100 widgets?',
    options: ['1 minute', '5 minutes', '20 minutes', '100 minutes'],
    answerIndex: 1,
    explanation: 'Each machine makes 1 widget in 5 minutes, so 100 machines make 100 widgets in 5 minutes.',
  },
];

export const SWIPE_GRID_PRESETS: Array<{ grid: string[]; validWords: string[] }> = [
  {
    grid: ['S', 'T', 'A', 'R', 'P', 'L', 'E', 'N', 'O', 'I', 'D', 'S', 'M', 'C', 'K', 'E'],
    validWords: [
      'STAR', 'STARE', 'STOP', 'STEP', 'STEM', 'POTS', 'SPOT', 'SPIT', 'LATE', 'RATE',
      'TEAR', 'NEAR', 'NEST', 'BEST', 'REST', 'PALE', 'TALE', 'SALE', 'MAIL', 'SAIL',
      'LINE', 'PINE', 'MINE', 'TIME', 'DIME', 'LEND', 'SEND', 'MEND', 'TEND', 'READ',
      'LEAD', 'DEAL', 'SEAL', 'MEAL', 'REAL', 'PLAN', 'PLANE', 'PLATE', 'SLATE', 'SKATE',
      'SIDE', 'RIDE', 'TIDE', 'HIDE', 'WIDE', 'DESK', 'MASK', 'TASK', 'RISK', 'MIST',
      'LIST', 'FIST', 'CAST', 'PAST', 'LAST', 'FAST', 'VAST', 'EAST', 'COIL', 'SOIL',
      'TOIL', 'BOIL', 'COIN', 'JOIN', 'LOIN', 'NOISE', 'POISE', 'ROAST', 'TOAST', 'COAST',
      'STONE', 'ALONE', 'CLONE', 'DRONE', 'PRONE', 'SMILE', 'MILE', 'PILE', 'TILE', 'FILE',
      'NICE', 'RICE', 'DICE', 'MICE', 'LICE', 'ICE', 'ACE', 'EAR', 'ERA', 'ART', 'RAT',
      'TAR', 'TAN', 'TEN', 'PEN', 'MEN', 'DEN', 'END', 'AND', 'RED', 'BED', 'LED', 'SET',
      'NET', 'MET', 'PET', 'LET', 'GET', 'SIT', 'PIT', 'LIT', 'MIT', 'KIT', 'BIT', 'HIT',
      'LID', 'RID', 'MID', 'KID', 'DID', 'SIP', 'TIP', 'LIP', 'DIP', 'RIP', 'NIP', 'MAP',
      'TAP', 'LAP', 'CAP', 'SAP', 'NAP', 'MAD', 'SAD', 'PAD', 'LAD', 'DAD', 'BAD', 'OAT',
      'SAT', 'PAT', 'MAT', 'CAT', 'BAT', 'HAT', 'TEA', 'SEA', 'PEA', 'EAT', 'ATE', 'ARE',
      'ORE', 'IRE', 'DIE', 'LIE', 'TIE', 'PIE', 'TOE', 'DOE', 'FOE', 'ONE', 'ION', 'SIN',
      'PIN', 'TIN', 'DIN', 'KIN', 'WIN', 'BIN', 'SON', 'TON', 'MON', 'CON', 'POD', 'SOD',
      'ROD', 'NOD', 'MOD', 'COD', 'OIL', 'AIL', 'ALE', 'OLE', 'ELM', 'ARM', 'RIM', 'DIM',
      'SIM', 'AIM', 'DAM', 'RAM', 'SAM', 'PAM', 'JAM', 'CAM', 'HAM', 'GEM', 'HEM', 'IDE',
      'ODE', 'ASK', 'INK', 'ELK', 'SLID', 'SLIM', 'STEM', 'SPIN', 'SPED', 'SNIP', 'SKIN',
      'SKID', 'SKIM', 'SLED', 'SEND', 'SEED', 'SEEN', 'SEEM', 'SEAT', 'SOAR', 'SOAK',
      'SOAP', 'RODE', 'NODE', 'MODE', 'CODE', 'LODE', 'CONE', 'BONE', 'TONE', 'ZONE',
      'DONE', 'NONE', 'PONE', 'LONE', 'RAIL', 'TAIL', 'PAIL', 'NAIL', 'JAIL', 'FAIL',
      'HAIL', 'WAIL', 'RAIN', 'PAIN', 'MAIN', 'GAIN', 'LAIN', 'VAIN', 'SLIP', 'CLIP',
      'TRIP', 'DRIP', 'GRIP', 'SHIP', 'CHIP', 'WHIP', 'SNIP', 'SNAP', 'SLAP', 'CLAP',
      'TRAP', 'WRAP', 'STRAP', 'STRIPE', 'SPINE', 'SHINE', 'BRINE', 'SWINE', 'TWINE',
      'SPARE', 'STARE', 'SNARE', 'SCARE', 'SHARE', 'SHORE', 'SCORE', 'STORE', 'SNORE',
      'SPORE', 'SWORE', 'SMART', 'START', 'CHART', 'PART', 'CART', 'DART', 'MART', 'TART',
      'SORT', 'PORT', 'FORT', 'TORN', 'CORN', 'HORN', 'BORN', 'WORN', 'MORN', 'NORM',
      'FORM', 'DORM', 'CORM', 'WARM', 'FARM', 'HARM', 'CHARM', 'STORM', 'STEAM', 'STREAM',
      'DREAM', 'CREAM', 'GLEAM', 'TEAM', 'SEAM', 'BEAM', 'REAM', 'MEAN', 'LEAN', 'BEAN',
      'CLEAN', 'GLEAN', 'OCEAN', 'NOEL', 'LION', 'IRON', 'COIN', 'LOAN', 'MOAN', 'ROAN',
      'SOON', 'MOON', 'NOON', 'LOON', 'BOOM', 'ROOM', 'LOOM', 'DOOM', 'ZOOM', 'BLOOM',
      'GLOOM', 'GROOM', 'BROOM', 'SPOON', 'SWOON', 'CROON', 'NOISE', 'POISE', 'VOICE',
      'CHOICE', 'DENSE', 'SENSE', 'TENSE', 'LENS', 'PENS', 'TENS', 'DENS', 'MENS', 'ENDS',
      'SENDS', 'LENDS', 'MENDS', 'TENDS', 'BENDS', 'RENDS', 'FINDS', 'MINDS', 'KINDS',
      'WINDS', 'BINDS', 'RINDS', 'ITEMS', 'STEMS', 'STEPS', 'STOPS', 'SPOTS', 'SPITS',
      'SLITS', 'SKITS', 'SNIPS', 'SKIPS', 'SLIPS', 'CLIPS', 'TRIPS', 'DRIPS', 'GRIPS',
      'SHIPS', 'CHIPS', 'WHIPS', 'STARS', 'SCARS', 'SPARS', 'SNARS', 'SPADE', 'SHADE',
      'TRADE', 'GRADE', 'BLADE', 'GLADE', 'MADE', 'FADE', 'WADE', 'JADE', 'PADE', 'LADE',
      'SANE', 'LANE', 'MANE', 'PANE', 'CANE', 'VANE', 'BANE', 'WANE', 'DANE', 'TAME',
      'SAME', 'NAME', 'CAME', 'FAME', 'GAME', 'LAME', 'DAME', 'TAPE', 'CAPE', 'NAPE',
      'RAPE', 'GAPE', 'APE', 'OPE', 'COPE', 'DOPE', 'HOPE', 'MOPE', 'NOPE', 'POPE',
      'ROPE', 'SLOPE', 'SCOPE', 'TROPE', 'GROPE', 'STOLE', 'SMOTE', 'NOTE', 'VOTE',
      'ROTE', 'TOTE', 'MOTE', 'DOTE', 'COTE', 'POET', 'DIET', 'RIOT', 'PILOT', 'PIVOT',
      'IDOL', 'DOLL', 'POLL', 'ROLL', 'TOLL', 'MOLL', 'SOLO', 'POLO', 'LOGO', 'SILO',
      'KILO', 'HALO', 'HERO', 'ZERO', 'NERO', 'ECHO', 'ONTO', 'INTO', 'AUTO', 'ALTO',
    ],
  },
  {
    grid: ['B', 'R', 'A', 'I', 'N', 'O', 'W', 'S', 'T', 'E', 'M', 'P', 'C', 'L', 'A', 'Y'],
    validWords: [
      'BRAIN', 'BRAINS', 'RAIN', 'RAINS', 'TRAIN', 'TRAINS', 'STRAIN', 'STAIR', 'STAIRS',
      'BOW', 'BOWS', 'ROW', 'ROWS', 'SOW', 'SOWS', 'TOW', 'TOWS', 'MOW', 'MOWS', 'LOW',
      'NOW', 'COW', 'HOW', 'WOW', 'SNOW', 'SLOW', 'BLOW', 'FLOW', 'GLOW', 'GROW', 'CROW',
      'SHOW', 'KNOW', 'THROW', 'STEM', 'STEP', 'STOP', 'SPOT', 'SPAT', 'SCAT', 'SLAT',
      'CLAY', 'PLAY', 'STAY', 'SLAY', 'GRAY', 'TRAY', 'PRAY', 'BRAY', 'FRAY', 'SWAY',
      'WAY', 'SAY', 'PAY', 'MAY', 'LAY', 'DAY', 'BAY', 'RAY', 'NAY', 'JAY', 'GAY', 'HAY',
      'TEAM', 'SEAM', 'BEAM', 'REAM', 'STEAM', 'STREAM', 'MEAT', 'SEAT', 'BEAT', 'HEAT',
      'NEAT', 'PEAT', 'FEAT', 'TEAT', 'EAT', 'ATE', 'ART', 'RAT', 'TAR', 'CAR', 'BAR',
      'JAR', 'FAR', 'MAR', 'PAR', 'WAR', 'EAR', 'OAR', 'ARE', 'ERA', 'ORE', 'IRE', 'AIR',
      'PAIR', 'HAIR', 'FAIR', 'LAIR', 'STARE', 'SPARE', 'SNARE', 'SCARE', 'SHARE', 'CARE',
      'BARE', 'DARE', 'FARE', 'HARE', 'MARE', 'PARE', 'RARE', 'TARE', 'WARE', 'CAMP',
      'LAMP', 'DAMP', 'RAMP', 'TAMP', 'VAMP', 'STAMP', 'CLAMP', 'CRAMP', 'TRAMP', 'SCAMP',
      'SWAMP', 'MAP', 'TAP', 'LAP', 'CAP', 'SAP', 'NAP', 'RAP', 'GAP', 'ZAP', 'PAP',
      'MAT', 'CAT', 'BAT', 'HAT', 'SAT', 'PAT', 'FAT', 'VAT', 'MET', 'SET', 'PET', 'LET',
      'NET', 'BET', 'GET', 'WET', 'YET', 'VET', 'JET', 'BIT', 'SIT', 'PIT', 'LIT', 'MIT',
      'HIT', 'FIT', 'KIT', 'WIT', 'NIT', 'COT', 'DOT', 'GOT', 'HOT', 'LOT', 'NOT', 'POT',
      'ROT', 'TOT', 'BOT', 'JOT', 'SOT', 'CUT', 'BUT', 'GUT', 'HUT', 'JUT', 'NUT', 'OUT',
      'PUT', 'RUT', 'ACE', 'ICE', 'AGE', 'APE', 'ALE', 'AWE', 'AXE', 'ANT', 'ANY', 'ARM',
      'ARC', 'ASH', 'ASK', 'ASP', 'ASS', 'BAY', 'BEE', 'BEG', 'BET', 'BIB', 'BID', 'BIG',
      'BIN', 'BIT', 'BOA', 'BOB', 'BOD', 'BOG', 'BOO', 'BOP', 'BOT', 'BOW', 'BOX', 'BOY',
      'BRA', 'BUD', 'BUG', 'BUM', 'BUN', 'BUS', 'BUT', 'BUY', 'BYE', 'CAB', 'CAD', 'CAM',
      'CAN', 'CAP', 'CAR', 'CAT', 'CAW', 'COB', 'COD', 'COG', 'CON', 'COP', 'COR', 'COS',
      'COT', 'COW', 'COX', 'COY', 'CRY', 'CUB', 'CUD', 'CUE', 'CUP', 'CUR', 'CUT', 'DAB',
      'DAD', 'DAM', 'DAN', 'DAP', 'DAY', 'DEN', 'DEW', 'DIB', 'DID', 'DIE', 'DIG', 'DIM',
      'DIN', 'DIP', 'DOC', 'DOE', 'DOG', 'DON', 'DOT', 'DOW', 'DRY', 'DUB', 'DUD', 'DUE',
      'DUG', 'DUH', 'DUN', 'DUO', 'DYE', 'EAR', 'EAT', 'EBB', 'ECU', 'EEL', 'EGG', 'EGO',
      'ELK', 'ELL', 'ELM', 'EMU', 'END', 'EON', 'ERA', 'ERE', 'ERG', 'ERR', 'ETA', 'EVE',
      'EWE', 'EYE', 'MAIN', 'PAIN', 'GAIN', 'LAIN', 'VAIN', 'WAIN', 'CANE', 'MANE', 'PANE',
      'SANE', 'LANE', 'VANE', 'WANE', 'BANE', 'TAME', 'SAME', 'NAME', 'CAME', 'FAME', 'GAME',
      'LAME', 'DAME', 'TIME', 'DIME', 'LIME', 'MIME', 'RIME', 'PINE', 'LINE', 'MINE', 'NINE',
      'FINE', 'VINE', 'WINE', 'DINE', 'SINE', 'TINE', 'BONE', 'CONE', 'DONE', 'GONE', 'LONE',
      'NONE', 'PONE', 'TONE', 'ZONE', 'STONE', 'ALONE', 'ATONE', 'CLONE', 'CRONE', 'DRONE',
      'PRONE', 'SHONE', 'THRONE', 'NOTE', 'VOTE', 'ROTE', 'TOTE', 'MOTE', 'DOTE', 'COTE',
      'MOAT', 'BOAT', 'COAT', 'GOAT', 'OAT', 'OATS', 'BOATS', 'COATS', 'GOATS', 'MOATS',
      'ROAST', 'TOAST', 'COAST', 'BOAST', 'BLAST', 'CAST', 'PAST', 'LAST', 'FAST', 'VAST',
      'MAST', 'EAST', 'WEST', 'BEST', 'NEST', 'PEST', 'REST', 'TEST', 'VEST', 'ZEST',
      'MIST', 'LIST', 'FIST', 'WIST', 'COST', 'HOST', 'LOST', 'MOST', 'POST', 'MUST',
      'RUST', 'DUST', 'GUST', 'JUST', 'LUST', 'BUST', 'TEMP', 'TEMPO', 'ITEM', 'ITEMS',
      'STEMS', 'STEPS', 'STOPS', 'SPOTS', 'POEM', 'POEMS', 'STORM', 'STORMS', 'SWARM',
      'WARM', 'WARMS', 'ALARM', 'CHARM', 'PALM', 'CALM', 'BALM', 'PSALM', 'REALM', 'ELMS',
      'ARMS', 'RIMS', 'DIMS', 'AIMS', 'DAMS', 'RAMS', 'SAMS', 'CAMS', 'HAMS', 'JAMS',
    ],
  },
];

export function shuffleWord(word: string): string {
  const letters = word.split('');
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  const joined = letters.join('');
  if (joined === word && word.length > 1) {
    return letters.slice(1).concat(letters[0]).join('');
  }
  return joined;
}

export function generateMathQuestion(): { prompt: string; answer: number; options: number[] } {
  const idx = Math.floor(Math.random() * MATH_BANK_SIZE);
  const q = getMathQuestionAt(idx, Math.random);
  return { prompt: q.prompt, answer: q.answer, options: q.options };
}

export function pickRandomArenaScrambleWords(count = 5): ScrambleWordItem[] {
  const picked: ScrambleWordItem[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (picked.length < count && guard < 120) {
    guard++;
    const idx = Math.floor(Math.random() * UNSCRAMBLE_BANK_SIZE);
    const entry = getUnscrambleWordAt(idx);
    if (!seen.has(entry.word)) {
      seen.add(entry.word);
      picked.push(entry);
    }
  }
  return picked;
}

export function pickRandomArenaTriviaQuestions(count = 5): QuizQuestionItem[] {
  const picked: QuizQuestionItem[] = [];
  const usedSci = new Set<number>();
  // Include 4 Science Lab questions from the 6,200 bank + 1 Riddle/Vocab/Puzzle item
  while (picked.length < count - 1) {
    const idx = Math.floor(Math.random() * SCIENCE_BANK_SIZE);
    if (!usedSci.has(idx)) {
      usedSci.add(idx);
      const q = getScienceQuestionAt(idx, Math.random);
      picked.push({
        id: q.id,
        category: 'science',
        question: q.prompt,
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
      });
    }
  }
  const misc = ARENA_QUESTIONS.filter((q) => q.category !== 'science');
  if (misc.length > 0) {
    picked.push(misc[Math.floor(Math.random() * misc.length)]);
  }
  return picked.sort(() => Math.random() - 0.5);
}
