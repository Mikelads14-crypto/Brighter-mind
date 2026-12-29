import { WORLD_TOPICS_SWIPE_BANKS } from './englishWords.ts';
import type { ChoiceBankQuestion } from './questionBanks.ts';

export const VOCABULARY_BANK_SIZE = 6200;

function shuffleDet<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeChoice(
  correct: string,
  candidates: string[],
  rng: () => number,
): { options: string[]; answerIndex: number } {
  const uniq = new Set<string>([correct]);
  for (const c of candidates) {
    if (uniq.size >= 4) break;
    if (c && c.toLowerCase() !== correct.toLowerCase()) uniq.add(c);
  }
  const fallbackPool = ['Relevant', 'Balanced', 'Precise', 'Distinct', 'Subtle', 'Dynamic'];
  for (const fb of fallbackPool) {
    if (uniq.size >= 4) break;
    if (fb.toLowerCase() !== correct.toLowerCase()) uniq.add(fb);
  }
  const shuffled = shuffleDet(Array.from(uniq), rng);
  return { options: shuffled, answerIndex: shuffled.indexOf(correct) };
}

interface AcademicVocabEntry {
  word: string;
  def: string;
  syn: string;
  ant: string;
  cloze: string;
}

// 80 academic/SAT vocabulary entries × 4 facets = 320 unique questions (0..319)
const ACADEMIC_VOCAB_80: AcademicVocabEntry[] = [
  { word: 'Ephemeral', def: 'lasting for only a very brief time', syn: 'Transitory', ant: 'Permanent', cloze: 'Autumn fog over the valley is _____, vanishing soon after sunrise.' },
  { word: 'Ubiquitous', def: 'present or appearing everywhere at once', syn: 'Omnipresent', ant: 'Scarce', cloze: 'Smartphones have become _____ across modern cities.' },
  { word: 'Lucid', def: 'expressed clearly and easy to understand', syn: 'Clear', ant: 'Obscure', cloze: 'Her _____ explanation made quantum physics intuitive for beginners.' },
  { word: 'Pragmatic', def: 'focused on practical results rather than theory', syn: 'Practical', ant: 'Idealistic', cloze: 'They chose a _____ budget plan that solved the immediate shortfall.' },
  { word: 'Mitigate', def: 'make something less severe, harmful, or painful', syn: 'Alleviate', ant: 'Aggravate', cloze: 'Coastal mangroves help _____ storm surges during tropical cyclones.' },
  { word: 'Candid', def: 'truthful, open, and straightforward in speech', syn: 'Frank', ant: 'Evasive', cloze: 'I appreciate your _____ feedback on the early prototype.' },
  { word: 'Tenacious', def: 'holding firmly to a goal without giving up', syn: 'Persistent', ant: 'Yielding', cloze: 'Her _____ training schedule carried the team to the finals.' },
  { word: 'Ambiguous', def: 'open to more than one possible interpretation', syn: 'Vague', ant: 'Explicit', cloze: 'Because the contract wording was _____, lawyers clarified the clause.' },
  { word: 'Eloquent', def: 'fluent, expressive, and persuasive in speaking or writing', syn: 'Articulate', ant: 'Incoherent', cloze: 'The scientist delivered an _____ keynote on ocean conservation.' },
  { word: 'Resilient', def: 'able to recover swiftly from setbacks or hardship', syn: 'Adaptable', ant: 'Fragile', cloze: 'Alpine pines are remarkably _____ despite winter blizzards.' },
  { word: 'Benevolent', def: 'well-meaning, kind, and generous toward others', syn: 'Charitable', ant: 'Malevolent', cloze: 'A _____ patron funded scholarships for every rural school.' },
  { word: 'Alacrity', def: 'brisk, cheerful eagerness and readiness', syn: 'Eagerness', ant: 'Reluctance', cloze: 'Students volunteered with _____ to plant trees around the campus.' },
  { word: 'Austere', def: 'strictly simple without unnecessary luxury or ornament', syn: 'Spartan', ant: 'Lavish', cloze: 'The monastery dining hall had an _____ beauty of bare stone.' },
  { word: 'Bolster', def: 'strengthen, support, or reinforce an idea or structure', syn: 'Reinforce', ant: 'Undermine', cloze: 'Independent lab measurements helped _____ the researcher’s hypothesis.' },
  { word: 'Cogent', def: 'logically clear, convincing, and well-reasoned', syn: 'Compelling', ant: 'Unconvincing', cloze: 'She presented a _____ argument backed by clean empirical data.' },
  { word: 'Concise', def: 'giving clear information in very few words', syn: 'Succinct', ant: 'Wordy', cloze: 'Keep the safety instructions _____ so passengers can read them quickly.' },
  { word: 'Copious', def: 'abundant in supply or quantity', syn: 'Plentiful', ant: 'Meager', cloze: 'Historians studied the _____ notes filling dozens of notebooks.' },
  { word: 'Daunting', def: 'seeming intimidating or difficult to overcome', syn: 'Intimidating', ant: 'Encouraging', cloze: 'Climbing the frozen ridge looked _____ before dawn broke.' },
  { word: 'Decorum', def: 'polite, dignified behavior suited to a formal occasion', syn: 'Propriety', ant: 'Rowdiness', cloze: 'Delegates maintained calm _____ throughout the long summit.' },
  { word: 'Defer', def: 'yield respectfully or postpone to another time', syn: 'Postpone', ant: 'Hasten', cloze: 'The committee voted to _____ the decision until engineers tested the bridge.' },
  { word: 'Deplete', def: 'use up the supply or reserves of a resource', syn: 'Exhaust', ant: 'Replenish', cloze: 'Over-pumping groundwater can _____ aquifers faster than rain refills them.' },
  { word: 'Diligent', def: 'showing steady, careful, conscientious effort', syn: 'Industrious', ant: 'Negligent', cloze: 'Her _____ proofreading caught every subtle mathematical typo.' },
  { word: 'Discreet', def: 'careful and tactful to avoid revealing private details', syn: 'Tactful', ant: 'Indiscreet', cloze: 'A _____ courier delivered the sealed prize envelope.' },
  { word: 'Disparate', def: 'fundamentally different in kind and hard to compare', syn: 'Divergent', ant: 'Uniform', cloze: 'The festival united _____ musical traditions on one stage.' },
  { word: 'Emulate', def: 'strive to match or surpass a worthy example', syn: 'Imitate', ant: 'Neglect', cloze: 'Young architects sought to _____ the vaulted symmetry of the dome.' },
  { word: 'Enervate', def: 'drain energy or vitality from someone', syn: 'Weaken', ant: 'Invigorate', cloze: 'Prolonged desert heat can quickly _____ unconditioned hikers.' },
  { word: 'Enigmatic', def: 'mysterious and puzzling to interpret', syn: 'Cryptic', ant: 'Straightforward', cloze: 'The sunken ruins bore an _____ inscription in an unknown script.' },
  { word: 'Equivocal', def: 'deliberately unclear or open to two meanings', syn: 'Uncertain', ant: 'Unambiguous', cloze: 'His _____ reply left reporters unsure whether he approved the plan.' },
  { word: 'Erudite', def: 'showing deep, wide-ranging scholarly knowledge', syn: 'Learned', ant: 'Ignorant', cloze: 'The _____ curator lectured effortlessly on ancient astronomy.' },
  { word: 'Esoteric', def: 'understood by only a small specialized group', syn: 'Arcane', ant: 'Mainstream', cloze: 'The paper used _____ mathematical notation unfamiliar outside topology.' },
  { word: 'Exacerbate', def: 'make an already bad problem or symptom worse', syn: 'Worsen', ant: 'Improve', cloze: 'Skipping maintenance will only _____ wear on the turbine blades.' },
  { word: 'Exemplary', def: 'serving as a model worthy of admiration and imitation', syn: 'Model', ant: 'Deplorable', cloze: 'The crew received awards for their _____ teamwork during the storm.' },
  { word: 'Expedite', def: 'speed up the progress of a process or task', syn: 'Accelerate', ant: 'Delay', cloze: 'Digital customs clearance helped _____ medical shipments.' },
  { word: 'Explicit', def: 'stated plainly and completely with no hidden meaning', syn: 'Unmistakable', ant: 'Implicit', cloze: 'The manual gives _____ step-by-step torque specifications.' },
  { word: 'Extol', def: 'praise someone or something enthusiastically', syn: 'Praise', ant: 'Condemn', cloze: 'Critics gathered to _____ the orchestra’s luminous performance.' },
  { word: 'Facetious', def: 'treating serious issues with flippant or inappropriate humor', syn: 'Flippant', ant: 'Earnest', cloze: 'His _____ remark broke the tension, though some wanted a serious reply.' },
  { word: 'Fallacious', def: 'based on mistaken reasoning or false logic', syn: 'Flawed', ant: 'Sound', cloze: 'Assuming every correlation proves causation is a _____ leap.' },
  { word: 'Fastidious', def: 'very attentive to tiny details and accuracy', syn: 'Meticulous', ant: 'Careless', cloze: 'Watchmakers must be _____ when aligning microscopic gears.' },
  { word: 'Feasible', def: 'practically possible and achievable to carry out', syn: 'Viable', ant: 'Impractical', cloze: 'Solar microgrids proved economically _____ for remote islands.' },
  { word: 'Fervent', def: 'having intense, passionate warmth of feeling', syn: 'Ardent', ant: 'Apathetic', cloze: 'She was a _____ advocate for preserving dark-sky wildlife sanctuaries.' },
  { word: 'Fickle', def: 'changing loyalties, moods, or preferences unpredictably', syn: 'Capricious', ant: 'Steadfast', cloze: 'Spring mountain weather is famously _____ from hour to hour.' },
  { word: 'Flourish', def: 'grow vigorously and prosper in a healthy environment', syn: 'Thrive', ant: 'Wither', cloze: 'Native wildflowers began to _____ once the meadow was restored.' },
  { word: 'Fortuitous', def: 'happening by lucky chance rather than deliberate planning', syn: 'Serendipitous', ant: 'Unfortunate', cloze: 'Their _____ meeting at the library sparked a lifelong partnership.' },
  { word: 'Frugal', def: 'economical and careful to avoid wasting money or supplies', syn: 'Thrifty', ant: 'Extravagant', cloze: 'Their _____ stewardship kept the community library thriving for decades.' },
  { word: 'Gregarious', def: 'fond of company and naturally sociable', syn: 'Sociable', ant: 'Reclusive', cloze: 'Always _____, Tariq turned quiet airport layovers into lively chats.' },
  { word: 'Harbinger', def: 'a sign that announces what is about to arrive', syn: 'Forerunner', ant: 'Aftermath', cloze: 'The first returning swallows are a joyful _____ of spring.' },
  { word: 'Immutable', def: 'unchanging over time and impossible to alter', syn: 'Unchangeable', ant: 'Mutable', cloze: 'The speed of light in vacuum stands as an _____ constant in physics.' },
  { word: 'Impair', def: 'weaken, damage, or diminish function', syn: 'Diminish', ant: 'Enhance', cloze: 'Severe sleep deprivation can _____ reaction speed.' },
  { word: 'Impartial', def: 'treating all sides fairly without bias or favoritism', syn: 'Unbiased', ant: 'Prejudiced', cloze: 'Referees must remain strictly _____ throughout the championship match.' },
  { word: 'Impeccable', def: 'flawless and meeting the highest standards', syn: 'Faultless', ant: 'Defective', cloze: 'The symphony played with _____ rhythm and balance.' },
  { word: 'Implacable', def: 'relentless and impossible to appease or stop', syn: 'Relentless', ant: 'Lenient', cloze: 'Winter waves eroded the sea wall with _____ force.' },
  { word: 'Implicit', def: 'understood or implied without being directly stated', syn: 'Unspoken', ant: 'Explicit', cloze: 'There was an _____ trust binding the mountain rescue team.' },
  { word: 'Incessant', def: 'continuing without pause or interruption', syn: 'Unceasing', ant: 'Sporadic', cloze: 'The _____ patter of monsoon rain drummed on the tin roof.' },
  { word: 'Incisive', def: 'intelligently analytical, sharp, and penetrating', syn: 'Penetrating', ant: 'Rambling', cloze: 'Her _____ questions pinpointed the flaw in the financial model.' },
  { word: 'Indelible', def: 'leaving a mark that cannot be erased or forgotten', syn: 'Permanent', ant: 'Erasable', cloze: 'Sunrise over Kampala left an _____ memory on the travelers.' },
  { word: 'Indifferent', def: 'showing no interest, care, or preference', syn: 'Apathetic', ant: 'Enthusiastic', cloze: 'He seemed strangely _____ to winning the grand trophy.' },
  { word: 'Indigenous', def: 'originating or occurring naturally in a particular region', syn: 'Native', ant: 'Foreign', cloze: 'Botanists cataloged _____ orchids flourishing on high mist slopes.' },
  { word: 'Indolent', def: 'habitually lazy and disliking exertion', syn: 'Slothful', ant: 'Energetic', cloze: 'Even the _____ cat leaped up when the dinner bell rang.' },
  { word: 'Inevitable', def: 'certain to happen and impossible to avoid', syn: 'Unavoidable', ant: 'Preventable', cloze: 'With warm spring rains arriving, melting snowpacks became _____.' },
  { word: 'Ingenuous', def: 'innocent, trusting, and completely free of deception', syn: 'Naive', ant: 'Cynical', cloze: 'His _____ questions charmed the veteran astronauts.' },
  { word: 'Innate', def: 'inborn and existing naturally from birth', syn: 'Inherent', ant: 'Acquired', cloze: 'Migratory birds possess an _____ sense of Earth’s magnetic field.' },
  { word: 'Innocuous', def: 'completely harmless and unlikely to offend or injure', syn: 'Harmless', ant: 'Harmful', cloze: 'Though dramatic in size, the basking shark is _____ to divers.' },
  { word: 'Insipid', def: 'lacking flavor, interest, or lively spirit', syn: 'Bland', ant: 'Zesty', cloze: 'Without fresh herbs and spices, the broth tasted flat and _____.' },
  { word: 'Intrepid', def: 'fearless and adventurous in facing danger', syn: 'Fearless', ant: 'Timid', cloze: '_____ polar explorers mapped frozen straits by starlight.' },
  { word: 'Inundate', def: 'flood or overwhelm with an abundance of water or tasks', syn: 'Overwhelm', ant: 'Drain', cloze: 'Calls began to _____ the station after the solar eclipse announcement.' },
  { word: 'Irrelevant', def: 'not connected with or pertinent to the matter at hand', syn: 'Unrelated', ant: 'Pertinent', cloze: 'The judge excluded the _____ rumor from the official record.' },
  { word: 'Jubilant', def: 'feeling or expressing overflowing triumph and joy', syn: 'Elated', ant: 'Despondent', cloze: 'A _____ crowd cheered as the marathon winner crossed the line.' },
  { word: 'Kinetic', def: 'relating to or resulting from physical motion', syn: 'Dynamic', ant: 'Static', cloze: 'Wind turbines convert _____ air currents into clean electricity.' },
  { word: 'Laconic', def: 'using very few words concisely, almost curtly', syn: 'Terse', ant: 'Verbose', cloze: 'True to his _____ style, the captain answered with two words.' },
  { word: 'Lethargic', def: 'sluggish, drowsy, and lacking energy', syn: 'Sluggish', ant: 'Vigorous', cloze: 'Cold-blooded lizards turn _____ until warmed by morning sun.' },
  { word: 'Magnanimous', def: 'generous and forgiving, especially toward a rival', syn: 'Benevolent', ant: 'Petty', cloze: 'In a _____ gesture, the champion praised her opponent’s strategy.' },
  { word: 'Malleable', def: 'able to be shaped, hammered, or easily influenced', syn: 'Pliable', ant: 'Rigid', cloze: 'Pure gold is so _____ that artisans hammer it into gossamer leaf.' },
  { word: 'Meticulous', def: 'showing extreme care and precision about every detail', syn: 'Thorough', ant: 'Sloppy', cloze: 'Restoring the antique mosaic required _____ handwork.' },
  { word: 'Mundane', def: 'ordinary, routine, and lacking excitement', syn: 'Everyday', ant: 'Extraordinary', cloze: 'Automation freed researchers from _____ spreadsheet sorting.' },
  { word: 'Nebulous', def: 'hazy, ill-defined, and lacking clear form', syn: 'Hazy', ant: 'Distinct', cloze: 'His early business goal was _____, until mentors helped refine it.' },
  { word: 'Nominal', def: 'existing in name only, or tiny compared with real value', syn: 'Token', ant: 'Substantial', cloze: 'Community bikes were rented for a _____ fee of one coin.' },
  { word: 'Nuance', def: 'a subtle distinction or delicate shade of meaning', syn: 'Subtlety', ant: 'Bluntness', cloze: 'Translating poetry demands sensitivity to cultural _____.' },
  { word: 'Obsolete', def: 'no longer used because replaced by newer technology', syn: 'Outdated', ant: 'Modern', cloze: 'Floppy disks quickly became _____ once cloud drives arrived.' },
  { word: 'Obstinate', def: 'stubbornly refusing to change one’s opinion or path', syn: 'Stubborn', ant: 'Compliant', cloze: 'Despite mounting evidence, an _____ refusal stalled negotiations.' },
  { word: 'Ominous', def: 'giving the worrying impression that trouble may occur', syn: 'Foreboding', ant: 'Auspicious', cloze: 'Darkening purple storm clouds cast an _____ shadow over the harbor.' },
];

