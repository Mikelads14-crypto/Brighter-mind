import type {
  BackgroundId,
  BoardStyleId,
  PurchasableGameId,
  RunnerId,
  SubscriptionTier,
  ThemeId,
} from '../types/app';
import bgPurpleGoldImg from '../assets/images/bg_purple_gold_1796563699806.jpg';
import bgFrostGlacierImg from '../assets/images/bg_frost_glacier_1796583641948.jpg';
import bgHalloweenManorImg from '../assets/images/bg_halloween_manor_1796583641124.jpg';
import bgChristmasWonderlandImg from '../assets/images/bg_christmas_wonderland_1796563701277.jpg';
import bgEiffelParisImg from '../assets/images/bg_eiffel_paris_1796583641251.jpg';
import bgSantoriniGreeceImg from '../assets/images/bg_santorini_greece_1796583642384.jpg';
import bgMachuPicchuImg from '../assets/images/bg_machu_picchu_1796583641091.jpg';
import bgKyotoSakuraImg from '../assets/images/bg_kyoto_sakura_1796584507992.jpg';
import bgColosseumRomeImg from '../assets/images/bg_colosseum_rome_1796584508465.jpg';
import bgTajMahalImg from '../assets/images/bg_taj_mahal_1796584508982.jpg';
import bgTokyoLanternsImg from '../assets/images/bg_tokyo_lanterns_1796584508341.jpg';
import bgSaharaDunesImg from '../assets/images/bg_sahara_dunes_1796584508020.jpg';
import bgCosmicNebulaImg from '../assets/images/bg_cosmic_nebula_1796584509006.jpg';
import bgOceanBlueImg from '../assets/images/bg_ocean_blue_1796563700860.jpg';
import bgAuroraGradientImg from '../assets/images/bg_aurora_gradient_1796563701273.jpg';
import bgKampalaUgandaImg from '../assets/images/bg_kampala_uganda_1796900217421.jpg';
import bgPyramidsGizaImg from '../assets/images/bg_pyramids_giza_1796900219181.jpg';
import bgLondonBigBenImg from '../assets/images/bg_london_big_ben_1796900219044.jpg';
import bgVeniceCanalsImg from '../assets/images/bg_venice_canals_1796900218302.jpg';
import bgNewYorkSkylineImg from '../assets/images/bg_new_york_skyline_1796900219354.jpg';
import hero2027RoyalBlueImg from '../assets/images/hero_2027_royal_blue_1798315167613.jpg';
import bgNewYear2027GoldBlueImg from '../assets/images/bg_new_year_2027_gold_blue_1798315168228.jpg';
import bg2027FireworksHarborImg from '../assets/images/bg_2027_fireworks_harbor_1798315167763.jpg';
import bgMidnightCountdown2027Img from '../assets/images/bg_midnight_countdown_2027_1798315169515.jpg';
import bgAuroraNewYear2027Img from '../assets/images/bg_aurora_new_year_2027_1798315169278.jpg';
import bgVictoriaFallsRealImg from '../assets/images/bg_victoria_falls_real_1798315171315.jpg';
import bgGrandCanyonImg from '../assets/images/bg_grand_canyon_1796900221409.jpg';

export type ThemeCategory = 'Frost & Winter' | 'Space & Neon' | 'Nature & Earth' | 'Royal & Classic';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  subtitle: string;
  category: ThemeCategory;
  swatches: [string, string, string];
  priceCoins: number;
  priceGems: number;
  priceFrostCoins: number;
  isLightDefault?: boolean;
}

export interface BackgroundOption {
  id: BackgroundId;
  name: string;
  subtitle: string;
  category: 'Signature' | 'Seasonal' | 'Tourist Attraction' | 'Cosmic';
  imagePath: string | null;
  fallbackGradient: string;
  priceCoins: number;
  priceGems: number;
  priceFrostCoins: number;
  hasSnowEffect?: boolean;
  hasStarEffect?: boolean;
}

export interface PurchasableGameOption {
  id: PurchasableGameId;
  title: string;
  priceCoins: number;
  freeOnTiers: SubscriptionTier[];
  summary: string;
}

export interface BoardStyleOption {
  id: BoardStyleId;
  name: string;
  subtitle: string;
  lightSquare: string;
  darkSquare: string;
  frameColor: string;
  accentHex: string;
  priceCoins: number;
  priceGems: number;
  priceFrostCoins: number;
  freeOnTiers: SubscriptionTier[];
}

export const PURCHASABLE_GAMES: PurchasableGameOption[] = [
  {
    id: 'water-sort',
    title: 'Water Sort 1000',
    priceCoins: 1500,
    freeOnTiers: ['pro', 'ultra'],
    summary: '1,000 color-pouring bottles (100 Easy · 200 Medium · 300 Hard · 400 Trifficult). Free on Pro & Ultra!',
  },
  {
    id: 'ludo',
    title: 'Ludo Arena',
    priceCoins: 200,
    freeOnTiers: ['pro', 'ultra'],
    summary: '4-color classic board (Red, Green, Blue, Yellow) with 1–4 humans vs bots or live multiplayer. Free on Pro & Ultra!',
  },
  {
    id: 'monopoly',
    title: 'Monopoly 3D',
    priceCoins: 5000,
    freeOnTiers: ['ultra'],
    summary: 'Interactive 3D property empire (4–5 players, bots or multiplayer). Free on Ultra!',
  },
];

export const BOARD_STYLE_OPTIONS: BoardStyleOption[] = [
  {
    id: 'classic-wood',
    name: 'Heirloom Walnut',
    subtitle: 'Warm maple & toasted walnut tournament finish',
    lightSquare: '#f3e5cb',
    darkSquare: '#7c4a26',
    frameColor: '#3f2310',
    accentHex: '#f59e0b',
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
    freeOnTiers: ['free', 'plus', 'pro', 'ultra'],
  },
  {
    id: 'marble-gold',
    name: 'Ivory & Onyx Marble',
    subtitle: 'Polished Carrara veins trimmed with brushed gold',
    lightSquare: '#f8fafc',
    darkSquare: '#1e293b',
    frameColor: '#0f172a',
    accentHex: '#facc15',
    priceCoins: 180,
    priceGems: 7,
    priceFrostCoins: 4,
    freeOnTiers: ['plus', 'pro', 'ultra'],
  },
  {
    id: 'emerald-velvet',
    name: 'Grandmaster Velvet',
    subtitle: 'Emerald felt inlay with champagne birch tiles',
    lightSquare: '#ecfdf5',
    darkSquare: '#065f46',
    frameColor: '#022c22',
    accentHex: '#34d399',
    priceCoins: 200,
    priceGems: 8,
    priceFrostCoins: 5,
    freeOnTiers: ['plus', 'pro', 'ultra'],
  },
  {
    id: 'frost-crystal',
    name: 'Glacier Frost Crystal',
    subtitle: 'Translucent ice quartz and sapphire fjord slate',
    lightSquare: '#e0f2fe',
    darkSquare: '#0369a1',
    frameColor: '#082f49',
    accentHex: '#38bdf8',
    priceCoins: 250,
    priceGems: 10,
    priceFrostCoins: 6,
    freeOnTiers: ['pro', 'ultra'],
  },
  {
    id: 'neon-cyber',
    name: 'Synthwave Laser Grid',
    subtitle: 'Holographic slate trimmed in ultraviolet neon',
    lightSquare: '#312e81',
    darkSquare: '#0f172a',
    frameColor: '#090d1f',
    accentHex: '#22d3ee',
    priceCoins: 320,
    priceGems: 12,
    priceFrostCoins: 8,
    freeOnTiers: ['ultra'],
  },
  {
    id: 'obsidian-ruby',
    name: 'Imperial Obsidian Ruby',
    subtitle: 'Midnight basalt paired with crimson crown gold',
    lightSquare: '#fef2f2',
    darkSquare: '#7f1d1d',
    frameColor: '#25070c',
    accentHex: '#f43f5e',
    priceCoins: 380,
    priceGems: 15,
    priceFrostCoins: 9,
    freeOnTiers: ['ultra'],
  },
];

