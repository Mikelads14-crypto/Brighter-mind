export interface MultipleChoiceItem {
  id: string;
  category: 'riddles' | 'science' | 'vocabulary' | 'quizzes';
  prompt: string;
  options: string[];
  answerIndex: number;
  hint: string;
  explanation: string;
}

export interface UnscrambleItem {
  word: string;
  hint: string;
  category: string;
}

export interface WordSwipeBoard {
  title: string;
  grid: string[];
  validWords: string[];
}

export const RIDDLES_BANK: MultipleChoiceItem[] = [
  {
    id: 'rid-1',
    category: 'riddles',
    prompt: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?',
    options: ['A painting', 'A map', 'A mirage', 'A globe stand'],
    answerIndex: 1,
    hint: 'Travelers unfold or open me to find directions.',
    explanation: 'A map displays cities, mountains, and oceans symbolically without physical buildings or wildlife.',
  },
  {
    id: 'rid-2',
    category: 'riddles',
    prompt: 'I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?',
    options: ['An echo', 'A shadow', 'A flute', 'A whisper'],
    answerIndex: 0,
    hint: 'Shout inside a canyon and wait a second.',
    explanation: 'An echo reflects sound waves across open spaces and cliffs.',
  },
  {
    id: 'rid-3',
    category: 'riddles',
    prompt: 'The more of me you take, the more you leave behind. What am I?',
    options: ['Photos', 'Footsteps', 'Breaths', 'Minutes'],
    answerIndex: 1,
    hint: 'Look behind you after walking across fresh snow.',
    explanation: 'Every step forward leaves another footprint behind.',
  },
  {
    id: 'rid-4',
    category: 'riddles',
    prompt: 'What has keys that open no locks, space without a room, and lets you enter without stepping inside?',
    options: ['A piano', 'A keyboard', 'A riddle book', 'A compass'],
    answerIndex: 1,
    hint: 'You are likely looking at or typing on one right now.',
    explanation: 'A computer keyboard has letter keys, a spacebar, and an Enter key.',
  },
  {
    id: 'rid-5',
    category: 'riddles',
    prompt: 'What belongs to you, yet everyone else uses it far more often than you do?',
    options: ['Your voice', 'Your name', 'Your shadow', 'Your calendar'],
    answerIndex: 1,
    hint: 'Friends say it every time they greet you.',
    explanation: 'Other people call you by your name much more frequently than you say it yourself.',
  },
  {
    id: 'rid-6',
    category: 'riddles',
    prompt: 'I am tall when I am young, and I am short when I am old. What am I?',
    options: ['A pine tree', 'A candle', 'An hourglass', 'A snowman'],
    answerIndex: 1,
    hint: 'Light my wick and watch me slowly shrink.',
    explanation: 'A candle melts down as its wax burns over time.',
  },
];