interface RootVocabEntry {
  affix: string;
  origin: 'Greek' | 'Latin';
  meaning: string;
  example: string;
  derived: string;
  derivedMeaning: string;
}

// 60 verified Greek & Latin roots/affixes × 3 facets = 180 unique questions (320..499)
const CLASSICAL_ROOTS_60: RootVocabEntry[] = [
  { affix: 'chrono-', origin: 'Greek', meaning: 'time', example: 'Chronology', derived: 'Synchronize', derivedMeaning: 'occur at the exact same time' },
  { affix: 'bio-', origin: 'Greek', meaning: 'life', example: 'Biography', derived: 'Symbiosis', derivedMeaning: 'living together of two organisms' },
  { affix: 'geo-', origin: 'Greek', meaning: 'earth', example: 'Geology', derived: 'Geothermal', derivedMeaning: 'heat originating from inside Earth' },
  { affix: 'astro-', origin: 'Greek', meaning: 'star', example: 'Astronomy', derived: 'Astrophysics', derivedMeaning: 'physics of stars and galaxies' },
  { affix: 'hydro-', origin: 'Greek', meaning: 'water', example: 'Hydration', derived: 'Hydroelectric', derivedMeaning: 'power generated from moving water' },
  { affix: 'thermo-', origin: 'Greek', meaning: 'heat', example: 'Thermometer', derived: 'Thermodynamics', derivedMeaning: 'study of heat and energy flow' },
  { affix: 'photo-', origin: 'Greek', meaning: 'light', example: 'Photography', derived: 'Photosynthesis', derivedMeaning: 'making food using light energy' },
  { affix: 'phon-', origin: 'Greek', meaning: 'sound or voice', example: 'Symphony', derived: 'Phonetics', derivedMeaning: 'study of spoken speech sounds' },
  { affix: 'tele-', origin: 'Greek', meaning: 'far or distant', example: 'Telescope', derived: 'Telemetry', derivedMeaning: 'measuring data from a distant probe' },
  { affix: 'micro-', origin: 'Greek', meaning: 'extremely small', example: 'Microscope', derived: 'Microorganism', derivedMeaning: 'living creature too small for bare eyes' },
  { affix: 'macro-', origin: 'Greek', meaning: 'large scale', example: 'Macroeconomics', derived: 'Macrocosm', derivedMeaning: 'a great complex whole world or system' },
  { affix: 'auto-', origin: 'Greek', meaning: 'self', example: 'Autograph', derived: 'Autonomous', derivedMeaning: 'acting independently under self-rule' },
  { affix: 'poly-', origin: 'Greek', meaning: 'many', example: 'Polygon', derived: 'Polyglot', derivedMeaning: 'person fluent in many languages' },
  { affix: 'mono-', origin: 'Greek', meaning: 'one or single', example: 'Monologue', derived: 'Monolith', derivedMeaning: 'single massive block of stone' },
  { affix: 'graph-', origin: 'Greek', meaning: 'write or draw', example: 'Calligraphy', derived: 'Cartography', derivedMeaning: 'craft of drawing geographic maps' },
  { affix: 'meter-', origin: 'Greek', meaning: 'measure', example: 'Perimeter', derived: 'Barometer', derivedMeaning: 'instrument that measures air pressure' },
  { affix: 'scope-', origin: 'Greek', meaning: 'watch or view', example: 'Periscope', derived: 'Kaleidoscope', derivedMeaning: 'tube showing shifting symmetrical views' },
  { affix: 'morph-', origin: 'Greek', meaning: 'form or shape', example: 'Metamorphosis', derived: 'Amorphous', derivedMeaning: 'lacking a fixed geometric shape' },
  { affix: 'path-', origin: 'Greek', meaning: 'feeling or suffering', example: 'Empathy', derived: 'Sympathy', derivedMeaning: 'shared feeling for another’s sorrow' },
  { affix: 'logos / -logy', origin: 'Greek', meaning: 'study or word', example: 'Biology', derived: 'Etymology', derivedMeaning: 'study of word origins and histories' },
  { affix: 'aqua-', origin: 'Latin', meaning: 'water', example: 'Aquarium', derived: 'Aqueduct', derivedMeaning: 'bridge channel carrying water' },
  { affix: 'aud-', origin: 'Latin', meaning: 'hear', example: 'Audience', derived: 'Audible', derivedMeaning: 'loud enough to be heard clearly' },
  { affix: 'bene-', origin: 'Latin', meaning: 'good or well', example: 'Beneficial', derived: 'Benefactor', derivedMeaning: 'someone who grants good help or funds' },
  { affix: 'mal-', origin: 'Latin', meaning: 'bad or ill', example: 'Malfunction', derived: 'Malicious', derivedMeaning: 'intending harm or ill will' },
  { affix: 'scrib- / script-', origin: 'Latin', meaning: 'write', example: 'Manuscript', derived: 'Transcribe', derivedMeaning: 'write speech out into text form' },
  { affix: 'spect-', origin: 'Latin', meaning: 'look or observe', example: 'Spectator', derived: 'Inspect', derivedMeaning: 'look closely at something' },
  { affix: 'port-', origin: 'Latin', meaning: 'carry', example: 'Portable', derived: 'Export', derivedMeaning: 'carry goods outward across borders' },
  { affix: 'duc- / duct-', origin: 'Latin', meaning: 'lead', example: 'Conductor', derived: 'Deduce', derivedMeaning: 'lead reasoning to a logical conclusion' },
  { affix: 'dict-', origin: 'Latin', meaning: 'say or speak', example: 'Dictionary', derived: 'Predict', derivedMeaning: 'say what will happen beforehand' },
  { affix: 'struct-', origin: 'Latin', meaning: 'build', example: 'Construct', derived: 'Infrastructure', derivedMeaning: 'underlying built network supporting a city' },
  { affix: 'rupt-', origin: 'Latin', meaning: 'break or burst', example: 'Erupt', derived: 'Disrupt', derivedMeaning: 'break apart an orderly process' },
  { affix: 'vid- / vis-', origin: 'Latin', meaning: 'see', example: 'Visible', derived: 'Visionary', derivedMeaning: 'person able to see future possibilities' },
  { affix: 'vert- / vers-', origin: 'Latin', meaning: 'turn', example: 'Reverse', derived: 'Versatile', derivedMeaning: 'able to turn smoothly between many skills' },
  { affix: 'mit- / miss-', origin: 'Latin', meaning: 'send', example: 'Transmit', derived: 'Emission', derivedMeaning: 'sending out of light, heat, or gas' },
  { affix: 'ject-', origin: 'Latin', meaning: 'throw or cast', example: 'Trajectory', derived: 'Eject', derivedMeaning: 'throw out forcefully' },
  { affix: 'cred-', origin: 'Latin', meaning: 'believe or trust', example: 'Credible', derived: 'Incredulous', derivedMeaning: 'unwilling or unable to believe' },
  { affix: 'lumin-', origin: 'Latin', meaning: 'light', example: 'Illuminate', derived: 'Luminescent', derivedMeaning: 'emitting soft cool light' },
  { affix: 'magn-', origin: 'Latin', meaning: 'great or large', example: 'Magnify', derived: 'Magnitude', derivedMeaning: 'great size or importance' },
  { affix: 'mort-', origin: 'Latin', meaning: 'death', example: 'Mortal', derived: 'Immortal', derivedMeaning: 'exempt from death; remembered forever' },
  { affix: 'nat-', origin: 'Latin', meaning: 'born', example: 'Native', derived: 'Innate', derivedMeaning: 'present naturally from birth' },
  { affix: 'omni-', origin: 'Latin', meaning: 'all', example: 'Omnivore', derived: 'Omniscient', derivedMeaning: 'knowing all things' },
  { affix: 'pater- / patr-', origin: 'Latin', meaning: 'father', example: 'Patriarch', derived: 'Paternal', derivedMeaning: 'relating to fatherly care' },
  { affix: 'mater- / matr-', origin: 'Latin', meaning: 'mother', example: 'Maternal', derived: 'Matriarch', derivedMeaning: 'respected female family head' },
  { affix: 'ped-', origin: 'Latin', meaning: 'foot', example: 'Pedestrian', derived: 'Pedestal', derivedMeaning: 'base or foot supporting a statue' },
  { affix: 'pel- / puls-', origin: 'Latin', meaning: 'drive or push', example: 'Propeller', derived: 'Impulse', derivedMeaning: 'sudden driving urge or force push' },
  { affix: 'pend-', origin: 'Latin', meaning: 'hang or weigh', example: 'Pendulum', derived: 'Suspend', derivedMeaning: 'hang from above or pause briefly' },
  { affix: 'phon- / voc-', origin: 'Latin', meaning: 'call or voice', example: 'Vocal', derived: 'Advocate', derivedMeaning: 'speak or call out in support of' },
  { affix: 'sol-', origin: 'Latin', meaning: 'sun', example: 'Solar', derived: 'Solstice', derivedMeaning: 'seasonal point when the sun pauses north or south' },
  { affix: 'terr-', origin: 'Latin', meaning: 'land or earth', example: 'Terrain', derived: 'Terrestrial', derivedMeaning: 'living on or belonging to land' },
  { affix: 'vac-', origin: 'Latin', meaning: 'empty', example: 'Vacuum', derived: 'Evacuate', derivedMeaning: 'empty out a building or area for safety' },
  { affix: 'vit- / viv-', origin: 'Latin', meaning: 'life or live', example: 'Vivid', derived: 'Vitality', derivedMeaning: 'lively physical strength and energy' },
  { affix: 'circum-', origin: 'Latin', meaning: 'around', example: 'Circumference', derived: 'Circumnavigate', derivedMeaning: 'sail completely around the globe' },
  { affix: 'inter-', origin: 'Latin', meaning: 'between or among', example: 'International', derived: 'Interact', derivedMeaning: 'act reciprocally between one another' },
  { affix: 'trans-', origin: 'Latin', meaning: 'across or beyond', example: 'Transport', derived: 'Translucent', derivedMeaning: 'letting diffused light pass across' },
  { affix: 'sub-', origin: 'Latin', meaning: 'under or beneath', example: 'Submarine', derived: 'Subterranean', derivedMeaning: 'located beneath Earth’s surface' },
  { affix: 'super-', origin: 'Latin', meaning: 'above or beyond', example: 'Supersonic', derived: 'Supervise', derivedMeaning: 'oversee work from above' },
  { affix: 'anti-', origin: 'Greek', meaning: 'against or opposite', example: 'Antidote', derived: 'Antipathy', derivedMeaning: 'deep feeling against something' },
  { affix: 'hyper-', origin: 'Greek', meaning: 'over or excessive', example: 'Hyperbole', derived: 'Hyperspace', derivedMeaning: 'space beyond ordinary dimensions' },
  { affix: 'hypo-', origin: 'Greek', meaning: 'under or below', example: 'Hypothesis', derived: 'Hypothermia', derivedMeaning: 'body temperature dropping below normal' },
  { affix: 'pseudo-', origin: 'Greek', meaning: 'false or assumed', example: 'Pseudonym', derived: 'Pseudoscience', derivedMeaning: 'claims dressed like science without evidence' },
];

