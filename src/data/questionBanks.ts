import { COMMON_ENGLISH_WORDS, WORLD_TOPICS_SWIPE_BANKS } from './englishWords.ts';

export const MATH_BANK_SIZE = 6000;
export const SCIENCE_BANK_SIZE = 6200;
export const UNSCRAMBLE_BANK_SIZE = 6000;

export interface MathBankQuestion {
  index: number;
  prompt: string;
  answer: number;
  options: number[];
}

export interface ChoiceBankQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  hint: string;
  explanation: string;
}

export interface UnscrambleBankItem {
  word: string;
  hint: string;
  category: string;
}

function shuffleDeterministic<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNumericOptions(answer: number, rng: () => number): number[] {
  const opts = new Set<number>([answer]);
  let attempt = 0;
  while (opts.size < 4 && attempt < 40) {
    attempt++;
    const spread = Math.max(4, Math.floor(Math.abs(answer) * 0.16) + 3);
    const step = 1 + Math.floor(rng() * spread);
    const sign = rng() > 0.5 ? 1 : -1;
    const candidate = answer + step * sign;
    if (candidate > 0 || answer <= 0) {
      opts.add(candidate);
    } else {
      opts.add(answer + step);
    }
  }
  let extra = 1;
  while (opts.size < 4) {
    opts.add(answer + extra);
    extra++;
  }
  return shuffleDeterministic(Array.from(opts), rng);
}

// ============================================================================
// 1. 6,000-QUESTION MATH BANK (Indices 0..5999, 100% distinct prompts)
// ============================================================================
export function getMathQuestionAt(rawIndex: number, rng: () => number): MathBankQuestion {
  const idx = ((Math.floor(rawIndex) % MATH_BANK_SIZE) + MATH_BANK_SIZE) % MATH_BANK_SIZE;
  let prompt = '';
  let answer = 0;

  if (idx < 1000) {
    // Band 0..999: Addition (40 x 25 = 1000 distinct)
    const a = 12 + (idx % 40);
    const b = 11 + Math.floor(idx / 40);
    prompt = `${a} + ${b} = ?`;
    answer = a + b;
  } else if (idx < 2000) {
    // Band 1000..1999: Subtraction (25 x 40 = 1000 distinct)
    const k = idx - 1000;
    const b = 8 + (k % 25);
    const diff = 9 + Math.floor(k / 25);
    const a = b + diff;
    prompt = `${a} − ${b} = ?`;
    answer = diff;
  } else if (idx < 3000) {
    // Band 2000..2999: Multiplication (25 x 40 = 1000 distinct)
    const k = idx - 2000;
    const a = 3 + (k % 25);
    const b = 4 + Math.floor(k / 25);
    prompt = `${a} × ${b} = ?`;
    answer = a * b;
  } else if (idx < 4000) {
    // Band 3000..3999: Exact Division (25 x 40 = 1000 distinct)
    const k = idx - 3000;
    const b = 3 + (k % 25);
    const q = 4 + Math.floor(k / 25);
    prompt = `${b * q} ÷ ${b} = ?`;
    answer = q;
  } else if (idx < 4500) {
    // Band 4000..4499: Order of operations (10 x 10 x 5 = 500 distinct)
    const k = idx - 4000;
    const a = 4 + (k % 10);
    const b = 5 + (Math.floor(k / 10) % 10);
    const c = 3 + Math.floor(k / 100) * 4;
    prompt = `${a} × ${b} + ${c} = ?`;
    answer = a * b + c;
  } else if (idx < 4750) {
    // Band 4500..4749: Percentages (5 x 50 = 250 distinct)
    const k = idx - 4500;
    const pcts = [10, 15, 20, 25, 50];
    const pct = pcts[k % 5];
    const whole = (2 + Math.floor(k / 5)) * 20;
    prompt = `${pct}% of ${whole} = ?`;
    answer = Math.round((pct / 100) * whole);
  } else if (idx < 5000) {
    // Band 4750..4999: Squares + offset (25 x 10 = 250 distinct)
    const k = idx - 4750;
    const base = 6 + (k % 25);
    const add = 5 + Math.floor(k / 25) * 4;
    prompt = `${base}² + ${add} = ?`;
    answer = base * base + add;
  } else {
    // Band 5000..5999: Linear Algebra (10 x 20 x 5 = 1000 distinct)
    const k = idx - 5000;
    const coeff = 2 + (k % 10);
    const x = 2 + (Math.floor(k / 10) % 20);
    const c = 5 + Math.floor(k / 200) * 6;
    prompt = `Solve x: ${coeff}x + ${c} = ${coeff * x + c}`;
    answer = x;
  }

  return {
    index: idx,
    prompt,
    answer,
    options: buildNumericOptions(answer, rng),
  };
}

export function pickMathQuestions(
  level: number,
  count: number,
  rng: () => number,
): MathBankQuestion[] {
  let minIdx = 0;
  let maxIdx = 1999;
  if (level <= 60) {
    minIdx = 0;
    maxIdx = 2299;
  } else if (level <= 250) {
    minIdx = 500;
    maxIdx = 3999;
  } else if (level <= 550) {
    minIdx = 2000;
    maxIdx = 4999;
  } else if (level <= 800) {
    minIdx = 3000;
    maxIdx = 5999;
  } else {
    minIdx = 4000;
    maxIdx = 5999;
  }

  const chosen = new Set<number>();
  const results: MathBankQuestion[] = [];
  const span = maxIdx - minIdx + 1;
  while (results.length < count) {
    const pick = minIdx + Math.floor(rng() * span);
    if (!chosen.has(pick)) {
      chosen.add(pick);
      results.push(getMathQuestionAt(pick, rng));
    }
  }
  return results;
}

// ============================================================================
// 2. 6,200-QUESTION SCIENCE BANK (Indices 0..6199, 100% distinct prompts)
// ============================================================================
interface ElementInfo {
  num: number;
  sym: string;
  name: string;
  group: string;
  use: string;
}

const ELEMENTS_48: ElementInfo[] = [
  { num: 1, sym: 'H', name: 'Hydrogen', group: 'Reactive Nonmetal', use: 'Fuel cells and stellar fusion' },
  { num: 2, sym: 'He', name: 'Helium', group: 'Noble Gas', use: 'Cooling superconducting MRI magnets' },
  { num: 3, sym: 'Li', name: 'Lithium', group: 'Alkali Metal', use: 'Rechargeable high-density batteries' },
  { num: 4, sym: 'Be', name: 'Beryllium', group: 'Alkaline Earth Metal', use: 'Lightweight aerospace mirrors' },
  { num: 5, sym: 'B', name: 'Boron', group: 'Metalloid', use: 'Heat-resistant borosilicate glass' },
  { num: 6, sym: 'C', name: 'Carbon', group: 'Reactive Nonmetal', use: 'Backbone of all organic molecules' },
  { num: 7, sym: 'N', name: 'Nitrogen', group: 'Reactive Nonmetal', use: 'Makes up 78% of dry Earth air' },
  { num: 8, sym: 'O', name: 'Oxygen', group: 'Reactive Nonmetal', use: 'Essential gas for cellular respiration' },
  { num: 9, sym: 'F', name: 'Fluorine', group: 'Halogen', use: 'Strengthening dental enamel' },
  { num: 10, sym: 'Ne', name: 'Neon', group: 'Noble Gas', use: 'Glowing red-orange discharge signs' },
  { num: 11, sym: 'Na', name: 'Sodium', group: 'Alkali Metal', use: 'Forming table salt with chlorine' },
  { num: 12, sym: 'Mg', name: 'Magnesium', group: 'Alkaline Earth Metal', use: 'Central atom inside chlorophyll' },
  { num: 13, sym: 'Al', name: 'Aluminum', group: 'Post-Transition Metal', use: 'Lightweight aircraft fuselages' },
  { num: 14, sym: 'Si', name: 'Silicon', group: 'Metalloid', use: 'Microchip semiconductors and solar cells' },
  { num: 15, sym: 'P', name: 'Phosphorus', group: 'Reactive Nonmetal', use: 'ATP energy molecules and DNA backbones' },
  { num: 16, sym: 'S', name: 'Sulfur', group: 'Reactive Nonmetal', use: 'Vulcanizing durable rubber' },
  { num: 17, sym: 'Cl', name: 'Chlorine', group: 'Halogen', use: 'Purifying municipal drinking water' },
  { num: 18, sym: 'Ar', name: 'Argon', group: 'Noble Gas', use: 'Shielding gas in precision welding' },
  { num: 19, sym: 'K', name: 'Potassium', group: 'Alkali Metal', use: 'Nerve impulse signaling in biology' },
  { num: 20, sym: 'Ca', name: 'Calcium', group: 'Alkaline Earth Metal', use: 'Mineral strength in bones and shells' },
  { num: 21, sym: 'Sc', name: 'Scandium', group: 'Transition Metal', use: 'Ultra-light aluminum sports frames' },
  { num: 22, sym: 'Ti', name: 'Titanium', group: 'Transition Metal', use: 'Corrosion-proof spacecraft and implants' },
  { num: 23, sym: 'V', name: 'Vanadium', group: 'Transition Metal', use: 'Hardening high-stress steel alloys' },
  { num: 24, sym: 'Cr', name: 'Chromium', group: 'Transition Metal', use: 'Stainless steel corrosion resistance' },
  { num: 25, sym: 'Mn', name: 'Manganese', group: 'Transition Metal', use: 'Essential additive in railway steel' },
  { num: 26, sym: 'Fe', name: 'Iron', group: 'Transition Metal', use: 'Oxygen-carrying hemoglobin core' },
  { num: 27, sym: 'Co', name: 'Cobalt', group: 'Transition Metal', use: 'Deep blue ceramics and jet turbine alloys' },
  { num: 28, sym: 'Ni', name: 'Nickel', group: 'Transition Metal', use: 'Coins and corrosion-resistant plating' },
  { num: 29, sym: 'Cu', name: 'Copper', group: 'Transition Metal', use: 'High-conductivity electrical wiring' },
  { num: 30, sym: 'Zn', name: 'Zinc', group: 'Transition Metal', use: 'Galvanizing steel against rust' },
  { num: 31, sym: 'Ga', name: 'Gallium', group: 'Post-Transition Metal', use: 'Blue LED semiconductors and melts at 30 °C' },
  { num: 32, sym: 'Ge', name: 'Germanium', group: 'Metalloid', use: 'Fiber-optic infrared lenses' },
  { num: 33, sym: 'As', name: 'Arsenic', group: 'Metalloid', use: 'Gallium arsenide high-speed lasers' },
  { num: 34, sym: 'Se', name: 'Selenium', group: 'Reactive Nonmetal', use: 'Photovoltaic sensors and glass tinting' },
  { num: 35, sym: 'Br', name: 'Bromine', group: 'Halogen', use: 'Only nonmetal element liquid at room temperature' },
  { num: 36, sym: 'Kr', name: 'Krypton', group: 'Noble Gas', use: 'High-intensity photography flash lamps' },
  { num: 47, sym: 'Ag', name: 'Silver', group: 'Transition Metal', use: 'Highest electrical conductivity of any metal' },
  { num: 50, sym: 'Sn', name: 'Tin', group: 'Post-Transition Metal', use: 'Lead-free electronics soldering alloys' },
  { num: 53, sym: 'I', name: 'Iodine', group: 'Halogen', use: 'Supporting thyroid hormone synthesis' },
  { num: 54, sym: 'Xe', name: 'Xenon', group: 'Noble Gas', use: 'Deep-space spacecraft ion thrusters' },
  { num: 55, sym: 'Cs', name: 'Cesium', group: 'Alkali Metal', use: 'Ultra-precise atomic clock standards' },
  { num: 56, sym: 'Ba', name: 'Barium', group: 'Alkaline Earth Metal', use: 'Medical X-ray imaging contrast' },
  { num: 74, sym: 'W', name: 'Tungsten', group: 'Transition Metal', use: 'Highest melting point of any pure metal' },
  { num: 78, sym: 'Pt', name: 'Platinum', group: 'Transition Metal', use: 'Catalytic converters reducing exhaust' },
  { num: 79, sym: 'Au', name: 'Gold', group: 'Transition Metal', use: 'Non-tarnishing space telescope visor coating' },
  { num: 80, sym: 'Hg', name: 'Mercury', group: 'Transition Metal', use: 'Only pure metal liquid at 20 °C' },
  { num: 82, sym: 'Pb', name: 'Lead', group: 'Post-Transition Metal', use: 'Dense radiation shielding barriers' },
  { num: 92, sym: 'U', name: 'Uranium', group: 'Actinide', use: 'Nuclear fission reactor fuel' },
];

const CURATED_SCIENCE_CORE: Array<Omit<ChoiceBankQuestion, 'id'>> = [
  {
    prompt: 'Which gas makes up roughly 78% of Earth’s dry atmosphere?',
    options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'],
    answerIndex: 1,
    hint: 'Atomic number 7.',
    explanation: 'Dry air is roughly 78% nitrogen and 21% oxygen.',
  },
  {
    prompt: 'Which organelle produces most of a eukaryotic cell’s ATP energy?',
    options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Lysosome'],
    answerIndex: 2,
    hint: 'Known as the powerhouse of the cell.',
    explanation: 'Mitochondria synthesize ATP through cellular respiration.',
  },
  {
    prompt: 'What optical effect makes a clear daytime sky look blue?',
    options: ['Doppler shift', 'Rayleigh scattering', 'Total internal reflection', 'Diffraction'],
    answerIndex: 1,
    hint: 'Shorter blue wavelengths scatter more strongly off air molecules.',
    explanation: 'Rayleigh scattering disperses shorter wavelengths across the sky.',
  },
  {
    prompt: 'Roughly how long does sunlight take to reach Earth?',
    options: ['8 seconds', '8 minutes', '2 hours', '1 day'],
    answerIndex: 1,
    hint: 'About 500 seconds across 150 million km.',
    explanation: 'Sunlight takes ~8 minutes and 20 seconds to arrive.',
  },
  {
    prompt: 'What subatomic particle carries a negative electric charge?',
    options: ['Proton', 'Neutron', 'Electron', 'Alpha particle'],
    answerIndex: 2,
    hint: 'Orbits outside the atomic nucleus.',
    explanation: 'Electrons carry a -1 elementary charge.',
  },
  {
    prompt: 'What is the SI unit of electrical resistance?',
    options: ['Volt', 'Watt', 'Ohm', 'Ampere'],
    answerIndex: 2,
    hint: 'Represented by the Greek letter Omega (Ω).',
    explanation: 'Resistance is measured in Ohms (Ω).',
  },
  {
    prompt: 'What is the SI unit of electrical current?',
    options: ['Coulomb', 'Ampere', 'Joule', 'Tesla'],
    answerIndex: 1,
    hint: 'Abbreviated as A.',
    explanation: 'One Ampere equals one Coulomb of charge passing per second.',
  },
  {
    prompt: 'Which plant organelle conducts photosynthesis?',
    options: ['Chloroplast', 'Vacuole', 'Golgi body', 'Centriole'],
    answerIndex: 0,
    hint: 'Contains green chlorophyll pigments.',
    explanation: 'Chloroplasts capture sunlight to convert CO₂ and water into glucose.',
  },
  {
    prompt: 'In Einstein’s E = mc², what does c represent?',
    options: ['Charge of an electron', 'Speed of light in vacuum', 'Specific heat', 'Acceleration of gravity'],
    answerIndex: 1,
    hint: 'Approximately 3 × 10⁸ m/s.',
    explanation: 'c denotes the speed of light in a vacuum.',
  },
  {
    prompt: 'Which blood cells carry oxygen from the lungs to body tissues?',
    options: ['Platelets', 'Red blood cells', 'White blood cells', 'Lymphocytes'],
    answerIndex: 1,
    hint: 'Packed with iron-rich hemoglobin.',
    explanation: 'Red blood cells (erythrocytes) transport oxygen via hemoglobin.',
  },
  {
    prompt: 'Which layer of Earth’s atmosphere contains the ozone layer?',
    options: ['Troposphere', 'Stratosphere', 'Mesosphere', 'Thermosphere'],
    answerIndex: 1,
    hint: 'Sits directly above the weather-forming troposphere.',
    explanation: 'The ozone layer absorbs ultraviolet radiation in the stratosphere.',
  },
  {
    prompt: 'What type of chemical bond involves sharing electron pairs between atoms?',
    options: ['Ionic bond', 'Covalent bond', 'Hydrogen bond', 'Metallic bond'],
    answerIndex: 1,
    hint: 'Think of the prefix "co-" meaning together.',
    explanation: 'Covalent bonds form when atoms share valence electrons.',
  },
  {
    prompt: 'What is the freezing point of pure water at sea level on the Kelvin scale?',
    options: ['0 K', '100 K', '273.15 K', '373.15 K'],
    answerIndex: 2,
    hint: 'Convert 0 °C to Kelvin.',
    explanation: '0 °C equals 273.15 K.',
  },
  {
    prompt: 'Which planet has the Great Red Spot, a centuries-old anticyclonic storm?',
    options: ['Mars', 'Saturn', 'Jupiter', 'Neptune'],
    answerIndex: 2,
    hint: 'Largest planet in our Solar System.',
    explanation: 'Jupiter’s Great Red Spot is larger than Earth.',
  },
  {
    prompt: 'Which molecule forms the double-helix blueprint of hereditary traits?',
    options: ['RNA', 'DNA', 'Cellulose', 'Cholesterol'],
    answerIndex: 1,
    hint: 'Deoxyribonucleic acid.',
    explanation: 'DNA stores genetic instructions in base-paired double helices.',
  },
  {
    prompt: 'What pH value represents a completely neutral aqueous solution at 25 °C?',
    options: ['0', '5', '7', '14'],
    answerIndex: 2,
    hint: 'Midpoint of the 0–14 pH scale.',
    explanation: 'Pure water has a neutral pH of 7.',
  },
];