export const SCIENCE_BANK: MultipleChoiceItem[] = [
  {
    id: 'sci-1',
    category: 'science',
    prompt: 'Which gas accounts for approximately 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'],
    answerIndex: 1,
    hint: 'It is the most abundant gas we inhale, even though our lungs use oxygen.',
    explanation: 'Air is roughly 78% nitrogen, 21% oxygen, and 1% argon and other gases.',
  },
  {
    id: 'sci-2',
    category: 'science',
    prompt: 'Which organelle generates most of a eukaryotic cell’s ATP energy?',
    options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Golgi body'],
    answerIndex: 2,
    hint: 'Often nicknamed the powerhouse of the cell.',
    explanation: 'Mitochondria convert nutrients into usable cellular ATP via aerobic respiration.',
  },
  {
    id: 'sci-3',
    category: 'science',
    prompt: 'What phenomenon explains why the sky appears blue during a clear afternoon?',
    options: ['Doppler shift', 'Rayleigh scattering', 'Total reflection', 'Refraction'],
    answerIndex: 1,
    hint: 'Shorter blue wavelengths scatter much more strongly off air molecules.',
    explanation: 'Rayleigh scattering scatters shorter blue wavelengths in sunlight more than longer red wavelengths.',
  },
  {
    id: 'sci-4',
    category: 'science',
    prompt: 'What is the chemical symbol for Tungsten on the periodic table?',
    options: ['Tu', 'Tg', 'W', 'Tn'],
    answerIndex: 2,
    hint: 'Named after its German mineral name, Wolfram.',
    explanation: 'Tungsten uses the symbol W from Wolfram, with atomic number 74.',
  },
  {
    id: 'sci-5',
    category: 'science',
    prompt: 'Approximately how long does light from the Sun take to reach Earth?',
    options: ['8 seconds', '8 minutes', '2 hours', '1 day'],
    answerIndex: 1,
    hint: 'Earth sits about 150 million kilometers from the Sun.',
    explanation: 'At ~300,000 km/s, sunlight takes roughly 8 minutes and 20 seconds to arrive.',
  },
  {
    id: 'sci-6',
    category: 'science',
    prompt: 'Which metal is liquid at standard room temperature?',
    options: ['Gallium', 'Mercury', 'Lithium', 'Lead'],
    answerIndex: 1,
    hint: 'Historically used inside classic glass thermometers.',
    explanation: 'Mercury melts at -38.8 °C, making it the only pure metal liquid at 20 °C.',
  },
];

export const VOCABULARY_BANK: MultipleChoiceItem[] = [
  {
    id: 'voc-1',
    category: 'vocabulary',
    prompt: 'Which word is closest in meaning to "ephemeral"?',
    options: ['Eternal', 'Short-lived', 'Fragile', 'Luminous'],
    answerIndex: 1,
    hint: 'Think of cherry blossoms that bloom for only a week.',
    explanation: 'Ephemeral describes something lasting for a very brief time.',
  },
  {
    id: 'voc-2',
    category: 'vocabulary',
    prompt: 'What does "ubiquitous" mean?',
    options: ['Present everywhere', 'Deeply hidden', 'Unusually loud', 'Strictly forbidden'],
    answerIndex: 0,
    hint: 'Smartphones have become this in modern cities.',
    explanation: 'Ubiquitous means seeming to exist or appear everywhere at once.',
  },
  {
    id: 'voc-3',
    category: 'vocabulary',
    prompt: 'Choose the best antonym for "lucid":',
    options: ['Clear', 'Obscure', 'Bright', 'Concise'],
    answerIndex: 1,
    hint: 'Lucid means clear and easy to understand.',
    explanation: 'Obscure means unclear or difficult to understand, the opposite of lucid.',
  },
  {
    id: 'voc-4',
    category: 'vocabulary',
    prompt: 'If someone is "pragmatic", how do they approach problems?',
    options: ['With dramatic emotion', 'Practically and realistically', 'By avoiding decisions', 'Through pure daydreaming'],
    answerIndex: 1,
    hint: 'Focuses on what works in real life rather than theory.',
    explanation: 'Pragmatic means dealing with situations sensibly and realistically.',
  },
  {
    id: 'voc-5',
    category: 'vocabulary',
    prompt: 'What does "resilient" describe?',
    options: ['Quick to recover from difficulty', 'Unwilling to cooperate', 'Overly cautious', 'Easily distracted'],
    answerIndex: 0,
    hint: 'Able to bounce back after setbacks.',
    explanation: 'Resilient describes people or materials that recover rapidly from stress or adversity.',
  },
  {
    id: 'voc-6',
    category: 'vocabulary',
    prompt: 'Which word means "to make something less severe or painful"?',
    options: ['Amplify', 'Mitigate', 'Provoke', 'Prolong'],
    answerIndex: 1,
    hint: 'Emergency teams work to reduce the impact of storms.',
    explanation: 'Mitigate means to lessen the severity, seriousness, or pain of something.',
  },
];