interface ConfusablePair {
  wordA: string;
  wordB: string;
  alt1: string;
  alt2: string;
  sentenceA: string;
  sentenceB: string;
  note: string;
}

// 60 Confusable English Pairs × 2 facets = 120 questions (500..619)
const CONFUSABLE_PAIRS_60: ConfusablePair[] = [
  { wordA: 'Affect', wordB: 'Effect', alt1: 'Infect', alt2: 'Deflect', sentenceA: 'Sudden monsoon winds can _____ maritime shipping schedules.', sentenceB: 'The new insulation had an immediate warming _____ on the cabin.', note: 'Affect is usually the verb (influence); Effect is usually the noun (result).' },
  { wordA: 'Stationary', wordB: 'Stationery', alt1: 'Sanctuary', alt2: 'Customary', sentenceA: 'The observation satellite hovers in a _____ orbit above the equator.', sentenceB: 'She ordered embossed cream _____ for thank-you notes.', note: 'Stationary = still; Stationery = writing paper ("e" for envelopes).' },
  { wordA: 'Compliment', wordB: 'Complement', alt1: 'Supplement', alt2: 'Implement', sentenceA: 'The conductor paid a warm _____ to the young violinist.', sentenceB: 'Mint leaves _____ citrus desserts beautifully.', note: 'Compliment = praise; Complement = complete or pair well.' },
  { wordA: 'Principle', wordB: 'Principal', alt1: 'Participant', alt2: 'Particle', sentenceA: 'Archimedes formulated the _____ of buoyant displacement.', sentenceB: 'The school _____ welcomed families at morning assembly.', note: 'Principle = rule/truth; Principal = head leader or main amount.' },
  { wordA: 'Elicit', wordB: 'Illicit', alt1: 'Explicit', alt2: 'Solicit', sentenceA: 'The riddle was crafted to _____ bursts of laughter and curiosity.', sentenceB: 'Customs officers seized _____ contraband at the port.', note: 'Elicit = draw out a response; Illicit = unlawful.' },
  { wordA: 'Discrete', wordB: 'Discreet', alt1: 'Concrete', alt2: 'Obsolete', sentenceA: 'Digital music stores audio as _____ numerical samples.', sentenceB: 'Please be _____ when planning her surprise birthday.', note: 'Discrete = separate units; Discreet = tactful/private.' },
  { wordA: 'Eminent', wordB: 'Imminent', alt1: 'Immanent', alt2: 'Prominent', sentenceA: 'An _____ astronomer received the lifetime gold medal.', sentenceB: 'Flashing lightning warned that a downpour was _____.', note: 'Eminent = renowned; Imminent = about to happen immediately.' },
  { wordA: 'Allusion', wordB: 'Illusion', alt1: 'Delusion', alt2: 'Collision', sentenceA: 'The poem contains a clever _____ to classical mythology.', sentenceB: 'Heat shimmer created the _____ of water across the salt flat.', note: 'Allusion = indirect reference; Illusion = deceptive appearance.' },
  { wordA: 'Desert', wordB: 'Dessert', alt1: 'Assert', alt2: 'Insert', sentenceA: 'Camels cross arid _____ dunes between oases.', sentenceB: 'Mango sorbet made a refreshing summer _____.', note: 'Desert = dry region; Dessert = sweet final course ("ss" for sweet).' },
  { wordA: 'Accept', wordB: 'Except', alt1: 'Expect', alt2: 'Excerpt', sentenceA: 'We gratefully _____ your generous invitation to Kampala.', sentenceB: 'All museums open Tuesday _____ national holidays.', note: 'Accept = receive willingly; Except = excluding.' },
  { wordA: 'Advice', wordB: 'Advise', alt1: 'Devise', alt2: 'Revise', sentenceA: 'Her grandfather offered wise _____ before the journey.', sentenceB: 'Guides _____ climbers to carry extra wool layers.', note: 'Advice is a noun; Advise is a verb.' },
  { wordA: 'Ensure', wordB: 'Insure', alt1: 'Assure', alt2: 'Endure', sentenceA: 'Double-check every knot to _____ the tent stays anchored.', sentenceB: 'Museum curators _____ priceless paintings against transit damage.', note: 'Ensure = guarantee; Insure = cover with an insurance policy.' },
  { wordA: 'Lose', wordB: 'Loose', alt1: 'Choose', alt2: 'Close', sentenceA: 'Hold your ticket tight so you do not _____ it in the breeze.', sentenceB: 'Tighten any _____ bolts on the bicycle rack.', note: 'Lose = misplace/fail to win; Loose = not tight.' },
  { wordA: 'Than', wordB: 'Then', alt1: 'When', alt2: 'Thus', sentenceA: 'Mount Everest rises higher _____ any other peak above sea level.', sentenceB: 'Finish your sketch, _____ blend the watercolor shadows.', note: 'Than compares; Then shows time sequence.' },
  { wordA: 'Weather', wordB: 'Whether', alt1: 'Neither', alt2: 'Rather', sentenceA: 'Coastal _____ turns crisp and breezy in late October.', sentenceB: 'Check _____ the ferry departs at noon or one.', note: 'Weather = climate conditions; Whether introduces alternatives.' },
  { wordA: 'Conscience', wordB: 'Conscious', alt1: 'Cautious', alt2: 'Consensus', sentenceA: 'His _____ nudged him to return the lost wallet.', sentenceB: 'Passengers remained _____ of the safety announcements.', note: 'Conscience = moral sense; Conscious = awake and aware.' },
  { wordA: 'Further', wordB: 'Farther', alt1: 'Feather', alt2: 'Father', sentenceA: 'Let us discuss this proposal _____ after lunch.', sentenceB: 'Which paper airplane glided _____ down the hallway?', note: 'Further = additional/degree; Farther = greater physical distance.' },
  { wordA: 'Cite', wordB: 'Site', alt1: 'Sight', alt2: 'Suite', sentenceA: 'Always _____ primary sources in your science report.', sentenceB: 'Archaeologists excavated the ancient lakeside _____.', note: 'Cite = quote/reference; Site = physical location.' },
  { wordA: 'Peace', wordB: 'Piece', alt1: 'Pierce', alt2: 'Paced', sentenceA: 'Quiet forest trails bring a deep sense of _____.', sentenceB: 'Place the final corner _____ into the jigsaw frame.', note: 'Peace = calm; Piece = portion.' },
  { wordA: 'Altar', wordB: 'Alter', alt1: 'Falter', alt2: 'After', sentenceA: 'Fresh orchids decorated the stone temple _____.', sentenceB: 'Do not _____ the calibrated microscope settings.', note: 'Altar = ceremonial table; Alter = change or modify.' },
  { wordA: 'Ascent', wordB: 'Assent', alt1: 'Accent', alt2: 'Descent', sentenceA: 'The steep sunrise _____ rewarded hikers with canyon views.', sentenceB: 'Board members nodded in unanimous _____.', note: 'Ascent = upward climb; Assent = official agreement.' },
  { wordA: 'Bear', wordB: 'Bare', alt1: 'Wear', alt2: 'Dare', sentenceA: 'Stout marble pillars _____ the weight of the roof.', sentenceB: 'Winter frost stripped the maple branches _____.', note: 'Bear = carry/endure (or animal); Bare = uncovered.' },
  { wordA: 'Brake', wordB: 'Break', alt1: 'Bake', alt2: 'Brace', sentenceA: 'Press the bicycle _____ smoothly before sharp turns.', sentenceB: 'Careful not to _____ the delicate glass beaker.', note: 'Brake = stop mechanism; Break = fracture or pause.' },
  { wordA: 'Capital', wordB: 'Capitol', alt1: 'Capsule', alt2: 'Caption', sentenceA: 'Kampala serves as the vibrant _____ city of Uganda.', sentenceB: 'Lawmakers convened beneath the white _____ dome.', note: 'Capital = city/funds/uppercase; Capitol = legislative building.' },
  { wordA: 'Chord', wordB: 'Cord', alt1: 'Card', alt2: 'Core', sentenceA: 'Strumming a major _____ lifted the melody.', sentenceB: 'Coil the charging _____ neatly inside the pouch.', note: 'Chord = musical notes; Cord = cable/rope.' },
  { wordA: 'Coarse', wordB: 'Course', alt1: 'Cause', alt2: 'Source', sentenceA: 'Builders spread _____ gravel beneath the flagstones.', sentenceB: 'The ship plotted a steady _____ across the lagoon.', note: 'Coarse = rough texture; Course = path/curriculum.' },
  { wordA: 'Council', wordB: 'Counsel', alt1: 'Cancel', alt2: 'Console', sentenceA: 'The neighborhood _____ approved new park lanterns.', sentenceB: 'Mentors offer thoughtful _____ to first-year students.', note: 'Council = governing group; Counsel = advice/legal adviser.' },
  { wordA: 'Dual', wordB: 'Duel', alt1: 'Dull', alt2: 'Fuel', sentenceA: 'The spacecraft relies on _____ redundant guidance computers.', sentenceB: 'Two rivals met in a friendly speed-trivia _____.', note: 'Dual = twofold; Duel = two-sided contest.' },
  { wordA: 'Fair', wordB: 'Fare', alt1: 'Fear', alt2: 'Pair', sentenceA: 'Judges apply _____ rules identically to every player.', sentenceB: 'Check the train _____ before boarding the express.', note: 'Fair = just/carnival; Fare = ticket price or food.' },
  { wordA: 'Fewer', wordB: 'Less', alt1: 'Least', alt2: 'Lesser', sentenceA: 'This route has _____ traffic lights than the highway.', sentenceB: 'Dry desert soil holds far _____ moisture than loam.', note: 'Fewer for countable items; Less for uncountable quantities.' },
  { wordA: 'Flair', wordB: 'Flare', alt1: 'Flame', alt2: 'Glare', sentenceA: 'She decorated the ceramic tiles with artistic _____.', sentenceB: 'Solar storms can trigger a bright aurora _____.', note: 'Flair = stylish talent; Flare = sudden burst of light.' },
  { wordA: 'Forth', wordB: 'Fourth', alt1: 'Froth', alt2: 'North', sentenceA: 'Fresh ideas poured _____ from the design workshop.', sentenceB: 'April is the _____ month of the Gregorian year.', note: 'Forth = forward/outward; Fourth = ordinal number 4.' },
  { wordA: 'Gait', wordB: 'Gate', alt1: 'Grate', alt2: 'Bait', sentenceA: 'The marathoner kept an effortless, rhythmic _____.', sentenceB: 'Close the wooden garden _____ behind you.', note: 'Gait = walking stride; Gate = hinged barrier.' },
  { wordA: 'Grate', wordB: 'Great', alt1: 'Crate', alt2: 'Greet', sentenceA: 'Use a fine metal _____ to shred nutmeg.', sentenceB: 'Patience and curiosity foster _____ discoveries.', note: 'Grate = shred or fireplace grill; Great = notable or large.' },
  { wordA: 'Heal', wordB: 'Heel', alt1: 'Hill', alt2: 'Seal', sentenceA: 'Rest and sunlight help minor scrapes _____ swiftly.', sentenceB: 'The sprinter’s cushioned shoe _____ absorbed every stride.', note: 'Heal = recover health; Heel = back of the foot.' },
  { wordA: 'Hoard', wordB: 'Horde', alt1: 'Chord', alt2: 'Board', sentenceA: 'Squirrels bury a secret _____ of acorns before frost.', sentenceB: 'A cheerful _____ of fans filled the stadium gates.', note: 'Hoard = hidden stash; Horde = large moving crowd.' },
  { wordA: 'Idle', wordB: 'Idol', alt1: 'Idyll', alt2: 'Ideal', sentenceA: 'Never leave lab equipment running while _____ overnight.', sentenceB: 'The Olympic swimmer was an athletic _____ to kids.', note: 'Idle = inactive; Idol = admired figure.' },
  { wordA: 'Lead', wordB: 'Led', alt1: 'Lid', alt2: 'Lend', sentenceA: 'Shielded storage vaults use dense _____ panels.', sentenceB: 'Yesterday the guide _____ our group up the waterfall trail.', note: 'Lead = metal or present verb; Led = past tense of lead.' },
  { wordA: 'Lessen', wordB: 'Lesson', alt1: 'Listen', alt2: 'Loosen', sentenceA: 'Acoustic panels help _____ street noise in libraries.', sentenceB: 'Today’s geometry _____ focuses on triangle congruence.', note: 'Lessen = reduce; Lesson = instructional session.' },
  { wordA: 'Miner', wordB: 'Minor', alt1: 'Mirror', alt2: 'Manner', sentenceA: 'A safety lantern lighted the tunnel for each _____.', sentenceB: 'A _____ typo barely delayed the final edition.', note: 'Miner = underground digger; Minor = smaller/lesser.' },
  { wordA: 'Moral', wordB: 'Morale', alt1: 'Mortal', alt2: 'Mural', sentenceA: 'Every Aesop fable ends with a memorable _____.', sentenceB: 'Warm applause boosted the choir’s _____ backstage.', note: 'Moral = ethical lesson; Morale = collective confidence/spirit.' },
  { wordA: 'Naval', wordB: 'Navel', alt1: 'Novel', alt2: 'Level', sentenceA: 'Historic _____ charts mapped trade winds across oceans.', sentenceB: 'Sweet _____ oranges thrive in sunlit groves.', note: 'Naval = fleet/maritime; Navel = center point / citrus variety.' },
  { wordA: 'Pail', wordB: 'Pale', alt1: 'Peal', alt2: 'Peel', sentenceA: 'Carry cold spring water in a galvanized _____.', sentenceB: 'Winter mist painted the sky a _____ silver-blue.', note: 'Pail = bucket; Pale = light/faint in color.' },
  { wordA: 'Passed', wordB: 'Past', alt1: 'Paced', alt2: 'Paused', sentenceA: 'The express train _____ three coastal stations non-stop.', sentenceB: 'In centuries _____, navigators steered solely by stars.', note: 'Passed = verb past tense; Past = earlier time/beyond.' },
  { wordA: 'Patience', wordB: 'Patients', alt1: 'Parents', alt2: 'Patterns', sentenceA: 'Carving marble statues demands extraordinary _____.', sentenceB: 'Clinicians greeted incoming _____ with warm reassurance.', note: 'Patience = calm endurance; Patients = people receiving care.' },
  { wordA: 'Peak', wordB: 'Peek', alt1: 'Pique', alt2: 'Beak', sentenceA: 'Snow crowned the jagged volcanic _____ at dawn.', sentenceB: 'Take a quick _____ inside the observatory dome.', note: 'Peak = mountain top/summit; Peek = brief look.' },
  { wordA: 'Pedal', wordB: 'Peddle', alt1: 'Puddle', alt2: 'Petal', sentenceA: 'Push the brass sustain _____ gently while playing chords.', sentenceB: 'Market carts _____ roasted chestnuts along the avenue.', note: 'Pedal = foot lever; Peddle = sell traveling wares.' },
  { wordA: 'Personal', wordB: 'Personnel', alt1: 'Seasonal', alt2: 'External', sentenceA: 'Keep your backup recovery code in a _____ notebook.', sentenceB: 'Trained medical _____ staffed every checkpoint.', note: 'Personal = private/individual; Personnel = staff/workforce.' },
  { wordA: 'Plain', wordB: 'Plane', alt1: 'Pine', alt2: 'Plan', sentenceA: 'Wild antelopes raced across the grassy _____.', sentenceB: 'A sleek glider _____ banked silently above the ridge.', note: 'Plain = flat grassland/simple; Plane = aircraft or flat surface.' },
  { wordA: 'Pole', wordB: 'Poll', alt1: 'Pool', alt2: 'Pull', sentenceA: 'Aurora ribbons shimmer near the geomagnetic North _____.', sentenceB: 'A community _____ asked residents which tree to plant.', note: 'Pole = rod/Earth axis; Poll = survey/vote.' },
  { wordA: 'Pore', wordB: 'Pour', alt1: 'Pure', alt2: 'Pear', sentenceA: 'Scholars will _____ over ancient manuscripts in archives.', sentenceB: 'Carefully _____ warm water over the loose tea leaves.', note: 'Pore = study closely / skin opening; Pour = flow liquid.' },
  { wordA: 'Pray', wordB: 'Prey', alt1: 'Play', alt2: 'Pry', sentenceA: 'Travelers pause quietly to _____ for calm seas.', sentenceB: 'Swift owls spot nocturnal _____ in moonlit fields.', note: 'Pray = offer prayer; Prey = hunted creature.' },
  { wordA: 'Raise', wordB: 'Raze', alt1: 'Rays', alt2: 'Race', sentenceA: 'Volunteers helped _____ the canvas festival banner.', sentenceB: 'Crews carefully _____ unsafe condemned sheds before rebuilding.', note: 'Raise = lift upward; Raze = tear completely down.' },
  { wordA: 'Role', wordB: 'Roll', alt1: 'Rule', alt2: 'Pole', sentenceA: 'Enzymes play an indispensable _____ in metabolism.', sentenceB: 'Gentle ocean swells _____ along the sandy bay.', note: 'Role = part/function; Roll = revolve/cylinder/bread.' },
  { wordA: 'Scene', wordB: 'Seen', alt1: 'Seam', alt2: 'Sense', sentenceA: 'Tourists photographed the sunlit lakeside _____.', sentenceB: 'Have you _____ the comet rising before dawn?', note: 'Scene = view/setting; Seen = past participle of see.' },
  { wordA: 'Seam', wordB: 'Seem', alt1: 'Steam', alt2: 'Team', sentenceA: 'Tailors reinforced every jacket _____ with double stitching.', sentenceB: 'Distant stars _____ tiny solely because they lie light-years away.', note: 'Seam = stitched join; Seem = appear to be.' },
  { wordA: 'Shear', wordB: 'Sheer', alt1: 'Shore', alt2: 'Steer', sentenceA: 'Shepherds _____ dense wool from Highland sheep each spring.', sentenceB: 'Divers marveled at the _____ turquoise clarity of the reef.', note: 'Shear = cut/clip; Sheer = utter/steep/transparent.' },
  { wordA: 'Sole', wordB: 'Soul', alt1: 'Soil', alt2: 'Seal', sentenceA: 'Grippy rubber treads lined the hiker’s boot _____.', sentenceB: 'Folk melodies captured the joyful _____ of the region.', note: 'Sole = single or shoe bottom; Soul = spirit.' },
  { wordA: 'Tail', wordB: 'Tale', alt1: 'Tall', alt2: 'Tile', sentenceA: 'Comets trail glowing dust in a luminous solar _____.', sentenceB: 'Elders recounted a legendary _____ beside the hearth.', note: 'Tail = rear appendage/trail; Tale = story.' },
  { wordA: 'Waist', wordB: 'Waste', alt1: 'Wait', alt2: 'Weight', sentenceA: 'Tie the climbing harness snugly around your _____.', sentenceB: 'Smart recycling avoids needless _____ of aluminum.', note: 'Waist = body midsection; Waste = squander/refuse.' },
];