export interface ChristmasMilestone {
  xpTarget: number;
  title: string;
  rewardGems: number;
  rewardFrostCoins: number;
  rewardCoins: number;
}

export const CHRISTMAS_MILESTONES: ChristmasMilestone[] = [
  { xpTarget: 200, title: 'Midnight Spark 2027', rewardCoins: 150, rewardGems: 10, rewardFrostCoins: 0 },
  { xpTarget: 600, title: 'Blue Horizon Sprinter', rewardCoins: 300, rewardGems: 20, rewardFrostCoins: 1 },
  { xpTarget: 1200, title: 'Golden Resolution', rewardCoins: 500, rewardGems: 35, rewardFrostCoins: 1 },
  { xpTarget: 2200, title: 'Countdown Grandmaster', rewardCoins: 850, rewardGems: 55, rewardFrostCoins: 2 },
  { xpTarget: 3500, title: 'Brighter Mind 2027 Champion', rewardCoins: 1400, rewardGems: 90, rewardFrostCoins: 3 },
];

export type RunnerPowerId =
  | 'volt-surge'
  | 'cryo-aegis'
  | 'phantom-phase'
  | 'gift-magnet'
  | 'tidal-triple-jump'
  | 'chrono-glitch'
  | 'blade-cleave'
  | 'shadow-blink'
  | 'zero-g-thrusters'
  | 'solar-rebirth';

export interface RunnerCharacterOption {
  id: RunnerId;
  name: string;
  subtitle: string;
  rarity: 'Starter' | 'Rare' | 'Epic' | 'Legendary';
  bodyColor: string;
  trimColor: string;
  visorColor: string;
  trailColor: string;
  accessory:
    | 'headband'
    | 'crown'
    | 'pumpkin'
    | 'santa'
    | 'ears'
    | 'samurai'
    | 'helmet'
    | 'goggles'
    | 'ninja'
    | 'wings';
  powerId: RunnerPowerId;
  powerName: string;
  powerDescription: string;
  powerDurationSec: number;
  powerCooldownSec: number;
  priceCoins: number;
  priceGems: number;
  priceFrostCoins: number;
}

export interface TierMetaInfo {
  id: SubscriptionTier;
  label: string;
  backdropLabel: string;
  dailyCoins: number;
  dailyGems: number;
  dailyFrostCoins: number;
  monthlyFrostCoins: number;
  themesIncluded: number;
  summary: string;
}

export const TIER_META: Record<SubscriptionTier, TierMetaInfo> = {
  free: {
    id: 'free',
    label: 'Standard',
    backdropLabel: 'HD',
    dailyCoins: 0,
    dailyGems: 0,
    dailyFrostCoins: 0,
    monthlyFrostCoins: 0,
    themesIncluded: 5,
    summary: '5 Starter Themes · Unlock items & board styles with Coins, Gems, or Frost Coins',
  },
  plus: {
    id: 'plus',
    label: 'Plus 1K',
    backdropLabel: '1K',
    dailyCoins: 500,
    dailyGems: 50,
    dailyFrostCoins: 10,
    monthlyFrostCoins: 2,
    themesIncluded: 9,
    summary: '20% of Themes (9/42) · 1K Backgrounds · Half Chess/Scrabble styles · +500 Coins, +50 Gems & +10 Frost daily',
  },
  pro: {
    id: 'pro',
    label: 'Pro 4K',
    backdropLabel: '4K',
    dailyCoins: 0,
    dailyGems: 0,
    dailyFrostCoins: 25,
    monthlyFrostCoins: 0,
    themesIncluded: 34,
    summary: '80% of Themes (34/42) · 4K Backgrounds · Water Sort & Ludo FREE · 4 Board Styles · +25 Frost daily',
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra 5K',
    backdropLabel: '5K',
    dailyCoins: 0,
    dailyGems: 0,
    dailyFrostCoins: 50,
    monthlyFrostCoins: 0,
    themesIncluded: 42,
    summary: '100% of Themes (42/42) · 5K Ultra Backgrounds · Water Sort, Ludo, Monopoly & ALL Styles FREE · +50 Frost daily',
  },
};

export const FREE_DEFAULT_THEMES: ThemeId[] = [
  'blue-gold',
  'purple-gold',
  'ocean-blue',
  'emerald-aurora',
  'lavender-cloud',
];

// 20% of 42 themes (9 themes)
export const PLUS_DEFAULT_THEMES: ThemeId[] = [
  'blue-gold',
  'purple-gold',
  'frost',
  'ocean-blue',
  'emerald-aurora',
  'lavender-cloud',
  'sunset-amber',
  'cyber-cherry',
  'sahara-dusk',
];

// 80% of 42 themes (34 themes) — includes all Plus themes + 25 premium themes
export const PRO_DEFAULT_THEMES: ThemeId[] = [
  'blue-gold',
  'purple-gold',
  'frost',
  'halloween',
  'christmas',
  'ocean-blue',
  'sunset-amber',
  'emerald-aurora',
  'cyber-cherry',
  'sahara-dusk',
  'lavender-cloud',
  'midnight-carbon',
  'arctic-mint',
  'royal-sapphire',
  'crimson-velvet',
  'solar-eclipse',
  'matcha-zen',
  'cobalt-volt',
  'rose-quartz',
  'volcanic-ash',
  'northern-violet',
  'golden-ivory',
  'deep-amethyst',
  'coral-lagoon',
  'nordic-slate',
  'synthwave-dusk',
  'forest-moss',
  'honeycomb-gold',
  'cherry-blossom',
  'starlight-indigo',
  'bronze-steampunk',
  'glacier-cyan',
  'plum-berry',
  'turquoise-mirage',
];