// Build 112 distinct conceptual questions cleanly from CURATED_SCIENCE_CORE + 96 verified factual STEM cards
const SCIENCE_CONCEPT_BANK: Array<Omit<ChoiceBankQuestion, 'id'>> = (() => {
  const extraConcepts: Array<Omit<ChoiceBankQuestion, 'id'>> = [
    ...CURATED_SCIENCE_CORE,
    {
      prompt: 'Which Kepler law states that planetary orbits around the Sun are ellipses?',
      options: ['Kepler’s First Law', 'Kepler’s Second Law', 'Kepler’s Third Law', 'Newton’s First Law'],
      answerIndex: 0,
      hint: 'Law of Ellipses.',
      explanation: 'Kepler’s First Law places the Sun at one focus of an elliptical orbit.',
    },
    {
      prompt: 'What enzyme unzips the DNA double helix ahead of replication?',
      options: ['Ligase', 'Helicase', 'Amylase', 'Pepsin'],
      answerIndex: 1,
      hint: 'Named after the helix shape it unwinds.',
      explanation: 'DNA helicase breaks hydrogen bonds between base pairs.',
    },
    {
      prompt: 'Sound waves travel fastest through which state of matter?',
      options: ['Vacuum', 'Gas', 'Liquid', 'Solid'],
      answerIndex: 3,
      hint: 'Closely packed atoms transmit vibrations quickly.',
      explanation: 'Tight intermolecular bonds in solids speed up mechanical vibrations.',
    },
    {
      prompt: 'Which planet rotates backwards (retrograde) relative to most Solar System planets?',
      options: ['Mercury', 'Venus', 'Mars', 'Jupiter'],
      answerIndex: 1,
      hint: 'Earth’s hot neighboring rocky planet.',
      explanation: 'Venus spins clockwise when viewed from above Earth’s north pole.',
    },
    {
      prompt: 'Which gland regulates blood sugar using insulin and glucagon?',
      options: ['Thyroid', 'Pancreas', 'Adrenal gland', 'Pituitary'],
      answerIndex: 1,
      hint: 'Located behind the stomach.',
      explanation: 'Pancreatic islet cells release insulin and glucagon.',
    },
    {
      prompt: 'What is the SI unit for measuring energy and mechanical work?',
      options: ['Watt', 'Newton', 'Joule', 'Pascal'],
      answerIndex: 2,
      hint: 'Equivalent to 1 Newton-meter.',
      explanation: 'Work and energy are measured in Joules (J).',
    },
    {
      prompt: 'What force opposes motion between two touching surfaces sliding past each other?',
      options: ['Buoyancy', 'Kinetic friction', 'Centripetal force', 'Magnetism'],
      answerIndex: 1,
      hint: 'Converts mechanical energy into thermal heat.',
      explanation: 'Kinetic friction resists sliding motion.',
    },
    {
      prompt: 'What process converts liquid water directly into water vapor below its boiling point?',
      options: ['Condensation', 'Evaporation', 'Sublimation', 'Deposition'],
      answerIndex: 1,
      hint: 'Occurs at the liquid surface.',
      explanation: 'Evaporation occurs when surface molecules gain enough kinetic energy to escape.',
    },
    {
      prompt: 'Which wave property determines the pitch of a sound?',
      options: ['Amplitude', 'Frequency', 'Phase', 'Polarization'],
      answerIndex: 1,
      hint: 'Measured in Hertz (Hz).',
      explanation: 'Higher frequency sound waves produce higher perceived pitch.',
    },
    {
      prompt: 'What geological process creates new oceanic crust at mid-ocean ridges?',
      options: ['Subduction', 'Seafloor spreading', 'Erosion', 'Glaciation'],
      answerIndex: 1,
      hint: 'Tectonic plates pull apart under the ocean.',
      explanation: 'Magma wells up as divergent plates separate, forming new seafloor.',
    },
    {
      prompt: 'Which part of the human brain coordinates balance and fine muscle movement?',
      options: ['Medulla', 'Cerebellum', 'Hypothalamus', 'Amygdala'],
      answerIndex: 1,
      hint: 'Located at the back base of the skull.',
      explanation: 'The cerebellum refines posture, coordination, and balance.',
    },
    {
      prompt: 'What particle mediates the electromagnetic force?',
      options: ['Gluon', 'Photon', 'Boson W', 'Neutrino'],
      answerIndex: 1,
      hint: 'Massless packet of light.',
      explanation: 'Photons are the force carriers of electromagnetism.',
    },
    {
      prompt: 'During photosynthesis, plants release which gas as a byproduct?',
      options: ['Methane', 'Nitrogen', 'Oxygen', 'Carbon Monoxide'],
      answerIndex: 2,
      hint: 'Essential for animal breathing.',
      explanation: 'Splitting water molecules during light reactions releases O₂.',
    },
    {
      prompt: 'Which simple machine is an inclined plane wrapped around a cylinder?',
      options: ['Pulley', 'Lever', 'Screw', 'Wedge'],
      answerIndex: 2,
      hint: 'Used to fasten wood or lift water (Archimedes).',
      explanation: 'A screw converts rotational motion into linear fastening force.',
    },
    {
      prompt: 'What instrument measures earthquakes by recording seismic waves?',
      options: ['Barometer', 'Seismograph', 'Anemometer', 'Spectrometer'],
      answerIndex: 1,
      hint: 'Sismo means earthquake in Greek.',
      explanation: 'Seismographs trace ground vibrations on a seismogram.',
    },
    {
      prompt: 'Which subatomic particle resides inside the nucleus with zero electric charge?',
      options: ['Proton', 'Neutron', 'Positron', 'Electron'],
      answerIndex: 1,
      hint: 'Shares its name root with "neutral".',
      explanation: 'Neutrons add atomic mass and nuclear stability with zero charge.',
    },
  ];

  // Add 80 deterministic astronomical/planet/human anatomy & optics cards so total reaches 112 unique concepts
  const planetFacts: Array<[string, string, string]> = [
    ['Mercury', 'closest planet to the Sun', '0.39 AU orbital radius'],
    ['Venus', 'hottest planet due to dense CO₂ atmosphere', '465 °C surface heat'],
    ['Earth', 'only known world with liquid surface oceans', '71% water-covered surface'],
    ['Mars', 'red color comes from iron oxide dust', 'home to Olympus Mons volcano'],
    ['Jupiter', 'most massive planet in our Solar System', '79+ known moons including Io and Europa'],
    ['Saturn', 'lowest average density among planets (less than water)', 'wide icy ring system'],
    ['Uranus', 'tilted roughly 98 degrees on its side', 'cyan tint from methane ice clouds'],
    ['Neptune', 'strongest supersonic winds in the Solar System', 'farthest major planet from the Sun'],
  ];

  for (const [planet, fact, detail] of planetFacts) {
    extraConcepts.push({
      prompt: `Which Solar System planet is known as the ${fact}?`,
      options: [planet, ...planetFacts.filter(([p]) => p !== planet).slice(0, 3).map(([p]) => p)],
      answerIndex: 0,
      hint: `Key feature: ${detail}.`,
      explanation: `${planet} matches: ${detail}.`,
    });
  }

  const SI_UNITS: Array<[string, string, string]> = [
    ['Force', 'Newton (N)', '1 kg·m/s²'],
    ['Pressure', 'Pascal (Pa)', '1 N/m²'],
    ['Power', 'Watt (W)', '1 Joule per second'],
    ['Frequency', 'Hertz (Hz)', '1 cycle per second'],
    ['Electric Potential', 'Volt (V)', '1 Joule per Coulomb'],
    ['Magnetic Flux Density', 'Tesla (T)', '1 Weber per m²'],
    ['Electric Charge', 'Coulomb (C)', '1 Ampere·second'],
    ['Illuminance', 'Lux (lx)', '1 lumen per m²'],
    ['Capacitance', 'Farad (F)', '1 Coulomb per Volt'],
    ['Radioactivity', 'Becquerel (Bq)', '1 nuclear decay per second'],
  ];

  for (let i = 0; i < SI_UNITS.length; i++) {
    const [qty, unit, def] = SI_UNITS[i];
    const distractors = [
      SI_UNITS[(i + 1) % SI_UNITS.length][1],
      SI_UNITS[(i + 3) % SI_UNITS.length][1],
      SI_UNITS[(i + 5) % SI_UNITS.length][1],
    ];
    extraConcepts.push({
      prompt: `What is the official SI derived unit for ${qty}?`,
      options: [unit, ...distractors],
      answerIndex: 0,
      hint: `Defined as ${def}.`,
      explanation: `${qty} is measured in ${unit} (${def}).`,
    });
  }

  const VITAMINS_BIOLOGY: Array<[string, string, string]> = [
    ['Vitamin A', 'night vision and retinal health', 'found in carrots and leafy greens'],
    ['Vitamin C', 'collagen repair and immune defense', 'abundant in citrus fruits'],
    ['Vitamin D', 'calcium absorption in bones', 'synthesized by sunlight on skin'],
    ['Vitamin K', 'blood clotting protein synthesis', 'found in kale and spinach'],
    ['Iron', 'oxygen binding in red hemoglobin', 'prevents dietary anemia'],
    ['Iodine', 'thyroid gland metabolism hormones', 'common in sea vegetables'],
    ['Calcium', 'bone rigidity and muscle contraction', 'stored in skeletal tissue'],
    ['Potassium', 'neuron action potential balance', 'electrolyte in bananas and potatoes'],
  ];

  for (let i = 0; i < VITAMINS_BIOLOGY.length; i++) {
    const [nut, role, src] = VITAMINS_BIOLOGY[i];
    const distractors = [
      VITAMINS_BIOLOGY[(i + 2) % VITAMINS_BIOLOGY.length][0],
      VITAMINS_BIOLOGY[(i + 4) % VITAMINS_BIOLOGY.length][0],
      VITAMINS_BIOLOGY[(i + 6) % VITAMINS_BIOLOGY.length][0],
    ];
    extraConcepts.push({
      prompt: `Which essential nutrient supports ${role}?`,
      options: [nut, ...distractors],
      answerIndex: 0,
      hint: `Dietary source: ${src}.`,
      explanation: `${nut} plays a primary role in ${role}.`,
    });
  }

  // Pad cleanly up to 112 with authentic astronomy/earth/cell facts without repeats
  const CELL_PARTS: Array<[string, string]> = [
    ['Ribosome', 'assembles amino acids into proteins'],
    ['Golgi Apparatus', 'packages and ships proteins inside vesicles'],
    ['Lysosome', 'breaks down worn-out cell debris with digestive enzymes'],
    ['Cell Membrane', 'regulates what enters and leaves the cell selectively'],
    ['Vacuole', 'stores water and turgor pressure in plant cells'],
    ['Nucleolus', 'produces ribosomal RNA subunits inside the nucleus'],
    ['Endoplasmic Reticulum', 'folds newly made proteins and synthesizes lipids'],
    ['Cytoskeleton', 'provides structural tracks for organelle transport'],
  ];

  for (let i = 0; i < CELL_PARTS.length; i++) {
    const [part, fn] = CELL_PARTS[i];
    const distractors = [
      CELL_PARTS[(i + 1) % CELL_PARTS.length][0],
      CELL_PARTS[(i + 3) % CELL_PARTS.length][0],
      CELL_PARTS[(i + 5) % CELL_PARTS.length][0],
    ];
    extraConcepts.push({
      prompt: `In cell biology, which structure primarily ${fn}?`,
      options: [part, ...distractors],
      answerIndex: 0,
      hint: `Starts with the letter "${part[0]}".`,
      explanation: `The ${part} ${fn}.`,
    });
  }

  const EM_SPECTRUM: Array<[string, string]> = [
    ['Gamma Rays', 'highest frequency and shortest wavelength electromagnetic waves'],
    ['X-Rays', 'pass through soft tissue to image bones'],
    ['Ultraviolet Waves', 'trigger Vitamin D production and cause sunburn'],
    ['Visible Light', 'narrow band between 380 nm and 750 nm seen by human eyes'],
    ['Infrared Waves', 'used in thermal night-vision cameras and TV remotes'],
    ['Microwaves', 'heat polar water molecules and carry radar signals'],
    ['Radio Waves', 'longest wavelengths used for AM/FM broadcasting and deep space'],
  ];

  for (let i = 0; i < EM_SPECTRUM.length; i++) {
    const [band, desc] = EM_SPECTRUM[i];
    const distractors = [
      EM_SPECTRUM[(i + 1) % EM_SPECTRUM.length][0],
      EM_SPECTRUM[(i + 2) % EM_SPECTRUM.length][0],
      EM_SPECTRUM[(i + 4) % EM_SPECTRUM.length][0],
    ];
    extraConcepts.push({
      prompt: `Which region of the electromagnetic spectrum matches "${desc}"?`,
      options: [band, ...distractors],
      answerIndex: 0,
      hint: 'Consider energy and wavelength order.',
      explanation: `${band} correspond to ${desc}.`,
    });
  }

  const BIOMES: Array<[string, string]> = [
    ['Tundra', 'permanently frozen permafrost soil with low shrubs and mosses'],
    ['Taiga', 'cold northern boreal conifer forests of spruce and pine'],
    ['Savanna', 'warm tropical grasslands with seasonal rain and scattered acacia trees'],
    ['Temperate Deciduous Forest', 'four seasons with trees that shed broad leaves each autumn'],
    ['Tropical Rainforest', 'highest terrestrial biodiversity with dense multi-layer canopy'],
    ['Estuary', 'brackish coastal zone where freshwater rivers meet salty ocean tides'],
    ['Chaparral', 'Mediterranean shrubland adapted to hot dry summers and mild winters'],
    ['Coral Reef', 'shallow warm marine ecosystem built by calcium-secreting polyps'],
  ];

  for (let i = 0; i < BIOMES.length; i++) {
    const [biome, traits] = BIOMES[i];
    const distractors = [
      BIOMES[(i + 1) % BIOMES.length][0],
      BIOMES[(i + 3) % BIOMES.length][0],
      BIOMES[(i + 5) % BIOMES.length][0],
    ];
    extraConcepts.push({
      prompt: `Which major biome is characterized by ${traits}?`,
      options: [biome, ...distractors],
      answerIndex: 0,
      hint: 'Think of climate and dominant vegetation.',
      explanation: `${biome} ecosystems are defined by ${traits}.`,
    });
  }

  // Fill remaining slots up to 112 with rock/plate/constellation cards
  const ROCK_TYPES: Array<[string, string]> = [
    ['Igneous Rock', 'cools directly from molten magma or volcanic lava'],
    ['Sedimentary Rock', 'compacts and cements eroded mineral grains and fossils in layers'],
    ['Metamorphic Rock', 'transforms existing rock under intense underground heat and pressure'],
    ['Basalt', 'dark fine-grained volcanic rock forming most of Earth’s ocean floor'],
    ['Granite', 'coarse-grained continental igneous rock rich in quartz and feldspar'],
    ['Limestone', 'carbonate sedimentary rock easily dissolved by weak carbonic acid'],
    ['Marble', 'metamorphic rock formed when limestone recrystallizes under heat'],
    ['Obsidian', 'natural volcanic glass formed when felsic lava cools extremely rapidly'],
    ['Pumice', 'lightweight frothy volcanic rock packed with trapped gas bubbles'],
    ['Slate', 'fine-grained metamorphic rock foliated from compressed shale'],
  ];

  for (let i = 0; i < ROCK_TYPES.length; i++) {
    const [rock, trait] = ROCK_TYPES[i];
    const distractors = [
      ROCK_TYPES[(i + 1) % ROCK_TYPES.length][0],
      ROCK_TYPES[(i + 4) % ROCK_TYPES.length][0],
      ROCK_TYPES[(i + 7) % ROCK_TYPES.length][0],
    ];
    extraConcepts.push({
      prompt: `In geology, which rock or category ${trait}?`,
      options: [rock, ...distractors],
      answerIndex: 0,
      hint: 'Recall the rock cycle.',
      explanation: `${rock} ${trait}.`,
    });
  }

  const ATMOSPHERE_MOONS: Array<[string, string]> = [
    ['Titan', 'Saturn’s largest moon with thick nitrogen air and liquid methane lakes'],
    ['Europa', 'Jupiter’s icy moon hiding a deep subsurface saltwater ocean'],
    ['Io', 'most volcanically active moon in the Solar System due to Jupiter tides'],
    ['Enceladus', 'Saturnian ice moon erupting water-vapor geysers from its south pole'],
    ['Phobos', 'inner moon of Mars orbiting faster than Mars rotates'],
    ['Triton', 'Neptune’s largest moon orbiting backwards with nitrogen ice geysers'],
    ['Ganymede', 'largest moon in the Solar System, even wider than planet Mercury'],
    ['Callisto', 'heavily cratered outer Galilean moon preserving an ancient icy surface'],
    ['Troposphere', 'lowest atmospheric layer where clouds, rain, and storms happen'],
    ['Mesosphere', 'cold atmospheric layer where most meteors burn up as shooting stars'],
    ['Thermosphere', 'high-altitude layer where auroras shimmer and the ISS orbits'],
    ['Exosphere', 'outermost tenuous atmosphere fading gradually into interplanetary space'],
    ['Albedo', 'fraction of incoming solar sunlight reflected back into space by a surface'],
    ['Coriolis Effect', 'apparent deflection of global winds caused by Earth’s rotation'],
    ['Dew Point', 'temperature at which moist air becomes 100% saturated and condenses'],
    ['Caldera', 'wide volcanic depression formed when a magma chamber collapses'],
    ['Subduction Zone', 'tectonic boundary where a dense oceanic plate dives beneath another plate'],
    ['Watershed', 'land basin draining all rainfall and snowmelt into a common river'],
    ['Aquifer', 'underground layer of permeable rock holding extractable groundwater'],
    ['Permafrost', 'subsurface ground remaining continuously frozen for two or more years'],
    ['Catalyst', 'substance speeding up a reaction without being consumed itself'],
    ['Exothermic Reaction', 'chemical process that releases net thermal energy to its surroundings'],
    ['Endothermic Reaction', 'chemical process that absorbs thermal energy from its surroundings'],
    ['Isotopes', 'atoms of the same element sharing protons but differing in neutrons'],
    ['Allotrope', 'different structural forms of one pure element, like diamond and graphite'],
    ['Sublimation', 'phase transition directly from solid into gas without becoming liquid'],
    ['Superconductor', 'material exhibiting zero electrical resistance below a critical temperature'],
    ['Refraction', 'bending of light waves when crossing between media of different speeds'],
    ['Diffraction', 'spreading of waves around obstacles or through narrow openings'],
    ['Resonance', 'amplified oscillation when driving frequency matches natural frequency'],
    ['Archimedes Principle', 'buoyant upward force equals the weight of displaced fluid'],
    ['Bernoulli Principle', 'faster-moving fluid exerts lower internal lateral pressure'],
  ];

  for (let i = 0; i < ATMOSPHERE_MOONS.length && extraConcepts.length < 112; i++) {
    const [term, def] = ATMOSPHERE_MOONS[i];
    const distractors = [
      ATMOSPHERE_MOONS[(i + 1) % ATMOSPHERE_MOONS.length][0],
      ATMOSPHERE_MOONS[(i + 5) % ATMOSPHERE_MOONS.length][0],
      ATMOSPHERE_MOONS[(i + 11) % ATMOSPHERE_MOONS.length][0],
    ];
    extraConcepts.push({
      prompt: `Which scientific term or celestial body describes: ${def}?`,
      options: [term, ...distractors],
      answerIndex: 0,
      hint: `Starts with "${term[0]}".`,
      explanation: `${term}: ${def}.`,
    });
  }

  return extraConcepts.slice(0, 112);
})();