// 120 cleanly gradable adjectives (every one forms valid -LY, -NESS, -ER, -EST) -> 120 × 4 = 480 + 120 UN- = 600 (620..1219)
const GRADABLE_ADJ_120: string[] = [
  'BOLD', 'BRAVE', 'BRIEF', 'BRIGHT', 'BRISK', 'BROAD', 'CALM', 'CHEAP', 'CLEAN', 'CLEAR',
  'CLEVER', 'COLD', 'COOL', 'CRISP', 'DARK', 'DEEP', 'DENSE', 'DIM', 'DULL', 'EAGER',
  'EARNEST', 'EXACT', 'FAINT', 'FAIR', 'FAST', 'FIRM', 'FLAT', 'FOND', 'FRANK', 'FRESH',
  'FULL', 'GENTLE', 'GLAD', 'GRAND', 'GREAT', 'GREEN', 'GRIM', 'HARD', 'HARSH', 'HASTY',
  'HEAVY', 'HIGH', 'HUMBLE', 'KEEN', 'KIND', 'LARGE', 'LATE', 'LEAN', 'LIGHT', 'LOFTY',
  'LONG', 'LOOSE', 'LOUD', 'LOW', 'LUCID', 'MEEK', 'MILD', 'NEAT', 'NEW', 'NICE',
  'NOBLE', 'ODD', 'PALE', 'PLAIN', 'PROUD', 'PURE', 'QUICK', 'QUIET', 'RAPID', 'RARE',
  'RAW', 'RICH', 'RIPE', 'ROUGH', 'ROUND', 'RUDE', 'SAFE', 'SANE', 'SHARP', 'SHORT',
  'SHY', 'SILENT', 'SIMPLE', 'SLEEK', 'SLIM', 'SLOW', 'SMALL', 'SMART', 'SMOOTH', 'SOFT',
  'SOLID', 'SOUR', 'STALE', 'STARK', 'STEEP', 'STERN', 'STIFF', 'STILL', 'STOUT', 'STRICT',
  'STRONG', 'STURDY', 'SUBTLE', 'SURE', 'SWEET', 'SWIFT', 'TALL', 'TAME', 'TART', 'TENSE',
  'THICK', 'THIN', 'TIGHT', 'TINY', 'TOUGH', 'TRUE', 'VAGUE', 'VAIN', 'VAST', 'WARM',
];