export const QUIZZES_BANK: MultipleChoiceItem[] = [
  {
    id: 'q-1',
    category: 'quizzes',
    prompt: 'Which ocean is the deepest on Earth, containing the Mariana Trench?',
    options: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Southern Ocean'],
    answerIndex: 2,
    hint: 'It is also the largest ocean by surface area.',
    explanation: 'The Challenger Deep in the Pacific Ocean reaches nearly 11,000 meters down.',
  },
  {
    id: 'q-2',
    category: 'quizzes',
    prompt: 'What number completes the Fibonacci-style sequence: 3, 5, 8, 13, 21, __?',
    options: ['29', '32', '34', '36'],
    answerIndex: 2,
    hint: 'Add the previous two numbers together.',
    explanation: '13 + 21 = 34.',
  },
  {
    id: 'q-3',
    category: 'quizzes',
    prompt: 'Which classical composer wrote the "Moonlight Sonata" while losing his hearing?',
    options: ['Wolfgang Mozart', 'Ludwig van Beethoven', 'Johann Bach', 'Frédéric Chopin'],
    answerIndex: 1,
    hint: 'He also composed Symphony No. 9.',
    explanation: 'Beethoven completed Piano Sonata No. 14 ("Moonlight") in 1801.',
  },
  {
    id: 'q-4',
    category: 'quizzes',
    prompt: 'In geometry, what is the sum of the interior angles of any hexagon?',
    options: ['540°', '600°', '720°', '900°'],
    answerIndex: 2,
    hint: 'Formula: (n − 2) × 180°, where n = 6.',
    explanation: '(6 − 2) × 180° = 720°.',
  },
  {
    id: 'q-5',
    category: 'quizzes',
    prompt: 'Which instrument measures atmospheric air pressure?',
    options: ['Anemometer', 'Barometer', 'Hygrometer', 'Spectrometer'],
    answerIndex: 1,
    hint: 'Weather forecasters watch it drop ahead of storms.',
    explanation: 'A barometer measures atmospheric pressure.',
  },
  {
    id: 'q-6',
    category: 'quizzes',
    prompt: 'Which continent spans all four hemispheres (North, South, East, West)?',
    options: ['Asia', 'South America', 'Africa', 'Australia'],
    answerIndex: 2,
    hint: 'Both the Equator and the Prime Meridian pass through it.',
    explanation: 'Africa crosses both the Equator and the Prime Meridian.',
  },
];

export const UNSCRAMBLE_WORDS: UnscrambleItem[] = [
  { word: 'GALAXY', hint: 'A massive system of billions of stars', category: 'Astronomy' },
  { word: 'CIPHER', hint: 'A secret code or method of encryption', category: 'Logic' },
  { word: 'PRISM', hint: 'Splits white light into rainbow colors', category: 'Physics' },
  { word: 'ZENITH', hint: 'The highest point directly overhead', category: 'Vocabulary' },
  { word: 'QUARTZ', hint: 'Crystalline mineral used in precision clocks', category: 'Geology' },
  { word: 'NEBULA', hint: 'Glowing interstellar cloud of dust and gas', category: 'Space' },
  { word: 'BEACON', hint: 'Guiding tower or signal light', category: 'Navigation' },
  { word: 'VECTOR', hint: 'Quantity with both magnitude and direction', category: 'Math' },
  { word: 'ORCHID', hint: 'Intricate tropical flowering plant', category: 'Botany' },
  { word: 'COBALT', hint: 'Deep blue metallic chemical element', category: 'Chemistry' },
  { word: 'SUMMIT', hint: 'The highest peak of a mountain', category: 'Geography' },
  { word: 'WINTER', hint: 'Frosty season of snow and warm lanterns', category: 'Seasons' },
];