export const HERO_ARTWORK_PATH = hero2027RoyalBlueImg;

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'blue-gold',
    name: 'Royal Blue & Gold (2027)',
    subtitle: 'Brighter Mind 2027 signature sapphire blue with clean champagne gold accents',
    category: 'Royal & Classic',
    swatches: ['#06132b', '#123a7d', '#f5c451'],
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'purple-gold',
    name: 'Royal Purple & Yellow',
    subtitle: 'Classic 2026 violet and sunlit gold',
    category: 'Royal & Classic',
    swatches: ['#17092b', '#4f1d86', '#facc15'],
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'frost',
    name: 'Frost: White & Blue',
    subtitle: 'Crisp snow white surfaces with glacial sapphire accents',
    category: 'Frost & Winter',
    swatches: ['#f8fcff', '#bae6fd', '#0284c7'],
    priceCoins: 90,
    priceGems: 4,
    priceFrostCoins: 2,
    isLightDefault: true,
  },
  {
    id: 'halloween',
    name: 'Halloween Midnight',
    subtitle: 'Obsidian dusk plum with jack-o’-lantern orange and witch violet',
    category: 'Royal & Classic',
    swatches: ['#140b18', '#3b1548', '#f97316'],
    priceCoins: 120,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'christmas',
    name: 'Christmas Green & Red',
    subtitle: 'Festive evergreen, holly red, and warm gold',
    category: 'Frost & Winter',
    swatches: ['#082317', '#114029', '#ef4444'],
    priceCoins: 120,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Deep abyssal navy with luminous turquoise',
    category: 'Nature & Earth',
    swatches: ['#05192d', '#0b3358', '#22d3ee'],
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'sunset-amber',
    name: 'Sunset Gradient',
    subtitle: 'Warm dusk plum blended into amber glow',
    category: 'Nature & Earth',
    swatches: ['#240d24', '#581c3e', '#fb923c'],
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'emerald-aurora',
    name: 'Emerald Aurora',
    subtitle: 'Northern lights teal and deep midnight pine',
    category: 'Frost & Winter',
    swatches: ['#071e1b', '#0d3b34', '#34d399'],
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'cyber-cherry',
    name: 'Cyber Cherry Neon',
    subtitle: 'Electric crimson sakura over midnight indigo',
    category: 'Space & Neon',
    swatches: ['#1c0918', '#6b1239', '#fb7185'],
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'sahara-dusk',
    name: 'Sahara Sandstone',
    subtitle: 'Warm desert bronze, terracotta, and sunlit dune gold',
    category: 'Nature & Earth',
    swatches: ['#23150b', '#6b3a17', '#fbbf24'],
    priceCoins: 130,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'lavender-cloud',
    name: 'Lavender Daylight',
    subtitle: 'Soft sunlit lavender mist and indigo ink contrast',
    category: 'Royal & Classic',
    swatches: ['#f5f3ff', '#ddd6fe', '#6d28d9'],
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
    isLightDefault: true,
  },
  {
    id: 'midnight-carbon',
    name: 'Midnight Carbon',
    subtitle: 'Stealth obsidian graphite with electric lime velocity',
    category: 'Space & Neon',
    swatches: ['#090d14', '#1e293b', '#84cc16'],
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'arctic-mint',
    name: 'Arctic Mint Frost',
    subtitle: 'Glacial mint mist balanced with cool pine contrast',
    category: 'Frost & Winter',
    swatches: ['#ecfdf5', '#a7f3d0', '#059669'],
    priceCoins: 130,
    priceGems: 5,
    priceFrostCoins: 3,
    isLightDefault: true,
  },
  {
    id: 'royal-sapphire',
    name: 'Royal Sapphire',
    subtitle: 'Crown navy indigo accented by gleaming sterling silver',
    category: 'Royal & Classic',
    swatches: ['#0b1636', '#1e3a8a', '#93c5fd'],
    priceCoins: 160,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    subtitle: 'Deep ruby theater velvet with champagne gold highlights',
    category: 'Royal & Classic',
    swatches: ['#21070d', '#6b1022', '#f43f5e'],
    priceCoins: 180,
    priceGems: 8,
    priceFrostCoins: 4,
  },
  {
    id: 'solar-eclipse',
    name: 'Solar Eclipse',
    subtitle: 'Umbral charcoal night ringed in fiery corona amber',
    category: 'Space & Neon',
    swatches: ['#100c08', '#332211', '#f59e0b'],
    priceCoins: 190,
    priceGems: 8,
    priceFrostCoins: 5,
  },
  {
    id: 'matcha-zen',
    name: 'Matcha Zen Studio',
    subtitle: 'Ceremonial green tea warmth over bamboo charcoal',
    category: 'Nature & Earth',
    swatches: ['#121d12', '#264026', '#a3e635'],
    priceCoins: 145,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'cobalt-volt',
    name: 'Cobalt Volt',
    subtitle: 'High-voltage cyan arcs across deep cobalt slate',
    category: 'Space & Neon',
    swatches: ['#09132e', '#172554', '#38bdf8'],
    priceCoins: 175,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz Light',
    subtitle: 'Polished blush alabaster with deep wineberry ink',
    category: 'Royal & Classic',
    swatches: ['#fff1f2', '#fecdd3', '#be123c'],
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 3,
    isLightDefault: true,
  },
  {
    id: 'volcanic-ash',
    name: 'Volcanic Basalt',
    subtitle: 'Cooled basalt stone lit by molten magma coral',
    category: 'Nature & Earth',
    swatches: ['#161111', '#362321', '#fb7185'],
    priceCoins: 185,
    priceGems: 8,
    priceFrostCoins: 4,
  },
  {
    id: 'northern-violet',
    name: 'Northern Violet',
    subtitle: 'Polar twilight plum and shimmering aurora lilac',
    category: 'Frost & Winter',
    swatches: ['#130b29', '#311b6b', '#c4b5fd'],
    priceCoins: 165,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'golden-ivory',
    name: 'Golden Ivory',
    subtitle: 'Warm parchment cream paired with royal bronze gold',
    category: 'Royal & Classic',
    swatches: ['#fefce8', '#fef08a', '#a16207'],
    priceCoins: 155,
    priceGems: 6,
    priceFrostCoins: 3,
    isLightDefault: true,
  },
  {
    id: 'deep-amethyst',
    name: 'Deep Amethyst',
    subtitle: 'Crystalline violet cavern and luminous orchid glow',
    category: 'Royal & Classic',
    swatches: ['#1b082b', '#4c147a', '#e879f9'],
    priceCoins: 195,
    priceGems: 8,
    priceFrostCoins: 5,
  },
  {
    id: 'coral-lagoon',
    name: 'Coral Lagoon',
    subtitle: 'Tropical reef teal paired with warm sunset coral',
    category: 'Nature & Earth',
    swatches: ['#072226', '#0e4852', '#fb923c'],
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'nordic-slate',
    name: 'Nordic Slate Ice',
    subtitle: 'Scandinavian frost blue-grey and crisp glacier sky',
    category: 'Frost & Winter',
    swatches: ['#0f172a', '#334155', '#7dd3fc'],
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'synthwave-dusk',
    name: 'Synthwave Horizon',
    subtitle: 'Retro neon magenta and electric sunset cyan',
    category: 'Space & Neon',
    swatches: ['#19082b', '#581c87', '#ec4899'],
    priceCoins: 210,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'forest-moss',
    name: 'Old Growth Moss',
    subtitle: 'Redwood shadow green lit by spring fern lime',
    category: 'Nature & Earth',
    swatches: ['#0c1c12', '#1d4429', '#4ade80'],
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'honeycomb-gold',
    name: 'Honeycomb Amber',
    subtitle: 'Rich espresso mahogany infused with nectar gold',
    category: 'Nature & Earth',
    swatches: ['#1f1305', '#4f310d', '#facc15'],
    priceCoins: 165,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'cherry-blossom',
    name: 'Kyoto Sakura Breeze',
    subtitle: 'Soft petal daylight with vermilion lacquer trim',
    category: 'Nature & Earth',
    swatches: ['#fdf2f8', '#fbcfe8', '#db2777'],
    priceCoins: 180,
    priceGems: 7,
    priceFrostCoins: 4,
    isLightDefault: true,
  },
  {
    id: 'starlight-indigo',
    name: 'Starlight Observatory',
    subtitle: 'Deep astronomical indigo and warm pulsar gold',
    category: 'Space & Neon',
    swatches: ['#070b24', '#1b265c', '#fde047'],
    priceCoins: 200,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'bronze-steampunk',
    name: 'Brass Clockwork',
    subtitle: 'Aged copperplate and luminous amber gearwork',
    category: 'Royal & Classic',
    swatches: ['#1c120d', '#472c1e', '#fbbf24'],
    priceCoins: 175,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'glacier-cyan',
    name: 'Glacier Cryo Core',
    subtitle: 'Ultra-crisp ice blue with frozen diamond highlights',
    category: 'Frost & Winter',
    swatches: ['#041f29', '#0a465c', '#67e8f9'],
    priceCoins: 185,
    priceGems: 8,
    priceFrostCoins: 4,
  },
  {
    id: 'plum-berry',
    name: 'Plum Velour',
    subtitle: 'Rich concord berry backdrop and bright raspberry accents',
    category: 'Royal & Classic',
    swatches: ['#1c0921', '#4a1554', '#f472b6'],
    priceCoins: 160,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'turquoise-mirage',
    name: 'Turquoise Mirage',
    subtitle: 'Oasis emerald-teal shimmering with bright seafoam',
    category: 'Nature & Earth',
    swatches: ['#062121', '#0f4c4c', '#2dd4bf'],
    priceCoins: 155,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'obsidian-ruby',
    name: 'Obsidian Ruby',
    subtitle: 'Matte onyx midnight cut by laser scarlet edges',
    category: 'Space & Neon',
    swatches: ['#12080a', '#380e16', '#ef4444'],
    priceCoins: 215,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'mocha-cream',
    name: 'Mocha Espresso',
    subtitle: 'Roasted cocoa dusk with warm caramel cream glow',
    category: 'Nature & Earth',
    swatches: ['#1a110b', '#3d281a', '#fdba74'],
    priceCoins: 145,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'citrine-splash',
    name: 'Citrine Daylight',
    subtitle: 'Crisp sunlit lemon cream balanced by slate teal ink',
    category: 'Nature & Earth',
    swatches: ['#fefce8', '#fef9c3', '#0f766e'],
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 3,
    isLightDefault: true,
  },
  {
    id: 'plasma-teal',
    name: 'Plasma Cyber Teal',
    subtitle: 'Sub-zero neon turquoise over dark quantum slate',
    category: 'Space & Neon',
    swatches: ['#05181e', '#0c3b47', '#06b6d4'],
    priceCoins: 205,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'peony-blush',
    name: 'Peony Twilight',
    subtitle: 'Velvet plum twilight softened by pastel peony rose',
    category: 'Royal & Classic',
    swatches: ['#1f0d1b', '#521b44', '#fda4af'],
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'copper-canyon',
    name: 'Copper Canyon',
    subtitle: 'Red rock mesa sandstone with bright turquoise sky',
    category: 'Nature & Earth',
    swatches: ['#24110b', '#632818', '#38bdf8'],
    priceCoins: 180,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'titanium-mist',
    name: 'Titanium Frost Mist',
    subtitle: 'Clean brushed silver-white steel with cobalt precision',
    category: 'Frost & Winter',
    swatches: ['#f8fafc', '#e2e8f0', '#2563eb'],
    priceCoins: 175,
    priceGems: 7,
    priceFrostCoins: 4,
    isLightDefault: true,
  },
  {
    id: 'nebula-ultraviolet',
    name: 'Nebula Ultraviolet',
    subtitle: 'Cosmic deep violet infused with luminous laser cyan',
    category: 'Space & Neon',
    swatches: ['#0c0524', '#3b0764', '#22d3ee'],
    priceCoins: 240,
    priceGems: 10,
    priceFrostCoins: 6,
  },
];