function toAdv(adj: string): string {
  const low = adj.toLowerCase();
  if (low.endsWith('le')) return low.slice(0, -1) + 'y';
  if (low.endsWith('y') && !/[aeiou]y$/.test(low)) return low.slice(0, -1) + 'ily';
  if (low === 'true') return 'truly';
  if (low === 'full') return 'fully';
  if (low === 'dull') return 'dully';
  return `${low}ly`;
}

function toNess(adj: string): string {
  const low = adj.toLowerCase();
  if (low.endsWith('y') && low !== 'shy') return low.slice(0, -1) + 'iness';
  return `${low}ness`;
}

function toComp(adj: string, suffix: 'er' | 'est'): string {
  const low = adj.toLowerCase();
  const cDoubles = new Set(['big', 'dim', 'fat', 'flat', 'hot', 'sad', 'slim', 'thin', 'wet']);
  if (cDoubles.has(low)) return `${low}${low[low.length - 1]}${suffix}`;
  if (low.endsWith('e')) return `${low.slice(0, -1)}${suffix}`;
  if (low.endsWith('y') && !/[aeiou]y$/.test(low)) return `${low.slice(0, -1)}i${suffix}`;
  return `${low}${suffix}`;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

const OPPOSITE_ADJECTIVES_120: Array<[string, string, string]> = [
  ['Able', 'Unable', 'capable'], ['Aware', 'Unaware', 'conscious'], ['Certain', 'Uncertain', 'sure'],
  ['Clear', 'Unclear', 'transparent'], ['Common', 'Uncommon', 'frequent'], ['Equal', 'Unequal', 'matched'],
  ['Even', 'Uneven', 'level'], ['Fair', 'Unfair', 'just'], ['Familiar', 'Unfamiliar', 'known'],
  ['Fit', 'Unfit', 'suitable'], ['Happy', 'Unhappy', 'joyful'], ['Healthy', 'Unhealthy', 'well'],
  ['Just', 'Unjust', 'equitable'], ['Kind', 'Unkind', 'gentle'], ['Likely', 'Unlikely', 'probable'],
  ['Lucky', 'Unlucky', 'fortunate'], ['Natural', 'Unnatural', 'organic'], ['Necessary', 'Unnecessary', 'essential'],
  ['Official', 'Unofficial', 'formal'], ['Pleasant', 'Unpleasant', 'agreeable'], ['Popular', 'Unpopular', 'well-liked'],
  ['Real', 'Unreal', 'genuine'], ['Safe', 'Unsafe', 'protected'], ['Seen', 'Unseen', 'visible'],
  ['Stable', 'Unstable', 'steady'], ['Steady', 'Unsteady', 'firm'], ['Sure', 'Unsure', 'confident'],
  ['Tidy', 'Untidy', 'neat'], ['True', 'Untrue', 'factual'], ['Usual', 'Unusual', 'customary'],
  ['Wise', 'Unwise', 'prudent'], ['Willing', 'Unwilling', 'ready'], ['Worthy', 'Unworthy', 'deserving'],
  ['Known', 'Unknown', 'recognized'], ['Loaded', 'Unloaded', 'packed'], ['Locked', 'Unlocked', 'secured'],
  ['Broken', 'Unbroken', 'fractured'], ['Changed', 'Unchanged', 'altered'], ['Checked', 'Unchecked', 'verified'],
  ['Clean', 'Unclean', 'pure'], ['Closed', 'Unclosed', 'shut'], ['Covered', 'Uncovered', 'shielded'],
  ['Damaged', 'Undamaged', 'harmed'], ['Done', 'Undone', 'finished'], ['Dressed', 'Undressed', 'clothed'],
  ['Evened', 'Unevened', 'leveled'], ['Expected', 'Unexpected', 'anticipated'], ['Folded', 'Unfolded', 'creased'],
  ['Forgotten', 'Unforgotten', 'overlooked'], ['Guided', 'Unguided', 'steered'], ['Helpful', 'Unhelpful', 'useful'],
  ['Harmed', 'Unharmed', 'injured'], ['Heard', 'Unheard', 'audible'], ['Hurried', 'Unhurried', 'rushed'],
  ['Informed', 'Uninformed', 'briefed'], ['Invited', 'Uninvited', 'welcomed'], ['Joined', 'Unjoined', 'linked'],
  ['Limited', 'Unlimited', 'bounded'], ['Marked', 'Unmarked', 'labeled'], ['Married', 'Unmarried', 'wedded'],
  ['Matched', 'Unmatched', 'paired'], ['Mixed', 'Unmixed', 'blended'], ['Moved', 'Unmoved', 'stirred'],
  ['Named', 'Unnamed', 'titled'], ['Noticed', 'Unnoticed', 'observed'], ['Opened', 'Unopened', 'ajar'],
  ['Ordered', 'Unordered', 'sorted'], ['Paid', 'Unpaid', 'settled'], ['Planned', 'Unplanned', 'scheduled'],
  ['Tamed', 'Untamed', 'domesticated'], ['Tested', 'Untested', 'verified'], ['Tied', 'Untied', 'knotted'],
  ['Touched', 'Untouched', 'handled'], ['Trained', 'Untrained', 'coached'], ['Used', 'Unused', 'utilized'],
  ['Verified', 'Unverified', 'confirmed'], ['Wanted', 'Unwanted', 'desired'], ['Watched', 'Unwatched', 'guarded'],
  ['Active', 'Inactive', 'engaged'], ['Accurate', 'Inaccurate', 'exact'], ['Adequate', 'Inadequate', 'sufficient'],
  ['Capable', 'Incapable', 'skilled'], ['Complete', 'Incomplete', 'whole'], ['Correct', 'Incorrect', 'right'],
  ['Direct', 'Indirect', 'straight'], ['Distinct', 'Indistinct', 'clear'], ['Exact', 'Inexact', 'precise'],
  ['Finite', 'Infinite', 'bounded'], ['Formal', 'Informal', 'ceremonial'], ['Human', 'Inhuman', 'humane'],
  ['Secure', 'Insecure', 'safe'], ['Sincere', 'Insincere', 'genuine'], ['Valid', 'Invalid', 'sound'],
  ['Visible', 'Invisible', 'observable'], ['Legal', 'Illegal', 'lawful'], ['Logical', 'Illogical', 'reasoned'],
  ['Mature', 'Immature', 'grown'], ['Mobile', 'Immobile', 'movable'], ['Moral', 'Immoral', 'ethical'],
  ['Mortal', 'Immortal', 'perishable'], ['Patient', 'Impatient', 'calm'], ['Perfect', 'Imperfect', 'flawless'],
  ['Polite', 'Impolite', 'courteous'], ['Possible', 'Impossible', 'feasible'], ['Proper', 'Improper', 'fitting'],
  ['Pure', 'Impure', 'clean'], ['Regular', 'Irregular', 'uniform'], ['Relevant', 'Irrelevant', 'pertinent'],
  ['Agree', 'Disagree', 'concur'], ['Appear', 'Disappear', 'emerge'], ['Approve', 'Disapprove', 'endorse'],
  ['Connect', 'Disconnect', 'link'], ['Continue', 'Discontinue', 'persist'], ['Honest', 'Dishonest', 'truthful'],
  ['Like', 'Dislike', 'favor'], ['Loyal', 'Disloyal', 'faithful'], ['Obey', 'Disobey', 'follow'],
  ['Order', 'Disorder', 'neatness'], ['Respect', 'Disrespect', 'honor'], ['Trust', 'Distrust', 'faith'],
];

// 280 verified regular silent-E English verbs × 5 facets = 1,400 questions (1220..2619)
const REGULAR_SILENT_E_280: string[] = [
  'ACHIEVE', 'ADMIRE', 'ADORE', 'ADVANCE', 'ADVISE', 'RESIDE', 'AMAZE', 'AMUSE', 'ANALYZE', 'ANGLE',
  'ANIMATE', 'ARRANGE', 'ARRIVE', 'ASSURE', 'ATONE', 'BAKE', 'BALANCE', 'BATHE', 'BELIEVE', 'BLAME',
  'BLAZE', 'BOUNCE', 'BRAKE', 'BRAVE', 'BREATHE', 'BRIDGE', 'BROWSE', 'CAPTURE', 'CARVE', 'CAUSE',
  'CEASE', 'CHALLENGE', 'CHANGE', 'CHARGE', 'CHASE', 'CHIME', 'CIRCLE', 'CITE', 'CLOSE', 'COMBINE',
  'COMPARE', 'COMPETE', 'COMPOSE', 'COMPUTE', 'CONCEIVE', 'CONCLUDE', 'CONFIDE', 'ROTATE', 'CONFUSE', 'CONSERVE',
  'CONSUME', 'CONTINUE', 'CONVERSE', 'CONVINCE', 'CREATE', 'CRUISE', 'CURE', 'CYCLE', 'DANCE', 'DARE',
  'DECIDE', 'DECLARE', 'DECODE', 'DECREASE', 'DEDUCE', 'DEFINE', 'DELETE', 'SHARE', 'DEMOTE', 'DERIVE',
  'DESCRIBE', 'DESERVE', 'DESIRE', 'DEVISE', 'DEVOTE', 'DICTATE', 'DINE', 'DISLIKE', 'DISPLACE', 'DISPOSE',
  'DISPUTE', 'DISSOLVE', 'DIVIDE', 'DONATE', 'DOZE', 'DRAPE', 'EASE', 'EDUCATE', 'ELEVATE', 'EMBRACE',
  'EMERGE', 'EMULATE', 'ENABLE', 'ENCLOSE', 'ENDURE', 'ENGAGE', 'ENHANCE', 'ENLARGE', 'ENSURE', 'ENTICE',
  'EQUATE', 'ERASE', 'ESCAPE', 'ESTIMATE', 'EVADE', 'EVALUATE', 'EVOLVE', 'EXAMINE', 'EXCHANGE', 'EXCITE',
  'EXCLUDE', 'EXECUTE', 'EXERCISE', 'EXHALE', 'EXILE', 'EXPIRE', 'EXPLORE', 'EXPOSE', 'FADE', 'FAKE',
  'SLICE', 'FEATURE', 'FILE', 'FINANCE', 'FIRE', 'FLAME', 'FLARE', 'FORCE', 'FORGE', 'FRAME',
  'FUSE', 'GAZE', 'GENERATE', 'GLANCE', 'GLAZE', 'GLIDE', 'GRACE', 'GRADE', 'GRAZE', 'GREASE',
  'GRIEVE', 'GROOVE', 'GUIDE', 'HANDLE', 'HATE', 'HIRE', 'HOPE', 'HOSE', 'IGNITE', 'IGNORE',
  'IMAGINE', 'IMITATE', 'IMMERSE', 'IMPROVE', 'INCLUDE', 'INCREASE', 'INDICATE', 'INDUCE', 'INFLATE', 'INFLUENCE',
  'INFUSE', 'INHALE', 'INITIATE', 'INJURE', 'INQUIRE', 'INSPIRE', 'INSURE', 'INVADE', 'SMILE', 'INVOKE',
  'INVOLVE', 'ISOLATE', 'ISSUE', 'JOKE', 'JUDGE', 'JUGGLE', 'LACE', 'LEASE', 'LECTURE', 'LIBERATE',
  'LIKE', 'LINE', 'LOCATE', 'LODGE', 'LOOSE', 'LOVE', 'LURE', 'MANAGE', 'MEASURE', 'MEDIATE',
  'MERGE', 'MIGRATE', 'MIME', 'MINE', 'MINGLE', 'MINIMIZE', 'MITIGATE', 'MOBILIZE', 'MODERATE', 'SPARKLE',
  'MOTIVATE', 'MOVE', 'MUSE', 'NAME', 'NARRATE', 'NAVIGATE', 'NEGATE', 'NOTE', 'NOTICE', 'NURSE',
  'OBLIGE', 'OBSERVE', 'OPERATE', 'OPPOSE', 'ORGANIZE', 'OUTLINE', 'PACE', 'PADDLE', 'PAGE', 'PALE',
  'PARADE', 'PASTE', 'PAUSE', 'PAVE', 'PERCEIVE', 'PHASE', 'PHONE', 'PHRASE', 'PIERCE', 'PILE',
  'PINE', 'PLACE', 'PLANE', 'PLATE', 'PLEASE', 'PLEDGE', 'PLUME', 'PLUNGE', 'POISE', 'POKE',
  'POSE', 'PRACTICE', 'PRAISE', 'PRANCE', 'PRECEDE', 'PREPARE', 'PRESERVE', 'PRESIDE', 'PRESUME', 'PRICE',
  'PRIME', 'PRIZE', 'PROBE', 'PRODUCE', 'PROMISE', 'PROMOTE', 'PROPOSE', 'PROVE', 'PROVIDE', 'PROVOKE',
  'PRUNE', 'PULSE', 'PURCHASE', 'PURGE', 'PURSUE', 'PUZZLE', 'QUAKE', 'QUOTE', 'RACE', 'RAISE',
  'RATE', 'REALIZE', 'RECEIVE', 'REDUCE', 'REFINE', 'REFUSE', 'RELATE', 'RELEASE', 'RELIEVE', 'RESERVE',
];

// 600 verified regular consonant-ending verbs × 4 facets = 2,400 questions (2620..5019)
const REGULAR_CONSONANT_600: string[] = [
  'ACT', 'ADD', 'ADAPT', 'ADJUST', 'ADMIT', 'ADOPT', 'AFFIRM', 'AFFORD', 'AIM', 'ALERT',
  'ALIGN', 'ALLOW', 'ALTER', 'AMEND', 'AMOUNT', 'ANCHOR', 'ANNEX', 'ANSWER', 'APPEAL', 'APPEAR',
  'APPLAUD', 'APPOINT', 'APPROACH', 'ARREST', 'ASCEND', 'ASK', 'ASSERT', 'ASSESS', 'ASSIGN', 'ASSIST',
  'ATTAIN', 'ATTEMPT', 'ATTEND', 'ATTRACT', 'AUCTION', 'AUDIT', 'AVOID', 'AWAIT', 'AWARD', 'BACK',
  'BAIL', 'BAN', 'BAND', 'BANG', 'BANISH', 'BANK', 'BARK', 'BASH', 'BASK', 'BEAM',
  'BECKON', 'BEG', 'BELONG', 'BENEFIT', 'BILL', 'BLANCH', 'BLANKET', 'BLAST', 'BLEACH', 'BLEND',
  'BLESS', 'BLINK', 'BLOCK', 'BLOOM', 'BLOT', 'BLUR', 'BLUSH', 'BOARD', 'BOAST', 'BOIL',
  'BOLT', 'BOND', 'BOOK', 'BOOM', 'BOOST', 'BOOT', 'BORDER', 'BORROW', 'BOTHER', 'BOUND',
  'BOWL', 'BOX', 'BRANCH', 'BRAND', 'BREW', 'BRICK', 'BROADEN', 'BROIL', 'BRUSH', 'BUCK',
  'BUDGET', 'BUFFER', 'BUMP', 'BUNCH', 'BUNK', 'BURDEN', 'BURN', 'BURP', 'BUSH', 'BUST',
  'BUTTON', 'BUZZ', 'CALL', 'CALM', 'CAMP', 'CANCEL', 'CAP', 'CARD', 'CART', 'CASH',
  'CHIP', 'CAULK', 'CAUTION', 'CEMENT', 'CENTER', 'CHAIN', 'CHAIR', 'CHALK', 'CHAMP', 'CHANT',
  'CHARM', 'CHART', 'CHAT', 'CHECK', 'CHEER', 'CHEW', 'CHILL', 'CHIRP', 'CHOP', 'CHUCK',
  'CHURN', 'CLAIM', 'CLAMP', 'CLANG', 'CLANK', 'CLAP', 'CLASH', 'CLASP', 'CLASS', 'CLAW',
  'CLEAN', 'CLEAR', 'CLENCH', 'CLICK', 'CLIMB', 'CLINCH', 'CLINK', 'CLIP', 'CLOAK', 'CLOCK',
  'CLOG', 'CLOUD', 'CLOWN', 'CLUB', 'CLUCK', 'CLUMP', 'CLUTCH', 'COACH', 'COAST', 'COAT',
  'COAX', 'COIL', 'COIN', 'COLOR', 'COMB', 'COMBAT', 'COMFORT', 'COMMAND', 'COMMENT', 'COMMIT',
  'COMPACT', 'COMPEL', 'CHARTER', 'CONCEAL', 'CONCERN', 'CONCUR', 'CONDUCT', 'CONFER', 'CONFESS', 'CONNECT',
  'CONSENT', 'CONSIST', 'CONSULT', 'CONTAIN', 'CONTENT', 'CONTEST', 'CONTRACT', 'CONTRAST', 'CONTROL', 'CONVERT',
  'CONVEY', 'CONVICT', 'COOK', 'COOL', 'COOP', 'CORD', 'CORK', 'CORN', 'CORRECT', 'COUGH',
  'COUNT', 'COUNTER', 'COUPON', 'COURT', 'COVER', 'CRACK', 'CRAFT', 'CRAM', 'CRAMP', 'CRANK',
  'CRASH', 'CRAWL', 'CREAK', 'CREAM', 'CREDIT', 'CREST', 'CRIMP', 'CRISP', 'CROAK', 'CROOK',
  'CROP', 'CROSS', 'CROUCH', 'CROWD', 'CROWN', 'CRUNCH', 'CRUSH', 'CRUST', 'CUFF', 'CURL',
  'CUSTOM', 'DAM', 'DAMP', 'DAMPEN', 'DARKEN', 'DARN', 'DART', 'DASH', 'DAUB', 'DAWN',
  'DEBIT', 'DECAY', 'DECK', 'DEEM', 'DEEPEN', 'DEFEAT', 'DEFEND', 'DEFER', 'DEFLECT', 'DELAY',
  'DELIGHT', 'DELIVER', 'DEMAND', 'DENT', 'DEPEND', 'DEPICT', 'DEPLOY', 'DEPOSIT', 'DESCEND', 'DESIGN',
  'DETAIL', 'DETECT', 'DETOUR', 'DEVELOP', 'DEVOUR', 'DIAL', 'DIM', 'DIP', 'DIRECT', 'DISCARD',
  'DISCUSS', 'DISH', 'DITCH', 'DOCK', 'DON', 'DOOM', 'DOT', 'DOUBT', 'DRAFT', 'DRAG',
  'DRAIN', 'DREAD', 'DREAM', 'DRENCH', 'DRESS', 'DRIFT', 'DRILL', 'DRIP', 'DROP', 'DROWN',
  'DRUM', 'DUCK', 'DULL', 'DUMP', 'DUNK', 'DUST', 'EARN', 'EDIT', 'EFFECT', 'ELECT',
  'EMBARK', 'EMBED', 'EMIT', 'EMPLOY', 'ENACT', 'END', 'ENDOW', 'ENJOY', 'ENLIST', 'ENRICH',
  'ENROLL', 'ENTER', 'ENTRAP', 'EQUIP', 'ERECT', 'ERR', 'ESCORT', 'ETCH', 'EVEN', 'EXACT',
  'EXALT', 'EXCEED', 'EXCEL', 'EXERT', 'EXHIBIT', 'EXIT', 'EXPAND', 'EXPECT', 'EXPEL', 'EXPEND',
  'EXPLAIN', 'EXPORT', 'EXTEND', 'EXTRACT', 'FAIL', 'FAINT', 'FAN', 'FARM', 'FAST', 'FASTEN',
  'FEAR', 'FEAST', 'FEIGN', 'FEND', 'FETCH', 'FILL', 'FILM', 'FILTER', 'FINISH', 'FIRM',
  'FISH', 'FIX', 'FLAG', 'FLANK', 'FLAP', 'FLASH', 'FLAUNT', 'FLAW', 'FLAY', 'FLEX',
  'FLICK', 'FLINCH', 'FLIP', 'FLIRT', 'FLOAT', 'FLOCK', 'FLOOD', 'FLOOR', 'FLOP', 'FLOUR',
  'FLOW', 'FLOWER', 'FLUFF', 'FLUNK', 'FLUSH', 'FLUTTER', 'FOAM', 'FOCUS', 'FOIL', 'FOLD',
  'FOLLOW', 'FOOL', 'FOOT', 'FORD', 'FORK', 'FORM', 'FOUND', 'FRAY', 'FRESHEN', 'FRET',
  'FRIGHTEN', 'FRISK', 'FROST', 'FROWN', 'FUEL', 'FULFILL', 'FUND', 'FUNNEL', 'FURL', 'FUSS',
  'GAIN', 'GALLOP', 'GARDEN', 'GARNISH', 'GASH', 'GASP', 'GATHER', 'GAWK', 'GEAR', 'GEL',
  'GIFT', 'GILD', 'GIRD', 'GLEAM', 'GLEAN', 'GLINT', 'GLISTEN', 'GLITTER', 'GLOAT', 'GLOOM',
  'GLOSS', 'GLOW', 'GNASH', 'GNAW', 'GOAD', 'GOLF', 'GOWN', 'GRAB', 'GRAFT', 'GRAIN',
  'GRANT', 'GRASP', 'GREET', 'GRILL', 'GRIN', 'GRIP', 'GROAN', 'GROOM', 'GROUP', 'GROWL',
  'GRUB', 'GRUNT', 'GUARD', 'GUESS', 'GULP', 'GUSH', 'GUST', 'HACK', 'HAIL', 'HALT',
  'HAMMER', 'HAND', 'HAPPEN', 'HARBOR', 'HARDEN', 'HARM', 'HARNESS', 'HARP', 'HARVEST', 'HASH',
  'HATCH', 'HAUL', 'HAUNT', 'HAWK', 'HEAD', 'HEAL', 'HEAP', 'HEAT', 'HEED', 'HEEL',
  'HEFT', 'HELP', 'HERD', 'HINDER', 'HINT', 'HISS', 'HITCH', 'HOARD', 'HOAX', 'HOIST',
  'HOLLER', 'HONK', 'HONOR', 'HOOD', 'HOOK', 'HOOP', 'HOOT', 'HOP', 'HOST', 'HOUND',
  'HOVER', 'HOWL', 'HUFF', 'HUG', 'HULL', 'HUM', 'HUMP', 'HUNCH', 'HUNT', 'HURL',
  'HUSH', 'HUSK', 'IMPACT', 'IMPART', 'IMPLANT', 'IMPORT', 'IMPRESS', 'IMPRINT', 'INCH', 'INDEX',
  'INFECT', 'INFEST', 'INFLECT', 'INFORM', 'INJECT', 'INK', 'INSERT', 'INSIST', 'INSPECT', 'INSTALL',
  'INSTRUCT', 'INSULT', 'INTEND', 'INTERACT', 'INTEREST', 'INTERN', 'INVENT', 'INVEST', 'IRON', 'ITCH',
  'JAB', 'JACK', 'JAIL', 'JAM', 'JAR', 'JAUNT', 'JEER', 'JELL', 'JERK', 'JEST',
  'JIG', 'JILT', 'JINX', 'JOG', 'JOIN', 'JOLT', 'JOT', 'JOURNEY', 'JOUST', 'JUMP',
  'KICK', 'KILL', 'KISS', 'KNEAD', 'KNIT', 'KNOCK', 'KNOT', 'LABEL', 'LABOR', 'LACK',
  'LAG', 'LAND', 'LAP', 'LARK', 'LASH', 'LAST', 'LATCH', 'LAUD', 'LAUGH', 'LAUNCH',
  'LAYER', 'LEAK', 'LEAN', 'LEAP', 'LEARN', 'LEASH', 'LENGTHEN', 'LETTER', 'LEVEL', 'LICK',
  'LIFT', 'LIGHTEN', 'LILT', 'LIMIT', 'LIMP', 'LINGER', 'LINK', 'LISP', 'LIST', 'LISTEN',
  'LITTER', 'LOAD', 'LOAN', 'LOCK', 'LOFT', 'LOG', 'LOOK', 'LOOM', 'LOOP', 'LOOT',
];

function doubleLastIfCVC(verb: string): string {
  const low = verb.toLowerCase();
  const doubles = new Set([
    'admit', 'ban', 'beg', 'blot', 'blur', 'chat', 'chop', 'clap', 'clip', 'clog', 'club',
    'commit', 'compel', 'concur', 'control', 'cram', 'crop', 'dam', 'dim', 'dip', 'don',
    'dot', 'drag', 'drip', 'drop', 'drum', 'emit', 'entrap', 'equip', 'excel', 'expel',
    'fan', 'flag', 'flap', 'flip', 'flop', 'fret', 'grab', 'grin', 'grip', 'grub', 'hop',
    'hug', 'hum', 'jab', 'jam', 'jar', 'jog', 'jot', 'knit', 'knot', 'lag', 'lap', 'log',
  ]);
  if (doubles.has(low)) return `${low}${low[low.length - 1]}`;
  return low;
}

const TOPIC_WORDS_FLAT: Array<{ topic: string; word: string }> = (() => {
  const seen = new Set<string>();
  const rows: Array<{ topic: string; word: string }> = [];
  for (const bank of WORLD_TOPICS_SWIPE_BANKS) {
    for (const w of bank.words) {
      const clean = w.trim().toUpperCase();
      if (!seen.has(clean)) {
        seen.add(clean);
        rows.push({ topic: bank.topic, word: clean });
      }
    }
  }
  return rows;
})();

const ALL_TOPIC_NAMES = WORLD_TOPICS_SWIPE_BANKS.map((b) => b.topic);

export function getVocabularyQuestionAt(rawIndex: number, rng: () => number): ChoiceBankQuestion {
  const idx = ((Math.floor(rawIndex) % VOCABULARY_BANK_SIZE) + VOCABULARY_BANK_SIZE) % VOCABULARY_BANK_SIZE;

  // Band A (0..319): 80 Academic SAT/GRE entries × 4 facets
  if (idx < 320) {
    const eIdx = idx % ACADEMIC_VOCAB_80.length;
    const facet = Math.floor(idx / ACADEMIC_VOCAB_80.length);
    const entry = ACADEMIC_VOCAB_80[eIdx];
    const others = [
      ACADEMIC_VOCAB_80[(eIdx + 7) % 80],
      ACADEMIC_VOCAB_80[(eIdx + 23) % 80],
      ACADEMIC_VOCAB_80[(eIdx + 41) % 80],
    ];
    if (facet === 0) {
      const { options, answerIndex } = makeChoice(
        entry.word,
        others.map((o) => o.word),
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which vocabulary word means "${entry.def}"?`,
        options,
        answerIndex,
        hint: `Starts with "${entry.word[0]}". Synonym: ${entry.syn}.`,
        explanation: `${entry.word} means ${entry.def}.`,
      };
    }
    if (facet === 1) {
      const { options, answerIndex } = makeChoice(
        entry.syn,
        others.map((o) => o.syn),
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which word is closest in meaning (synonym) to "${entry.word.toLowerCase()}"?`,
        options,
        answerIndex,
        hint: `Think: "${entry.def}".`,
        explanation: `"${entry.word}" is synonymous with "${entry.syn}" (${entry.def}).`,
      };
    }
    if (facet === 2) {
      const { options, answerIndex } = makeChoice(
        entry.ant,
        [entry.syn, others[0].ant, others[1].ant],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Choose the best antonym (opposite) for "${entry.word.toLowerCase()}":`,
        options,
        answerIndex,
        hint: `"${entry.word}" means "${entry.def}".`,
        explanation: `Since ${entry.word} means "${entry.def}", its opposite is ${entry.ant}.`,
      };
    }
    const { options, answerIndex } = makeChoice(
      entry.word.toLowerCase(),
      others.map((o) => o.word.toLowerCase()),
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Complete the sentence with the sharpest word: "${entry.cloze}"`,
      options,
      answerIndex,
      hint: `Meaning needed: ${entry.def}.`,
      explanation: `"${entry.word.toLowerCase()}" fits cleanly (${entry.def}).`,
    };
  }

  // Band B (320..499): 60 Classical Roots × 3 facets = 180
  if (idx < 500) {
    const k = idx - 320;
    const rIdx = k % CLASSICAL_ROOTS_60.length;
    const facet = Math.floor(k / CLASSICAL_ROOTS_60.length);
    const root = CLASSICAL_ROOTS_60[rIdx];
    const others = [
      CLASSICAL_ROOTS_60[(rIdx + 5) % 60],
      CLASSICAL_ROOTS_60[(rIdx + 17) % 60],
      CLASSICAL_ROOTS_60[(rIdx + 31) % 60],
    ];
    if (facet === 0) {
      const { options, answerIndex } = makeChoice(
        cap(root.meaning),
        others.map((o) => cap(o.meaning)),
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `In word origins, what does the ${root.origin} root "${root.affix}" mean?`,
        options,
        answerIndex,
        hint: `Think of the example word "${root.example}".`,
        explanation: `The ${root.origin} element "${root.affix}" means "${root.meaning}" (as in ${root.example}).`,
      };
    }
    if (facet === 1) {
      const { options, answerIndex } = makeChoice(
        root.example,
        others.map((o) => o.example),
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which English word is built directly from the ${root.origin} root "${root.affix}" (${root.meaning})?`,
        options,
        answerIndex,
        hint: `Look for the root "${root.affix.replace(/[^a-zA-Z]/g, '')}".`,
        explanation: `${root.example} comes from ${root.origin} "${root.affix}" meaning ${root.meaning}.`,
      };
    }
    const { options, answerIndex } = makeChoice(
      cap(root.derivedMeaning),
      others.map((o) => cap(o.derivedMeaning)),
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Given "${root.affix}" means "${root.meaning}", what does "${root.derived}" primarily express?`,
      options,
      answerIndex,
      hint: `Connect "${root.meaning}" with the base "${root.derived}".`,
      explanation: `${root.derived} relates to: ${root.derivedMeaning}.`,
    };
  }

  // Band C (500..619): 60 Confusable Word Pairs × 2 = 120
  if (idx < 620) {
    const k = idx - 500;
    const pIdx = k % CONFUSABLE_PAIRS_60.length;
    const facet = Math.floor(k / CONFUSABLE_PAIRS_60.length);
    const pair = CONFUSABLE_PAIRS_60[pIdx];
    const correct = facet === 0 ? pair.wordA : pair.wordB;
    const sentence = facet === 0 ? pair.sentenceA : pair.sentenceB;
    const { options, answerIndex } = makeChoice(
      correct.toLowerCase(),
      [
        (facet === 0 ? pair.wordB : pair.wordA).toLowerCase(),
        pair.alt1.toLowerCase(),
        pair.alt2.toLowerCase(),
      ],
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Choose the precise word for the blank: "${sentence}"`,
      options,
      answerIndex,
      hint: pair.note,
      explanation: `${correct}: ${pair.note}`,
    };
  }

  // Band D (620..1219): 120 Gradable Adjectives × 4 (480) + 120 Prefix Opposites (120) = 600
  if (idx < 1220) {
    const k = idx - 620;
    if (k < 480) {
      const aIdx = k % 120;
      const facet = Math.floor(k / 120);
      const adj = GRADABLE_ADJ_120[aIdx];
      const low = adj.toLowerCase();
      if (facet === 0) {
        const ans = cap(toAdv(adj));
        const { options, answerIndex } = makeChoice(
          ans,
          [cap(`${low}ness`), cap(`${low}ity`), cap(toComp(adj, 'est'))],
          rng,
        );
        return {
          id: `voc-${idx}`,
          prompt: `Which word is the standard adverb form derived from "${low}"?`,
          options,
          answerIndex,
          hint: 'Adverbs often end in -ly.',
          explanation: `${ans} is the adverb modifying an action done in a ${low} manner.`,
        };
      }
      if (facet === 1) {
        const ans = cap(toNess(adj));
        const { options, answerIndex } = makeChoice(
          ans,
          [cap(toAdv(adj)), cap(toComp(adj, 'er')), cap(`${low}ful`)],
          rng,
        );
        return {
          id: `voc-${idx}`,
          prompt: `Which abstract noun expresses the quality or state of being "${low}"?`,
          options,
          answerIndex,
          hint: 'Look for the -ness noun suffix.',
          explanation: `${ans} names the state or quality of being ${low}.`,
        };
      }
      if (facet === 2) {
        const ans = cap(toComp(adj, 'er'));
        const { options, answerIndex } = makeChoice(
          ans,
          [cap(toComp(adj, 'est')), cap(toAdv(adj)), cap(toNess(adj))],
          rng,
        );
        return {
          id: `voc-${idx}`,
          prompt: `Which comparative adjective form means "more ${low}"?`,
          options,
          answerIndex,
          hint: 'Comparatives end in -er.',
          explanation: `${ans} compares two things ("more ${low} than").`,
        };
      }
      const ans = cap(toComp(adj, 'est'));
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(toComp(adj, 'er')), cap(toAdv(adj)), cap(toNess(adj))],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which superlative adjective form means "the most ${low}"?`,
        options,
        answerIndex,
        hint: 'Superlatives end in -est.',
        explanation: `${ans} expresses the highest degree ("the most ${low}").`,
      };
    }

    const oppIdx = k - 480;
    const [base, opp, gloss] = OPPOSITE_ADJECTIVES_120[oppIdx];
    const otherOpp1 = OPPOSITE_ADJECTIVES_120[(oppIdx + 19) % 120][1];
    const otherOpp2 = OPPOSITE_ADJECTIVES_120[(oppIdx + 47) % 120][1];
    const { options, answerIndex } = makeChoice(
      opp,
      [base, otherOpp1, otherOpp2],
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Which prefixed word forms the direct opposite of "${base.toLowerCase()}" (${gloss})?`,
      options,
      answerIndex,
      hint: `Add the negative prefix onto "${base.toLowerCase()}".`,
      explanation: `${opp} is the standard negative opposite of ${base}.`,
    };
  }

  // Band E (1220..2619): 280 Regular Silent-E Verbs × 5 facets = 1,400
  if (idx < 2620) {
    const k = idx - 1220;
    const vIdx = k % REGULAR_SILENT_E_280.length;
    const facet = Math.floor(k / REGULAR_SILENT_E_280.length);
    const verb = REGULAR_SILENT_E_280[vIdx];
    const low = verb.toLowerCase();
    const stem = low.slice(0, -1);

    if (facet === 0) {
      const ans = cap(`${stem}ed`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${stem}ing`), cap(`${low}s`), cap(`${stem}eed`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which word is the correctly spelled past tense of "${low}"?`,
        options,
        answerIndex,
        hint: `Silent-e verbs drop one e before -ed.`,
        explanation: `${ans} is the regular past-tense form of "${low}".`,
      };
    }
    if (facet === 1) {
      const ans = cap(`${stem}ing`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${low}ing`), cap(`${stem}ed`), cap(`${stem}er`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which spelling correctly forms the continuous "-ing" participle of "${low}"?`,
        options,
        answerIndex,
        hint: `Drop the final silent "e" before adding "-ing".`,
        explanation: `Drop the silent e in "${low}" to spell "${ans.toLowerCase()}".`,
      };
    }
    if (facet === 2) {
      const ans = cap(`${low}s`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${stem}es`), cap(`${stem}ed`), cap(`${stem}ing`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Select the third-person singular present verb for "she ___" using "${low}":`,
        options,
        answerIndex,
        hint: `Simply add -s to "${low}".`,
        explanation: `"She ${ans.toLowerCase()}" uses the third-person singular -s form.`,
      };
    }
    if (facet === 3) {
      const ans = cap(`re${low}`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`un${low}`), cap(`dis${low}`), cap(`pre${low}`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which prefixed verb means "to ${low} again"?`,
        options,
        answerIndex,
        hint: `The prefix "re-" means again.`,
        explanation: `"${ans}" combines "re-" (again) with "${low}".`,
      };
    }
    const ans = cap(`${stem}er`);
    const { options, answerIndex } = makeChoice(
      ans,
      [cap(`${stem}ed`), cap(`${stem}ing`), cap(`${low}d`)],
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Which word refers to one who or that which "${low}s"?`,
      options,
      answerIndex,
      hint: `Look for the agent noun suffix -er.`,
      explanation: `${ans} is the agent noun derived from the verb "${low}".`,
    };
  }

  // Band F (2620..5019): 600 Regular Consonant Verbs × 4 facets = 2,400
  if (idx < 5020) {
    const k = idx - 2620;
    const vIdx = k % REGULAR_CONSONANT_600.length;
    const facet = Math.floor(k / REGULAR_CONSONANT_600.length);
    const verb = REGULAR_CONSONANT_600[vIdx];
    const low = verb.toLowerCase();
    const dbl = doubleLastIfCVC(verb);
    const thirdPerson = /(?:s|sh|ch|x|z)$/i.test(low) ? `${low}es` : `${low}s`;

    if (facet === 0) {
      const ans = cap(`${dbl}ed`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${dbl}ing`), cap(thirdPerson), cap(`re${low}`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `What is the correct regular past-tense form of the verb "${low}"?`,
        options,
        answerIndex,
        hint: `Ends with past-tense -ed.`,
        explanation: `"${ans.toLowerCase()}" is the past tense of "${low}".`,
      };
    }
    if (facet === 1) {
      const ans = cap(`${dbl}ing`);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${dbl}ed`), cap(thirdPerson), cap(`re${low}`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Which form completes "They are actively ___" using "${low}"?`,
        options,
        answerIndex,
        hint: `Use the present participle ending in -ing.`,
        explanation: `"They are actively ${ans.toLowerCase()}" requires the -ing participle.`,
      };
    }
    if (facet === 2) {
      const ans = cap(thirdPerson);
      const { options, answerIndex } = makeChoice(
        ans,
        [cap(`${dbl}ed`), cap(`${dbl}ing`), cap(`${low}er`)],
        rng,
      );
      return {
        id: `voc-${idx}`,
        prompt: `Choose the singular present-tense verb for "It ___" from "${low}":`,
        options,
        answerIndex,
        hint: `Third-person singular takes -s or -es.`,
        explanation: `"It ${ans.toLowerCase()}" uses the singular present ending.`,
      };
    }
    const ans = cap(`re${low}`);
    const { options, answerIndex } = makeChoice(
      ans,
      [cap(`${dbl}ed`), cap(`${dbl}ing`), cap(thirdPerson)],
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `Using a prefix meaning "again", which word means "to ${low} anew"?`,
      options,
      answerIndex,
      hint: `Attach "re-" at the start of "${low}".`,
      explanation: `${ans} means to ${low} again or anew.`,
    };
  }

  // Band G (5020..6199): 1,180 Subject-Domain & Word-Scope Lexical Questions
  const k = idx - 5020;
  const totalWords = TOPIC_WORDS_FLAT.length; // ~700+ unique topic words
  if (k < totalWords) {
    const item = TOPIC_WORDS_FLAT[k];
    const wrongTopics = ALL_TOPIC_NAMES.filter((t) => t !== item.topic);
    const { options, answerIndex } = makeChoice(
      item.topic,
      [
        wrongTopics[(k * 3 + 1) % wrongTopics.length],
        wrongTopics[(k * 5 + 4) % wrongTopics.length],
        wrongTopics[(k * 7 + 9) % wrongTopics.length],
      ],
      rng,
    );
    return {
      id: `voc-${idx}`,
      prompt: `The English vocabulary word "${cap(item.word)}" belongs primarily to which subject area?`,
      options,
      answerIndex,
      hint: `Consider where you encounter the term "${cap(item.word)}".`,
      explanation: `"${cap(item.word)}" is key vocabulary in ${item.topic}.`,
    };
  }

  const m = k - totalWords; // 0..~476 remaining up to 6199
  const item = TOPIC_WORDS_FLAT[m % totalWords];
  const wrongWords: Array<{ topic: string; word: string }> = [];
  const usedWrong = new Set<string>([item.word]);
  let step = 0;
  while (wrongWords.length < 3 && step < 40) {
    step++;
    const cand = TOPIC_WORDS_FLAT[(m * 11 + step * 37 + 19) % totalWords];
    if (!usedWrong.has(cand.word) && cand.topic !== item.topic) {
      usedWrong.add(cand.word);
      wrongWords.push(cand);
    }
  }

  const cluePrefix = item.word.slice(0, 2);
  const clueEnd = item.word[item.word.length - 1];
  const { options, answerIndex } = makeChoice(
    cap(item.word),
    wrongWords.map((x) => cap(x.word)),
    rng,
  );
  return {
    id: `voc-${idx}`,
    prompt: `Which ${item.word.length}-letter term ("${cluePrefix}…${clueEnd}") fits the topic "${item.topic}"?`,
    options,
    answerIndex,
    hint: `Starts with "${cluePrefix}" and ends with "${clueEnd}".`,
    explanation: `${cap(item.word)} is a ${item.word.length}-letter term in ${item.topic}.`,
  };
}

export function pickVocabularyQuestions(
  level: number,
  count: number,
  rng: () => number,
): ChoiceBankQuestion[] {
  const chosen = new Set<number>();
  const results: ChoiceBankQuestion[] = [];

  // Always include at least one rich academic/root/confusable card in every level
  const anchorIdx =
    level <= 150
      ? Math.floor(rng() * 620)
      : level <= 500
        ? Math.floor(rng() * 320)
        : Math.floor(rng() * 500);
  chosen.add(anchorIdx);
  results.push(getVocabularyQuestionAt(anchorIdx, rng));

  // Scale bank pool depth progressively from early levels up to all 6,200 items
  const bandMax =
    level <= 80
      ? 2200
      : level <= 300
        ? 4200
        : VOCABULARY_BANK_SIZE;

  while (results.length < count) {
    const idx = Math.floor(rng() * bandMax);
    if (!chosen.has(idx)) {
      chosen.add(idx);
      results.push(getVocabularyQuestionAt(idx, rng));
    }
  }
  return shuffleDet(results, rng);
}