export const WORD_SWIPE_BOARDS: WordSwipeBoard[] = [
  {
    title: 'Cosmic Constellation',
    grid: ['S', 'T', 'A', 'R', 'P', 'L', 'E', 'N', 'O', 'I', 'D', 'S', 'M', 'C', 'K', 'E'],
    validWords: [
      'STAR', 'STARE', 'STOP', 'STEP', 'STEM', 'SPOT', 'SPIT', 'LATE', 'RATE', 'TEAR',
      'NEAR', 'NEST', 'REST', 'PALE', 'TALE', 'SALE', 'LINE', 'PINE', 'MINE', 'TIME',
      'DIME', 'LEND', 'SEND', 'MEND', 'TEND', 'READ', 'LEAD', 'DEAL', 'SEAL', 'MEAL',
      'REAL', 'PLAN', 'PLANE', 'PLATE', 'SLATE', 'SIDE', 'RIDE', 'TIDE', 'DESK', 'MASK',
      'TASK', 'MIST', 'LIST', 'CAST', 'PAST', 'LAST', 'FAST', 'EAST', 'COIL', 'SOIL',
      'COIN', 'NOISE', 'STONE', 'CLONE', 'SMILE', 'MILE', 'PILE', 'TILE', 'NICE', 'RICE',
      'DICE', 'MICE', 'EAR', 'ERA', 'ART', 'RAT', 'TAR', 'TEN', 'PEN', 'MEN', 'END',
      'RED', 'LED', 'SET', 'NET', 'MET', 'PET', 'LET', 'SIT', 'PIT', 'LIT', 'KIT', 'LID',
      'RID', 'KID', 'SIP', 'TIP', 'LIP', 'DIP', 'MAP', 'TAP', 'LAP', 'CAP', 'SAP', 'NAP',
      'MAD', 'SAD', 'PAD', 'LAD', 'OAT', 'SAT', 'PAT', 'MAT', 'CAT', 'TEA', 'SEA', 'EAT',
      'ATE', 'ARE', 'ORE', 'DIE', 'LIE', 'TIE', 'PIE', 'TOE', 'ONE', 'ION', 'SIN', 'PIN',
      'TIN', 'KIN', 'SON', 'TON', 'POD', 'ROD', 'NOD', 'COD', 'OIL', 'ALE', 'ARM', 'RIM',
      'DIM', 'AIM', 'DAM', 'RAM', 'ASK', 'SLID', 'SLIM', 'SPIN', 'SNIP', 'SKIN', 'SKID',
      'SLED', 'SEAT', 'SOAR', 'SOAK', 'NODE', 'MODE', 'CODE', 'CONE', 'TONE', 'DONE',
      'NONE', 'LONE', 'TAIL', 'PAIL', 'NAIL', 'RAIN', 'PAIN', 'MAIN', 'SLIP', 'CLIP',
      'SNAP', 'SLAP', 'SPINE', 'SPARE', 'SNARE', 'SCORE', 'STORE', 'PART', 'CART', 'DART',
      'SORT', 'PORT', 'CORN', 'NORM', 'STEAM', 'TEAM', 'SEAM', 'MEAN', 'LEAN', 'LION',
      'IRON', 'LOAN', 'NOON', 'SOON', 'SENSE', 'LENS', 'TENS', 'ENDS', 'SENDS', 'LENDS',
      'MINDS', 'ITEMS', 'STEMS', 'STEPS', 'STOPS', 'SPOTS', 'STARS', 'MADE', 'SANE', 'LANE',
      'MANE', 'PANE', 'CANE', 'TAME', 'SAME', 'NAME', 'CAME', 'TAPE', 'CAPE', 'COPE',
      'NOTE', 'POET', 'DIET', 'IDOL', 'SOLO', 'ECHO', 'INTO',
    ],
  },
  {
    title: 'Workshop & Craft',
    grid: ['B', 'R', 'A', 'I', 'N', 'O', 'W', 'S', 'T', 'E', 'M', 'P', 'C', 'L', 'A', 'Y'],
    validWords: [
      'BRAIN', 'BRAINS', 'RAIN', 'RAINS', 'TRAIN', 'STAIR', 'BOW', 'BOWS', 'ROW', 'ROWS',
      'SOW', 'TOW', 'MOW', 'LOW', 'NOW', 'COW', 'SNOW', 'SLOW', 'FLOW', 'GLOW', 'GROW',
      'CROW', 'SHOW', 'STEM', 'STEP', 'STOP', 'SPOT', 'SPAT', 'CLAY', 'PLAY', 'STAY',
      'SLAY', 'GRAY', 'TRAY', 'PRAY', 'SWAY', 'WAY', 'SAY', 'PAY', 'MAY', 'LAY', 'DAY',
      'BAY', 'RAY', 'TEAM', 'SEAM', 'STEAM', 'MEAT', 'SEAT', 'BEAT', 'NEAT', 'EAT', 'ATE',
      'ART', 'RAT', 'TAR', 'CAR', 'BAR', 'MAR', 'WAR', 'EAR', 'OAR', 'ARE', 'ERA', 'AIR',
      'PAIR', 'STARE', 'SPARE', 'CARE', 'BARE', 'MARE', 'CAMP', 'LAMP', 'DAMP', 'RAMP',
      'STAMP', 'CLAMP', 'MAP', 'TAP', 'LAP', 'CAP', 'SAP', 'NAP', 'RAP', 'MAT', 'CAT',
      'BAT', 'SAT', 'PAT', 'MET', 'SET', 'PET', 'LET', 'NET', 'BIT', 'SIT', 'PIT', 'LIT',
      'COT', 'DOT', 'HOT', 'LOT', 'NOT', 'POT', 'ROT', 'ACE', 'ICE', 'APE', 'ALE', 'ANT',
      'ARM', 'ARC', 'ASK', 'CAB', 'CAM', 'CAN', 'COB', 'CRY', 'MAIN', 'PAIN', 'CANE',
      'MANE', 'PANE', 'SANE', 'LANE', 'TAME', 'SAME', 'NAME', 'CAME', 'TIME', 'PINE',
      'LINE', 'MINE', 'BONE', 'CONE', 'TONE', 'STONE', 'NOTE', 'MOAT', 'BOAT', 'COAT',
      'OAT', 'OATS', 'ROAST', 'TOAST', 'COAST', 'CAST', 'PAST', 'LAST', 'FAST', 'MAST',
      'EAST', 'WEST', 'BEST', 'NEST', 'REST', 'TEST', 'MIST', 'LIST', 'MOST', 'POST',
      'TEMP', 'ITEM', 'ITEMS', 'STEMS', 'STEPS', 'STOPS', 'POEM', 'STORM', 'WARM', 'PALM',
      'CALM', 'REALM', 'ARMS', 'RIMS', 'AIMS', 'CAMS',
    ],
  },
];

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(val: boolean): void {
  soundEnabled = val;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function playSound(type: 'tap' | 'success' | 'error' | 'win'): void {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const playTone = (freq: number, start: number, duration: number, gainPeak = 0.08, wave: OscillatorType = 'sine') => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    };

    if (type === 'tap') {
      playTone(540, 0, 0.06, 0.05, 'triangle');
    } else if (type === 'success') {
      playTone(523.25, 0, 0.1, 0.08, 'sine');
      playTone(659.25, 0.08, 0.14, 0.08, 'sine');
    } else if (type === 'error') {
      playTone(230, 0, 0.14, 0.07, 'triangle');
      playTone(190, 0.09, 0.16, 0.06, 'triangle');
    } else if (type === 'win') {
      playTone(523.25, 0, 0.11, 0.09, 'sine');
      playTone(659.25, 0.09, 0.11, 0.09, 'sine');
      playTone(783.99, 0.18, 0.13, 0.09, 'sine');
      playTone(1046.5, 0.28, 0.25, 0.1, 'sine');
    }
  } catch {
    // Ignore audio context restrictions
  }
}