// 48 Scenic Backgrounds across Signature, New Year 2027, Seasonal, Tourist Attractions, and Cosmic
export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  {
    id: 'new-year-2027-gold-blue',
    name: 'New Year 2027 · Blue & Gold',
    subtitle: 'Signature 2027 royal blue skyline glowing with golden fireworks',
    category: 'Signature',
    imagePath: bgNewYear2027GoldBlueImg,
    fallbackGradient: 'linear-gradient(135deg, #030a1c 0%, #0b2a66 56%, #144496 100%)',
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
    hasStarEffect: true,
  },
  {
    id: 'new-year-fireworks-harbor',
    name: '2027 Fireworks Harbor',
    subtitle: 'Champagne gold bursts shimmering over a midnight blue harbor bridge',
    category: 'Seasonal',
    imagePath: bg2027FireworksHarborImg,
    fallbackGradient: 'linear-gradient(135deg, #020817 0%, #0e3170 55%, #1e40af 100%)',
    priceCoins: 120,
    priceGems: 5,
    priceFrostCoins: 3,
    hasStarEffect: true,
  },
  {
    id: 'midnight-countdown-2027',
    name: 'Midnight Countdown 2027',
    subtitle: 'Radiant golden countdown plaza and celebration reflections at midnight',
    category: 'Seasonal',
    imagePath: bgMidnightCountdown2027Img,
    fallbackGradient: 'linear-gradient(135deg, #040b1d 0%, #0f2f6b 56%, #1e3a8a 100%)',
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
    hasStarEffect: true,
  },
  {
    id: 'aurora-new-year-2027',
    name: 'Aurora Dawn 2027',
    subtitle: 'Sapphire and gold aurora ribbons drifting across snow-lit peaks',
    category: 'Seasonal',
    imagePath: bgAuroraNewYear2027Img,
    fallbackGradient: 'linear-gradient(135deg, #02091c 0%, #0b285e 56%, #173d7c 100%)',
    priceCoins: 160,
    priceGems: 7,
    priceFrostCoins: 4,
    hasStarEffect: true,
  },
  {
    id: 'purple-gold-geo',
    name: 'Royal Geometric Mosaic',
    subtitle: 'Classic gold lattice over deep purple velvet',
    category: 'Signature',
    imagePath: bgPurpleGoldImg,
    fallbackGradient: 'linear-gradient(135deg, #17092b 0%, #341160 55%, #4f1d86 100%)',
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'frost-glacier',
    name: 'Frost Glacier Peaks',
    subtitle: 'Sunlit snow-capped alpine peaks and clear ice ridges',
    category: 'Seasonal',
    imagePath: bgFrostGlacierImg,
    fallbackGradient: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 52%, #7dd3fc 100%)',
    priceCoins: 110,
    priceGems: 4,
    priceFrostCoins: 3,
    hasSnowEffect: true,
  },
  {
    id: 'halloween-manor',
    name: 'Halloween Lantern Manor',
    subtitle: 'Moonlit autumn manor surrounded by glowing jack-o’-lanterns',
    category: 'Seasonal',
    imagePath: bgHalloweenManorImg,
    fallbackGradient: 'linear-gradient(135deg, #140b18 0%, #2f1438 55%, #7c2d12 100%)',
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'christmas-wonderland',
    name: 'Christmas Winter Forest',
    subtitle: 'Snowy pines, ornaments, and drifting snow',
    category: 'Seasonal',
    imagePath: bgChristmasWonderlandImg,
    fallbackGradient: 'linear-gradient(135deg, #072216 0%, #114029 55%, #5c141c 100%)',
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 4,
    hasSnowEffect: true,
  },
  {
    id: 'kampala-uganda',
    name: 'Kampala Hills & Mosque · Uganda',
    subtitle: 'Golden sunlight over Old Kampala Hill, Gaddafi Mosque & Lake Victoria horizon',
    category: 'Tourist Attraction',
    imagePath: bgKampalaUgandaImg,
    fallbackGradient: 'linear-gradient(135deg, #1b4332 0%, #9a3412 52%, #f59e0b 100%)',
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'paris-eiffel',
    name: 'Eiffel Tower · Paris',
    subtitle: 'Golden twilight over the Eiffel Tower and Champ de Mars gardens',
    category: 'Tourist Attraction',
    imagePath: bgEiffelParisImg,
    fallbackGradient: 'linear-gradient(135deg, #1e1b4b 0%, #581c87 50%, #c2410c 100%)',
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'santorini-greece',
    name: 'Santorini Cliffs · Greece',
    subtitle: 'Whitewashed Aegean domes overlooking sparkling cobalt water',
    category: 'Tourist Attraction',
    imagePath: bgSantoriniGreeceImg,
    fallbackGradient: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #e0f2fe 100%)',
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'machu-picchu',
    name: 'Machu Picchu · Peru',
    subtitle: 'Ancient terraced citadel framed by misty green Andean peaks',
    category: 'Tourist Attraction',
    imagePath: bgMachuPicchuImg,
    fallbackGradient: 'linear-gradient(135deg, #064e3b 0%, #0f766e 55%, #1e3a8a 100%)',
    priceCoins: 160,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'kyoto-sakura',
    name: 'Kyoto Pagoda & Sakura · Japan',
    subtitle: 'Sunlit cherry blossoms framing a classic five-story wooden pagoda',
    category: 'Tourist Attraction',
    imagePath: bgKyotoSakuraImg,
    fallbackGradient: 'linear-gradient(135deg, #4a1942 0%, #9d174d 50%, #fbcfe8 100%)',
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'colosseum-rome',
    name: 'Roman Colosseum · Italy',
    subtitle: 'Golden sunset light washing across travertine stone arches',
    category: 'Tourist Attraction',
    imagePath: bgColosseumRomeImg,
    fallbackGradient: 'linear-gradient(135deg, #431407 0%, #9a3412 50%, #fdba74 100%)',
    priceCoins: 180,
    priceGems: 8,
    priceFrostCoins: 4,
  },
  {
    id: 'taj-mahal',
    name: 'Taj Mahal Reflections · India',
    subtitle: 'Ivory marble domes glowing over tranquil reflecting pools at dawn',
    category: 'Tourist Attraction',
    imagePath: bgTajMahalImg,
    fallbackGradient: 'linear-gradient(135deg, #312e81 0%, #be185d 52%, #fde68a 100%)',
    priceCoins: 190,
    priceGems: 8,
    priceFrostCoins: 5,
  },
  {
    id: 'tokyo-lanterns',
    name: 'Tokyo Neon Alley · Japan',
    subtitle: 'Rain-slicked evening avenue illuminated by crimson paper lanterns',
    category: 'Tourist Attraction',
    imagePath: bgTokyoLanternsImg,
    fallbackGradient: 'linear-gradient(135deg, #090d1f 0%, #4c1d95 50%, #e11d48 100%)',
    priceCoins: 200,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'sahara-dunes',
    name: 'Sahara Starlight Dunes',
    subtitle: 'Sweeping crimson desert ridges under a crisp twilight canopy',
    category: 'Tourist Attraction',
    imagePath: bgSaharaDunesImg,
    fallbackGradient: 'linear-gradient(135deg, #271206 0%, #9a3412 52%, #f59e0b 100%)',
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'cosmic-nebula',
    name: 'Cosmic Nebula Horizon',
    subtitle: 'Deep space stardust clouds and luminous sapphire spiral stars',
    category: 'Cosmic',
    imagePath: bgCosmicNebulaImg,
    fallbackGradient: 'linear-gradient(135deg, #040718 0%, #312e81 50%, #0ea5e9 100%)',
    priceCoins: 220,
    priceGems: 10,
    priceFrostCoins: 6,
    hasStarEffect: true,
  },
  {
    id: 'ocean-reef',
    name: 'Ocean Light Rays',
    subtitle: 'Sunlit coral silhouettes beneath turquoise water',
    category: 'Signature',
    imagePath: bgOceanBlueImg,
    fallbackGradient: 'linear-gradient(135deg, #041629 0%, #0b3358 55%, #0e5a7a 100%)',
    priceCoins: 130,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'aurora-night',
    name: 'Aurora Mountain Gradient',
    subtitle: 'Violet, amber, and teal ribbons over peaks',
    category: 'Signature',
    imagePath: bgAuroraGradientImg,
    fallbackGradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 48%, #0f766e 100%)',
    priceCoins: 180,
    priceGems: 8,
    priceFrostCoins: 4,
  },
  {
    id: 'clean-surface',
    name: 'Minimalist Theme Gradient',
    subtitle: 'Smooth distraction-free color gradient',
    category: 'Signature',
    imagePath: null,
    fallbackGradient: 'var(--bm-gradient)',
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  // +24 Additional Scenic & Tourist Backgrounds (Total 44!)
  {
    id: 'grand-canyon',
    name: 'Grand Canyon Sunset · USA',
    subtitle: 'Layered terracotta sandstone plateaus glowing at dusk',
    category: 'Tourist Attraction',
    imagePath: bgGrandCanyonImg,
    fallbackGradient:
      'radial-gradient(circle at 75% 22%, rgba(251, 146, 60, 0.55) 0%, transparent 45%), linear-gradient(180deg, #1f1024 0%, #7c2d12 48%, #c2410c 78%, #290e07 100%)',
    priceCoins: 130,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'venice-canals',
    name: 'Venice Grand Canal · Italy',
    subtitle: 'Warm palazzo reflections rippling over indigo lagoon waters',
    category: 'Tourist Attraction',
    imagePath: bgVeniceCanalsImg,
    fallbackGradient:
      'radial-gradient(circle at 25% 28%, rgba(250, 204, 21, 0.35) 0%, transparent 42%), linear-gradient(155deg, #0f172a 0%, #1e3a8a 45%, #b45309 85%, #451a03 100%)',
    priceCoins: 145,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'london-big-ben',
    name: 'Thames & Big Ben · London',
    subtitle: 'Amber clocktower glow above foggy cobalt riverside skies',
    category: 'Tourist Attraction',
    imagePath: bgLondonBigBenImg,
    fallbackGradient:
      'radial-gradient(circle at 70% 25%, rgba(253, 224, 71, 0.32) 0%, transparent 40%), linear-gradient(145deg, #090d1f 0%, #1e293b 52%, #0c4a6e 100%)',
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'new-york-skyline',
    name: 'Manhattan Emerald Twilight',
    subtitle: 'Golden tower reflections glimmering over harbor waters',
    category: 'Tourist Attraction',
    imagePath: bgNewYorkSkylineImg,
    fallbackGradient:
      'radial-gradient(circle at 50% 80%, rgba(56, 189, 248, 0.28) 0%, transparent 55%), linear-gradient(160deg, #090918 0%, #1e1b4b 50%, #0f172a 100%)',
    priceCoins: 160,
    priceGems: 7,
    priceFrostCoins: 4,
    hasStarEffect: true,
  },
  {
    id: 'pyramids-giza',
    name: 'Pyramids of Giza · Egypt',
    subtitle: 'Golden desert silhouettes crowned by violet starlight',
    category: 'Tourist Attraction',
    imagePath: bgPyramidsGizaImg,
    fallbackGradient:
      'radial-gradient(circle at 60% 20%, rgba(251, 191, 36, 0.45) 0%, transparent 40%), linear-gradient(175deg, #170d2e 0%, #4a2315 55%, #b45309 100%)',
    priceCoins: 155,
    priceGems: 6,
    priceFrostCoins: 4,
    hasStarEffect: true,
  },
  {
    id: 'northern-lights-iceland',
    name: 'Iceland Aurora Fjord',
    subtitle: 'Dancing emerald & violet ribbons mirrored in glacial ice',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(ellipse at 35% 22%, rgba(52, 211, 153, 0.52) 0%, transparent 55%), radial-gradient(ellipse at 72% 35%, rgba(167, 139, 250, 0.42) 0%, transparent 50%), linear-gradient(180deg, #03111c 0%, #063038 55%, #0a192f 100%)',
    priceCoins: 175,
    priceGems: 7,
    priceFrostCoins: 4,
    hasSnowEffect: true,
  },
  {
    id: 'banff-emerald-lake',
    name: 'Banff Emerald Alpine · Canada',
    subtitle: 'Pine ridges surrounding jewel-toned glacial turquoise waters',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 18%, rgba(186, 230, 253, 0.35) 0%, transparent 45%), linear-gradient(180deg, #0f172a 0%, #0d4a46 52%, #0d9488 100%)',
    priceCoins: 165,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'amalfi-coast',
    name: 'Amalfi Lemon Cliffs · Italy',
    subtitle: 'Mediterranean azure cove illuminated by golden afternoon sun',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 80% 20%, rgba(253, 224, 71, 0.42) 0%, transparent 42%), linear-gradient(145deg, #0c4a6e 0%, #0284c7 48%, #f59e0b 100%)',
    priceCoins: 160,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'petra-rose-city',
    name: 'Petra Rose Canyon · Jordan',
    subtitle: 'Carved rose-sandstone colonnades lit by warm desert amber',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 30%, rgba(251, 113, 133, 0.35) 0%, transparent 50%), linear-gradient(160deg, #270e18 0%, #881337 46%, #d97706 100%)',
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'mount-fuji-dawn',
    name: 'Mount Fuji Snow Dawn · Japan',
    subtitle: 'Pastel rose sunrise brushing silver-white volcanic snows',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 25%, rgba(251, 207, 232, 0.45) 0%, transparent 48%), linear-gradient(180deg, #1e1b4b 0%, #6d28d9 40%, #db2777 75%, #0f172a 100%)',
    priceCoins: 185,
    priceGems: 8,
    priceFrostCoins: 5,
    hasSnowEffect: true,
  },
  {
    id: 'great-barrier-reef',
    name: 'Coral Atoll Sunlight',
    subtitle: 'Sunbeams cutting through sapphire & seafoam reef lagoons',
    category: 'Signature',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 40% 15%, rgba(103, 232, 249, 0.5) 0%, transparent 48%), linear-gradient(165deg, #042f2e 0%, #0e7490 50%, #083344 100%)',
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'serengeti-savanna',
    name: 'Serengeti Acacia Horizon',
    subtitle: 'Fiery amber crimson savanna beneath wide open dusk skies',
    category: 'Signature',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 60%, rgba(249, 115, 22, 0.58) 0%, transparent 52%), linear-gradient(180deg, #1f0a1d 0%, #7c2d12 60%, #451a03 100%)',
    priceCoins: 145,
    priceGems: 6,
    priceFrostCoins: 3,
  },
  {
    id: 'alps-chalet-snow',
    name: 'Swiss Alps Winter Chalet',
    subtitle: 'Cozy hearth-lit peaks surrounded by gentle falling snowflakes',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 22% 72%, rgba(251, 146, 60, 0.35) 0%, transparent 38%), linear-gradient(175deg, #082f49 0%, #1e3a8a 45%, #334155 100%)',
    priceCoins: 160,
    priceGems: 6,
    priceFrostCoins: 4,
    hasSnowEffect: true,
  },
  {
    id: 'lantern-festival-taiwan',
    name: 'Pingxi Sky Lanterns Night',
    subtitle: 'Hundreds of warm golden lanterns rising into velvet night',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 30% 45%, rgba(251, 191, 36, 0.42) 0%, transparent 34%), radial-gradient(circle at 72% 30%, rgba(249, 115, 22, 0.4) 0%, transparent 30%), linear-gradient(180deg, #090d1f 0%, #2e1065 65%, #1e1b4b 100%)',
    priceCoins: 185,
    priceGems: 8,
    priceFrostCoins: 4,
    hasStarEffect: true,
  },
  {
    id: 'golden-gate-mist',
    name: 'Golden Gate Fog · San Francisco',
    subtitle: 'Vermilion steel bridge towers emerging from silver marine mist',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 65% 25%, rgba(253, 186, 116, 0.35) 0%, transparent 45%), linear-gradient(160deg, #1e293b 0%, #9a3412 52%, #0f172a 100%)',
    priceCoins: 155,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'redwood-cathedral',
    name: 'Sequoia Forest Cathedral',
    subtitle: 'Golden sunbeams piercing ancient emerald woodland mist',
    category: 'Signature',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 45% 18%, rgba(250, 204, 21, 0.32) 0%, transparent 45%), linear-gradient(170deg, #052e16 0%, #14532d 55%, #064e3b 100%)',
    priceCoins: 140,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'angkor-wat-sunrise',
    name: 'Angkor Wat Sunrise · Cambodia',
    subtitle: 'Lotus temple silhouettes reflected across violet dawn water',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 42%, rgba(251, 146, 60, 0.45) 0%, transparent 45%), linear-gradient(180deg, #311042 0%, #9d174d 50%, #1e1b4b 100%)',
    priceCoins: 175,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'petronas-twins-night',
    name: 'Kuala Lumpur Silver Spires',
    subtitle: 'Polished glass skyline gleaming over midnight emerald gardens',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 25%, rgba(103, 232, 249, 0.35) 0%, transparent 46%), linear-gradient(165deg, #090d16 0%, #0f766e 50%, #1e293b 100%)',
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
    hasStarEffect: true,
  },
  {
    id: 'andromeda-core',
    name: 'Andromeda Spiral Core',
    subtitle: 'Warm amber galactic nucleus wrapped in deep violet dust',
    category: 'Cosmic',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(ellipse at 52% 48%, rgba(251, 191, 36, 0.42) 0%, rgba(168, 85, 247, 0.35) 38%, transparent 72%), linear-gradient(135deg, #040512 0%, #1e103d 55%, #020617 100%)',
    priceCoins: 210,
    priceGems: 9,
    priceFrostCoins: 5,
    hasStarEffect: true,
  },
  {
    id: 'saturn-rings-orbit',
    name: 'Saturn Golden Rings Orbit',
    subtitle: 'Crystalline planetary rings shimmering in zero-G starlight',
    category: 'Cosmic',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 60% 40%, rgba(253, 224, 71, 0.38) 0%, rgba(56, 189, 248, 0.25) 45%, transparent 70%), linear-gradient(150deg, #030712 0%, #172554 55%, #0f172a 100%)',
    priceCoins: 225,
    priceGems: 10,
    priceFrostCoins: 6,
    hasStarEffect: true,
  },
  {
    id: 'cyberpunk-metropolis',
    name: 'Neo-Tokyo Cyber Grid',
    subtitle: 'Holographic magenta and cyan skylines over rain-washed glass',
    category: 'Cosmic',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 25% 28%, rgba(236, 72, 153, 0.45) 0%, transparent 45%), radial-gradient(circle at 80% 70%, rgba(34, 211, 238, 0.38) 0%, transparent 45%), linear-gradient(160deg, #09061a 0%, #3b0764 55%, #083344 100%)',
    priceCoins: 215,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'crystal-ice-cavern',
    name: 'Crystal Glacier Cavern',
    subtitle: 'Refracted sapphire diamond light inside an Arctic ice vault',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 50% 24%, rgba(224, 242, 254, 0.5) 0%, transparent 48%), linear-gradient(175deg, #082f49 0%, #0369a1 45%, #0f172a 100%)',
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
    hasSnowEffect: true,
  },
  {
    id: 'cherry-blossom-river',
    name: 'Sakura Petal River',
    subtitle: 'Pastel pink twilight sky above tranquil cherry blossom waters',
    category: 'Seasonal',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 35% 25%, rgba(244, 114, 182, 0.42) 0%, transparent 46%), linear-gradient(155deg, #2e1065 0%, #831843 52%, #1e1b4b 100%)',
    priceCoins: 165,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'starlight-observatory',
    name: 'Atacama Desert Observatory',
    subtitle: 'Crisp Milky Way band arcing over high-altitude telescope domes',
    category: 'Cosmic',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(ellipse at 48% 35%, rgba(129, 140, 248, 0.42) 0%, transparent 55%), linear-gradient(180deg, #020617 0%, #1e1b4b 58%, #312e81 100%)',
    priceCoins: 200,
    priceGems: 8,
    priceFrostCoins: 5,
    hasStarEffect: true,
  },
  {
    id: 'victoria-falls',
    name: 'Victoria Falls · Zambia & Zimbabwe',
    subtitle: 'Mosi-oa-Tunya thunderous waterfall mist glowing under emerald rainforest rainbows',
    category: 'Tourist Attraction',
    imagePath: bgVictoriaFallsRealImg,
    fallbackGradient:
      'radial-gradient(circle at 52% 28%, rgba(250, 204, 21, 0.35) 0%, transparent 45%), linear-gradient(175deg, #064e3b 0%, #0e7490 52%, #082f49 100%)',
    priceCoins: 155,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'sydney-opera',
    name: 'Sydney Opera House · Australia',
    subtitle: 'Sculptural harbor sails reflecting pastel sunset over cobalt Sydney Cove',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 75% 24%, rgba(251, 146, 60, 0.42) 0%, transparent 42%), linear-gradient(165deg, #1e1b4b 0%, #0284c7 52%, #0f172a 100%)',
    priceCoins: 170,
    priceGems: 7,
    priceFrostCoins: 4,
  },
  {
    id: 'great-wall-china',
    name: 'Great Wall · China',
    subtitle: 'Sunlit stone battlements and watchtowers winding across misty emerald ridges',
    category: 'Tourist Attraction',
    imagePath: null,
    fallbackGradient:
      'radial-gradient(circle at 65% 22%, rgba(253, 224, 71, 0.38) 0%, transparent 45%), linear-gradient(170deg, #14532d 0%, #0f766e 48%, #1e293b 100%)',
    priceCoins: 180,
    priceGems: 8,
    priceFrostCoins: 4,
  },
];

export const RUNNER_CHARACTERS: RunnerCharacterOption[] = [
  {
    id: 'volt-sprinter',
    name: 'Volt Sprinter',
    subtitle: 'Agile cyan 3D dasher with glowing yellow speed fins',
    rarity: 'Starter',
    bodyColor: '#38bdf8',
    trimColor: '#facc15',
    visorColor: '#0f172a',
    trailColor: 'rgba(56, 189, 248, 0.5)',
    accessory: 'headband',
    powerId: 'volt-surge',
    powerName: 'Volt Surge',
    powerDescription: '2.5s invincible supersonic sprint burst with +50% run speed.',
    powerDurationSec: 2.5,
    powerCooldownSec: 10,
    priceCoins: 0,
    priceGems: 0,
    priceFrostCoins: 0,
  },
  {
    id: 'frost-knight',
    name: 'Frost Knight',
    subtitle: 'Glacial paladin with ice-silver crown & cryo shield ring',
    rarity: 'Rare',
    bodyColor: '#e0f2fe',
    trimColor: '#0284c7',
    visorColor: '#0c4a6e',
    trailColor: 'rgba(186, 230, 253, 0.55)',
    accessory: 'crown',
    powerId: 'cryo-aegis',
    powerName: 'Cryo Aegis',
    powerDescription: '4.5s Ice Shield that shatters obstacles on impact for +2 Coins.',
    powerDurationSec: 4.5,
    powerCooldownSec: 12,
    priceCoins: 100,
    priceGems: 4,
    priceFrostCoins: 3,
  },
  {
    id: 'pumpkin-phantom',
    name: 'Pumpkin Phantom',
    subtitle: 'Spooky harvest runner with glowing lantern visor & cloak',
    rarity: 'Rare',
    bodyColor: '#f97316',
    trimColor: '#7c2d12',
    visorColor: '#fef08a',
    trailColor: 'rgba(249, 115, 22, 0.5)',
    accessory: 'pumpkin',
    powerId: 'phantom-phase',
    powerName: 'Phantom Phase',
    powerDescription: '3.5s spectral intangibility passing straight through every obstacle.',
    powerDurationSec: 3.5,
    powerCooldownSec: 11,
    priceCoins: 130,
    priceGems: 5,
    priceFrostCoins: 3,
  },
  {
    id: 'santa-dash',
    name: 'Holiday Sprinter',
    subtitle: 'Festive snow-trimmed runner carrying a magnetized gift pack',
    rarity: 'Rare',
    bodyColor: '#dc2626',
    trimColor: '#f8fafc',
    visorColor: '#1e293b',
    trailColor: 'rgba(248, 113, 113, 0.48)',
    accessory: 'santa',
    powerId: 'gift-magnet',
    powerName: 'Gift Magnet',
    powerDescription: '6s magnetic field pulling all nearby Coins, Gems & Frost Orbs across lanes.',
    powerDurationSec: 6,
    powerCooldownSec: 10,
    priceCoins: 140,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'ocean-diver',
    name: 'Reef Explorer',
    subtitle: 'Deep-sea hydro sprinter with twin coral hydro-fins',
    rarity: 'Rare',
    bodyColor: '#0d9488',
    trimColor: '#22d3ee',
    visorColor: '#ecfeff',
    trailColor: 'rgba(34, 211, 238, 0.48)',
    accessory: 'goggles',
    powerId: 'tidal-triple-jump',
    powerName: 'Tidal Triple-Jump',
    powerDescription: '5s pressurized water jets granting triple-jump & buoyant air glide.',
    powerDurationSec: 5,
    powerCooldownSec: 10,
    priceCoins: 150,
    priceGems: 6,
    priceFrostCoins: 4,
  },
  {
    id: 'cyber-fox',
    name: 'Cyber Fox',
    subtitle: 'Neon magenta street fox with holographic ears & tail',
    rarity: 'Epic',
    bodyColor: '#db2777',
    trimColor: '#22d3ee',
    visorColor: '#090d1f',
    trailColor: 'rgba(244, 114, 182, 0.55)',
    accessory: 'ears',
    powerId: 'chrono-glitch',
    powerName: 'Chrono Glitch',
    powerDescription: '4s time dilation slowing incoming obstacles by 55% for clean dodges.',
    powerDurationSec: 4,
    powerCooldownSec: 12,
    priceCoins: 180,
    priceGems: 8,
    priceFrostCoins: 5,
  },
  {
    id: 'samurai-blade',
    name: 'Kyoto Samurai',
    subtitle: 'Crimson lacquer armor crowned with golden kabuto horns',
    rarity: 'Epic',
    bodyColor: '#991b1b',
    trimColor: '#fbbf24',
    visorColor: '#18181b',
    trailColor: 'rgba(251, 191, 36, 0.48)',
    accessory: 'samurai',
    powerId: 'blade-cleave',
    powerName: 'Blade Cleave',
    powerDescription: '3.2s shockwave slash cutting obstacles in your lane into +3 Coins each.',
    powerDurationSec: 3.2,
    powerCooldownSec: 11,
    priceCoins: 200,
    priceGems: 9,
    priceFrostCoins: 5,
  },
  {
    id: 'emerald-ninja',
    name: 'Emerald Shadow',
    subtitle: 'Stealth jade ninja with flowing emerald aurora scarf',
    rarity: 'Epic',
    bodyColor: '#065f46',
    trimColor: '#34d399',
    visorColor: '#ecfdf5',
    trailColor: 'rgba(52, 211, 153, 0.52)',
    accessory: 'ninja',
    powerId: 'shadow-blink',
    powerName: 'Shadow Blink',
    powerDescription: '2.8s stealth cloak with ultra-fast cooldown and shadow lane dodge.',
    powerDurationSec: 2.8,
    powerCooldownSec: 8,
    priceCoins: 220,
    priceGems: 9,
    priceFrostCoins: 6,
  },
  {
    id: 'astro-explorer',
    name: 'Starlight Astronaut',
    subtitle: 'Orbital explorer wearing a gold-reflective visor & thruster pack',
    rarity: 'Epic',
    bodyColor: '#f1f5f9',
    trimColor: '#6366f1',
    visorColor: '#f59e0b',
    trailColor: 'rgba(129, 140, 248, 0.55)',
    accessory: 'helmet',
    powerId: 'zero-g-thrusters',
    powerName: 'Zero-G Thrusters',
    powerDescription: '4.5s anti-gravity jetpack levitating above ground hurdles.',
    powerDurationSec: 4.5,
    powerCooldownSec: 12,
    priceCoins: 240,
    priceGems: 10,
    priceFrostCoins: 6,
  },
  {
    id: 'royal-phoenix',
    name: 'Solar Phoenix',
    subtitle: 'Mythic royal violet & gold runner with articulated sunburst wings',
    rarity: 'Legendary',
    bodyColor: '#6d28d9',
    trimColor: '#facc15',
    visorColor: '#fef08a',
    trailColor: 'rgba(250, 204, 21, 0.65)',
    accessory: 'wings',
    powerId: 'solar-rebirth',
    powerName: 'Solar Rebirth',
    powerDescription: '5s blazing wing glide: invincible, 2x coin pickups, and obstacle burn.',
    powerDurationSec: 5,
    powerCooldownSec: 13,
    priceCoins: 350,
    priceGems: 15,
    priceFrostCoins: 8,
  },
];