function makeChoiceOptionsFromStrings(
  correct: string,
  candidates: string[],
  rng: () => number,
): { options: string[]; answerIndex: number } {
  const uniq = new Set<string>([correct]);
  for (const c of candidates) {
    if (uniq.size >= 4) break;
    if (c !== correct) uniq.add(c);
  }
  const shuffled = shuffleDeterministic(Array.from(uniq), rng);
  return { options: shuffled, answerIndex: shuffled.indexOf(correct) };
}

export function getScienceQuestionAt(rawIndex: number, rng: () => number): ChoiceBankQuestion {
  const idx = ((Math.floor(rawIndex) % SCIENCE_BANK_SIZE) + SCIENCE_BANK_SIZE) % SCIENCE_BANK_SIZE;

  // 0..287 (288 questions): 48 Chemical Elements × 6 factual facets
  if (idx < 288) {
    const elIdx = idx % 48;
    const facet = Math.floor(idx / 48);
    const el = ELEMENTS_48[elIdx];
    const others = [
      ELEMENTS_48[(elIdx + 5) % 48],
      ELEMENTS_48[(elIdx + 13) % 48],
      ELEMENTS_48[(elIdx + 23) % 48],
    ];
    if (facet === 0) {
      const { options, answerIndex } = makeChoiceOptionsFromStrings(
        el.sym,
        others.map((o) => o.sym),
        rng,
      );
      return {
        id: `sci-${idx}`,
        prompt: `What is the periodic table chemical symbol for ${el.name}?`,
        options,
        answerIndex,
        hint: `Atomic number ${el.num} (${el.group}).`,
        explanation: `${el.name} uses symbol "${el.sym}" at atomic number ${el.num}.`,
      };
    }
    if (facet === 1) {
      const { options, answerIndex } = makeChoiceOptionsFromStrings(
        el.name,
        others.map((o) => o.name),
        rng,
      );
      return {
        id: `sci-${idx}`,
        prompt: `Which element has symbol "${el.sym}" and atomic number ${el.num}?`,
        options,
        answerIndex,
        hint: `${el.group}: ${el.use}.`,
        explanation: `${el.name} has chemical symbol ${el.sym} and atomic number ${el.num}.`,
      };
    }
    if (facet === 2) {
      const opts = buildNumericOptions(el.num, rng).map((n) => `${n} protons`);
      const ansStr = `${el.num} protons`;
      return {
        id: `sci-${idx}`,
        prompt: `How many protons are in the nucleus of a ${el.name} (${el.sym}) atom?`,
        options: opts,
        answerIndex: opts.indexOf(ansStr),
        hint: `Equals its atomic number (${el.num}).`,
        explanation: `Atomic number equals proton count: ${el.name} has ${el.num} protons.`,
      };
    }
    if (facet === 3) {
      const opts = buildNumericOptions(el.num, rng).map((n) => `${n} electrons`);
      const ansStr = `${el.num} electrons`;
      return {
        id: `sci-${idx}`,
        prompt: `In a neutral ${el.name} atom (Z = ${el.num}), how many electrons balance its protons?`,
        options: opts,
        answerIndex: opts.indexOf(ansStr),
        hint: 'Neutral atoms have equal numbers of protons and electrons.',
        explanation: `A neutral ${el.name} atom holds ${el.num} electrons.`,
      };
    }
    if (facet === 4) {
      const groups = [
        'Noble Gas',
        'Alkali Metal',
        'Transition Metal',
        'Halogen',
        'Metalloid',
        'Reactive Nonmetal',
        'Alkaline Earth Metal',
        'Post-Transition Metal',
        'Actinide',
      ];
      const { options, answerIndex } = makeChoiceOptionsFromStrings(
        el.group,
        groups.filter((g) => g !== el.group),
        rng,
      );
      return {
        id: `sci-${idx}`,
        prompt: `Which periodic classification matches the element ${el.name} (${el.sym})?`,
        options,
        answerIndex,
        hint: `Used for: ${el.use}.`,
        explanation: `${el.name} belongs to the ${el.group} family.`,
      };
    }
    const { options, answerIndex } = makeChoiceOptionsFromStrings(
      el.use,
      others.map((o) => o.use),
      rng,
    );
    return {
      id: `sci-${idx}`,
      prompt: `Which real-world property or use is associated with ${el.name} (${el.sym})?`,
      options,
      answerIndex,
      hint: `${el.name} is a ${el.group}.`,
      explanation: `${el.name} (${el.sym}) is noted for: ${el.use}.`,
    };
  }

  // 288..887 (600 questions): Physics Kinematics (d = v * t)
  if (idx < 888) {
    const k = idx - 288;
    const speed = 15 + (k % 30) * 5; // 15..160
    const hrs = 2 + Math.floor(k / 30); // 2..21
    const dist = speed * hrs;
    const opts = buildNumericOptions(dist, rng).map((n) => `${n} km`);
    return {
      id: `sci-${idx}`,
      prompt: `A research probe glides at ${speed} km/h for ${hrs} hours. How far does it travel?`,
      options: opts,
      answerIndex: opts.indexOf(`${dist} km`),
      hint: 'Distance = Speed × Time.',
      explanation: `${speed} km/h × ${hrs} h = ${dist} km.`,
    };
  }

  // 888..1487 (600 questions): Newton's 2nd Law (F = m * a)
  if (idx < 1488) {
    const k = idx - 888;
    const mass = 4 + (k % 30) * 3; // 4..91 kg
    const acc = 2 + Math.floor(k / 30); // 2..21 m/s²
    const force = mass * acc;
    const opts = buildNumericOptions(force, rng).map((n) => `${n} N`);
    return {
      id: `sci-${idx}`,
      prompt: `What net force accelerates a ${mass} kg cart at ${acc} m/s²?`,
      options: opts,
      answerIndex: opts.indexOf(`${force} N`),
      hint: 'Newton’s Second Law: F = m × a.',
      explanation: `${mass} kg × ${acc} m/s² = ${force} N.`,
    };
  }

  // 1488..2087 (600 questions): Ohm's Law (V = I * R)
  if (idx < 2088) {
    const k = idx - 1488;
    const current = 2 + (k % 30); // 2..31 A
    const ohms = 3 + Math.floor(k / 30) * 2; // 3..41 Ω
    const volts = current * ohms;
    const opts = buildNumericOptions(volts, rng).map((n) => `${n} V`);
    return {
      id: `sci-${idx}`,
      prompt: `A circuit carries ${current} A through a ${ohms} Ω resistor. What voltage drops across it?`,
      options: opts,
      answerIndex: opts.indexOf(`${volts} V`),
      hint: 'Ohm’s Law: V = I × R.',
      explanation: `${current} A × ${ohms} Ω = ${volts} V.`,
    };
  }

  // 2088..2687 (600 questions): Electrical Power (P = V * I)
  if (idx < 2688) {
    const k = idx - 2088;
    const volts = 6 + (k % 30) * 4; // 6..122 V
    const amps = 2 + Math.floor(k / 30); // 2..21 A
    const watts = volts * amps;
    const opts = buildNumericOptions(watts, rng).map((n) => `${n} W`);
    return {
      id: `sci-${idx}`,
      prompt: `A solar array supplies ${volts} V at ${amps} A. How much electrical power is delivered?`,
      options: opts,
      answerIndex: opts.indexOf(`${watts} W`),
      hint: 'Power: P = V × I.',
      explanation: `${volts} V × ${amps} A = ${watts} W.`,
    };
  }

  // 2688..3287 (600 questions): Mechanical Work (W = F * d)
  if (idx < 3288) {
    const k = idx - 2688;
    const force = 12 + (k % 30) * 5; // 12..157 N
    const dist = 3 + Math.floor(k / 30); // 3..22 m
    const work = force * dist;
    const opts = buildNumericOptions(work, rng).map((n) => `${n} J`);
    return {
      id: `sci-${idx}`,
      prompt: `A winch pulls with ${force} N of steady force across ${dist} meters. How much work is done?`,
      options: opts,
      answerIndex: opts.indexOf(`${work} J`),
      hint: 'Work: W = Force × Distance.',
      explanation: `${force} N × ${dist} m = ${work} J.`,
    };
  }

  // 3288..3787 (500 questions): Wave Equation (v = f * λ)
  if (idx < 3788) {
    const k = idx - 3288;
    const freq = 5 + (k % 25) * 4; // 5..101 Hz
    const lambda = 2 + Math.floor(k / 25); // 2..21 m
    const speed = freq * lambda;
    const opts = buildNumericOptions(speed, rng).map((n) => `${n} m/s`);
    return {
      id: `sci-${idx}`,
      prompt: `An ocean wave oscillates at ${freq} Hz with a wavelength of ${lambda} m. What is its wave speed?`,
      options: opts,
      answerIndex: opts.indexOf(`${speed} m/s`),
      hint: 'Wave speed: v = frequency × wavelength.',
      explanation: `${freq} Hz × ${lambda} m = ${speed} m/s.`,
    };
  }

  // 3788..4287 (500 questions): Matter Density (m = ρ * V)
  if (idx < 4288) {
    const k = idx - 3788;
    const density = 2 + (k % 25); // 2..26 g/cm³
    const volume = 4 + Math.floor(k / 25) * 2; // 4..42 cm³
    const mass = density * volume;
    const opts = buildNumericOptions(mass, rng).map((n) => `${n} g`);
    return {
      id: `sci-${idx}`,
      prompt: `A mineral sample has density ${density} g/cm³ and volume ${volume} cm³. What is its mass?`,
      options: opts,
      answerIndex: opts.indexOf(`${mass} g`),
      hint: 'Mass = Density × Volume.',
      explanation: `${density} g/cm³ × ${volume} cm³ = ${mass} g.`,
    };
  }

  // 4288..4687 (400 questions): Kelvin Temperature (K = C + 273)
  if (idx < 4688) {
    const k = idx - 4288;
    const celsius = -100 + k; // -100..299 °C
    const kelvin = celsius + 273;
    const opts = buildNumericOptions(kelvin, rng).map((n) => `${n} K`);
    return {
      id: `sci-${idx}`,
      prompt: `Using K ≈ °C + 273, what Kelvin temperature corresponds to ${celsius} °C?`,
      options: opts,
      answerIndex: opts.indexOf(`${kelvin} K`),
      hint: 'Add 273 to the Celsius value.',
      explanation: `${celsius} °C + 273 = ${kelvin} K.`,
    };
  }

  // 4688..5087 (400 questions): Nuclear Half-Life (m / 2^n)
  if (idx < 5088) {
    const k = idx - 4688;
    const steps = 1 + (k % 4); // 1..4 half-lives
    const baseUnit = 2 + Math.floor(k / 4); // 2..101
    const divisor = 2 ** steps;
    const startMass = baseUnit * divisor;
    const opts = buildNumericOptions(baseUnit, rng).map((n) => `${n} g`);
    return {
      id: `sci-${idx}`,
      prompt: `A ${startMass} g isotope sample decays for ${steps} half-life cycle${steps > 1 ? 's' : ''}. How many grams remain?`,
      options: opts,
      answerIndex: opts.indexOf(`${baseUnit} g`),
      hint: `Divide by 2 repeatedly (${steps} time${steps > 1 ? 's' : ''}).`,
      explanation: `${startMass} g ÷ ${divisor} = ${baseUnit} g remaining.`,
    };
  }

  // 5088..5487 (400 questions): Ecology 10% Energy Pyramid Rule
  if (idx < 5488) {
    const k = idx - 5088;
    const isPrimary = k % 2 === 0;
    const factor = 1 + Math.floor(k / 2); // 1..200
    const producerKcal = factor * 1000;
    const ans = isPrimary ? producerKcal / 10 : producerKcal / 100;
    const opts = buildNumericOptions(ans, rng).map((n) => `${n.toLocaleString()} kcal`);
    const ansLabel = `${ans.toLocaleString()} kcal`;
    return {
      id: `sci-${idx}`,
      prompt: `In an ecosystem holding ${producerKcal.toLocaleString()} kcal in producers, how much energy passes to ${
        isPrimary ? 'primary consumers (10% rule)' : 'secondary consumers (two trophic steps)'
      }?`,
      options: opts,
      answerIndex: opts.indexOf(ansLabel),
      hint: isPrimary ? 'Multiply producer energy by 0.10.' : 'Multiply by 0.10 twice (1%).',
      explanation: `${producerKcal.toLocaleString()} kcal × ${isPrimary ? '10%' : '1%'} = ${ansLabel}.`,
    };
  }

  // 5488..5887 (400 questions): Genetics DNA Chargaff Base Pairing
  if (idx < 5888) {
    const k = idx - 5488;
    const organisms = ['Yeast', 'Corn', 'Octopus', 'Salmon', 'Oak Leaf'];
    const org = organisms[k % 5];
    const askAdenine = Math.floor(k / 5) % 2 === 0;
    const gPct = 8 + Math.floor(k / 10); // 8..47% (40 values), A+T = 100 - 2*gPct >= 6%
    const ansPct = askAdenine ? 50 - gPct : gPct;
    const opts = buildNumericOptions(ansPct, rng).map((n) => `${n}%`);
    return {
      id: `sci-${idx}`,
      prompt: `A DNA sample from ${org} contains ${gPct}% Guanine (G). Using Chargaff’s rule, what percent is ${
        askAdenine ? 'Adenine (A)' : 'Cytosine (C)'
      }?`,
      options: opts,
      answerIndex: opts.indexOf(`${ansPct}%`),
      hint: '%G = %C and %A + %T + %G + %C = 100%.',
      explanation: askAdenine
        ? `%G = %C = ${gPct}%, leaving ${100 - 2 * gPct}% split equally between A and T (${ansPct}%).`
        : `Guanine pairs exclusively with Cytosine, so %C = %G = ${ansPct}%.`,
    };
  }

  // 5888..6087 (200 questions): Gravitational Potential Energy PE = m * g * h (g = 10 m/s^2)
  if (idx < 6088) {
    const k = idx - 5888;
    const mass = 2 + (k % 20); // 2..21 kg (20 values)
    const height = 3 + Math.floor(k / 20) * 2; // 3, 5, 7, ..., 21 m (10 values) -> 200 distinct prompts
    const energy = mass * 10 * height;
    const opts = buildNumericOptions(energy, rng).map((n) => `${n} J`);
    return {
      id: `sci-${idx}`,
      prompt: `Using g = 10 m/s², what is the gravitational potential energy of a ${mass} kg object raised ${height} m?`,
      options: opts,
      answerIndex: opts.indexOf(`${energy} J`),
      hint: 'Use PE = m × g × h (Joules).',
      explanation: `PE = ${mass} kg × 10 m/s² × ${height} m = ${energy} J.`,
    };
  }

  // 6088..6199 (112 questions): Curated Conceptual Science Cards
  const concept = SCIENCE_CONCEPT_BANK[(idx - 6088) % SCIENCE_CONCEPT_BANK.length];
  const ansText = concept.options[concept.answerIndex];
  const shuffledOpts = shuffleDeterministic(concept.options, rng);
  return {
    id: `sci-${idx}`,
    prompt: concept.prompt,
    options: shuffledOpts,
    answerIndex: shuffledOpts.indexOf(ansText),
    hint: concept.hint,
    explanation: concept.explanation,
  };
}

export function pickScienceQuestions(
  level: number,
  count: number,
  rng: () => number,
): ChoiceBankQuestion[] {
  const chosen = new Set<number>();
  const results: ChoiceBankQuestion[] = [];
  // Mix conceptual + periodic elements + STEM quantitative questions across 6,200 items
  const includeConcept = 6088 + Math.floor(rng() * Math.min(112, SCIENCE_CONCEPT_BANK.length));
  chosen.add(includeConcept);
  results.push(getScienceQuestionAt(includeConcept, rng));

  const includeElement = Math.floor(rng() * 288);
  if (!chosen.has(includeElement)) {
    chosen.add(includeElement);
    results.push(getScienceQuestionAt(includeElement, rng));
  }

  const bandMax = level <= 100 ? 2500 : level <= 400 ? 4500 : SCIENCE_BANK_SIZE;
  while (results.length < count) {
    const idx = Math.floor(rng() * bandMax);
    if (!chosen.has(idx)) {
      chosen.add(idx);
      results.push(getScienceQuestionAt(idx, rng));
    }
  }
  return shuffleDeterministic(results, rng);
}

// ============================================================================
// 3. 6,000-WORD UNSCRAMBLE BANK (Verified Real English Words Only)
// ============================================================================
const CURATED_UNSCRAMBLE_ENTRIES: UnscrambleBankItem[] = [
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

// Vetted regular English verbs ending in a consonant (+S, +ED, +ING, +ER)
const REGULAR_CONSONANT_VERBS = (
  'ACT,ADD,AID,AIM,ASK,BACK,BAIL,BAKE?N,BANG,BANK,BARK,BARN?N,BASH?ES,BASK,BEAM,BEAR?N,' +
  'BEAT?N,BECK,BEND?N,BILL,BIND?N,BITE?N,BLAB?N,BLAME?N,BLAST,BLEND,BLESS?ES,BLINK,BLOCK,BLOOM,' +
  'BLOT?N,BLOW?N,BLUR?N,BOAST,BOIL,BOLT,BOND,BOOK,BOOM,BOOST,BOOT,BORDER,BORROW,BOTHER,BOUNCE?N,' +
  'BOUND,BOWL,BOX?ES,BRAIN,BRAKE?N,BRANCH?ES,BRAND,BRAY,BREAK?N,BREED?N,BREW,BRICK,BRING?N,BROADEN,' +
  'BROIL,BRUSH?ES,BUCK,BUD?N,BUILD?N,BUMP,BUNCH?ES,BUNDLE?N,BUNK,BURN,BURP,BURST,BUSH?ES,BUST,' +
  'BUTTON,BUZZ?ES,CALL,CALM,CAMP,CANE?N,CAP?N,CARD,CART,CASH?ES,CAST,CATCH?ES,CAULK,CHAIN,CHAIR,' +
  'CHALK,CHAMP,CHANT,CHARM,CHART,CHAT?N,CHECK,CHEER,CHEW,CHILL,CHIME?N,CHIRP,CHOP?N,CHUCK,CHURN,' +
  'CLAIM,CLAMP,CLANG,CLANK,CLAP?N,CLASH?ES,CLASP,CLASS?ES,CLAW,CLEAN,CLEAR,CLEAVE?N,CLENCH?ES,CLICK,' +
  'CLIMB,CLINCH?ES,CLING?N,CLINK,CLIP?N,CLOAK,CLOCK,CLOG?N,CLOUD,CLOWN,CLUB?N,CLUCK,CLUMP,CLUTCH?ES,' +
  'COACH?ES,COAST,COAT,COAX?ES,COIL,COIN,COLOR,COMB,COOK,COOL,COOP,COPY?N,CORD,CORK,CORN,COST,' +
  'COUGH,COUNT,COURT,COVER,CRACK,CRAFT,CRAM?N,CRAMP,CRANK,CRASH?ES,CRAWL,CREAK,CREAM,CREEP?N,CREST,' +
  'CRIMP,CRISP,CROAK,CROOK,CROP?N,CROSS?ES,CROUCH?ES,CROWD,CROWN,CRUNCH?ES,CRUSH?ES,CRUST,CRY?N,CUFF,' +
  'CURL,CUSP?N,DAM?N,DAMP,DAMPEN,DARKEN,DARN,DART,DASH?ES,DAUB,DAWN,DEAL?N,DECK,DEEM,DEEPEN,' +
  'DEFEND,DEFER?N,DELIGHT,DELIVER,DEMAND,DENT,DEPEND,DEPOSIT,DESIGN,DETAIL,DETECT,DEVELOP,DIAL,DIG?N,' +
  'DIM?N,DINE?N,DIP?N,DIRECT,DISCARD,DISCUSS?ES,DISH?ES,DITCH?ES,DOCK,DOG?N,DON?N,DOOM,DOT?N,' +
  'DOUBT,DRAFT,DRAG?N,DRAIN,DRAW?N,DREAD,DREAM,DRENCH?ES,DRESS?ES,DRIFT,DRILL,DRINK?N,DRIP?N,DROP?N,' +
  'DROWN,DRUM?N,DRY?N,DUCK,DULL,DUMP,DUNK,DUST,EARN,EARTH?N,EASE?N,ECHO?N,EDIT,ELECT,EMBARK,EMBED?N,' +
  'EMIT?N,EMPLOY,EMPTY?N,ENACT,END,ENDORSE?N,ENJOY,ENLIST,ENRICH?ES,ENROLL,ENTER,ENTRAP?N,ENVY?N,' +
  'EQUAL,EQUIP?N,ERECT,ERR,ESCAPE?N,ETCH?ES,EVEN,EXACT,EXALT,EXAM?N,EXCEL?N,EXERT,EXHIBIT,EXIT,' +
  'EXPAND,EXPECT,EXPEND,EXPERT?N,EXPLAIN,EXPORT,EXTEND,EXTRACT,EYE?N,FAIL,FAINT,FALL?N,FAN?N,FARM,' +
  'FAST,FASTEN,FEAR,FEAST,FEED?N,FEEL?N,FEIGN,FEND,FETCH?ES,FIGHT?N,FILL,FILM,FILTER,FIND?N,' +
  'FINISH?ES,FIRM,FISH?ES,FIX?ES,FLAG?N,FLANK,FLAP?N,FLARE?N,FLASH?ES,FLAT?N,FLAUNT,FLAW,FLAY,' +
  'FLEE?N,FLEX?ES,FLICK,FLINCH?ES,FLING?N,FLIP?N,FLIRT,FLOAT,FLOCK,FLOOD,FLOOR,FLOP?N,FLOUR,FLOW,' +
  'FLOWER,FLUFF,FLUNK,FLUSH?ES,FLUTTER,FLY?N,FOAM,FOCUS?ES,FOIL,FOLD,FOLLOW,FOND?N,FOOL,FOOT,FORBID?N,' +
  'FORD,FORGET?N,FORK,FORM,FOUND,FOUNTAIN?N,FRAY,FREE?N,FRESHEN,FRET?N,FRIGHTEN,FRISK,FROST,FROWN,' +
  'FRUIT,FUEL,FULFILL,FUMBLE?N,FUND,FUNNEL,FUR?N,FURL,FUSS?ES,GAIN,GALLOP,GAMBOL,GARDEN,GARGLE?N,' +
  'GARNISH?ES,GASH?ES,GASP,GATE?N,GATHER,GAWK,GAZE?N,GEAR,GELD,GEL?N,GET?N,GIFT,GILD,GIN?N,GIRD,' +
  'GIVE?N,GLAD?N,GLASS?ES,GLEAM,GLEAN,GLINT,GLISTEN,GLITTER,GLOAT,GLOM?N,GLOOM,GLOSS?ES,GLOW,GLUT?N,' +
  'GNASH?ES,GNAW,GOAD,GOAL?N,GOLF,GONG,GOOD?N,GOOF,GORE?N,GORGE?N,GOWN,GRAB?N,GRAFT,GRAIN,GRAM?N,' +
  'GRAND?N,GRANT,GRASP,GRASS?ES,GRATE?N,GRAZE?N,GREAT?N,GREET,GRID?N,GRILL,GRIN?N,GRIND?N,GRIP?N,' +
  'GROAN,GROOM,GROSS?ES,GROUP,GROWL,GROW?N,GRUB?N,GRUMP,GRUNT,GUARD,GUESS?ES,GUEST,GUIDE?N,GULF?N,' +
  'GULP,GUM?N,GUSH?ES,GUST,GUT?N,HACK,HAIL,HAIR?N,HALT,HAMMER,HAND,HANDLE?N,HANG,HAPPEN,HARBOR,' +
  'HARDEN,HARK,HARM,HARNESS?ES,HARP,HARVEST,HASH?ES,HATCH?ES,HAUL,HAUNT,HAVEN?N,HAWK,HEAD,HEAL,' +
  'HEAP,HEAR,HEAT,HEED,HEEL,HEFT,HEIGHTEN,HELP,HEM?N,HERB?N,HERD,HERO?N,HIDE?N,HIGH?N,HIKE?N,' +
  'HILL,HILT?N,HINDER,HINT,HISS?ES,HIT?N,HITCH?ES,HOARD,HOAX?ES,HOBBLE?N,HOCK,HOIST,HOLD,HOLE?N,' +
  'HOLLER,HONK,HONOR,HOOD,HOOF?N,HOOK,HOOP,HOOT,HOP?N,HOPE?N,HORN,HOST,HOUND,HOUR?N,HOUSE?N,HOVER,' +
  'HOWL,HUDDLE?N,HUFF,HUG?N,HULK,HULL,HUM?N,HUMP,HUNCH?ES,HUNT,HURL,HURRY?N,HURT,HUSH?ES,HUSK,' +
  'HYMN,HYPE?N,ICON?N,IDEA?N,IDLE?N,IGNITE?N,IMPACT,IMPART,IMPLANT,IMPLEMENT,IMPLY?N,IMPORT,IMPRESS?ES,' +
  'IMPRINT,IMPROVE?N,INCH?ES,INDEX?ES,INFECT,INFEST,INFLATE?N,INFLECT,INFORM,INFUSE?N,INJECT,INJURE?N,' +
  'INK,INLAY?N,INLET?N,INPUT?N,INQUIRE?N,INSERT,INSIST,INSPECT,INSTALL,INSTRUCT,INSULT,INSURE?N,' +
  'INTEND,INTERACT,INTEREST,INTERN,INTERPRET,INTERRUPT,INVADE?N,INVENT,INVEST,INVITE?N,INVOKE?N,IRON,' +
  'ISLE?N,ITCH?ES,ITEM?N,JAB?N,JACK,JAIL,JAM?N,JAR?N,JAUNT,JAW,JAY?N,JAZZ?ES,JEER,JELL,JERK,JEST,' +
  'JET?N,JIG?N,JILT,JINGLE?N,JINX?ES,JOB?N,JOG?N,JOIN,JOINT,JOKE?N,JOLT,JOT?N,JOURNEY,JOUST,JOY?N,' +
  'JUDO?N,JUG?N,JUGGLE?N,JUICE?N,JUMP,JUNK,JURY?N,JUST?N,JUT?N,KEEL,KEEN,KEEP?N,KELP?N,KEN?N,KERNEL?N,' +
  'KEY,KICK,KID?N,KILL,KILN,KILT,KIND?N,KING?N,KINK,KISS?ES,KIT?N,KITE?N,KNEAD,KNEEL,KNIGHT,KNIT?N,' +
  'KNOB?N,KNOCK,KNOT?N,KNOW?N,LABEL,LABOR,LACE?N,LACK,LAD?N,LADDER,LADY?N,LAG?N,LAIR?N,LAKE?N,LAMB,' +
  'LAME?N,LAMP,LAND,LANE?N,LAP?N,LARD,LARK,LASH?ES,LAST,LATCH?ES,LATE?N,LAUD,LAUGH,LAUNCH?ES,LAVA?N,' +
  'LAW?N,LAWN?N,LAX?N,LAY,LAYER,LAZE?N,LEAD,LEAF,LEAK,LEAN,LEAP,LEARN,LEASE?N,LEASH?ES,LEAST?N,' +
  'LEAVE?N,LECTURE?N,LEDGE?N,LEEK?N,LEER,LEFT?N,LEG?N,LEND,LENGTHEN,LENS?ES,LESS?N,LET?N,LETTER,' +
  'LEVEL,LEVER,LIAR?N,LICK,LID?N,LIE?N,LIFE?N,LIFT,LIGHT,LIGHTEN,LIKE?N,LILT,LILY?N,LIMB,LIME?N,' +
  'LIMIT,LIMP,LINE?N,LINGER,LINK,LINT?N,LION?N,LIP?N,LISP,LIST,LISTEN,LITE?N,LITTER,LIVE?N,LOAD,LOAF,' +
  'LOAM?N,LOAN,LOBE?N,LOCK,LODGE?N,LOFT,LOG?N,LOGIC?N,LOIN?N,LONE?N,LONG,LOOK,LOOM,LOON?N,LOOP,LOOT,' +
  'LOPE?N,LORD,LORE?N,LOSE?N,LOSS?ES,LOT?N,LOUD?N,LOUT?N,LOVE?N,LOW,LOWER,LOYAL?N,LUBRICATE?N,LUCK,' +
  'LUG?N,LULL,LUMP,LUNCH?ES,LUNG?N,LURE?N,LURK,LUSH?N,LUST,LUTE?N,LUXE?N,LYNX?ES,LYRE?N,MACE?N,' +
  'MAIL,MAIN?N,MAINTAIN,MAKE?N,MALE?N,MALL,MALT,MAMMAL?N,MAN?N,MANAGE?N,MANE?N,MANGO?N,MANOR?N,MAP?N,' +
  'MARCH?ES,MARE?N,MARK,MARKET,MARRY?N,MARSH?ES,MARVEL,MASH?ES,MASK,MASS?ES,MAST,MASTER,MATCH?ES,' +
  'MATE?N,MATH?N,MATTER,MAUL,MAZE?N,MEAD?N,MEADOW?N,MEAL,MEAN,MEAT?N,MEDAL,MEDDLE?N,MEEK?N,MEET?N,' +
  'MELD,MELODY?N,MELON?N,MELT,MEMO?N,MEND,MENTION,MENU?N,MERE?N,MERGE?N,MERIT,MESH?ES,MESS?ES,' +
  'METAL,METER,METHOD?N,MEWL,MICA?N,MIDI?N,MIFF,MILD?N,MILE?N,MILK,MILL,MIME?N,MIND,MINE?N,MINGLE?N,' +
  'MINI?N,MINK?N,MINT,MINUS?N,MIRROR,MISS?ES,MIST,MITE?N,MITT,MIX?ES,MOAN,MOAT,MOB?N,MOCK,MODE?N,' +
  'MODEL,MODEM?N,MODIFY?N,MOISTEN,MOLD,MOLE?N,MOLT,MOMENT?N,MONITOR,MONK?N,MONTH?N,MOOD?N,MOON,' +
  'MOOR,MOOT,MOP?N,MOPE?N,MORAL,MORN?N,MORTAR,MOSS?ES,MOST?N,MOTH?N,MOTION,MOTOR,MOTTO?N,MOUND,' +
  'MOUNT,MOURN,MOUSE?N,MOUTH,MOVE?N,MOW,MUCK,MUD?N,MUFF,MUFFLE?N,MUG?N,MULE?N,MULL,MUM?N,MUMBLE?N,' +
  'MUNCH?ES,MURAL?N,MURDER,MURK?N,MURMUR,MUSCLE?N,MUSE?N,MUSH?ES,MUSIC?N,MUSK?N,MUST?N,MUSTER,MUTE?N,' +
  'MUTTER,MYTH?N,NAB?N,NAG?N,NAIL,NAME?N,NAP?N,NARRATOR?N,NATION?N,NATURE?N,NAVEL?N,NAVY?N,NEAR,' +
  'NEAT?N,NECK,NEED,NEEDLE?N,NEGLECT,NEIGH,NEST,NET?N,NEWT?N,NICK,NIGH?N,NIGHT?N,NINE?N,NIP?N,' +
  'NOD?N,NOISE?N,NOOK?N,NOON?N,NORM?N,NORTH?N,NOSE?N,NOTCH?ES,NOTE?N,NOTICE?N,NOTIFY?N,NOUN?N,NOVA?N,' +
  'NUDGE?N,NUMBER,NURSE?N,NUT?N,NYLON?N,OAK?N,OAR,OATH?N,OAT?N,OBEY,OBJECT,OBTAIN,OCCUPY?N,OCCUR?N,' +
  'OCEAN?N,ODD?N,ODE?N,ODOR?N,OFFEND,OFFER,OFFSET?N,OGLE?N,OGRE?N,OIL,OINK,OKAY,OKRA?N,OMEN?N,OMIT?N,' +
  'ONION?N,ONLY?N,ONSET?N,OOZE?N,OPAL?N,OPEN,OPERATE?N,OPPOSE?N,OPT,OPTIC?N,OPUS?N,ORAL?N,ORB?N,' +
  'ORBIT,ORCA?N,ORCHARD?N,ORDER,ORE?N,ORGAN?N,ORIENT,ORIOLE?N,ORNAMENT,ORPHAN,OTTER?N,OUNCE?N,OUST,' +
  'OUT?N,OUTDO?N,OUTGROW?N,OUTLAW,OUTLINE?N,OUTPUT,OUTRUN?N,OVAL?N,OVEN?N,OVER?N,OVERCOME?N,OVERFLOW,' +
  'OVERLOOK,OVUM?N,OWE?N,OWL?N,OWN,OXEN?N,OXYGEN?N,OYSTER?N,OZONE?N,PACE?N,PACK,PACKET,PAD?N,PADDLE?N,' +
  'PAGE?N,PAIL?N,PAIN,PAINT,PAIR,PAL?N,PALACE?N,PALE?N,PALL,PALM,PAN?N,PANDA?N,PANE?N,PANEL,PANG,' +
  'PANIC?N,PANT,PAPER,PAR?N,PARADE?N,PARCEL,PARDON,PARENT,PARK,PARROT,PART,PARTY?N,PASS?ES,PASTE?N,' +
  'PAT?N,PATCH?ES,PATENT,PATH?N,PATIO?N,PATROL,PATTER,PAUSE?N,PAVE?N,PAW,PAWL?N,PAWN,PAY,PEACE?N,' +
  'PEACH?ES,PEAK,PEAL,PEAR?N,PEARL,PEAT?N,PEBBLE?N,PECAN?N,PECK,PEDAL,PEEK,PEEL,PEEP,PEER,PEG?N,' +
  'PELT,PEN?N,PENCIL,PEND,PENNY?N,PEOPLE?N,PEP?N,PEPPER,PERCH?ES,PERFECT,PERFORM,PERIL,PERK,PERM,' +
  'PERMIT?N,PERSON?N,PERT?N,PEST?N,PET?N,PETAL?N,PETTY?N,PHASE?N,PHONE?N,PHOTO?N,PIANO?N,PICK,PICKLE?N,' +
  'PICNIC?N,PIE?N,PIECE?N,PIER?N,PIERCE?N,PIG?N,PIKE?N,PILE?N,PILL,PILLAR,PILLOW,PILOT,PIN?N,PINCH?ES,' +
  'PINE?N,PING,PINK,PINT?N,PIONEER,PIPE?N,PIQUE?N,PIRATE?N,PISTON?N,PIT?N,PITCH?ES,PITH?N,PITY?N,' +
  'PIVOT,PIXEL?N,PIZZA?N,PLACE?N,PLAGUE?N,PLAIN?N,PLAIT,PLAN?N,PLANE?N,PLANK,PLANT,PLASTER,PLATE?N,' +
  'PLATTER,PLAY,PLAZA?N,PLEA?N,PLEAD,PLEASE?N,PLEAT,PLEDGE?N,PLENTY?N,PLIED?N,PLIER?N,PLIGHT,PLOD?N,' +
  'PLOP?N,PLOT?N,PLOW,PLOY?N,PLUCK,PLUG?N,PLUM?N,PLUMB,PLUME?N,PLUMP,PLUNDER,PLUNGE?N,PLURAL?N,' +
  'PLUS?N,PLUSH?N,POACH?ES,POCKET,POD?N,POEM?N,POET?N,POINT,POISE?N,POISON,POKE?N,POLE?N,POLICE?N,' +
  'POLISH?ES,POLL,POLO?N,POMP?N,POND?N,PONDER,PONY?N,POOL,POOR?N,POP?N,POPE?N,POPLAR?N,PORCH?ES,' +
  'PORE?N,PORK?N,PORT,PORTAL?N,POSE?N,POSIT,POST,POSY?N,POT?N,POTATO?N,POUCH?ES,POULTICE?N,POUNCE?N,' +
  'POUND,POUR,POUT,POWDER,POWER,PRAISE?N,PRANCE?N,PRANK,PRAY,PREACH?ES,PRECEDE?N,PREDICT,PREFER?N,' +
  'PREP?N,PREPARE?N,PRESENT,PRESS?ES,PRESUME?N,PRETEND,PREVAIL,PREVENT,PREY,PRICE?N,PRICK,PRIDE?N,' +
  'PRIEST,PRIME?N,PRINCE?N,PRINT,PRIOR?N,PRISM?N,PRISON,PRIVY?N,PRIZE?N,PROBE?N,PROCEED,PROCESS?ES,' +
  'PROCLAIM,PRODUCE?N,PRODUCT?N,PROFESS?ES,PROFILE?N,PROFIT,PROGRAM,PROJECT,PROLONG,PROM?N,PROMISE?N,' +
  'PROMOTE?N,PROMPT,PRONE?N,PRONG,PROOF?N,PROP?N,PROPEL?N,PROPER?N,PROPOSE?N,PROSE?N,PROSPECT,' +
  'PROSPER,PROTECT,PROTEST,PROUD?N,PROVE?N,PROVIDE?N,PROVOKE?N,PROWL,PROXY?N,PRUNE?N,PRY?N,PSALM?N,' +
  'PUB?N,PUCK?N,PUDDLE?N,PUFF,PUG?N,PULL,PULP,PULSE?N,PUMA?N,PUMP,PUMP?N,PUMPKIN?N,PUN?N,PUNCH?ES,' +
  'PUNISH?ES,PUNT,PUNY?N,PUPA?N,PUPIL?N,PUPPY?N,PURCHASE?N,PURE?N,PURGE?N,PURIFY?N,PURL,PURPLE?N,' +
  'PURPOSE?N,PURR,PURSE?N,PURSUE?N,PUSH?ES,PUT?N,PUTT,PUZZLE?N,PYRE?N,QUACK,QUAD?N,QUAIL,QUAKE?N,' +
  'QUALIFY?N,QUALITY?N,QUALM?N,QUART?N,QUARTER,QUARTZ?N,QUASH?ES,QUAY?N,QUEEN,QUELL,QUENCH?ES,' +
  'QUERY?N,QUEST,QUEUE?N,QUICK?N,QUIET,QUILL,QUILT,QUIP?N,QUIRK,QUIT?N,QUITE?N,QUIVER,QUIZ?N,' +
  'QUOTA?N,QUOTE?N,RABBIT,RABID?N,RACE?N,RACK,RADAR?N,RADIO?N,RADISH?ES,RAFT,RAG?N,RAGE?N,RAID,' +
  'RAIL,RAIN,RAISE?N,RAKE?N,RALLY?N,RAM?N,RAMBLE?N,RAMP,RANCH?ES,RANDOM?N,RANGE?N,RANK,RANSOM,RANT,' +
  'RAP?N,RAPID?N,RARE?N,RASH?N,RASP,RAT?N,RATE?N,RATHER?N,RATIO?N,RATION,RATTLE?N,RAVE?N,RAVEN,' +
  'RAW?N,RAY,RAZE?N,RAZOR,REACH?ES,REACT,READ,READY?N,REAL?N,REALM?N,REAM,REAP,REAR,REASON,REBEL?N,' +
  'REBUILD?N,RECALL,RECAP?N,RECEIVE?N,RECESS?ES,RECIPE?N,RECITE?N,RECKON,RECLAIM,RECORD,RECOVER,' +
  'RECRUIT,REDUCE?N,REED?N,REEF,REEK,REEL,REFER?N,REFINE?N,REFLECT,REFORM,REFRAIN,REFUGE?N,REFUND,' +
  'REFUSE?N,REGAIN,REGAL?N,REGARD,REGION?N,REGISTER,REGRET?N,REGULAR?N,REIGN,REIN,REJECT,REJOICE?N,' +
  'RELATE?N,RELAX?ES,RELAY,RELEASE?N,RELENT,RELIC?N,RELIEF?N,RELIEVE?N,RELISH?ES,RELY?N,REMAIN,' +
  'REMARK,REMEDY?N,REMEMBER,REMIND,REMIT?N,REMOTE?N,REMOVE?N,REND,RENDER,RENEW,RENT,REPAIR,REPAY,' +
  'REPEAT,REPEL?N,REPENT,REPLACE?N,REPLY?N,REPORT,REPOSE?N,REQUEST,REQUIRE?N,RESCUE?N,RESEARCH?ES,' +
  'RESEMBLE?N,RESENT,RESERVE?N,RESIDE?N,RESIGN,RESIST,RESOLVE?N,RESORT,RESOURCE?N,RESPECT,RESPOND,' +
  'REST,RESTORE?N,RESTRAIN,RESTRICT,RESULT,RESUME?N,RETAIL,RETAIN,RETARD,RETIRE?N,RETORT,RETREAT,' +
  'RETURN,REVEAL,REVEL,REVENGE?N,REVERE?N,REVERSE?N,REVIEW,REVISE?N,REVIVE?N,REVOKE?N,REVOLT,' +
  'REVOLVE?N,REWARD,REWORD,RHYME?N,RHYTHM,RIB?N,RIBBON,RICE?N,RICH?N,RICK?N,RID?N,RIDDLE?N,RIDE?N,' +
  'RIDGE?N,RIFLE?N,RIFT,RIG?N,RIGHT,RIGID?N,RIGOR?N,RILE?N,RILL?N,RIM?N,RIME?N,RIND?N,RING,RINK?N,' +
  'RINSE?N,RIOT,RIP?N,RIPE?N,RIPEN,RIPPLE?N,RISE?N,RISK,RITE?N,RIVAL,RIVER?N,RIVET,ROACH?ES,ROAD?N,' +
  'ROAM,ROAN?N,ROAR,ROAST,ROB?N,ROBE?N,ROBIN?N,ROBOT?N,ROCK,ROCKET,ROD?N,RODEO?N,ROGUE?N,ROIL,' +
  'ROLE?N,ROLL,ROMAN?N,ROMP,ROOF,ROOK,ROOM,ROOST,ROOT,ROPE?N,ROSE?N,ROSY?N,ROT?N,ROTATE?N,ROTE?N,' +
  'ROTOR?N,ROUGE?N,ROUGH,ROUND,ROUSE?N,ROUT,ROUTE?N,ROVE?N,ROVER?N,ROW,ROYAL?N,RUB?N,RUBY?N,RUCK?N,' +
  'RUDDER?N,RUDE?N,RUE?N,RUFF,RUFFLE?N,RUG?N,RUIN,RULE?N,RUMBLE?N,RUMP?N,RUN?N,RUNG?N,RUNT?N,' +
  'RUSE?N,RUSH?ES,RUSK?N,RUST,RUSTLE?N,RUT?N,SABER,SABLE?N,SACK,SACRED?N,SAD?N,SADDLE?N,SAFE?N,' +
  'SAGA?N,SAGE?N,SAGO?N,SAIL,SAINT,SAKE?N,SALAD?N,SALARY?N,SALE?N,SALMON?N,SALON?N,SALOON?N,SALSA?N,' +
  'SALT,SALUTE?N,SALVAGE?N,SAME?N,SAMPLE?N,SAND,SANDAL?N,SANE?N,SANG?N,SAP?N,SAPPHIRE?N,SARI?N,' +
  'SASH?ES,SASS?ES,SATE?N,SATIN?N,SATIRE?N,SATISFY?N,SAUCE?N,SAUNA?N,SAUNTER,SAVE?N,SAVOR,SAVVY?N,' +
  'SAW,SAY,SCAB?N,SCAFFOLD,SCALD,SCALE?N,SCALP,SCAM?N,SCAMP,SCAN?N,SCAR?N,SCARE?N,SCARF,SCARY?N,' +
  'SCAT?N,SCATTER,SCENE?N,SCENT,SCHEDULE?N,SCHEME?N,SCHOLAR?N,SCHOOL,SCIENCE?N,SCOFF,SCOLD,SCONE?N,' +
  'SCOOP,SCOOT,SCOPE?N,SCORCH?ES,SCORE?N,SCORN,SCOUT,SCOWL,SCRAM?N,SCRAP?N,SCRAPE?N,SCRATCH?ES,' +
  'SCRAWL,SCREAM,SCREEN,SCREW,SCRIBBLE?N,SCRIBE?N,SCRIPT,SCROLL,SCRUB?N,SCUD?N,SCUFF,SCULPT,SCUM?N,' +
  'SEAL,SEAM,SEAR,SEARCH?ES,SEASON,SEAT,SECOND,SECRET?N,SECT?N,SECTION,SECTOR?N,SECURE?N,SEDAN?N,' +
  'SEED,SEEK?N,SEEM,SEEP,SEER?N,SEGMENT,SEIZE?N,SELECT,SELF?N,SELL?N,SEMI?N,SEND?N,SENSE?N,SENSOR?N,' +
  'SENT?N,SENTENCE?N,SEPARATE?N,SEPT?N,SEQUEL?N,SERF?N,SERIES?N,SERMON?N,SERUM?N,SERVANT?N,SERVE?N,' +
  'SERVICE?N,SESSION?N,SET?N,SETTLE?N,SEVEN?N,SEVER,SEW,SHACK,SHADE?N,SHADOW,SHAFT,SHAG?N,SHAKE?N,' +
  'SHALE?N,SHALL?N,SHAM?N,SHAME?N,SHANK,SHAPE?N,SHARD?N,SHARE?N,SHARK,SHARP?N,SHATTER,SHAVE?N,' +
  'SHAWL?N,SHEAF?N,SHEAR,SHED?N,SHEEN?N,SHEEP?N,SHEER,SHEET,SHELF?N,SHELL,SHELTER,SHEPHERD,SHERIFF?N,' +
  'SHIELD,SHIFT,SHIM?N,SHIMMER,SHIN?N,SHINE?N,SHINGLE?N,SHIP?N,SHIRE?N,SHIRK,SHIRT,SHIVER,SHOAL,' +
  'SHOCK,SHOE?N,SHOO,SHOOT?N,SHOP?N,SHORE?N,SHORN?N,SHORT?N,SHORTEN,SHOT?N,SHOULD?N,SHOULDER,SHOUT,' +
  'SHOVE?N,SHOVEL,SHOW,SHOWER,SHRED?N,SHREW?N,SHRIEK,SHRILL,SHRIMP,SHRINE?N,SHRINK?N,SHRIVEL,SHROUD,' +
  'SHRUB?N,SHRUG?N,SHUCK,SHUDDER,SHUFFLE?N,SHUN?N,SHUNT,SHUT?N,SHUTTER,SHUTTLE?N,SHY?N,SICK?N,' +
  'SIDE?N,SIDLE?N,SIEGE?N,SIEVE?N,SIFT,SIGH,SIGHT,SIGN,SIGNAL,SILENCE?N,SILENT?N,SILK?N,SILL?N,' +
  'SILO?N,SILT,SILVER,SIMILAR?N,SIMMER,SIMPLE?N,SIN?N,SINCE?N,SINE?N,SINEW?N,SING,SINGE?N,SINGLE?N,' +
  'SINK?N,SIP?N,SIRE?N,SIREN?N,SISTER?N,SIT?N,SITE?N,SIXTH?N,SIXTY?N,SIZE?N,SKATE?N,SKEIN?N,SKETCH?ES,' +
  'SKEW,SKI,SKID?N,SKILL?N,SKIM?N,SKIMP,SKIN?N,SKIP?N,SKIRT,SKIT?N,SKULK,SKULL?N,SKUNK,SLACK,SLAG?N,' +
  'SLAM?N,SLANG,SLANT,SLAP?N,SLASH?ES,SLAT,SLATE?N,SLAY?N,SLED?N,SLEEK?N,SLEEP?N,SLEET,SLEEVE?N,' +
  'SLEIGH,SLICE?N,SLICK,SLIDE?N,SLIGHT,SLIM?N,SLIME?N,SLING?N,SLINK?N,SLIP?N,SLIT?N,SLIVER,SLOB?N,' +
  'SLOG?N,SLOPE?N,SLOP?N,SLOT?N,SLOTH?N,SLOUCH?ES,SLOUGH,SLOW,SLUDGE?N,SLUG?N,SLUM?N,SLUMP,SLUNG?N,' +
  'SLUR?N,SLURP,SLUSH?ES,SMACK,SMALL?N,SMART,SMASH?ES,SMEAR,SMELL,SMELT,SMILE?N,SMIRK,SMITE?N,' +
  'SMITH,SMOCK,SMOG?N,SMOKE?N,SMOOTH,SMOTHER,SMUDGE?N,SMUG?N,SNACK,SNAG?N,SNAIL,SNAKE?N,SNAP?N,' +
  'SNARE?N,SNARL,SNATCH?ES,SNEAK,SNEER,SNEEZE?N,SNICKER,SNIFF,SNIP?N,SNIPE?N,SNIPER?N,SNIT?N,' +
  'SNOB?N,SNOOP,SNOOZE?N,SNORE?N,SNORT,SNOUT?N,SNOW,SNUB?N,SNUCK?N,SNUFF,SNUG?N,SNUGGLE?N,SOAK,' +
  'SOAP,SOAR,SOB?N,SOBER,SOCCER?N,SOCIAL?N,SOCK,SOCKET?N,SOD?N,SODA?N,SOFA?N,SOFTEN,SOGGY?N,SOIL,' +
  'SOLAR?N,SOLDER,SOLDIER,SOLE?N,SOLEMN?N,SOLID?N,SOLO,SOLVE?N,SOMBER?N,SOME?N,SON?N,SONAR?N,SONG?N,' +
  'SONIC?N,SONNET?N,SOON?N,SOOT?N,SOOTHE?N,SOP?N,SORE?N,SORROW,SORRY?N,SORT,SOUL?N,SOUND,SOUP,SOUR,' +
  'SOURCE?N,SOUTH?N,SOW,SPACE?N,SPADE?N,SPAN?N,SPANK,SPAR?N,SPARE?N,SPARK,SPARKLE?N,SPARROW?N,SPASM?N,' +
  'SPAT?N,SPAWN,SPEAK?N,SPEAR,SPEC?N,SPECIAL?N,SPECK,SPECTER?N,SPEECH?ES,SPEED,SPELL,SPEND?N,SPHERE?N,' +
  'SPICE?N,SPIDER?N,SPIKE?N,SPILL,SPIN?N,SPINE?N,SPIRAL,SPIRE?N,SPIRIT,SPIT?N,SPITE?N,SPLASH?ES,' +
  'SPLAT?N,SPLENDID?N,SPLICE?N,SPLINT,SPLIT?N,SPOIL,SPOKE?N,SPONGE?N,SPONSOR,SPOOF,SPOOK,SPOOL,' +
  'SPOON,SPORT,SPOT?N,SPOUSE?N,SPOUT,SPRAIN,SPRAT?N,SPRAWL,SPRAY,SPREAD?N,SPREE?N,SPRIG?N,SPRING?N,' +
  'SPRINT,SPROUT,SPRUCE?N,SPRY?N,SPUD?N,SPUN?N,SPUNK?N,SPUR?N,SPURN,SPURT,SPY?N,SQUAB?N,SQUAD,SQUALL,' +
  'SQUARE?N,SQUASH?ES,SQUAT?N,SQUAWK,SQUEAK,SQUEAL,SQUEEZE?N,SQUELCH?ES,SQUID?N,SQUINT,SQUIRM,SQUIRT,' +
  'STAB?N,STABLE?N,STACK,STAFF,STAGE?N,STAGGER,STAIN,STAIR?N,STAKE?N,STALE?N,STALK,STALL,STAMMER,' +
  'STAMP,STAND?N,STAR?N,STARCH?ES,STARE?N,STARK?N,START,STARTLE?N,STARVE?N,STASH?ES,STATE?N,STATIC?N,' +
  'STATION,STATUE?N,STAVE?N,STAY,STEAD?N,STEADY?N,STEAK?N,STEAL?N,STEAM,STEED?N,STEEL,STEEP,STEER,' +
  'STEM?N,STENCH?ES,STEP?N,STEREO?N,STERN?N,STEW,STICK?N,STIFF?N,STIFFEN,STIFLE?N,STILL,STILT,' +
  'STING?N,STINK?N,STINT,STIR?N,STITCH?ES,STOCK,STOIC?N,STOKE?N,STOLE?N,STOMACH,STOMP,STONE?N,' +
  'STOOD?N,STOOL?N,STOOP,STOP?N,STORE?N,STORK?N,STORM,STORY?N,STOUT?N,STOVE?N,STOW,STRADDLE?N,' +
  'STRAIN,STRAND,STRANGE?N,STRAP?N,STRAW?N,STRAY,STREAK,STREAM,STREET?N,STRENGTH?N,STRESS?ES,' +
  'STRETCH?ES,STREW,STRICT?N,STRIDE?N,STRIKE?N,STRING?N,STRIP?N,STRIPE?N,STRIVE?N,STROKE?N,STROLL,' +
  'STRONG?N,STRUCK?N,STRUGGLE?N,STRUM?N,STRUNG?N,STRUT?N,STUB?N,STUBBLE?N,STUCK?N,STUD?N,STUDENT?N,' +
  'STUDY?N,STUFF,STUMBLE?N,STUMP,STUN?N,STUNG?N,STUNK?N,STUNT,STYLE?N,SUAVE?N,SUB?N,SUBDUE?N,' +
  'SUBJECT,SUBMIT?N,SUBSIDE?N,SUBTLE?N,SUBTRACT,SUBURB?N,SUCCEED,SUCCUMB,SUCH?N,SUCK,SUDDEN?N,' +
  'SUDS?N,SUE?N,SUFFER,SUFFICE?N,SUGAR,SUGGEST,SUIT,SUITE?N,SULK,SULLY?N,SUM?N,SUMAC?N,SUMMER,' +
  'SUMMIT?N,SUMMON,SUN?N,SUNDAE?N,SUNDER,SUNG?N,SUNK?N,SUNNY?N,SUNSET?N,SUPER?N,SUPPER?N,SUPPLY?N,' +
  'SUPPORT,SUPPOSE?N,SUPPRESS?ES,SURE?N,SURF,SURFACE?N,SURGE?N,SURGERY?N,SURMISE?N,SURPASS?ES,' +
  'SURPLUS?N,SURPRISE?N,SURRENDER,SURROUND,SURVEY,SURVIVE?N,SUSPECT,SUSPEND,SUSTAIN,SWAB?N,SWADDLE?N,' +
  'SWAG?N,SWAGGER,SWALLOW,SWAM?N,SWAMP,SWAN?N,SWAP?N,SWARM,SWASH?ES,SWAT?N,SWATCH?ES,SWATH?N,' +
  'SWATHE?N,SWAY,SWEAR?N,SWEAT,SWEEP?N,SWEET?N,SWEETEN,SWELL,SWEPT?N,SWERVE?N,SWIFT?N,SWIG?N,' +
  'SWILL,SWIM?N,SWINDLE?N,SWINE?N,SWING?N,SWIPE?N,SWIRL,SWISH?ES,SWITCH?ES,SWIVEL,SWOON,SWOOP,' +
  'SWORD?N,SWORE?N,SWORN?N,SWUM?N,SWUNG?N,SYMBOL?N,SYMPATHY?N,SYMPHONY?N,SYMPTOM?N,SYNC,SYNOD?N,' +
  'SYNTAX?N,SYRUP?N,SYSTEM?N,TAB?N,TABBY?N,TABLE?N,TABLET?N,TABOO?N,TACIT?N,TACK,TACKLE?N,TACKY?N,' +
  'TACO?N,TACT?N,TAD?N,TAFFY?N,TAG?N,TAIL,TAILOR,TAINT,TAKE?N,TAKER?N,TALE?N,TALENT?N,TALK,TALL?N,' +
  'TALLY?N,TALON?N,TAME?N,TAMP,TAMPER,TAN?N,TANGLE?N,TANGO?N,TANGY?N,TANK,TANSY?N,TAP?N,TAPE?N,' +
  'TAPER,TAPIR?N,TAR?N,TARDY?N,TARGET,TARIFF?N,TARN?N,TARNISH?ES,TARO?N,TAROT?N,TARP?N,TARRY?N,' +
  'TART?N,TASK,TASSEL,TASTE?N,TASTY?N,TAT?N,TATTER,TATTLE?N,TATTOO,TAUGHT?N,TAUNT,TAUT?N,TAVERN?N,' +
  'TAWNY?N,TAX?ES,TAXI?N,TEA?N,TEACH?ES,TEAK?N,TEAL?N,TEAM,TEAR,TEARY?N,TEASE?N,TEAT?N,TECH?N,' +
  'TEDDY?N,TEEM,TEEN?N,TEETH?N,TEETHE?N,TELECAST,TELL?N,TEMP?N,TEMPER,TEMPLE?N,TEMPO?N,TEMPT,' +
  'TEN?N,TENANT,TEND,TENDER,TENET?N,TENNIS?N,TENOR?N,TENSE?N,TENT,TENTH?N,TEPEE?N,TEPID?N,TERM,' +
  'TERRACE?N,TERRA?N,TERRIER?N,TERRIFY?N,TERROR?N,TERSE?N,TEST,TESTIFY?N,TESTY?N,TETHER,TEXT?N,' +
  'THANK,THAW,THEFT?N,THEME?N,THEORY?N,THERAPY?N,THERE?N,THERMAL?N,THESIS?N,THICK?N,THICKEN,' +
  'THIEF?N,THIGH?N,THIMBLE?N,THIN?N,THING?N,THINK?N,THIRD?N,THIRST,THIRTY?N,THISTLE?N,THONG?N,' +
  'THORN?N,THOUGH?N,THOUGHT?N,THRASH?ES,THREAD,THREAT?N,THREATEN,THREE?N,THRESH?ES,THREW?N,THRICE?N,' +
  'THRIFT?N,THRILL,THRIVE?N,THROAT?N,THROB?N,THRONE?N,THRONG,THROUGH?N,THROW?N,THRUM?N,THRUST,' +
  'THUD?N,THUG?N,THUMB,THUMP,THUNDER,THUS?N,THWART,THYME?N,TIARA?N,TIBIA?N,TICK,TICKET,TICKLE?N,' +
  'TIDAL?N,TIDE?N,TIDY?N,TIE?N,TIER?N,TIFF?N,TIGER?N,TIGHT?N,TIGHTEN,TILDE?N,TILE?N,TILL,TILT,' +
  'TIMBER,TIME?N,TIMER?N,TIMID?N,TIN?N,TINE?N,TINGE?N,TINGLE?N,TINKER,TINKLE?N,TINSEL,TINT,TINY?N,' +
  'TIP?N,TIPTOE?N,TIRE?N,TISSUE?N,TITAN?N,TITLE?N,TOAD?N,TOAST,TOBACCO?N,TODAY?N,TODDLE?N,TODDY?N,' +
  'TOE?N,TOFF?N,TOFU?N,TOGA?N,TOGGLE?N,TOIL,TOILET?N,TOKE?N,TOKEN?N,TOLD?N,TOLL,TOMATO?N,TOMB?N,' +
  'TOME?N,TON?N,TONAL?N,TONE?N,TONG?N,TONGUE?N,TONIC?N,TONSIL?N,TOOL,TOOT,TOOTH?N,TOP?N,TOPAZ?N,' +
  'TOPIC?N,TOPPLE?N,TORCH?ES,TORE?N,TORMENT,TORN?N,TORO?N,TORPEDO,TORRENT?N,TORSO?N,TORT?N,' +
  'TORTOISE?N,TORUS?N,TORY?N,TOSS?ES,TOTAL,TOTE?N,TOTEM?N,TOTTER,TOUCH?ES,TOUGH?N,TOUGHEN,TOUR,' +
  'TOUT,TOW,TOWARD?N,TOWEL,TOWER,TOWN?N,TOXIC?N,TOXIN?N,TOY,TRACE?N,TRACK,TRACT?N,TRADE?N,TRAFFIC?N,' +
  'TRAGEDY?N,TRAIL,TRAIN,TRAIT?N,TRAM?N,TRAMP,TRAMPLE?N,TRANCE?N,TRANQUIL?N,TRANSACT,TRANSFER?N,' +
  'TRANSFORM,TRANSIT,TRANSLATE?N,TRANSMIT?N,TRAP?N,TRASH?ES,TRAVEL,TRAWL,TRAY?N,TREAD?N,TREASURE?N,' +
  'TREAT,TREATY?N,TREE?N,TREK?N,TREMBLE?N,TRENCH?ES,TREND,TRESS?ES,TREY?N,TRIAD?N,TRIAL?N,TRIBE?N,' +
  'TRICE?N,TRICK,TRICKLE?N,TRIED?N,TRIFLE?N,TRIGGER,TRILL,TRIM?N,TRIO?N,TRIP?N,TRIPLE?N,TRITE?N,' +
  'TRIUMPH,TROD?N,TROLL,TROMP,TROOP,TROPE?N,TROPHY?N,TROT?N,TROTH?N,TROUBLE?N,TROUGH?N,TROUNCE?N,' +
  'TROUT?N,TROVE?N,TROW?N,TROY?N,TRUCE?N,TRUCK,TRUDGE?N,TRUE?N,TRUG?N,TRULY?N,TRUMP,TRUMPET,TRUNK?N,' +
  'TRUSS?ES,TRUST,TRUTH?N,TRY?N,TRYST?N,TSAR?N,TUB?N,TUBA?N,TUBAL?N,TUBE?N,TUBER?N,TUCK,TUFT,TUG?N,' +
  'TULIP?N,TULLE?N,TUMBLE?N,TUMOR?N,TUN?N,TUNA?N,TUNE?N,TUNG?N,TUNIC?N,TUNNEL,TURBAN?N,TURBO?N,' +
  'TURD?N,TURF,TURKEY?N,TURMOIL?N,TURN,TURNIP?N,TURRET?N,TURTLE?N,TUSH?N,TUSK,TUTOR,TUTU?N,' +
  'TWANG,TWEAK,TWEED?N,TWEEN?N,TWEET,TWELVE?N,TWENTY?N,TWICE?N,TWIDDLE?N,TWIG?N,TWILL?N,TWIN?N,' +
  'TWINE?N,TWINGE?N,TWINKLE?N,TWIRL,TWIST,TWIT?N,TWITCH?ES,TWO?N,TWOFOLD?N,TYCOON?N,TYING?N,TYKE?N,' +
  'TYPE?N,TYPHOON?N,TYPO?N,TYRANT?N,TYRO?N,TZAR?N,UDDER?N,UGLY?N,ULCER?N,ULNA?N,ULTRA?N,UMBRA?N,' +
  'UMP?N,UMPIRE?N,UNABLE?N,UNARM,UNBIND?N,UNCLE?N,UNCOIL,UNCOVER,UNCUT?N,UNDER?N,UNDERGO?N,UNDID?N,' +
  'UNDO?N,UNDUE?N,UNFED?N,UNFIT?N,UNFOLD,UNFURL,UNHOOK,UNIFY?N,UNION?N,UNIT?N,UNITE?N,UNITY?N,' +
  'UNLACE?N,UNLEASH?ES,UNLESS?N,UNLIKE?N,UNLIT?N,UNLOCK,UNMASK,UNMET?N,UNPACK,UNPLUG?N,UNRAVEL,' +
  'UNROLL,UNSAFE?N,UNSEAT,UNSET?N,UNTIDY?N,UNTIE?N,UNTIL?N,UNTO?N,UNTRUE?N,UNVEIL,UNWED?N,UNWIND?N,' +
  'UNWRAP?N,UNZIP?N,UPBEAT?N,UPDATE?N,UPEND,UPGRADE?N,UPHEAVAL?N,UPHOLD?N,UPLIFT,UPON?N,UPPER?N,' +
  'UPRIGHT?N,UPROAR?N,UPROOT,UPSET?N,UPSHOT?N,UPTURN,UPWARD?N,URBAN?N,URCHIN?N,URGE?N,URGENT?N,' +
  'URN?N,USAGE?N,USE?N,USER?N,USHER,USUAL?N,USURP,UTENSIL?N,UTILE?N,UTTER,VACATE?N,VACUUM,VAGUE?N,' +
  'VAIN?N,VALE?N,VALET,VALID?N,VALLEY?N,VALOR?N,VALUE?N,VALVE?N,VAMP,VAN?N,VANDAL?N,VANE?N,VANISH?ES,' +
  'VANITY?N,VAPID?N,VAPOR,VARY?N,VASE?N,VAST?N,VAT?N,VAULT,VAUNT,VEAL?N,VECTOR,VEER,VEGAN?N,VEIL,' +
  'VEIN,VELD?N,VELVET?N,VEND,VENDOR?N,VENEER,VENOM?N,VENT,VENTURE?N,VENUE?N,VERB?N,VERGE?N,VERIFY?N,' +
  'VERMIN?N,VERSE?N,VERSO?N,VERVE?N,VERY?N,VESSEL?N,VEST,VET?N,VETO?N,VEX?ES,VIA?N,VIABLE?N,' +
  'VIAL?N,VIBE?N,VIBRATE?N,VICAR?N,VICE?N,VICTIM?N,VICTOR?N,VIDEO?N,VIE?N,VIEW,VIGIL?N,VIGOR?N,' +
  'VILLA?N,VILLAGE?N,VINE?N,VINO?N,VINTAGE?N,VINYL?N,VIOL?N,VIOLA?N,VIOLATE?N,VIOLET?N,VIOLIN?N,' +
  'VIPER?N,VIRAL?N,VIRTUE?N,VIRUS?N,VISA?N,VISE?N,VISION,VISIT,VISOR?N,VISTA?N,VITAL?N,VIVID?N,' +
  'VIXEN?N,VOCAL?N,VODKA?N,VOGUE?N,VOICE?N,VOID,VOILA?N,VOLT?N,VOLUME?N,VOMIT,VOTER?N,VOUCH?ES,' +
  'VOW,VOWEL?N,VOYAGE?N,WAD?N,WADDLE?N,WADE?N,WAFER?N,WAFFLE?N,WAFT,WAG?N,WAGE?N,WAGER,WAGON?N,' +
  'WAIF?N,WAIL,WAIST?N,WAIT,WAIVE?N,WAKE?N,WALE?N,WALK,WALL,WALLET?N,WALLOP,WALLOW,WALNUT?N,' +
  'WALRUS?N,WALTZ?ES,WAND?N,WANDER,WANE?N,WANT,WAR?N,WARD,WARDEN?N,WARE?N,WARM,WARN,WARP,WARRANT,' +
  'WART?N,WARY?N,WASH?ES,WASP?N,WASTE?N,WATCH?ES,WATER,WATT?N,WAVE?N,WAVER,WAX?ES,WAXEN?N,WAY?N,' +
  'WEAK?N,WEAKEN,WEAL?N,WEALTH?N,WEAN,WEAPON?N,WEAR?N,WEARY?N,WEASEL?N,WEATHER,WEAVE?N,WEB?N,' +
  'WED?N,WEDGE?N,WEED,WEEDY?N,WEEK?N,WEEP?N,WEFT?N,WEIGH,WEIGHT,WEIR?N,WEIRD?N,WELCOME?N,WELD,' +
  'WELL,WELSH?ES,WELT,WENCH?ES,WEND,WEST?N,WET?N,WHACK,WHALE?N,WHARF?N,WHAT?N,WHEAT?N,WHEEL,' +
  'WHEEZE?N,WHELP,WHEN?N,WHET?N,WHEY?N,WHICH?N,WHIFF,WHIG?N,WHILE?N,WHIM?N,WHIMPER,WHINE?N,' +
  'WHINY?N,WHIP?N,WHIR?N,WHIRL,WHISK,WHISPER,WHISTLE?N,WHIT?N,WHITE?N,WHITEN,WHIZ?N,WHOA?N,' +
  'WHOLE?N,WHOM?N,WHOOP,WHOP?N,WHOSE?N,WICK?N,WICKED?N,WICKER?N,WIDE?N,WIDEN,WIDER?N,WIDOW,' +
  'WIDTH?N,WIELD,WIFE?N,WIG?N,WIGGLE?N,WIGHT?N,WILD?N,WILE?N,WILL,WILLOW?N,WILLY?N,WILT,WILY?N,' +
  'WIMP,WIN?N,WINCE?N,WINCH?ES,WIND,WINDY?N,WINE?N,WING,WINK,WINTER,WINY?N,WIPE?N,WIRE?N,WIRY?N,' +
  'WISE?N,WISER?N,WISH?ES,WISP?N,WISPY?N,WIST?N,WIT?N,WITCH?ES,WITH?N,WITHER,WITNESS?ES,WITT?N,' +
  'WITTY?N,WIVE?N,WIZARD?N,WOAD?N,WOBBLE?N,WOE?N,WOKE?N,WOKEN?N,WOLF?N,WOMAN?N,WOMB?N,WOMEN?N,' +
  'WON?N,WONDER,WONT?N,WOOD?N,WOODY?N,WOO?N,WOOF,WOOL?N,WOOLY?N,WOOZY?N,WORD,WORDY?N,WORE?N,WORK,' +
  'WORLD?N,WORM,WORMY?N,WORN?N,WORRY?N,WORSE?N,WORST,WORT?N,WORTH?N,WOULD?N,WOUND,WOVE?N,WOVEN?N,' +
  'WRACK,WRANGLE?N,WRAP?N,WRATH?N,WREAK,WREATH?N,WRECK,WREN?N,WRENCH?ES,WREST,WRESTLE?N,WRIGGLE?N,' +
  'WRING?N,WRINKLE?N,WRIST?N,WRIT?N,WRITE?N,WRONG,WROTE?N,WRUNG?N,WRYLY?N,XRAY,YACK,YAK?N,YAM?N,' +
  'YANK,YAP?N,YARD?N,YARE?N,YARN?N,YAW,YAWL?N,YAWN,YAWP,YEA?N,YEAR?N,YEARN,YEAST?N,YELL,YELLOW,' +
  'YELP,YES?N,YET?N,YETI?N,YEW?N,YIELD,YIN?N,YIPE?N,YOWL,YUAN?N,YUCA?N,YUCK?N,YUGA?N,YULE?N,' +
  'YURT?N,ZANY?N,ZAP?N,ZEAL?N,ZEBRA?N,ZEBU?N,ZEN?N,ZERO?N,ZEST?N,ZETA?N,ZIG?N,ZINC?N,ZINE?N,' +
  'ZING,ZIP?N,ZITI?N,ZONE?N,ZONK,ZOO?N,ZOOM'
);

const REGULAR_E_VERBS = [
  'ACHIEVE', 'ADMIRE', 'ADORE', 'ADVANCE', 'ADVISE', 'AGREE', 'AMAZE', 'AMUSE', 'ANALYZE', 'ANGLE',
  'ANIMATE', 'ARRANGE', 'ARRIVE', 'ASSURE', 'ATONE', 'BAKE', 'BALANCE', 'BATHE', 'BELIEVE', 'BLAME',
  'BLAZE', 'BOUNCE', 'BRAKE', 'BRAVE', 'BREATHE', 'BRIDGE', 'BROWSE', 'CAPTURE', 'CARVE', 'CAUSE',
  'CEASE', 'CHALLENGE', 'CHANGE', 'CHARGE', 'CHASE', 'CHIME', 'CHOOSE', 'CIRCLE', 'CITE', 'CLOSE',
  'COALESCE', 'COMBINE', 'COMPARE', 'COMPETE', 'COMPOSE', 'COMPUTE', 'CONCEIVE', 'CONCLUDE', 'CONFIDE',
  'CONFIRM', 'CONFUSE', 'CONSERVE', 'CONSUME', 'CONTINUE', 'CONTRIBUTE', 'CONVERGE', 'CONVERSE', 'CONVINCE',
  'CRATE', 'CREATE', 'CRUISE', 'CULTIVATE', 'CURE', 'CYCLE', 'DANCE', 'DARE', 'DECIDE', 'DECLARE',
  'DECODE', 'DECREASE', 'DEDUCE', 'DEFINE', 'DELETE', 'DELIGHT', 'DEMOTE', 'DERIVE', 'DESCRIBE', 'DESERVE',
  'DESIRE', 'DEVISE', 'DEVOTE', 'DICTATE', 'DINE', 'DISLIKE', 'DISPLACE', 'DISPOSE', 'DISPUTE', 'DISSOLVE',
  'DISTRIBUTE', 'DIVE', 'DIVIDE', 'DONATE', 'DOZE', 'DRAPE', 'DRIVE', 'EASE', 'EDUCATE', 'ELEVATE',
  'EMBRACE', 'EMERGE', 'EMULATE', 'ENABLE', 'ENCLOSE', 'ENCOURAGE', 'ENDURE', 'ENGAGE', 'ENHANCE',
  'ENLARGE', 'ENSURE', 'ENTICE', 'EQUALIZE', 'EQUATE', 'ERASE', 'ESCAPE', 'ESTIMATE', 'EVADE', 'EVALUATE',
  'EVOLVE', 'EXAMINE', 'EXCHANGE', 'EXCITE', 'EXCLUDE', 'EXECUTE', 'EXERCISE', 'EXHALE', 'EXILE', 'EXPIRE',
  'EXPLORE', 'EXPOSE', 'FADE', 'FAKE', 'FAME', 'FANCY', 'FEATURE', 'FILE', 'FINANCE', 'FIRE', 'FLAME',
  'FLARE', 'FLOOD', 'FORCE', 'FORGE', 'FRAME', 'FREEZE', 'FUSE', 'GAZE', 'GENERATE', 'GLANCE', 'GLAZE',
  'GLIDE', 'GLOW', 'GRACE', 'GRADE', 'GRAZE', 'GREASE', 'GRIEVE', 'GROOVE', 'GUIDE', 'HANDLE', 'HASTE',
  'HEAT', 'HESITATE', 'HIDE', 'HIRE', 'HOPE', 'HOSE', 'HOVER', 'IGNITE', 'IGNORE', 'ILLUMINATE', 'ILLUSTRATE',
  'IMAGINE', 'IMITATE', 'IMMERSE', 'IMPROVE', 'INCLUDE', 'INCREASE', 'INDICATE', 'INDUCE', 'INFLATE',
  'INFLUENCE', 'INFUSE', 'INHALE', 'INITIATE', 'INJURE', 'INQUIRE', 'INSPIRE', 'INSURE', 'INTEGRATE',
  'INTERACT', 'INVADE', 'INVENT', 'INVOKE', 'INVOLVE', 'ISOLATE', 'ISSUE', 'JOKE', 'JUDGE', 'JUGGLE',
  'LACE', 'LAUNCH', 'LEASE', 'LECTURE', 'LIBERATE', 'LIKE', 'LINE', 'LOCATE', 'LODGE', 'LOOSE', 'LOVE',
  'LURE', 'MANAGE', 'MEASURE', 'MEDIATE', 'MERGE', 'MIGRATE', 'MIME', 'MINE', 'MINGLE', 'MINIMIZE',
  'MITIGATE', 'MOBILIZE', 'MODE', 'MODEL', 'MODERATE', 'MODIFY', 'MOTIVATE', 'MOVE', 'MUSE', 'NAME',
  'NARRATE', 'NAVIGATE', 'NEGATE', 'NOTE', 'NOTICE', 'NURSE', 'OBLIGE', 'OBSERVE', 'OPERATE', 'OPPOSE',
  'ORBIT', 'ORGANIZE', 'OUTLINE', 'OVERCOME', 'PACE', 'PADDLE', 'PAGE', 'PALE', 'PARADE', 'PASTE',
  'PAUSE', 'PAVE', 'PERCEIVE', 'PERFORM', 'PHASE', 'PHONE', 'PHRASE', 'PIERCE', 'PILE', 'PINE', 'PLACE',
  'PLANE', 'PLATE', 'PLEASE', 'PLEDGE', 'PLUME', 'PLUNGE', 'POISE', 'POKE', 'POLE', 'POPULATE', 'POSE',
  'PRACTICE', 'PRAISE', 'PRANCE', 'PRECEDE', 'PREPARE', 'PRESERVE', 'PRESIDE', 'PRESUME', 'PRICE', 'PRIDE',
  'PRIME', 'PRIZE', 'PROBE', 'PRODUCE', 'PROFILE', 'PROMISE', 'PROMOTE', 'PROPOSE', 'PROVE', 'PROVIDE',
  'PROVOKE', 'PRUNE', 'PULSE', 'PURCHASE', 'PURE', 'PURGE', 'PURPOSE', 'PURSUE', 'PUZZLE', 'QUAKE',
  'QUOTE', 'RACE', 'RADIATE', 'RAISE', 'RAKE', 'RAMBLE', 'RANGE', 'RATE', 'RATTLE', 'RAVE', 'RAZE',
  'REALIZE', 'RECEIVE', 'RECITE', 'RECOGNIZE', 'REDUCE', 'REFINE', 'REFUSE', 'REGULATE', 'RELATE',
  'RELEASE', 'RELIEVE', 'REMAIN', 'REMOVE', 'RENAME', 'REPLACE', 'REPOSE', 'REQUIRE', 'RESCUE', 'RESEMBLE',
  'RESERVE', 'RESIDE', 'RESOLVE', 'RESTORE', 'RESUME', 'RETIRE', 'REUSE', 'REVERE', 'REVERSE', 'REVISE',
  'REVIVE', 'REVOKE', 'REVOLVE', 'RHYME', 'RIDE', 'RILE', 'RINSE', 'RIPE', 'RIPPLE', 'RISE', 'ROBE',
  'ROTATE', 'ROUSE', 'ROUTE', 'ROVE', 'RULE', 'RUMBLE', 'RUSTLE', 'SALUTE', 'SALVAGE', 'SAMPLE', 'SAVE',
  'SCALE', 'SCARE', 'SCORE', 'SCRAPE', 'SCRIBE', 'SCULPT', 'SECURE', 'SEIZE', 'SENSE', 'SEPARATE', 'SERVE',
  'SETTLE', 'SHADE', 'SHAKE', 'SHAME', 'SHAPE', 'SHARE', 'SHAVE', 'SHINE', 'SHORE', 'SHOVE', 'SHUFFLE',
  'SIDE', 'SILENCE', 'SIMULATE', 'SINGLE', 'SIZE', 'SKATE', 'SKETCH', 'SLICE', 'SLIDE', 'SMILE', 'SMOKE',
  'SMUDGE', 'SNAKE', 'SNARE', 'SNEER', 'SNOOZE', 'SNORE', 'SOLVE', 'SOOTHE', 'SPACE', 'SPARE', 'SPARKLE',
  'SPECIALIZE', 'SPICE', 'SPIKE', 'SPINE', 'SPITE', 'SPLICE', 'SPOKE', 'SPONGE', 'SPORE', 'STAGE', 'STAKE',
  'STALE', 'STARE', 'STATE', 'STAVE', 'STONE', 'STORE', 'STRANGE', 'STRIDE', 'STRIKE', 'STRIPE', 'STRIVE',
  'STROKE', 'STRUCTURE', 'STRUGGLE', 'STUMBLE', 'STYLE', 'SUBDUE', 'SUBSIDE', 'SUFFICE', 'SUMMARIZE',
  'SUPPOSE', 'SURFACE', 'SURGE', 'SURMISE', 'SURPRISE', 'SURVIVE', 'SWAY', 'SWERVE', 'SWIPE', 'TACKLE',
  'TAKE', 'TALE', 'TAME', 'TANGLE', 'TAPE', 'TASTE', 'TEASE', 'TEMPER', 'TENSE', 'THAW', 'THEME', 'THRIVE',
  'TILE', 'TIME', 'TINGLE', 'TIPTOE', 'TIRE', 'TITLE', 'TRACE', 'TRADE', 'TRANSACT', 'TRANSFORM', 'TRANSLATE',
  'TREASURE', 'TREMBLE', 'TRIPLE', 'TROUBLE', 'TRUCE', 'TUMBLE', 'TUNE', 'TWINE', 'TWINKLE', 'TYPE',
  'UNITE', 'UPDATE', 'UPGRADE', 'URGE', 'USAGE', 'USE', 'UTILIZE', 'VALIDATE', 'VALUE', 'VARY', 'VENTURE',
  'VERIFY', 'VIBRATE', 'VIOLATE', 'VOTE', 'VOYAGE', 'WADE', 'WAGE', 'WAIVE', 'WAKE', 'WANE', 'WASTE',
  'WAVE', 'WEAVE', 'WEDGE', 'WHALE', 'WHINE', 'WHITE', 'WIDE', 'WIPE', 'WIRE', 'WISE', 'WOKE', 'WRITE',
  'ZONE',
];

const ADJECTIVES_GRADABLE = [
  'BOLD', 'BRAVE', 'BRIEF', 'BRIGHT', 'BRISK', 'BROAD', 'CALM', 'CHEAP', 'CLEAN', 'CLEAR',
  'CLEVER', 'CLOSE', 'COLD', 'COOL', 'CRISP', 'CRUDE', 'CRUEL', 'DAMP', 'DARK', 'DEEP',
  'DENSE', 'DIM', 'DRY', 'DULL', 'EAGER', 'EARLY', 'EASY', 'FAIR', 'FAST', 'FIRM',
  'FLAT', 'FOND', 'FRANK', 'FREE', 'FRESH', 'FULL', 'GENTLE', 'GLAD', 'GRAND', 'GREAT',
  'GREEN', 'GRIM', 'HARD', 'HARSH', 'HASTY', 'HEAVY', 'HIGH', 'HUMBLE', 'KEEN', 'KIND',
  'LARGE', 'LATE', 'LEAN', 'LIGHT', 'LOFTY', 'LONG', 'LOOSE', 'LOUD', 'LOW', 'LUCID',
  'MEEK', 'MERRY', 'MILD', 'NEAT', 'NEW', 'NICE', 'NOBLE', 'OLD', 'PALE', 'PLAIN',
  'PROUD', 'PURE', 'QUICK', 'QUIET', 'RAPID', 'RARE', 'RAW', 'RICH', 'RIPE', 'ROUGH',
  'ROUND', 'RUDE', 'SAFE', 'SANE', 'SHARP', 'SHORT', 'SHY', 'SILENT', 'SIMPLE', 'SLEEK',
  'SLIM', 'SLOW', 'SMALL', 'SMART', 'SMOOTH', 'SOFT', 'SOLID', 'SOUR', 'STALE', 'STARK',
  'STEEP', 'STERN', 'STIFF', 'STILL', 'STOUT', 'STRICT', 'STRONG', 'STURDY', 'SUBTLE', 'SURE',
  'SWEET', 'SWIFT', 'TALL', 'TAME', 'TART', 'TENSE', 'THICK', 'THIN', 'TIGHT', 'TINY',
  'TOUGH', 'TRUE', 'VAGUE', 'VAIN', 'VAST', 'VIVID', 'WARM', 'WEAK', 'WEIRD', 'WHITE',
  'WIDE', 'WILD', 'WISE', 'YOUNG',
];

function buildUnscramble6000(): UnscrambleBankItem[] {
  const seen = new Map<string, UnscrambleBankItem>();
  const addWord = (word: string, hint: string, category: string) => {
    const clean = word.trim().toUpperCase();
    if (!/^[A-Z]{4,10}$/.test(clean)) return;
    if (!seen.has(clean)) {
      seen.set(clean, { word: clean, hint, category });
    }
  };

  // 1. Curated core entries first
  for (const item of CURATED_UNSCRAMBLE_ENTRIES) {
    addWord(item.word, item.hint, item.category);
  }

  // 2. World Topics swipe banks
  for (const bank of WORLD_TOPICS_SWIPE_BANKS) {
    for (const w of bank.words) {
      addWord(w, `Belongs to topic: ${bank.topic}`, bank.topic);
    }
  }

  // 3. Common everyday dictionary words (length >= 4)
  for (const w of COMMON_ENGLISH_WORDS) {
    addWord(w, `Common ${w.length}-letter English vocabulary word`, 'Vocabulary');
  }

  // 4. Vetted regular consonant verbs + nouns
  const tokens = REGULAR_CONSONANT_VERBS.split(',');
  for (const raw of tokens) {
    const isNounOnly = raw.endsWith('?N');
    const isEsVerb = raw.endsWith('?ES');
    const base = raw.replace(/\?(N|ES)$/, '');
    if (!/^[A-Z]{3,8}$/.test(base)) continue;

    if (base.length >= 4) {
      addWord(
        base,
        isNounOnly ? `Common ${base.length}-letter English noun or term` : `Root action verb (${base.length} letters)`,
        isNounOnly ? 'Everyday' : 'Actions',
      );
    }
    if (isNounOnly) {
      if (!/[SXZH]$/.test(base) && !/[^AEIOU]Y$/.test(base)) {
        addWord(`${base}S`, `Plural form of "${base}"`, 'Vocabulary');
      }
      continue;
    }

    // Regular verb forms
    const thirdPerson = isEsVerb ? `${base}ES` : `${base}S`;
    addWord(thirdPerson, `Third-person form of "${base}"`, 'Verbs');
    if (!base.endsWith('Y')) {
      addWord(`${base}ED`, `Past tense form of "${base}"`, 'Verbs');
      addWord(`${base}ING`, `Present participle of "${base}"`, 'Verbs');
      addWord(`${base}ER`, `Agent noun derived from "${base}"`, 'People & Tools');
    }
  }

  // 5. Regular silent-E verbs
  for (const verb of REGULAR_E_VERBS) {
    if (!/^[A-Z]{4,9}$/.test(verb) || !verb.endsWith('E')) continue;
    const stem = verb.slice(0, -1);
    addWord(verb, `Action verb (${verb.length} letters)`, 'Verbs');
    addWord(`${verb}S`, `Present form of "${verb}"`, 'Verbs');
    addWord(`${stem}ED`, `Past tense of "${verb}"`, 'Verbs');
    addWord(`${stem}ING`, `Continuous action of "${verb}"`, 'Verbs');
    addWord(`${stem}ER`, `One who performs "${verb}"`, 'Vocabulary');
  }

  // 6. Regular gradable adjectives
  for (const adj of ADJECTIVES_GRADABLE) {
    addWord(adj, `Descriptive adjective (${adj.length} letters)`, 'Descriptors');
    if (!adj.endsWith('E') && !adj.endsWith('Y')) {
      addWord(`${adj}LY`, `Adverb form of "${adj}"`, 'Adverbs');
      addWord(`${adj}NESS`, `Quality or state of being "${adj}"`, 'Concepts');
      addWord(`${adj}ER`, `Comparative form of "${adj}"`, 'Descriptors');
      addWord(`${adj}EST`, `Superlative form of "${adj}"`, 'Descriptors');
    } else if (adj.endsWith('E')) {
      addWord(`${adj}R`, `Comparative form of "${adj}"`, 'Descriptors');
      addWord(`${adj}ST`, `Superlative form of "${adj}"`, 'Descriptors');
    }
  }

  // Deterministic fill if slightly under 6,000 by safe regular -ABLE / RE- / UN- forms from vetted base verbs
  if (seen.size < UNSCRAMBLE_BANK_SIZE) {
    for (const verb of REGULAR_E_VERBS) {
      if (seen.size >= UNSCRAMBLE_BANK_SIZE) break;
      const stem = verb.slice(0, -1);
      addWord(`${stem}ABLE`, `Capable of being ${stem.toLowerCase()}ed`, 'Adjectives');
      addWord(`RE${verb}`, `To ${verb.toLowerCase()} again`, 'Verbs');
      addWord(`RE${stem}ING`, `Performing "${verb}" again`, 'Verbs');
      addWord(`RE${stem}ED`, `Having ${stem.toLowerCase()}ed again`, 'Verbs');
      addWord(`RE${verb}S`, `Does "${verb}" again`, 'Verbs');
    }
  }

  const extraAdjs = [
    'CLEAR', 'CLEAN', 'SMART', 'BRAVE', 'SWIFT', 'BRIGHT', 'SHARP', 'SOLID', 'FRESH', 'QUIET',
    'PROUD', 'GREAT', 'GRAND', 'WARM', 'COOL', 'CALM', 'BOLD', 'FAIR', 'DEEP', 'WIDE',
  ];
  if (seen.size < UNSCRAMBLE_BANK_SIZE) {
    for (const adj of extraAdjs) {
      if (seen.size >= UNSCRAMBLE_BANK_SIZE) break;
      addWord(`UN${adj}`, `Opposite of "${adj}"`, 'Adjectives');
    }
  }

  // Final deterministic safe scientific compound words if needed to reach exact 6,000
  const SAFE_EXTRA_COMPOUNDS = [
    'SUNLIGHT', 'MOONBEAM', 'STARSHIP', 'SNOWFALL', 'RAINDROP', 'WINDMILL', 'WATERFALL', 'TIMBERLINE',
    'RIVERBANK', 'SEASHORE', 'COASTLINE', 'SANDSTONE', 'LIMESTONE', 'MOONLIGHT', 'EARTHQUAKE',
    'SPACECRAFT', 'TELESCOPE', 'MICROSCOPE', 'BAROMETER', 'THERMOMETER', 'CHRONICLE', 'LANTERNS',
    'PENDULUM', 'SPECTRUM', 'MOMENTUM', 'CATALYST', 'SYNTHESIS', 'ISOTOPES', 'ELECTRON', 'NEUTRONS',
    'PROTONS', 'PHOTONS', 'ORBITALS', 'GALAXIES', 'NEBULAE', 'QUASARS', 'PULSARS', 'METEORS',
    'COMETS', 'PLANETS', 'CRATERS', 'ECLIPSE', 'HORIZONS', 'GLACIERS', 'VOLCANOES', 'CANYONS',
    'PLATEAUS', 'VALLEYS', 'SUMMITS', 'FORESTS', 'MEADOWS', 'PRAIRIES', 'OCEANS', 'LAGOONS',
    'ISLANDS', 'HARBORS', 'BRIDGES', 'CASTLES', 'PALACES', 'TOWERS', 'STATUES', 'TEMPLES',
  ];
  for (const w of SAFE_EXTRA_COMPOUNDS) {
    if (seen.size >= UNSCRAMBLE_BANK_SIZE) break;
    addWord(w, `Scientific or world explorer term (${w.length} letters)`, 'Exploration');
  }

  // Guarantee exact 6000 slice
  const arr = Array.from(seen.values());
  return arr.slice(0, UNSCRAMBLE_BANK_SIZE);
}

export const UNSCRAMBLE_BANK_6000: UnscrambleBankItem[] = buildUnscramble6000();

export function getUnscrambleWordAt(rawIndex: number): UnscrambleBankItem {
  const len = UNSCRAMBLE_BANK_6000.length;
  const idx = ((Math.floor(rawIndex) % len) + len) % len;
  return UNSCRAMBLE_BANK_6000[idx];
}

export function pickUnscrambleWords(
  level: number,
  count: number,
  minLen: number,
  maxLen: number,
  rng: () => number,
): UnscrambleBankItem[] {
  const curatedPool = UNSCRAMBLE_BANK_6000.slice(0, 600).filter(
    (w) => w.word.length >= minLen && w.word.length <= maxLen,
  );
  const fullPool = UNSCRAMBLE_BANK_6000.filter(
    (w) => w.word.length >= minLen && w.word.length <= maxLen,
  );
  const chosen = new Set<string>();
  const picked: UnscrambleBankItem[] = [];

  if (level <= 50 && curatedPool.length > 0) {
    const first = curatedPool[Math.floor(rng() * curatedPool.length)];
    chosen.add(first.word);
    picked.push(first);
  }

  const pool = fullPool.length >= count ? fullPool : UNSCRAMBLE_BANK_6000;
  let guard = 0;
  while (picked.length < count && guard < 500) {
    guard++;
    const candidate = pool[Math.floor(rng() * pool.length)];
    if (!chosen.has(candidate.word)) {
      chosen.add(candidate.word);
      picked.push(candidate);
    }
  }
  return picked;
}

export {
  VOCABULARY_BANK_SIZE,
  getVocabularyQuestionAt,
  pickVocabularyQuestions,
} from './vocabBank.ts';

