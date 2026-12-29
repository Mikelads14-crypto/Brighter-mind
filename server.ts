import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ARENA_QUESTIONS,
  SCRAMBLE_BANK,
  SWIPE_GRID_PRESETS,
  generateMathQuestion,
  pickRandomArenaScrambleWords,
  pickRandomArenaTriviaQuestions,
  shuffleWord,
} from './server/gameData.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const AVATARS_DIR = path.resolve(DATA_DIR, 'avatars');
const STORE_PATH = path.resolve(DATA_DIR, 'users.json');
const ACTIVITY_PATH = path.resolve(DATA_DIR, 'activity.json');
const SUPER_ADMIN_EMAIL = 'mikelads14@gmail.com';
const EXECUTIVE_ADMIN_EMAILS = new Set(['amarads13@gmail.com', 'amaraads13@gmail.com']);
const AUTO_PLUS_EMAILS = new Set([
  'kevinled243@gmail.com',
  'matthewjames19978.com',
  'matthewjames19978@gmail.com',
]);

let FIREBASE_PROJECT_ID = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    FIREBASE_PROJECT_ID = parsed.projectId || '';
  }
} catch {
  FIREBASE_PROJECT_ID = '';
}

type ColorMode = 'dark' | 'light';
type SubscriptionTier = 'free' | 'plus' | 'pro' | 'ultra';
type ThemeId =
  | 'blue-gold'
  | 'purple-gold'
  | 'frost'
  | 'halloween'
  | 'christmas'
  | 'ocean-blue'
  | 'sunset-amber'
  | 'emerald-aurora'
  | 'cyber-cherry'
  | 'sahara-dusk'
  | 'lavender-cloud'
  | 'midnight-carbon'
  | 'arctic-mint'
  | 'royal-sapphire'
  | 'crimson-velvet'
  | 'solar-eclipse'
  | 'matcha-zen'
  | 'cobalt-volt'
  | 'rose-quartz'
  | 'volcanic-ash'
  | 'northern-violet'
  | 'golden-ivory'
  | 'deep-amethyst'
  | 'coral-lagoon'
  | 'nordic-slate'
  | 'synthwave-dusk'
  | 'forest-moss'
  | 'honeycomb-gold'
  | 'cherry-blossom'
  | 'starlight-indigo'
  | 'bronze-steampunk'
  | 'glacier-cyan'
  | 'plum-berry'
  | 'turquoise-mirage'
  | 'obsidian-ruby'
  | 'mocha-cream'
  | 'citrine-splash'
  | 'plasma-teal'
  | 'peony-blush'
  | 'copper-canyon'
  | 'titanium-mist'
  | 'nebula-ultraviolet';
type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'pt' | 'ar';
type BoardStyleId =
  | 'classic-wood'
  | 'marble-gold'
  | 'emerald-velvet'
  | 'frost-crystal'
  | 'neon-cyber'
  | 'obsidian-ruby';
type PurchasableGameId = 'water-sort' | 'ludo' | 'monopoly';
type BackgroundId =
  | 'new-year-2027-gold-blue'
  | 'new-year-fireworks-harbor'
  | 'midnight-countdown-2027'
  | 'aurora-new-year-2027'
  | 'purple-gold-geo'
  | 'frost-glacier'
  | 'halloween-manor'
  | 'christmas-wonderland'
  | 'ocean-reef'
  | 'aurora-night'
  | 'paris-eiffel'
  | 'santorini-greece'
  | 'machu-picchu'
  | 'kyoto-sakura'
  | 'colosseum-rome'
  | 'taj-mahal'
  | 'cosmic-nebula'
  | 'sahara-dunes'
  | 'tokyo-lanterns'
  | 'clean-surface'
  | 'grand-canyon'
  | 'venice-canals'
  | 'london-big-ben'
  | 'new-york-skyline'
  | 'pyramids-giza'
  | 'northern-lights-iceland'
  | 'banff-emerald-lake'
  | 'amalfi-coast'
  | 'petra-rose-city'
  | 'mount-fuji-dawn'
  | 'great-barrier-reef'
  | 'serengeti-savanna'
  | 'alps-chalet-snow'
  | 'lantern-festival-taiwan'
  | 'golden-gate-mist'
  | 'redwood-cathedral'
  | 'angkor-wat-sunrise'
  | 'petronas-twins-night'
  | 'andromeda-core'
  | 'saturn-rings-orbit'
  | 'cyberpunk-metropolis'
  | 'crystal-ice-cavern'
  | 'cherry-blossom-river'
  | 'starlight-observatory'
  | 'kampala-uganda'
  | 'victoria-falls'
  | 'sydney-opera'
  | 'great-wall-china';
type RunnerId =
  | 'volt-sprinter'
  | 'frost-knight'
  | 'pumpkin-phantom'
  | 'santa-dash'
  | 'cyber-fox'
  | 'samurai-blade'
  | 'astro-explorer'
  | 'ocean-diver'
  | 'emerald-ninja'
  | 'royal-phoenix';
type ArenaMode =
  | 'word-scramble'
  | 'math-sprint'
  | 'trivia-duel'
  | 'word-swipe'
  | 'chess'
  | 'ludo'
  | 'scrabble'
  | 'monopoly';

type GameModeId =
  | 'puzzles'
  | 'riddles'
  | 'math'
  | 'science'
  | 'word-swipe'
  | 'vocabulary'
  | 'quizzes'
  | 'unscramble'
  | 'color-check'
  | 'runner'
  | 'water-sort'
  | 'ludo'
  | 'chess'
  | 'scrabble'
  | 'monopoly'
  | 'memory-matrix'
  | 'word-search';
type GameLevels = Record<GameModeId, number>;

const DEFAULT_GAME_LEVELS: GameLevels = {
  puzzles: 1,
  riddles: 1,
  math: 1,
  science: 1,
  'word-swipe': 1,
  vocabulary: 1,
  quizzes: 1,
  unscramble: 1,
  'color-check': 1,
  runner: 1,
  'water-sort': 1,
  ludo: 1,
  chess: 1,
  scrabble: 1,
  monopoly: 1,
  'memory-matrix': 1,
  'word-search': 1,
};

interface ServerUserRecord {
  uid: string;
  displayName: string;
  email: string;
  profilePicture?: string;
  passwordHash: string;
  salt: string;
  coins: number;
  gems: number;
  frostCoins?: number;
  xp: number;
  weeklyXp?: number;
  lastWeeklyClaimKey?: string;
  christmasXp?: number;
  claimedChristmasMilestones?: number[];
  streakDays: number;
  lastDailyDate: string;
  dailyCompleted: string[];
  gamesPlayed: number;
  gamesWon: number;
  gameLevels?: GameLevels;
  activeTheme: ThemeId;
  colorMode?: ColorMode;
  activeBackground: BackgroundId;
  activeRunner?: RunnerId;
  activeBoardStyle?: BoardStyleId;
  language?: LanguageCode;
  slideshowEnabled?: boolean;
  slideshowIntervalSec?: number;
  unlockedThemes: ThemeId[];
  unlockedBackgrounds: BackgroundId[];
  unlockedRunners?: RunnerId[];
  unlockedGames?: PurchasableGameId[];
  unlockedBoardStyles?: BoardStyleId[];
  tier?: SubscriptionTier;
  isPro?: boolean;
  proCoinsClaimed?: boolean;
  accountStopped?: boolean;
  freezeReason?: string;
  lastAdminBonusDate?: string;
  lastDailyTierDate?: string;
  lastMonthlyFrostDate?: string;
  lastChristmasGiftDate?: string;
  progressEpoch?: string;
  createdAt: string;
  updatedAt: string;
}

const CURRENT_PROGRESS_EPOCH = '2027-fresh-start-v1';

const VALID_THEMES: ThemeId[] = [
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
  'obsidian-ruby',
  'mocha-cream',
  'citrine-splash',
  'plasma-teal',
  'peony-blush',
  'copper-canyon',
  'titanium-mist',
  'nebula-ultraviolet',
];

const PLUS_DEFAULT_THEMES: ThemeId[] = [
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

const PRO_DEFAULT_THEMES: ThemeId[] = [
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

const VALID_BACKGROUNDS: BackgroundId[] = [
  'new-year-2027-gold-blue',
  'new-year-fireworks-harbor',
  'midnight-countdown-2027',
  'aurora-new-year-2027',
  'purple-gold-geo',
  'frost-glacier',
  'halloween-manor',
  'christmas-wonderland',
  'ocean-reef',
  'aurora-night',
  'paris-eiffel',
  'santorini-greece',
  'machu-picchu',
  'kyoto-sakura',
  'colosseum-rome',
  'taj-mahal',
  'cosmic-nebula',
  'sahara-dunes',
  'tokyo-lanterns',
  'clean-surface',
  'grand-canyon',
  'venice-canals',
  'london-big-ben',
  'new-york-skyline',
  'pyramids-giza',
  'northern-lights-iceland',
  'banff-emerald-lake',
  'amalfi-coast',
  'petra-rose-city',
  'mount-fuji-dawn',
  'great-barrier-reef',
  'serengeti-savanna',
  'alps-chalet-snow',
  'lantern-festival-taiwan',
  'golden-gate-mist',
  'redwood-cathedral',
  'angkor-wat-sunrise',
  'petronas-twins-night',
  'andromeda-core',
  'saturn-rings-orbit',
  'cyberpunk-metropolis',
  'crystal-ice-cavern',
  'cherry-blossom-river',
  'starlight-observatory',
  'kampala-uganda',
  'victoria-falls',
  'sydney-opera',
  'great-wall-china',
];

const VALID_RUNNERS: RunnerId[] = [
  'volt-sprinter',
  'frost-knight',
  'pumpkin-phantom',
  'santa-dash',
  'cyber-fox',
  'samurai-blade',
  'astro-explorer',
  'ocean-diver',
  'emerald-ninja',
  'royal-phoenix',
];

const VALID_BOARD_STYLES: BoardStyleId[] = [
  'classic-wood',
  'marble-gold',
  'emerald-velvet',
  'frost-crystal',
  'neon-cyber',
  'obsidian-ruby',
];

const VALID_LANGUAGES: LanguageCode[] = ['en', 'es', 'fr', 'de', 'pt', 'ar'];

const VALID_ARENA_MODES: ArenaMode[] = [
  'word-scramble',
  'math-sprint',
  'trivia-duel',
  'word-swipe',
  'chess',
  'ludo',
  'scrabble',
  'monopoly',
];

const THEME_PRICES: Record<ThemeId, { coins: number; gems: number; frostCoins: number }> = {
  'blue-gold': { coins: 0, gems: 0, frostCoins: 0 },
  'purple-gold': { coins: 0, gems: 0, frostCoins: 0 },
  'frost': { coins: 90, gems: 4, frostCoins: 2 },
  'halloween': { coins: 120, gems: 5, frostCoins: 3 },
  'christmas': { coins: 120, gems: 5, frostCoins: 3 },
  'ocean-blue': { coins: 100, gems: 4, frostCoins: 2 },
  'sunset-amber': { coins: 140, gems: 6, frostCoins: 3 },
  'emerald-aurora': { coins: 160, gems: 8, frostCoins: 4 },
  'cyber-cherry': { coins: 150, gems: 6, frostCoins: 4 },
  'sahara-dusk': { coins: 130, gems: 5, frostCoins: 3 },
  'lavender-cloud': { coins: 110, gems: 4, frostCoins: 2 },
  'midnight-carbon': { coins: 170, gems: 7, frostCoins: 4 },
  'arctic-mint': { coins: 130, gems: 5, frostCoins: 3 },
  'royal-sapphire': { coins: 160, gems: 7, frostCoins: 4 },
  'crimson-velvet': { coins: 180, gems: 8, frostCoins: 4 },
  'solar-eclipse': { coins: 190, gems: 8, frostCoins: 5 },
  'matcha-zen': { coins: 145, gems: 6, frostCoins: 3 },
  'cobalt-volt': { coins: 175, gems: 7, frostCoins: 4 },
  'rose-quartz': { coins: 150, gems: 6, frostCoins: 3 },
  'volcanic-ash': { coins: 185, gems: 8, frostCoins: 4 },
  'northern-violet': { coins: 165, gems: 7, frostCoins: 4 },
  'golden-ivory': { coins: 155, gems: 6, frostCoins: 3 },
  'deep-amethyst': { coins: 195, gems: 8, frostCoins: 5 },
  'coral-lagoon': { coins: 170, gems: 7, frostCoins: 4 },
  'nordic-slate': { coins: 140, gems: 6, frostCoins: 3 },
  'synthwave-dusk': { coins: 210, gems: 9, frostCoins: 5 },
  'forest-moss': { coins: 150, gems: 6, frostCoins: 3 },
  'honeycomb-gold': { coins: 165, gems: 7, frostCoins: 4 },
  'cherry-blossom': { coins: 180, gems: 7, frostCoins: 4 },
  'starlight-indigo': { coins: 200, gems: 9, frostCoins: 5 },
  'bronze-steampunk': { coins: 175, gems: 7, frostCoins: 4 },
  'glacier-cyan': { coins: 185, gems: 8, frostCoins: 4 },
  'plum-berry': { coins: 160, gems: 6, frostCoins: 4 },
  'turquoise-mirage': { coins: 155, gems: 6, frostCoins: 4 },
  'obsidian-ruby': { coins: 215, gems: 9, frostCoins: 5 },
  'mocha-cream': { coins: 145, gems: 6, frostCoins: 3 },
  'citrine-splash': { coins: 150, gems: 6, frostCoins: 3 },
  'plasma-teal': { coins: 205, gems: 9, frostCoins: 5 },
  'peony-blush': { coins: 170, gems: 7, frostCoins: 4 },
  'copper-canyon': { coins: 180, gems: 7, frostCoins: 4 },
  'titanium-mist': { coins: 175, gems: 7, frostCoins: 4 },
  'nebula-ultraviolet': { coins: 240, gems: 10, frostCoins: 6 },
};

const BACKGROUND_PRICES: Record<BackgroundId, { coins: number; gems: number; frostCoins: number }> = {
  'new-year-2027-gold-blue': { coins: 0, gems: 0, frostCoins: 0 },
  'new-year-fireworks-harbor': { coins: 120, gems: 5, frostCoins: 3 },
  'midnight-countdown-2027': { coins: 140, gems: 6, frostCoins: 3 },
  'aurora-new-year-2027': { coins: 160, gems: 7, frostCoins: 4 },
  'purple-gold-geo': { coins: 0, gems: 0, frostCoins: 0 },
  'frost-glacier': { coins: 110, gems: 4, frostCoins: 3 },
  'halloween-manor': { coins: 140, gems: 6, frostCoins: 3 },
  'christmas-wonderland': { coins: 150, gems: 6, frostCoins: 4 },
  'ocean-reef': { coins: 130, gems: 5, frostCoins: 3 },
  'aurora-night': { coins: 180, gems: 8, frostCoins: 4 },
  'paris-eiffel': { coins: 140, gems: 6, frostCoins: 3 },
  'santorini-greece': { coins: 150, gems: 6, frostCoins: 4 },
  'machu-picchu': { coins: 160, gems: 7, frostCoins: 4 },
  'kyoto-sakura': { coins: 170, gems: 7, frostCoins: 4 },
  'colosseum-rome': { coins: 180, gems: 8, frostCoins: 4 },
  'taj-mahal': { coins: 190, gems: 8, frostCoins: 5 },
  'cosmic-nebula': { coins: 220, gems: 10, frostCoins: 6 },
  'sahara-dunes': { coins: 150, gems: 6, frostCoins: 4 },
  'tokyo-lanterns': { coins: 200, gems: 9, frostCoins: 5 },
  'clean-surface': { coins: 0, gems: 0, frostCoins: 0 },
  'grand-canyon': { coins: 130, gems: 5, frostCoins: 3 },
  'venice-canals': { coins: 145, gems: 6, frostCoins: 3 },
  'london-big-ben': { coins: 140, gems: 6, frostCoins: 3 },
  'new-york-skyline': { coins: 160, gems: 7, frostCoins: 4 },
  'pyramids-giza': { coins: 155, gems: 6, frostCoins: 4 },
  'northern-lights-iceland': { coins: 175, gems: 7, frostCoins: 4 },
  'banff-emerald-lake': { coins: 165, gems: 7, frostCoins: 4 },
  'amalfi-coast': { coins: 160, gems: 7, frostCoins: 4 },
  'petra-rose-city': { coins: 170, gems: 7, frostCoins: 4 },
  'mount-fuji-dawn': { coins: 185, gems: 8, frostCoins: 5 },
  'great-barrier-reef': { coins: 150, gems: 6, frostCoins: 3 },
  'serengeti-savanna': { coins: 145, gems: 6, frostCoins: 3 },
  'alps-chalet-snow': { coins: 160, gems: 6, frostCoins: 4 },
  'lantern-festival-taiwan': { coins: 185, gems: 8, frostCoins: 4 },
  'golden-gate-mist': { coins: 155, gems: 6, frostCoins: 4 },
  'redwood-cathedral': { coins: 140, gems: 5, frostCoins: 3 },
  'angkor-wat-sunrise': { coins: 175, gems: 7, frostCoins: 4 },
  'petronas-twins-night': { coins: 170, gems: 7, frostCoins: 4 },
  'andromeda-core': { coins: 210, gems: 9, frostCoins: 5 },
  'saturn-rings-orbit': { coins: 225, gems: 10, frostCoins: 6 },
  'cyberpunk-metropolis': { coins: 215, gems: 9, frostCoins: 5 },
  'crystal-ice-cavern': { coins: 170, gems: 7, frostCoins: 4 },
  'cherry-blossom-river': { coins: 165, gems: 7, frostCoins: 4 },
  'starlight-observatory': { coins: 200, gems: 8, frostCoins: 5 },
  'kampala-uganda': { coins: 0, gems: 0, frostCoins: 0 },
  'victoria-falls': { coins: 165, gems: 7, frostCoins: 4 },
  'sydney-opera': { coins: 170, gems: 7, frostCoins: 4 },
  'great-wall-china': { coins: 175, gems: 7, frostCoins: 4 },
};

const RUNNER_PRICES: Record<RunnerId, { coins: number; gems: number; frostCoins: number }> = {
  'volt-sprinter': { coins: 0, gems: 0, frostCoins: 0 },
  'frost-knight': { coins: 100, gems: 4, frostCoins: 3 },
  'pumpkin-phantom': { coins: 130, gems: 5, frostCoins: 3 },
  'santa-dash': { coins: 140, gems: 6, frostCoins: 4 },
  'cyber-fox': { coins: 180, gems: 8, frostCoins: 5 },
  'samurai-blade': { coins: 200, gems: 9, frostCoins: 5 },
  'astro-explorer': { coins: 240, gems: 10, frostCoins: 6 },
  'ocean-diver': { coins: 150, gems: 6, frostCoins: 4 },
  'emerald-ninja': { coins: 220, gems: 9, frostCoins: 6 },
  'royal-phoenix': { coins: 350, gems: 15, frostCoins: 8 },
};

const GAME_PRICES: Record<PurchasableGameId, { coins: number; freeOnTiers: SubscriptionTier[] }> = {
  'water-sort': { coins: 1500, freeOnTiers: ['pro', 'ultra'] },
  'ludo': { coins: 200, freeOnTiers: ['pro', 'ultra'] },
  'monopoly': { coins: 5000, freeOnTiers: ['ultra'] },
};

const BOARD_STYLE_META: Record<
  BoardStyleId,
  { coins: number; gems: number; frostCoins: number; freeOnTiers: SubscriptionTier[] }
> = {
  'classic-wood': { coins: 0, gems: 0, frostCoins: 0, freeOnTiers: ['free', 'plus', 'pro', 'ultra'] },
  'marble-gold': { coins: 180, gems: 7, frostCoins: 4, freeOnTiers: ['plus', 'pro', 'ultra'] },
  'emerald-velvet': { coins: 200, gems: 8, frostCoins: 5, freeOnTiers: ['plus', 'pro', 'ultra'] },
  'frost-crystal': { coins: 250, gems: 10, frostCoins: 6, freeOnTiers: ['pro', 'ultra'] },
  'neon-cyber': { coins: 320, gems: 12, frostCoins: 8, freeOnTiers: ['ultra'] },
  'obsidian-ruby': { coins: 380, gems: 15, frostCoins: 9, freeOnTiers: ['ultra'] },
};

const CHRISTMAS_MILESTONES_SERVER = [
  { xpTarget: 200, rewardCoins: 150, rewardGems: 10, rewardFrostCoins: 0 },
  { xpTarget: 600, rewardCoins: 300, rewardGems: 20, rewardFrostCoins: 1 },
  { xpTarget: 1200, rewardCoins: 500, rewardGems: 35, rewardFrostCoins: 1 },
  { xpTarget: 2200, rewardCoins: 850, rewardGems: 55, rewardFrostCoins: 2 },
  { xpTarget: 3500, rewardCoins: 1400, rewardGems: 90, rewardFrostCoins: 3 },
];

function isValidProfilePicture(pic: unknown): pic is string {
  if (typeof pic !== 'string' || pic.length < 1 || pic.length > 300) return false;
  return (
    /^avatar:[a-z0-9-]+$/.test(pic) ||
    /^\/api\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(pic) ||
    /^https:\/\/.+$/.test(pic)
  );
}

interface ServerActivityRecord {
  id: string;
  source: 'server' | 'arena';
  uid: string;
  actorName: string;
  actorEmail?: string;
  actionType: 'login' | 'signup' | 'game' | 'unlock' | 'daily' | 'arena' | 'admin';
  detail: string;
  coinsDelta: number;
  gemsDelta: number;
  timestamp: number;
}

const usersById = new Map<string, ServerUserRecord>();
const userIdByEmail = new Map<string, string>();
let activityLog: ServerActivityRecord[] = [];
const gamePlayEvents: Array<{ mode: string; ts: number }> = [];

function recordGamePlayEvent(mode: string): void {
  const now = Date.now();
  gamePlayEvents.push({ mode: mode.slice(0, 32), ts: now });
  const cutoff = now - 24 * 60 * 60 * 1000;
  while (gamePlayEvents.length > 5000 || (gamePlayEvents.length > 0 && gamePlayEvents[0].ts < cutoff)) {
    gamePlayEvents.shift();
  }
}

function getPlayRateAnalytics() {
  const now = Date.now();
  const minCutoff = now - 60 * 1000;
  const hourCutoff = now - 60 * 60 * 1000;
  const dayCutoff = now - 24 * 60 * 60 * 1000;
  let lastMinute = 0;
  let lastHour = 0;
  let last24Hours = 0;
  const byMode: Record<string, number> = {};

  for (const ev of gamePlayEvents) {
    if (ev.ts >= dayCutoff) {
      last24Hours += 1;
      byMode[ev.mode] = (byMode[ev.mode] || 0) + 1;
      if (ev.ts >= hourCutoff) lastHour += 1;
      if (ev.ts >= minCutoff) lastMinute += 1;
    }
  }
  return {
    lastMinute,
    lastHour,
    last24Hours,
    perMinuteRate: Number((lastHour / 60).toFixed(2)),
    perHourRate: Number((last24Hours / 24).toFixed(2)),
    byMode,
  };
}

function loadStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (STORE_PATH.startsWith(DATA_DIR + path.sep) && fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as ServerUserRecord[];
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (u && typeof u.uid === 'string' && typeof u.email === 'string') {
            usersById.set(u.uid, u);
            userIdByEmail.set(u.email.toLowerCase(), u.uid);
          }
        }
      }
    }
    if (ACTIVITY_PATH.startsWith(DATA_DIR + path.sep) && fs.existsSync(ACTIVITY_PATH)) {
      const rawAct = fs.readFileSync(ACTIVITY_PATH, 'utf-8');
      const parsedAct = JSON.parse(rawAct) as ServerActivityRecord[];
      if (Array.isArray(parsedAct)) {
        activityLog = parsedAct.slice(-250);
      }
    }

    let didResetAny = false;
    for (const u of usersById.values()) {
      if (u.progressEpoch !== CURRENT_PROGRESS_EPOCH) {
        resetServerUserProgress(u);
        didResetAny = true;
      }
    }
    if (didResetAny) {
      activityLog = [];
      saveStore();
      saveActivity();
    }
  } catch {
    // Start cleanly if store does not exist yet
  }
}

function saveStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) return;
    const all = Array.from(usersById.values());
    fs.writeFileSync(STORE_PATH, JSON.stringify(all, null, 2), 'utf-8');
  } catch {
    // Ignore filesystem errors in ephemeral environments
  }
}

function saveActivity(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!ACTIVITY_PATH.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(ACTIVITY_PATH, JSON.stringify(activityLog, null, 2), 'utf-8');
  } catch {
    // Ignore filesystem errors in ephemeral environments
  }
}

function recordServerActivity(entry: Omit<ServerActivityRecord, 'id' | 'timestamp'>): void {
  activityLog.push({
    ...entry,
    id: `act_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorName: entry.actorName.slice(0, 40),
    detail: entry.detail.slice(0, 200),
    timestamp: Date.now(),
  });
  if (activityLog.length > 250) {
    activityLog = activityLog.slice(-250);
  }
  saveActivity();
}

loadStore();

function resolveTier(u: ServerUserRecord): SubscriptionTier {
  const email = (u.email || '').toLowerCase();
  if (email === SUPER_ADMIN_EMAIL) return 'ultra';
  if (EXECUTIVE_ADMIN_EMAILS.has(email)) return 'pro';
  if (u.tier === 'plus' || u.tier === 'pro' || u.tier === 'ultra' || u.tier === 'free') {
    if (AUTO_PLUS_EMAILS.has(email) && u.tier === 'free') return 'plus';
    return u.tier;
  }
  if (u.isPro) return 'pro';
  if (AUTO_PLUS_EMAILS.has(email)) return 'plus';
  return 'free';
}

function resetServerUserProgress(u: ServerUserRecord): void {
  const lower = (u.email || '').toLowerCase();
  const tier = resolveTier(u);
  const isSuper = lower === SUPER_ADMIN_EMAIL;
  const isExec = EXECUTIVE_ADMIN_EMAILS.has(lower);

  u.coins = 200;
  u.gems = 20;
  u.frostCoins = 0;
  u.xp = 0;
  u.weeklyXp = 0;
  u.lastWeeklyClaimKey = '';
  u.christmasXp = 0;
  u.claimedChristmasMilestones = [];
  u.streakDays = 1;
  u.lastDailyDate = '';
  u.dailyCompleted = [];
  u.gamesPlayed = 0;
  u.gamesWon = 0;
  u.gameLevels = { ...DEFAULT_GAME_LEVELS };
  u.activeTheme = 'blue-gold';
  u.activeBackground = 'new-year-2027-gold-blue';
  u.activeRunner = 'volt-sprinter';
  u.activeBoardStyle = 'classic-wood';
  u.unlockedThemes =
    isSuper || tier === 'ultra'
      ? [...VALID_THEMES]
      : isExec || tier === 'pro'
        ? [...PRO_DEFAULT_THEMES]
        : tier === 'plus' || AUTO_PLUS_EMAILS.has(lower)
          ? [...PLUS_DEFAULT_THEMES]
          : ['blue-gold', 'purple-gold', 'ocean-blue', 'emerald-aurora', 'lavender-cloud'];
  u.unlockedBackgrounds = isSuper
    ? [...VALID_BACKGROUNDS]
    : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'];
  u.unlockedRunners = isSuper ? [...VALID_RUNNERS] : ['volt-sprinter'];
  u.unlockedGames = [];
  u.unlockedBoardStyles = ['classic-wood'];
  u.proCoinsClaimed = false;
  u.lastAdminBonusDate = '';
  u.lastDailyTierDate = '';
  u.lastMonthlyFrostDate = '';
  u.lastChristmasGiftDate = '';
  u.progressEpoch = CURRENT_PROGRESS_EPOCH;
  u.updatedAt = new Date().toISOString();
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function getPlusDailyFrostServer(_uid: string, _dayKey: string): number {
  return 10;
}

function applyTierAndAdminRewards(u: ServerUserRecord): string | null {
  const today = getTodayKey();
  const month = getMonthKey();
  const now = new Date();
  const isChristmasDay =
    (now.getUTCMonth() === 11 && now.getUTCDate() === 25) ||
    (now.getMonth() === 11 && now.getDate() === 25) ||
    today.endsWith('-12-25');
  const christmasYear = now.getUTCMonth() === 11 && now.getUTCDate() === 25 ? now.getUTCFullYear() : now.getFullYear();
  const christmasGiftKey = `${christmasYear}-12-25`;

  const lower = (u.email || '').toLowerCase();
  const isAdminAccount = lower === SUPER_ADMIN_EMAIL || EXECUTIVE_ADMIN_EMAILS.has(lower);
  const tier = resolveTier(u);
  let changed = false;

  if (u.tier !== tier) {
    u.tier = tier;
    changed = true;
  }
  const shouldBePro = tier === 'pro' || tier === 'ultra';
  if (Boolean(u.isPro) !== shouldBePro) {
    u.isPro = shouldBePro;
    changed = true;
  }
  if (typeof u.frostCoins !== 'number') {
    u.frostCoins = 0;
    changed = true;
  }

  if (lower === SUPER_ADMIN_EMAIL || tier === 'ultra') {
    if (u.unlockedThemes.length < VALID_THEMES.length) {
      u.unlockedThemes = [...VALID_THEMES];
      changed = true;
    }
    if (lower === SUPER_ADMIN_EMAIL) {
      if (u.unlockedBackgrounds.length < VALID_BACKGROUNDS.length) {
        u.unlockedBackgrounds = [...VALID_BACKGROUNDS];
        changed = true;
      }
      if ((u.unlockedRunners?.length ?? 0) < VALID_RUNNERS.length) {
        u.unlockedRunners = [...VALID_RUNNERS];
        changed = true;
      }
    }
  } else if (tier === 'pro' || EXECUTIVE_ADMIN_EMAILS.has(lower)) {
    const merged = Array.from(new Set([...u.unlockedThemes, ...PRO_DEFAULT_THEMES]));
    if (merged.length > u.unlockedThemes.length) {
      u.unlockedThemes = merged as ThemeId[];
      changed = true;
    }
  } else if (tier === 'plus' || AUTO_PLUS_EMAILS.has(lower)) {
    const merged = Array.from(new Set([...u.unlockedThemes, ...PLUS_DEFAULT_THEMES]));
    if (merged.length > u.unlockedThemes.length) {
      u.unlockedThemes = merged as ThemeId[];
      changed = true;
    }
  }

  const parts: string[] = [];
  if (u.lastDailyTierDate !== today) {
    let dailyCoins = 0;
    let dailyGems = 0;
    let dailyFrost = 0;
    if (lower === SUPER_ADMIN_EMAIL) {
      dailyCoins = 5000;
      dailyFrost = 50;
    } else if (EXECUTIVE_ADMIN_EMAILS.has(lower)) {
      dailyCoins = 1000;
      dailyFrost = 25;
    } else if (tier === 'ultra') {
      dailyFrost = 50;
    } else if (tier === 'pro') {
      dailyFrost = 25;
    } else if (tier === 'plus') {
      dailyCoins = 500;
      dailyGems = 50;
      dailyFrost = 10;
    }
    if (dailyCoins > 0) {
      u.coins = Math.min(10000000, u.coins + dailyCoins);
      parts.push(`+${dailyCoins.toLocaleString()} Coins`);
    }
    if (dailyGems > 0) {
      u.gems = Math.min(1000000, u.gems + dailyGems);
      parts.push(`+${dailyGems} Gems`);
    }
    if (dailyFrost > 0) {
      u.frostCoins = Math.min(1000000, (u.frostCoins ?? 0) + dailyFrost);
      parts.push(`+${dailyFrost} Frost Coins`);
    }
    u.lastDailyTierDate = today;
    u.lastAdminBonusDate = today;
    changed = true;
  }

  if (tier === 'plus' && u.lastMonthlyFrostDate !== month) {
    u.frostCoins = Math.min(1000000, (u.frostCoins ?? 0) + 2);
    u.lastMonthlyFrostDate = month;
    parts.push('+2 Monthly Frost Coins');
    changed = true;
  }

  if (isChristmasDay && !isAdminAccount && u.lastChristmasGiftDate !== christmasGiftKey) {
    u.frostCoins = Math.min(1000000, (u.frostCoins ?? 0) + 100);
    u.lastChristmasGiftDate = christmasGiftKey;
    parts.push('+100 Dec 25 Christmas Gift Frost Coins');
    changed = true;
  }

  if (changed) {
    u.updatedAt = new Date().toISOString();
    saveStore();
  }
  return parts.length > 0 ? `Daily & Tier Perks Claimed: ${parts.join(' & ')}!` : null;
}

function getCurrentWeekKey(): string {
  const d = new Date();
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function sanitizeUser(u: ServerUserRecord) {
  const tier = resolveTier(u);
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    profilePicture: u.profilePicture,
    coins: u.coins,
    gems: u.gems,
    frostCoins: u.frostCoins ?? 0,
    xp: u.xp,
    weeklyXp: u.weeklyXp ?? 0,
    lastWeeklyClaimKey: u.lastWeeklyClaimKey || '',
    christmasXp: u.christmasXp ?? 0,
    claimedChristmasMilestones: u.claimedChristmasMilestones || [],
    streakDays: u.streakDays,
    lastDailyDate: u.lastDailyDate,
    dailyCompleted: u.dailyCompleted,
    gamesPlayed: u.gamesPlayed,
    gamesWon: u.gamesWon,
    gameLevels: { ...DEFAULT_GAME_LEVELS, ...(u.gameLevels || {}) },
    activeTheme: u.activeTheme,
    colorMode: u.colorMode || 'dark',
    activeBackground: u.activeBackground,
    activeRunner: u.activeRunner || 'volt-sprinter',
    activeBoardStyle: u.activeBoardStyle || 'classic-wood',
    language: u.language || 'en',
    slideshowEnabled: Boolean(u.slideshowEnabled),
    slideshowIntervalSec: u.slideshowIntervalSec ?? 20,
    unlockedThemes: u.unlockedThemes,
    unlockedBackgrounds: u.unlockedBackgrounds,
    unlockedRunners: u.unlockedRunners?.length ? u.unlockedRunners : (['volt-sprinter'] as RunnerId[]),
    unlockedGames: u.unlockedGames || [],
    unlockedBoardStyles: u.unlockedBoardStyles?.length ? u.unlockedBoardStyles : (['classic-wood'] as BoardStyleId[]),
    tier,
    isPro: tier === 'pro' || tier === 'ultra',
    proCoinsClaimed: Boolean(u.proCoinsClaimed),
    accountStopped: Boolean(u.accountStopped),
    freezeReason: u.freezeReason || '',
    lastAdminBonusDate: u.lastAdminBonusDate || '',
    lastDailyTierDate: u.lastDailyTierDate || '',
    lastMonthlyFrostDate: u.lastMonthlyFrostDate || '',
    lastChristmasGiftDate: u.lastChristmasGiftDate || '',
    progressEpoch: u.progressEpoch || CURRENT_PROGRESS_EPOCH,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    authProvider: 'backend' as const,
  };
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function createToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

// getTodayKey defined above near applyTierAndAdminRewards

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const uid = verifyToken(token);
  if (!uid) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  const user = usersById.get(uid);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (user.accountStopped) {
    res.status(403).json({ error: 'This account has been stopped by an administrator.' });
    return;
  }
  (req as express.Request & { authUser: ServerUserRecord }).authUser = user;
  next();
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public keys');
  }
  const json = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = json;
  certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

async function verifyFirebaseUserToken(
  idToken: string,
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }
  if (header.alg !== 'RS256' || !header.kid) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return null;
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureOk = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureOk) return null;

  return {
    uid: payload.sub,
    email: payload.email || '',
    emailVerified: payload.email_verified === true,
  };
}

async function verifyFirebaseAdminToken(
  idToken: string,
): Promise<{ uid: string; email: string; adminRole: 'super-admin' | 'executive-admin' } | null> {
  const verified = await verifyFirebaseUserToken(idToken);
  if (!verified || !verified.emailVerified) return null;
  const lower = verified.email.toLowerCase();
  if (lower === SUPER_ADMIN_EMAIL) {
    return { uid: verified.uid, email: verified.email, adminRole: 'super-admin' };
  }
  if (EXECUTIVE_ADMIN_EMAILS.has(lower)) {
    return { uid: verified.uid, email: verified.email, adminRole: 'executive-admin' };
  }
  return null;
}

const app = express();
app.use('/api/avatar', express.json({ limit: '420kb' }));
app.use(express.json({ limit: '64kb' }));

app.post('/api/avatar', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required to upload avatar.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  let uploaderUid = verifyToken(token);
  if (!uploaderUid) {
    try {
      const fbUser = await verifyFirebaseUserToken(token);
      if (fbUser) uploaderUid = fbUser.uid;
    } catch {
      uploaderUid = null;
    }
  }
  if (!uploaderUid) {
    res.status(401).json({ error: 'Invalid session for avatar upload.' });
    return;
  }

  const { dataUrl } = req.body ?? {};
  if (typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Image payload required.' });
    return;
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
    return;
  }

  const mimeExt = match[1];
  const ext = mimeExt === 'jpeg' ? 'jpg' : mimeExt;
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > 260 * 1024) {
    res.status(400).json({ error: 'Image file must be under 250 KB.' });
    return;
  }

  // Validate actual binary magic bytes to prevent polyglot uploads
  const isPng =
    buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP';

  if (
    (ext === 'png' && !isPng) ||
    (ext === 'jpg' && !isJpg) ||
    (ext === 'webp' && !isWebp)
  ) {
    res.status(400).json({ error: 'Uploaded file does not match valid image header.' });
    return;
  }

  try {
    if (!fs.existsSync(AVATARS_DIR)) {
      fs.mkdirSync(AVATARS_DIR, { recursive: true });
    }
    const filename = `av_${crypto.randomBytes(10).toString('hex')}.${ext}`;
    const targetPath = path.resolve(AVATARS_DIR, filename);
    if (!targetPath.startsWith(AVATARS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid avatar path.' });
      return;
    }
    fs.writeFileSync(targetPath, buf);

    const backendUser = usersById.get(uploaderUid);
    const url = `/api/avatars/${filename}`;
    if (backendUser) {
      backendUser.profilePicture = url;
      backendUser.updatedAt = new Date().toISOString();
      saveStore();
    }

    res.status(201).json({ url });
  } catch {
    res.status(500).json({ error: 'Failed to store avatar image.' });
  }
});

app.get('/api/avatars/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
    res.status(404).end();
    return;
  }
  const targetPath = path.resolve(AVATARS_DIR, filename);
  if (!targetPath.startsWith(AVATARS_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).end();
    return;
  }
  const ext = filename.split('.').pop();
  const contentType =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(targetPath);
});

app.post('/api/auth/signup', (req, res) => {
  const { displayName, email, password } = req.body ?? {};
  if (
    typeof displayName !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    res.status(400).json({ error: 'Please fill in all fields.' });
    return;
  }
  const cleanName = displayName.trim().slice(0, 40);
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }
  if (userIdByEmail.has(cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const uid = `usr_${crypto.randomBytes(10).toString('hex')}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const now = new Date().toISOString();

  const isAutoPlus = AUTO_PLUS_EMAILS.has(cleanEmail);
  const record: ServerUserRecord = {
    uid,
    displayName: cleanName,
    email: cleanEmail,
    passwordHash,
    salt,
    coins: 200,
    gems: 20,
    frostCoins: cleanEmail === 'kevinled243@gmail.com' ? 20 : 0,
    xp: 0,
    weeklyXp: 0,
    lastWeeklyClaimKey: '',
    christmasXp: 0,
    claimedChristmasMilestones: [],
    streakDays: 1,
    lastDailyDate: '',
    dailyCompleted: [],
    gamesPlayed: 0,
    gamesWon: 0,
    gameLevels: { ...DEFAULT_GAME_LEVELS },
    activeTheme: 'blue-gold',
    colorMode: 'dark',
    activeBackground: 'new-year-2027-gold-blue',
    activeRunner: 'volt-sprinter',
    activeBoardStyle: 'classic-wood',
    unlockedThemes: isAutoPlus
      ? [...PLUS_DEFAULT_THEMES]
      : ['blue-gold', 'purple-gold', 'ocean-blue', 'emerald-aurora', 'lavender-cloud'],
    unlockedBackgrounds: ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'],
    unlockedRunners: ['volt-sprinter'],
    unlockedGames: [],
    unlockedBoardStyles: ['classic-wood'],
    tier: isAutoPlus ? 'plus' : 'free',
    isPro: false,
    proCoinsClaimed: false,
    accountStopped: false,
    lastAdminBonusDate: '',
    progressEpoch: CURRENT_PROGRESS_EPOCH,
    createdAt: now,
    updatedAt: now,
  };

  const dailyNotice = applyTierAndAdminRewards(record);
  usersById.set(uid, record);
  userIdByEmail.set(cleanEmail, uid);
  saveStore();
  recordServerActivity({
    source: 'server',
    uid,
    actorName: cleanName,
    actorEmail: cleanEmail,
    actionType: 'signup',
    detail: `Created email account (${record.tier})`,
    coinsDelta: 200,
    gemsDelta: 20,
  });

  const token = createToken(uid);
  res.status(201).json({ token, user: sanitizeUser(record), dailyNotice });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const uid = userIdByEmail.get(cleanEmail);
  const user = uid ? usersById.get(uid) : undefined;
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.accountStopped) {
    res.status(403).json({ error: 'This account has been stopped by an administrator.' });
    return;
  }
  const dailyNotice = applyTierAndAdminRewards(user);
  recordServerActivity({
    source: 'server',
    uid: user.uid,
    actorName: user.displayName,
    actorEmail: user.email,
    actionType: 'login',
    detail: 'Logged in via email account',
    coinsDelta: 0,
    gemsDelta: 0,
  });
  const token = createToken(user.uid);
  res.json({ token, user: sanitizeUser(user), dailyNotice });
});

app.get('/api/profile', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const today = getTodayKey();
  if (user.lastDailyDate && user.lastDailyDate !== today) {
    user.dailyCompleted = [];
  }
  const dailyNotice = applyTierAndAdminRewards(user);
  res.json({ user: sanitizeUser(user), dailyNotice });
});

app.patch('/api/profile', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const {
    displayName,
    profilePicture,
    activeTheme,
    colorMode,
    activeBackground,
    activeRunner,
    activeBoardStyle,
    language,
    slideshowEnabled,
    slideshowIntervalSec,
  } = req.body ?? {};

  if (typeof displayName === 'string') {
    const clean = displayName.trim().slice(0, 40);
    if (clean.length >= 2) {
      user.displayName = clean;
    }
  }
  if (isValidProfilePicture(profilePicture)) {
    user.profilePicture = profilePicture;
  }
  if (typeof activeTheme === 'string' && VALID_THEMES.includes(activeTheme as ThemeId)) {
    const themeId = activeTheme as ThemeId;
    const tier = resolveTier(user);
    const tierEntitled =
      tier === 'ultra' ||
      (tier === 'pro' && PRO_DEFAULT_THEMES.includes(themeId)) ||
      (tier === 'plus' && PLUS_DEFAULT_THEMES.includes(themeId));
    if (tierEntitled && !user.unlockedThemes.includes(themeId)) {
      user.unlockedThemes.push(themeId);
    }
    if (tierEntitled || user.unlockedThemes.includes(themeId)) {
      user.activeTheme = themeId;
    }
  }
  if (colorMode === 'dark' || colorMode === 'light') {
    user.colorMode = colorMode;
  }
  if (
    typeof activeBackground === 'string' &&
    VALID_BACKGROUNDS.includes(activeBackground as BackgroundId)
  ) {
    const bgId = activeBackground as BackgroundId;
    const bgPrice = BACKGROUND_PRICES[bgId];
    const isZeroCostBg = bgPrice.coins <= 0 && bgPrice.gems <= 0 && bgPrice.frostCoins <= 0;
    if (isZeroCostBg && !user.unlockedBackgrounds.includes(bgId)) {
      user.unlockedBackgrounds.push(bgId);
    }
    if (isZeroCostBg || user.unlockedBackgrounds.includes(bgId)) {
      user.activeBackground = bgId;
    }
  }
  if (typeof activeRunner === 'string' && VALID_RUNNERS.includes(activeRunner as RunnerId)) {
    const owned = user.unlockedRunners?.length ? user.unlockedRunners : (['volt-sprinter'] as RunnerId[]);
    if (owned.includes(activeRunner as RunnerId)) {
      user.activeRunner = activeRunner as RunnerId;
    }
  }
  if (typeof activeBoardStyle === 'string' && VALID_BOARD_STYLES.includes(activeBoardStyle as BoardStyleId)) {
    const tier = resolveTier(user);
    const meta = BOARD_STYLE_META[activeBoardStyle as BoardStyleId];
    const owned = user.unlockedBoardStyles || ['classic-wood'];
    if (meta.freeOnTiers.includes(tier) || owned.includes(activeBoardStyle as BoardStyleId)) {
      user.activeBoardStyle = activeBoardStyle as BoardStyleId;
    }
  }
  if (typeof language === 'string' && VALID_LANGUAGES.includes(language as LanguageCode)) {
    user.language = language as LanguageCode;
  }
  if (typeof slideshowEnabled === 'boolean') {
    user.slideshowEnabled = slideshowEnabled;
  }
  if (typeof slideshowIntervalSec === 'number' && Number.isFinite(slideshowIntervalSec)) {
    user.slideshowIntervalSec = Math.min(300, Math.max(5, Math.floor(slideshowIntervalSec)));
  }
  user.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/profile/unlock', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const { itemType, itemId, currency } = req.body ?? {};
  const tier = resolveTier(user);

  if (itemType === 'theme' && VALID_THEMES.includes(itemId as ThemeId)) {
    const themeId = itemId as ThemeId;
    if (user.unlockedThemes.includes(themeId)) {
      user.activeTheme = themeId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }
    const price = THEME_PRICES[themeId];
    if (currency === 'gems') {
      if (user.gems < price.gems) {
        res.status(400).json({ error: 'Not enough gems to unlock this theme.' });
        return;
      }
      user.gems -= price.gems;
    } else if (currency === 'frostCoins') {
      const curFrost = user.frostCoins ?? 0;
      if (curFrost < price.frostCoins) {
        res.status(400).json({ error: 'Not enough Frost Coins to unlock this theme.' });
        return;
      }
      user.frostCoins = curFrost - price.frostCoins;
    } else {
      if (user.coins < price.coins) {
        res.status(400).json({ error: 'Not enough coins to unlock this theme.' });
        return;
      }
      user.coins -= price.coins;
    }
    user.unlockedThemes.push(themeId);
    user.activeTheme = themeId;
    user.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: user.uid,
      actorName: user.displayName,
      actorEmail: user.email,
      actionType: 'unlock',
      detail: `Unlocked theme "${themeId}"`,
      coinsDelta: currency === 'coins' ? -price.coins : 0,
      gemsDelta: currency === 'gems' ? -price.gems : 0,
    });
    res.json({ user: sanitizeUser(user) });
    return;
  }

  if (itemType === 'background' && VALID_BACKGROUNDS.includes(itemId as BackgroundId)) {
    const bgId = itemId as BackgroundId;
    const price = BACKGROUND_PRICES[bgId];
    const isZeroCostBg = price.coins <= 0 && price.gems <= 0 && price.frostCoins <= 0;
    if (isZeroCostBg || user.unlockedBackgrounds.includes(bgId)) {
      if (!user.unlockedBackgrounds.includes(bgId)) {
        user.unlockedBackgrounds.push(bgId);
      }
      user.activeBackground = bgId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }
    if (currency === 'gems') {
      if (user.gems < price.gems) {
        res.status(400).json({ error: 'Not enough gems to unlock this background.' });
        return;
      }
      user.gems -= price.gems;
    } else if (currency === 'frostCoins') {
      const curFrost = user.frostCoins ?? 0;
      if (curFrost < price.frostCoins) {
        res.status(400).json({ error: 'Not enough Frost Coins to unlock this background.' });
        return;
      }
      user.frostCoins = curFrost - price.frostCoins;
    } else {
      if (user.coins < price.coins) {
        res.status(400).json({ error: 'Not enough coins to unlock this background.' });
        return;
      }
      user.coins -= price.coins;
    }
    user.unlockedBackgrounds.push(bgId);
    user.activeBackground = bgId;
    user.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: user.uid,
      actorName: user.displayName,
      actorEmail: user.email,
      actionType: 'unlock',
      detail: `Unlocked background "${bgId}"`,
      coinsDelta: currency === 'coins' ? -price.coins : 0,
      gemsDelta: currency === 'gems' ? -price.gems : 0,
    });
    res.json({ user: sanitizeUser(user) });
    return;
  }

  if (itemType === 'runner' && VALID_RUNNERS.includes(itemId as RunnerId)) {
    const runnerId = itemId as RunnerId;
    if (!user.unlockedRunners || user.unlockedRunners.length === 0) {
      user.unlockedRunners = ['volt-sprinter'];
    }
    if (user.unlockedRunners.includes(runnerId)) {
      user.activeRunner = runnerId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }
    const price = RUNNER_PRICES[runnerId];
    if (currency === 'gems') {
      if (user.gems < price.gems) {
        res.status(400).json({ error: 'Not enough gems to unlock this runner character.' });
        return;
      }
      user.gems -= price.gems;
    } else if (currency === 'frostCoins') {
      const curFrost = user.frostCoins ?? 0;
      if (curFrost < price.frostCoins) {
        res.status(400).json({ error: 'Not enough Frost Coins to unlock this runner character.' });
        return;
      }
      user.frostCoins = curFrost - price.frostCoins;
    } else {
      if (user.coins < price.coins) {
        res.status(400).json({ error: 'Not enough coins to unlock this runner character.' });
        return;
      }
      user.coins -= price.coins;
    }
    user.unlockedRunners.push(runnerId);
    user.activeRunner = runnerId;
    user.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: user.uid,
      actorName: user.displayName,
      actorEmail: user.email,
      actionType: 'unlock',
      detail: `Unlocked runner character "${runnerId}"`,
      coinsDelta: currency === 'coins' ? -price.coins : 0,
      gemsDelta: currency === 'gems' ? -price.gems : 0,
    });
    res.json({ user: sanitizeUser(user) });
    return;
  }

  if (itemType === 'game' && (itemId === 'water-sort' || itemId === 'ludo' || itemId === 'monopoly')) {
    const gameId = itemId as PurchasableGameId;
    const rule = GAME_PRICES[gameId];
    const owned = user.unlockedGames || [];
    if (rule.freeOnTiers.includes(tier) || owned.includes(gameId)) {
      res.json({ user: sanitizeUser(user) });
      return;
    }
    if (user.coins < rule.coins) {
      res.status(400).json({ error: `Need ${rule.coins.toLocaleString()} Coins to unlock ${gameId}.` });
      return;
    }
    user.coins -= rule.coins;
    user.unlockedGames = Array.from(new Set([...owned, gameId]));
    user.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: user.uid,
      actorName: user.displayName,
      actorEmail: user.email,
      actionType: 'unlock',
      detail: `Unlocked game "${gameId}"`,
      coinsDelta: -rule.coins,
      gemsDelta: 0,
    });
    res.json({ user: sanitizeUser(user) });
    return;
  }

  if (itemType === 'boardStyle' && VALID_BOARD_STYLES.includes(itemId as BoardStyleId)) {
    const styleId = itemId as BoardStyleId;
    const meta = BOARD_STYLE_META[styleId];
    const owned = user.unlockedBoardStyles || ['classic-wood'];
    if (meta.freeOnTiers.includes(tier) || owned.includes(styleId)) {
      user.activeBoardStyle = styleId;
      saveStore();
      res.json({ user: sanitizeUser(user) });
      return;
    }
    if (currency === 'gems') {
      if (user.gems < meta.gems) {
        res.status(400).json({ error: 'Not enough gems for this board style.' });
        return;
      }
      user.gems -= meta.gems;
    } else if (currency === 'frostCoins') {
      const curFrost = user.frostCoins ?? 0;
      if (curFrost < meta.frostCoins) {
        res.status(400).json({ error: 'Not enough Frost Coins for this board style.' });
        return;
      }
      user.frostCoins = curFrost - meta.frostCoins;
    } else {
      if (user.coins < meta.coins) {
        res.status(400).json({ error: 'Not enough coins for this board style.' });
        return;
      }
      user.coins -= meta.coins;
    }
    user.unlockedBoardStyles = Array.from(new Set([...owned, styleId]));
    user.activeBoardStyle = styleId;
    user.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: user.uid,
      actorName: user.displayName,
      actorEmail: user.email,
      actionType: 'unlock',
      detail: `Unlocked 3D board style "${styleId}"`,
      coinsDelta: currency === 'coins' ? -meta.coins : 0,
      gemsDelta: currency === 'gems' ? -meta.gems : 0,
    });
    res.json({ user: sanitizeUser(user) });
    return;
  }

  res.status(400).json({ error: 'Invalid unlock item.' });
});

app.post('/api/profile/complete', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const { gameType, won, coinsEarned, gemsEarned, frostCoinsEarned, xpEarned, dailyChallengeId, completedLevel } =
    req.body ?? {};
  if (typeof gameType !== 'string' || gameType.length === 0 || gameType.length > 32) {
    res.status(400).json({ error: 'Invalid gameType.' });
    return;
  }

  const safeCoins = Math.min(2000, Math.max(0, Math.floor(Number(coinsEarned) || 0)));
  const safeGems = Math.min(200, Math.max(0, Math.floor(Number(gemsEarned) || 0)));
  const safeFrost = Math.min(50, Math.max(0, Math.floor(Number(frostCoinsEarned) || 0)));
  const safeXp = Math.min(1200, Math.max(0, Math.floor(Number(xpEarned) || 0)));
  const today = getTodayKey();

  if (user.lastDailyDate && user.lastDailyDate !== today) {
    user.dailyCompleted = [];
  }

  if (typeof dailyChallengeId === 'string' && dailyChallengeId.length > 0 && dailyChallengeId.length <= 32) {
    if (!user.dailyCompleted.includes(dailyChallengeId) && user.dailyCompleted.length < 10) {
      user.dailyCompleted.push(dailyChallengeId);
      if (user.lastDailyDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        user.streakDays = user.lastDailyDate === yesterday ? user.streakDays + 1 : Math.max(1, user.streakDays);
        user.lastDailyDate = today;
      }
    }
  }

  if (!user.gameLevels) {
    user.gameLevels = { ...DEFAULT_GAME_LEVELS };
  }
  const modeKey = gameType as GameModeId;
  const maxLv = modeKey === 'word-swipe' ? 1200 : 1000;
  if (won === true && modeKey in DEFAULT_GAME_LEVELS) {
    const cur = user.gameLevels[modeKey] ?? 1;
    const playedLv = Math.min(maxLv, Math.max(1, Math.floor(Number(completedLevel) || cur)));
    if (playedLv >= cur && cur < maxLv) {
      user.gameLevels[modeKey] = Math.min(maxLv, playedLv + 1);
    }
  }

  user.coins = Math.min(10000000, user.coins + safeCoins);
  user.gems = Math.min(1000000, user.gems + safeGems);
  user.frostCoins = Math.min(1000000, (user.frostCoins ?? 0) + safeFrost);
  user.xp = Math.min(10000000, user.xp + safeXp);
  user.weeklyXp = Math.min(10000000, (user.weeklyXp ?? 0) + safeXp);
  user.christmasXp = Math.min(10000000, (user.christmasXp ?? 0) + Math.ceil(safeXp * 0.5));
  user.gamesPlayed += 1;
  if (won === true) {
    user.gamesWon += 1;
  }
  user.updatedAt = new Date().toISOString();
  saveStore();
  recordGamePlayEvent(gameType);
  recordServerActivity({
    source: 'server',
    uid: user.uid,
    actorName: user.displayName,
    actorEmail: user.email,
    actionType: dailyChallengeId ? 'daily' : 'game',
    detail: `Completed ${gameType}${completedLevel ? ` Lv.${completedLevel}` : ''} (${won ? 'Won' : 'Played'})`,
    coinsDelta: safeCoins,
    gemsDelta: safeGems,
  });

  res.json({ user: sanitizeUser(user) });
});

app.post('/api/profile/sync-progress', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const today = getTodayKey();

  if (user.lastDailyDate && user.lastDailyDate !== today) {
    user.dailyCompleted = [];
  }

  const coinsDelta = Math.max(-10000, Math.min(20000, Math.trunc(Number(body.coinsDelta) || 0)));
  const gemsDelta = Math.max(-1000, Math.min(2000, Math.trunc(Number(body.gemsDelta) || 0)));
  const frostDelta = Math.max(-500, Math.min(200, Math.trunc(Number(body.frostCoinsDelta) || 0)));
  const xpDelta = Math.max(0, Math.min(50000, Math.trunc(Number(body.xpDelta) || 0)));
  const weeklyXpDelta = Math.max(0, Math.min(50000, Math.trunc(Number(body.weeklyXpDelta) || 0)));
  const christmasXpDelta = Math.max(0, Math.min(50000, Math.trunc(Number(body.christmasXpDelta) || 0)));
  const gamesPlayedDelta = Math.max(0, Math.min(500, Math.trunc(Number(body.gamesPlayedDelta) || 0)));
  const gamesWonDelta = Math.max(0, Math.min(500, Math.trunc(Number(body.gamesWonDelta) || 0)));

  user.coins = Math.max(0, Math.min(10000000, user.coins + coinsDelta));
  user.gems = Math.max(0, Math.min(1000000, user.gems + gemsDelta));
  user.frostCoins = Math.max(0, Math.min(1000000, (user.frostCoins ?? 0) + frostDelta));
  user.xp = Math.min(10000000, user.xp + xpDelta);
  user.weeklyXp = Math.min(10000000, (user.weeklyXp ?? 0) + weeklyXpDelta);
  user.christmasXp = Math.min(10000000, (user.christmasXp ?? 0) + christmasXpDelta);
  user.gamesPlayed = Math.min(1000000, user.gamesPlayed + gamesPlayedDelta);
  user.gamesWon = Math.min(1000000, user.gamesWon + gamesWonDelta);

  if (typeof body.streakDays === 'number' && Number.isFinite(body.streakDays)) {
    user.streakDays = Math.min(36500, Math.max(user.streakDays, Math.floor(body.streakDays)));
  }

  if (typeof body.lastDailyDate === 'string' && body.lastDailyDate === today) {
    user.lastDailyDate = today;
  }

  if (Array.isArray(body.dailyCompleted)) {
    const incomingDaily = body.dailyCompleted.filter((d): d is string => typeof d === 'string' && d.length <= 32);
    user.dailyCompleted = Array.from(new Set([...(user.dailyCompleted || []), ...incomingDaily])).slice(0, 10);
    if (user.dailyCompleted.length > 0) {
      user.lastDailyDate = today;
    }
  }

  if (typeof body.lastWeeklyClaimKey === 'string' && body.lastWeeklyClaimKey.trim()) {
    user.lastWeeklyClaimKey = body.lastWeeklyClaimKey.trim().slice(0, 24);
  }

  if (Array.isArray(body.claimedChristmasMilestones)) {
    const validTargets = new Set(CHRISTMAS_MILESTONES_SERVER.map((m) => m.xpTarget));
    const incomingMilestones = body.claimedChristmasMilestones.filter(
      (m): m is number => typeof m === 'number' && Number.isInteger(m) && validTargets.has(m),
    );
    user.claimedChristmasMilestones = Array.from(
      new Set([...(user.claimedChristmasMilestones || []), ...incomingMilestones]),
    ).slice(0, 10);
  }

  if (!user.gameLevels) {
    user.gameLevels = { ...DEFAULT_GAME_LEVELS };
  }
  if (body.gameLevels && typeof body.gameLevels === 'object') {
    const incomingLevels = body.gameLevels as Record<string, unknown>;
    for (const key of Object.keys(DEFAULT_GAME_LEVELS) as GameModeId[]) {
      const maxLv = key === 'word-swipe' ? 1200 : 1000;
      const val = Math.floor(Number(incomingLevels[key]) || 1);
      if (val >= 1 && val <= maxLv) {
        user.gameLevels[key] = Math.max(user.gameLevels[key] ?? 1, val);
      }
    }
  }

  user.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/profile/claim-weekly-xp', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const weekKey = getCurrentWeekKey();
  if ((user.weeklyXp ?? 0) < 300) {
    res.status(400).json({ error: 'Earn at least 300 Weekly XP before claiming the weekly award.' });
    return;
  }
  if (user.lastWeeklyClaimKey === weekKey) {
    res.status(400).json({ error: 'Weekly XP award already claimed this week.' });
    return;
  }
  user.coins = Math.min(10000000, user.coins + 250);
  user.gems = Math.min(1000000, user.gems + 15);
  user.frostCoins = Math.min(1000000, (user.frostCoins ?? 0) + 1);
  user.lastWeeklyClaimKey = weekKey;
  user.updatedAt = new Date().toISOString();
  saveStore();
  recordServerActivity({
    source: 'server',
    uid: user.uid,
    actorName: user.displayName,
    actorEmail: user.email,
    actionType: 'daily',
    detail: `Claimed Weekly XP Award (${weekKey})`,
    coinsDelta: 250,
    gemsDelta: 15,
  });
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/profile/claim-christmas-milestone', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const xpTarget = Number(req.body?.xpTarget);
  const milestone = CHRISTMAS_MILESTONES_SERVER.find((m) => m.xpTarget === xpTarget);
  if (!milestone) {
    res.status(400).json({ error: 'Invalid Christmas Season milestone.' });
    return;
  }
  if ((user.christmasXp ?? 0) < milestone.xpTarget) {
    res.status(400).json({ error: `Need ${milestone.xpTarget} Christmas Season XP to claim.` });
    return;
  }
  const claimed = user.claimedChristmasMilestones || [];
  if (claimed.includes(milestone.xpTarget)) {
    res.status(400).json({ error: 'Milestone already claimed.' });
    return;
  }
  user.coins = Math.min(10000000, user.coins + milestone.rewardCoins);
  user.gems = Math.min(1000000, user.gems + milestone.rewardGems);
  user.frostCoins = Math.min(1000000, (user.frostCoins ?? 0) + milestone.rewardFrostCoins);
  user.claimedChristmasMilestones = [...claimed, milestone.xpTarget];
  user.updatedAt = new Date().toISOString();
  saveStore();
  recordServerActivity({
    source: 'server',
    uid: user.uid,
    actorName: user.displayName,
    actorEmail: user.email,
    actionType: 'daily',
    detail: `Claimed Christmas Season ${milestone.xpTarget} XP reward`,
    coinsDelta: milestone.rewardCoins,
    gemsDelta: milestone.rewardGems,
  });
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/play-event', (req, res) => {
  const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim().slice(0, 32) : '';
  if (mode) {
    recordGamePlayEvent(mode);
  }
  res.json({ ok: true });
});

app.post('/api/moderation/freeze', requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const lower = (user.email || '').toLowerCase();
  if (lower === SUPER_ADMIN_EMAIL || EXECUTIVE_ADMIN_EMAILS.has(lower)) {
    res.json({ ok: true });
    return;
  }
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim().slice(0, 200)
      : 'Automatic moderation freeze: explicit chat language';
  user.accountStopped = true;
  user.freezeReason = reason;
  user.updatedAt = new Date().toISOString();
  saveStore();
  recordServerActivity({
    source: 'arena',
    uid: user.uid,
    actorName: user.displayName,
    actorEmail: user.email,
    actionType: 'admin',
    detail: `Auto-froze account (${reason})`,
    coinsDelta: 0,
    gemsDelta: 0,
  });
  res.json({ ok: true });
});

app.get('/api/admin/overview', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified) {
      res.status(403).json({ error: 'Forbidden: Admin access denied.' });
      return;
    }

    const backendAccounts = Array.from(usersById.values()).map((u) => {
      const tier = resolveTier(u);
      return {
        uid: u.uid,
        displayName: u.displayName,
        email: u.email,
        profilePicture: u.profilePicture,
        provider: 'backend' as const,
        coins: u.coins,
        gems: u.gems,
        frostCoins: u.frostCoins ?? 0,
        xp: u.xp,
        gamesPlayed: u.gamesPlayed,
        gamesWon: u.gamesWon,
        streakDays: u.streakDays,
        activeTheme: u.activeTheme,
        activeBackground: u.activeBackground,
        tier,
        isPro: tier === 'pro' || tier === 'ultra',
        proCoinsClaimed: Boolean(u.proCoinsClaimed),
        accountStopped: Boolean(u.accountStopped),
        freezeReason: u.freezeReason || undefined,
        updatedAt: u.updatedAt,
      };
    });

    const onlinePlayers = Array.from(onlineClients.values()).map((c) => ({
      clientId: c.clientId,
      displayName: c.displayName,
      profilePicture: c.profilePicture,
      theme: c.theme,
      xp: c.xp,
      roomCode: c.roomCode,
    }));

    const activeRooms = Array.from(rooms.values()).map((r) => ({
      code: r.code,
      mode: r.mode,
      status: r.status,
      players: r.players.map((p) => ({
        displayName: p.displayName,
        score: p.score,
      })),
    }));

    res.json({
      adminRole: verified.adminRole,
      backendAccounts,
      onlinePlayers,
      activeRooms,
      serverActivity: [...activityLog].reverse(),
      playRateAnalytics: getPlayRateAnalytics(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to verify admin token.' });
  }
});

app.post('/api/admin/users/:uid/tier', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified || verified.adminRole !== 'super-admin') {
      res.status(403).json({ error: 'Only the Super Admin can assign tiers.' });
      return;
    }
    const target = usersById.get(req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const rawTier = req.body?.tier;
    const nextTier: SubscriptionTier =
      rawTier === 'free' || rawTier === 'plus' || rawTier === 'pro' || rawTier === 'ultra'
        ? rawTier
        : 'free';
    const nextIsPro = nextTier === 'pro' || nextTier === 'ultra';
    let coinsAdded = 0;
    target.tier = nextTier;
    target.isPro = nextIsPro;
    if (nextTier === 'plus') {
      target.unlockedThemes = Array.from(new Set([...target.unlockedThemes, ...PLUS_DEFAULT_THEMES])) as ThemeId[];
    }
    if (nextIsPro && !target.proCoinsClaimed) {
      target.proCoinsClaimed = true;
      target.coins = Math.min(10000000, target.coins + 10000);
      coinsAdded = 10000;
    }
    target.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: verified.uid,
      actorName: 'Super Admin',
      actorEmail: verified.email,
      actionType: 'admin',
      detail: `Set ${target.displayName} tier to ${nextTier.toUpperCase()}${coinsAdded ? ' (+10,000 Coins)' : ''}`,
      coinsDelta: coinsAdded,
      gemsDelta: 0,
    });
    res.json({ user: sanitizeUser(target) });
  } catch {
    res.status(500).json({ error: 'Failed to update account tier.' });
  }
});

app.post('/api/admin/users/:uid/pro', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified || verified.adminRole !== 'super-admin') {
      res.status(403).json({ error: 'Only the Super Admin can assign Pro status.' });
      return;
    }
    const target = usersById.get(req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const nextIsPro = Boolean(req.body?.isPro);
    let coinsAdded = 0;
    target.isPro = nextIsPro;
    target.tier = nextIsPro ? 'pro' : 'free';
    if (nextIsPro && !target.proCoinsClaimed) {
      target.proCoinsClaimed = true;
      target.coins = Math.min(10000000, target.coins + 10000);
      coinsAdded = 10000;
    }
    target.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: verified.uid,
      actorName: 'Super Admin',
      actorEmail: verified.email,
      actionType: 'admin',
      detail: nextIsPro
        ? `Granted Pro status to ${target.displayName}${coinsAdded ? ' (+10,000 Coins)' : ''}`
        : `Updated Pro status for ${target.displayName}`,
      coinsDelta: coinsAdded,
      gemsDelta: 0,
    });
    res.json({ user: sanitizeUser(target) });
  } catch {
    res.status(500).json({ error: 'Failed to update Pro status.' });
  }
});

app.post('/api/admin/users/:uid/stop', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified) {
      res.status(403).json({ error: 'Forbidden: Admin access denied.' });
      return;
    }
    const target = usersById.get(req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const lowerTarget = target.email.toLowerCase();
    if (lowerTarget === SUPER_ADMIN_EMAIL || EXECUTIVE_ADMIN_EMAILS.has(lowerTarget)) {
      res.status(403).json({ error: 'Administrator accounts cannot be stopped.' });
      return;
    }
    const stopped = Boolean(req.body?.stopped);
    const reason =
      typeof req.body?.freezeReason === 'string'
        ? req.body.freezeReason.trim().slice(0, 200)
        : stopped
          ? 'Frozen by administrator'
          : '';
    target.accountStopped = stopped;
    target.freezeReason = stopped ? reason : '';
    target.updatedAt = new Date().toISOString();
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: verified.uid,
      actorName: verified.adminRole === 'super-admin' ? 'Super Admin' : 'Executive Admin',
      actorEmail: verified.email,
      actionType: 'admin',
      detail: `${stopped ? 'Froze' : 'Reactivated'} account ${target.displayName}`,
      coinsDelta: 0,
      gemsDelta: 0,
    });
    res.json({ user: sanitizeUser(target) });
  } catch {
    res.status(500).json({ error: 'Failed to update account status.' });
  }
});

app.delete('/api/admin/users/:uid', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified || verified.adminRole !== 'super-admin') {
      res.status(403).json({ error: 'Only the Super Admin can delete accounts.' });
      return;
    }
    const target = usersById.get(req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const lowerTarget = target.email.toLowerCase();
    if (lowerTarget === SUPER_ADMIN_EMAIL || EXECUTIVE_ADMIN_EMAILS.has(lowerTarget)) {
      res.status(403).json({ error: 'Administrator accounts cannot be deleted.' });
      return;
    }
    usersById.delete(target.uid);
    userIdByEmail.delete(lowerTarget);
    saveStore();
    recordServerActivity({
      source: 'server',
      uid: verified.uid,
      actorName: 'Super Admin',
      actorEmail: verified.email,
      actionType: 'admin',
      detail: `Deleted account ${target.displayName} (${target.email})`,
      coinsDelta: 0,
      gemsDelta: 0,
    });
    res.json({ deleted: true, uid: target.uid });
  } catch {
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

app.post('/api/admin/reset-all-progress', async (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  try {
    const idToken = header.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseAdminToken(idToken);
    if (!verified || verified.adminRole !== 'super-admin') {
      res.status(403).json({ error: 'Only the Super Admin can reset all account progress.' });
      return;
    }
    let resetCount = 0;
    for (const u of usersById.values()) {
      resetServerUserProgress(u);
      resetCount += 1;
    }
    activityLog = [];
    saveStore();
    saveActivity();
    res.json({ ok: true, resetCount });
  } catch {
    res.status(500).json({ error: 'Failed to reset backend accounts progress.' });
  }
});

app.get('/api/leaderboard', (_req, res) => {
  const list = Array.from(usersById.values())
    .filter((u) => !u.accountStopped)
    .map((u) => {
      const tier = resolveTier(u);
      return {
        uid: u.uid,
        displayName: u.displayName,
        profilePicture: u.profilePicture,
        xp: u.xp,
        coins: u.coins,
        gems: u.gems,
        frostCoins: u.frostCoins ?? 0,
        gamesWon: u.gamesWon,
        tier,
        isPro: tier === 'pro' || tier === 'ultra',
      };
    })
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 20);
  res.json({ entries: list });
});

app.get('/api/daily', (_req, res) => {
  const today = getTodayKey();
  const seed = today.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const scramble = SCRAMBLE_BANK[seed % SCRAMBLE_BANK.length];
  const trivia = ARENA_QUESTIONS[seed % ARENA_QUESTIONS.length];
  res.json({
    dateKey: today,
    challenges: [
      {
        id: 'daily-scramble',
        title: 'Daily Word Unscramble',
        gameType: 'unscramble',
        rewardCoins: 60,
        rewardGems: 4,
        rewardXp: 120,
        previewHint: scramble.hint,
      },
      {
        id: 'daily-math',
        title: 'Daily Math Sprint',
        gameType: 'math',
        rewardCoins: 55,
        rewardGems: 3,
        rewardXp: 110,
        previewHint: 'Solve 5 rapid mental equations',
      },
      {
        id: 'daily-science',
        title: 'Daily Science & Riddle Mix',
        gameType: 'science',
        rewardCoins: 65,
        rewardGems: 5,
        rewardXp: 130,
        previewHint: trivia.category === 'science' ? 'Science challenge' : 'Brain teaser challenge',
      },
      {
        id: 'daily-swipe',
        title: 'Daily Word Swipe Streak',
        gameType: 'word-swipe',
        rewardCoins: 75,
        rewardGems: 6,
        rewardXp: 150,
        previewHint: 'Find at least 4 words on the grid',
      },
    ],
  });
});

// =============================================================================
// Real-time WebSocket Multiplayer & Online Lobby
// =============================================================================

interface ConnectedClient {
  ws: WebSocket;
  clientId: string;
  uid?: string;
  email?: string;
  displayName: string;
  profilePicture?: string;
  theme: string;
  xp: number;
  roomCode: string | null;
}

interface RoomPlayer {
  clientId: string;
  displayName: string;
  score: number;
  answeredRound: number;
  foundWords: string[];
}

interface ScrambleRoundPayload {
  kind: 'word-scramble';
  scrambled: string;
  answer: string;
  hint: string;
}

interface MathRoundPayload {
  kind: 'math-sprint';
  prompt: string;
  answer: number;
  options: number[];
}

interface TriviaRoundPayload {
  kind: 'trivia-duel';
  question: string;
  options: string[];
  answerIndex: number;
  category: string;
}

type RoundPayload = ScrambleRoundPayload | MathRoundPayload | TriviaRoundPayload;

interface GameRoom {
  code: string;
  mode: ArenaMode;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  hostClientId: string;
  maxPlayers: number;
  minPlayers: number;
  players: RoomPlayer[];
  roundIndex: number;
  totalRounds: number;
  rounds: RoundPayload[];
  roundWinnerId: string | null;
  swipeGrid: string[];
  swipeValidWords: string[];
  swipeEndsAt: number;
  boardState: Record<string, unknown> | null;
  roomChat: ChatMessage[];
  timerHandle: ReturnType<typeof setTimeout> | null;
  winnerId: string | null;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

const onlineClients = new Map<WebSocket, ConnectedClient>();
const rooms = new Map<string, GameRoom>();
const lobbyChat: ChatMessage[] = [];
const matchmakingQueue = new Map<ArenaMode, ConnectedClient[]>();

const EMOJI_PATTERN = /\p{Extended_Pictographic}|\uFE0F|\u200D/u;
const EXPLICIT_WORDS_PATTERN =
  /\b(fuck|fucking|fucker|shit|shitty|bitch|asshole|bastard|dickhead|pussy|cunt|slut|whore|nigger|nigga|faggot|motherfucker|cock|porn|sexting|rape|kill\s*yourself|kys)\b/i;

function getRoomPlayerBounds(mode: ArenaMode): { minPlayers: number; maxPlayers: number } {
  if (mode === 'chess') return { minPlayers: 2, maxPlayers: 2 };
  if (mode === 'ludo') return { minPlayers: 2, maxPlayers: 4 };
  if (mode === 'scrabble') return { minPlayers: 2, maxPlayers: 4 };
  if (mode === 'monopoly') return { minPlayers: 2, maxPlayers: 5 };
  return { minPlayers: 2, maxPlayers: 2 };
}

function sendJson(ws: WebSocket, event: string, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function removeFromMatchmakingQueues(client: ConnectedClient): void {
  for (const [mode, queue] of matchmakingQueue.entries()) {
    const filtered = queue.filter((c) => c.clientId !== client.clientId);
    if (filtered.length === 0) {
      matchmakingQueue.delete(mode);
    } else {
      matchmakingQueue.set(mode, filtered);
    }
  }
}

function getPublicLobbySnapshot() {
  const players = Array.from(onlineClients.values()).map((c) => ({
    uid: c.uid || c.clientId,
    clientId: c.clientId,
    displayName: c.displayName,
    profilePicture: c.profilePicture,
    theme: c.theme,
    xp: c.xp,
    inRoom: Boolean(c.roomCode),
  }));

  const openRooms = Array.from(rooms.values())
    .filter((r) => r.status === 'WAITING')
    .map((r) => ({
      code: r.code,
      mode: r.mode,
      hostName: r.players[0]?.displayName ?? 'Player',
      playerCount: r.players.length,
      maxPlayers: r.maxPlayers,
    }));

  const queueCounts: Record<string, number> = {};
  for (const [mode, q] of matchmakingQueue.entries()) {
    queueCounts[mode] = q.length;
  }

  return { players, openRooms, chat: lobbyChat, queueCounts };
}

function broadcastLobby(): void {
  const snapshot = getPublicLobbySnapshot();
  for (const client of onlineClients.values()) {
    sendJson(client.ws, 'lobby:state', snapshot);
  }
}

function serializeRoomForClient(room: GameRoom) {
  const currentRound = room.rounds[room.roundIndex] ?? null;
  let publicRound: Record<string, unknown> | null = null;
  if (currentRound) {
    if (currentRound.kind === 'word-scramble') {
      publicRound = {
        kind: 'word-scramble',
        scrambled: currentRound.scrambled,
        hint: currentRound.hint,
        length: currentRound.answer.length,
      };
    } else if (currentRound.kind === 'math-sprint') {
      publicRound = {
        kind: 'math-sprint',
        prompt: currentRound.prompt,
        options: currentRound.options,
      };
    } else {
      publicRound = {
        kind: 'trivia-duel',
        question: currentRound.question,
        options: currentRound.options,
        category: currentRound.category,
      };
    }
  }

  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    hostClientId: room.hostClientId,
    minPlayers: room.minPlayers,
    maxPlayers: room.maxPlayers,
    players: room.players.map((p) => ({
      clientId: p.clientId,
      displayName: p.displayName,
      score: p.score,
      foundWordsCount: p.foundWords.length,
      foundWords: p.foundWords,
    })),
    roundIndex: room.roundIndex,
    totalRounds: room.totalRounds,
    currentRound: publicRound,
    roundWinnerId: room.roundWinnerId,
    swipeGrid: room.swipeGrid,
    swipeEndsAt: room.swipeEndsAt,
    boardState: room.boardState,
    chat: room.roomChat,
    winnerId: room.winnerId,
  };
}

function broadcastRoom(room: GameRoom): void {
  const payload = serializeRoomForClient(room);
  for (const client of onlineClients.values()) {
    if (client.roomCode === room.code) {
      sendJson(client.ws, 'room:state', payload);
    }
  }
}

function buildRoundsForMode(mode: ArenaMode): {
  rounds: RoundPayload[];
  swipeGrid: string[];
  swipeValidWords: string[];
} {
  if (mode === 'word-scramble') {
    const picked = pickRandomArenaScrambleWords(5);
    return {
      rounds: picked.map((item) => ({
        kind: 'word-scramble',
        scrambled: shuffleWord(item.word),
        answer: item.word,
        hint: item.hint,
      })),
      swipeGrid: [],
      swipeValidWords: [],
    };
  }
  if (mode === 'math-sprint') {
    const rounds: MathRoundPayload[] = Array.from({ length: 5 }, () => ({
      kind: 'math-sprint',
      ...generateMathQuestion(),
    }));
    return { rounds, swipeGrid: [], swipeValidWords: [] };
  }
  if (mode === 'trivia-duel') {
    const picked = pickRandomArenaTriviaQuestions(5);
    return {
      rounds: picked.map((q) => ({
        kind: 'trivia-duel',
        question: q.question,
        options: q.options,
        answerIndex: q.answerIndex,
        category: q.category,
      })),
      swipeGrid: [],
      swipeValidWords: [],
    };
  }
  if (mode === 'word-swipe') {
    const preset = SWIPE_GRID_PRESETS[Math.floor(Math.random() * SWIPE_GRID_PRESETS.length)];
    return {
      rounds: [],
      swipeGrid: preset.grid,
      swipeValidWords: preset.validWords,
    };
  }
  return { rounds: [], swipeGrid: [], swipeValidWords: [] };
}

function finishRoom(room: GameRoom): void {
  if (room.timerHandle) {
    clearTimeout(room.timerHandle);
    room.timerHandle = null;
  }
  room.status = 'FINISHED';
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  if (sorted.length >= 2 && sorted[0].score === sorted[1].score) {
    room.winnerId = 'TIE';
  } else {
    room.winnerId = sorted[0]?.clientId ?? null;
  }
  const winnerName =
    room.winnerId === 'TIE'
      ? 'Tie'
      : room.players.find((p) => p.clientId === room.winnerId)?.displayName || 'Player';
  recordGamePlayEvent(room.mode);
  recordServerActivity({
    source: 'arena',
    uid: room.players[0]?.clientId || 'arena',
    actorName: room.players.map((p) => p.displayName).join(' vs '),
    actionType: 'arena',
    detail: `Finished ${room.players.length}P ${room.mode} room ${room.code} (Winner: ${winnerName})`,
    coinsDelta: 0,
    gemsDelta: 0,
  });
  broadcastRoom(room);
  broadcastLobby();
}

function advanceRound(room: GameRoom): void {
  if (room.timerHandle) {
    clearTimeout(room.timerHandle);
    room.timerHandle = null;
  }
  if (room.roundIndex + 1 >= room.totalRounds) {
    finishRoom(room);
    return;
  }
  room.roundIndex += 1;
  room.roundWinnerId = null;
  broadcastRoom(room);
}

function startRoomMatch(room: GameRoom): void {
  room.status = 'PLAYING';
  room.roundIndex = 0;
  room.roundWinnerId = null;
  if (room.mode === 'word-swipe') {
    room.swipeEndsAt = Date.now() + 45000;
    room.timerHandle = setTimeout(() => {
      finishRoom(room);
    }, 45500);
  }
  recordGamePlayEvent(room.mode);
  recordServerActivity({
    source: 'arena',
    uid: room.players[0]?.clientId || 'arena',
    actorName: room.players.map((p) => p.displayName).join(' vs '),
    actionType: 'arena',
    detail: `Started ${room.players.length}P ${room.mode} match in room ${room.code}`,
    coinsDelta: 0,
    gemsDelta: 0,
  });
  broadcastRoom(room);
  broadcastLobby();
}

function leaveCurrentRoom(client: ConnectedClient): void {
  removeFromMatchmakingQueues(client);
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.players = room.players.filter((p) => p.clientId !== client.clientId);
  if (room.players.length === 0) {
    if (room.timerHandle) clearTimeout(room.timerHandle);
    rooms.delete(room.code);
  } else {
    if (room.hostClientId === client.clientId) {
      room.hostClientId = room.players[0].clientId;
    }
    if (room.status === 'PLAYING' && room.players.length < 2) {
      finishRoom(room);
    } else {
      broadcastRoom(room);
    }
  }
  broadcastLobby();
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

const httpServer = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

httpServer.on('upgrade', (request, socket, head) => {
  try {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  } catch {
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  const guestId = `p_${crypto.randomBytes(5).toString('hex')}`;
  const client: ConnectedClient = {
    ws,
    clientId: guestId,
    displayName: `Player ${guestId.slice(2, 6).toUpperCase()}`,
    theme: 'purple-gold',
    xp: 0,
    roomCode: null,
  };
  onlineClients.set(ws, client);
  sendJson(ws, 'auth:ack', { clientId: client.clientId });
  broadcastLobby();

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { event?: string; payload?: Record<string, unknown> };
      const event = msg.event;
      const payload = msg.payload ?? {};

      if (event === 'auth:identify') {
        if (typeof payload.uid === 'string') {
          client.uid = payload.uid.slice(0, 128);
        }
        if (typeof payload.email === 'string') {
          client.email = payload.email.trim().toLowerCase().slice(0, 120);
        }
        if (typeof payload.displayName === 'string' && payload.displayName.trim().length > 0) {
          client.displayName = payload.displayName.trim().slice(0, 32);
        }
        if (isValidProfilePicture(payload.profilePicture)) {
          client.profilePicture = payload.profilePicture;
        }
        if (typeof payload.theme === 'string') {
          client.theme = payload.theme.slice(0, 24);
        }
        if (typeof payload.xp === 'number' && Number.isFinite(payload.xp)) {
          client.xp = Math.max(0, Math.floor(payload.xp));
        }
        broadcastLobby();
        return;
      }

      if (event === 'chat:send') {
        const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 220) : '';
        if (!text) return;

        if (EMOJI_PATTERN.test(text)) {
          sendJson(ws, 'chat:warning', {
            message: 'Emojis are not permitted in Brighter Mind 2027 chat. Text only please!',
          });
          return;
        }

        if (EXPLICIT_WORDS_PATTERN.test(text)) {
          const reason = 'Automatic moderation freeze: explicit chat language';
          const isAdminAccount =
            client.email === SUPER_ADMIN_EMAIL ||
            (client.email ? EXECUTIVE_ADMIN_EMAILS.has(client.email) : false);
          if (!isAdminAccount && client.uid) {
            const backendUser = usersById.get(client.uid);
            if (backendUser) {
              backendUser.accountStopped = true;
              backendUser.freezeReason = reason;
              backendUser.updatedAt = new Date().toISOString();
              saveStore();
            }
          }
          recordServerActivity({
            source: 'arena',
            uid: client.uid || client.clientId,
            actorName: client.displayName,
            actorEmail: client.email,
            actionType: 'admin',
            detail: `Auto-froze ${client.displayName} for explicit language in chat`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          sendJson(ws, 'moderation:frozen', { reason });
          leaveCurrentRoom(client);
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.close(4003, reason);
            }
          }, 250);
          return;
        }

        const chatItem: ChatMessage = {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: client.clientId,
          senderName: client.displayName,
          text,
          timestamp: Date.now(),
        };
        lobbyChat.push(chatItem);
        if (lobbyChat.length > 40) lobbyChat.shift();
        for (const c of onlineClients.values()) {
          sendJson(c.ws, 'chat:message', chatItem);
        }
        return;
      }

      if (event === 'matchmaking:leave') {
        removeFromMatchmakingQueues(client);
        broadcastLobby();
        return;
      }

      if (event === 'matchmaking:join') {
        leaveCurrentRoom(client);
        const modeRaw = payload.mode as ArenaMode;
        const mode: ArenaMode = VALID_ARENA_MODES.includes(modeRaw) ? modeRaw : 'word-scramble';

        // Prefer joining any waiting room for this mode with open capacity
        const waitingRoom = Array.from(rooms.values()).find(
          (r) => r.mode === mode && r.status === 'WAITING' && r.players.length < r.maxPlayers,
        );
        if (waitingRoom) {
          client.roomCode = waitingRoom.code;
          waitingRoom.players.push({
            clientId: client.clientId,
            displayName: client.displayName,
            score: 0,
            answeredRound: -1,
            foundWords: [],
          });
          if (waitingRoom.players.length >= waitingRoom.maxPlayers || waitingRoom.maxPlayers === 2) {
            startRoomMatch(waitingRoom);
          } else {
            broadcastRoom(waitingRoom);
            broadcastLobby();
          }
          return;
        }

        const q = matchmakingQueue.get(mode) || [];
        if (q.length >= 1) {
          const partner = q.shift()!;
          if (q.length === 0) matchmakingQueue.delete(mode);
          else matchmakingQueue.set(mode, q);

          const bounds = getRoomPlayerBounds(mode);
          const code = generateRoomCode();
          const built = buildRoundsForMode(mode);
          const room: GameRoom = {
            code,
            mode,
            status: bounds.maxPlayers === 2 ? 'PLAYING' : 'WAITING',
            hostClientId: partner.clientId,
            minPlayers: bounds.minPlayers,
            maxPlayers: bounds.maxPlayers,
            players: [
              {
                clientId: partner.clientId,
                displayName: partner.displayName,
                score: 0,
                answeredRound: -1,
                foundWords: [],
              },
              {
                clientId: client.clientId,
                displayName: client.displayName,
                score: 0,
                answeredRound: -1,
                foundWords: [],
              },
            ],
            roundIndex: 0,
            totalRounds: built.rounds.length,
            rounds: built.rounds,
            roundWinnerId: null,
            swipeGrid: built.swipeGrid,
            swipeValidWords: built.swipeValidWords,
            swipeEndsAt: 0,
            boardState: null,
            roomChat: [],
            timerHandle: null,
            winnerId: null,
          };
          rooms.set(code, room);
          partner.roomCode = code;
          client.roomCode = code;
          if (bounds.maxPlayers === 2) {
            startRoomMatch(room);
          } else {
            broadcastRoom(room);
            broadcastLobby();
          }
          return;
        }

        matchmakingQueue.set(mode, [client]);
        sendJson(ws, 'matchmaking:waiting', { mode });
        broadcastLobby();
        return;
      }

      if (event === 'room:create') {
        leaveCurrentRoom(client);
        const modeRaw = payload.mode as ArenaMode;
        const mode: ArenaMode = VALID_ARENA_MODES.includes(modeRaw) ? modeRaw : 'word-scramble';
        const bounds = getRoomPlayerBounds(mode);
        const code = generateRoomCode();
        const built = buildRoundsForMode(mode);
        const room: GameRoom = {
          code,
          mode,
          status: 'WAITING',
          hostClientId: client.clientId,
          minPlayers: bounds.minPlayers,
          maxPlayers: bounds.maxPlayers,
          players: [
            {
              clientId: client.clientId,
              displayName: client.displayName,
              score: 0,
              answeredRound: -1,
              foundWords: [],
            },
          ],
          roundIndex: 0,
          totalRounds: built.rounds.length,
          rounds: built.rounds,
          roundWinnerId: null,
          swipeGrid: built.swipeGrid,
          swipeValidWords: built.swipeValidWords,
          swipeEndsAt: 0,
          boardState: null,
          roomChat: [],
          timerHandle: null,
          winnerId: null,
        };
        rooms.set(code, room);
        client.roomCode = code;
        broadcastRoom(room);
        broadcastLobby();
        return;
      }

      if (event === 'room:join') {
        const code = typeof payload.roomCode === 'string' ? payload.roomCode.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, 'room:error', { message: 'Room code not found.' });
          return;
        }
        if (room.players.some((p) => p.clientId === client.clientId)) {
          sendJson(ws, 'room:state', serializeRoomForClient(room));
          return;
        }
        if (room.players.length >= room.maxPlayers || room.status !== 'WAITING') {
          sendJson(ws, 'room:error', { message: 'Room is already full or in progress.' });
          return;
        }
        leaveCurrentRoom(client);
        client.roomCode = code;
        room.players.push({
          clientId: client.clientId,
          displayName: client.displayName,
          score: 0,
          answeredRound: -1,
          foundWords: [],
        });
        if (room.players.length >= room.maxPlayers || room.maxPlayers === 2) {
          startRoomMatch(room);
        } else {
          broadcastRoom(room);
          broadcastLobby();
        }
        return;
      }

      if (event === 'room:start') {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'WAITING') return;
        if (room.hostClientId !== client.clientId) {
          sendJson(ws, 'room:error', { message: 'Only the room host can start the match.' });
          return;
        }
        if (room.players.length < room.minPlayers) {
          sendJson(ws, 'room:error', {
            message: `Need at least ${room.minPlayers} players to start ${room.mode}.`,
          });
          return;
        }
        startRoomMatch(room);
        return;
      }

      if (event === 'room:board_sync') {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        if (payload.boardState && typeof payload.boardState === 'object') {
          room.boardState = payload.boardState as Record<string, unknown>;
          const winnerClientId =
            typeof payload.winnerClientId === 'string' ? payload.winnerClientId : '';
          const winnerSeatIdx =
            typeof payload.winnerSeatIdx === 'number' && Number.isInteger(payload.winnerSeatIdx)
              ? payload.winnerSeatIdx
              : -1;
          const winnerName =
            typeof payload.winnerName === 'string' ? payload.winnerName : '';
          if (winnerClientId || winnerSeatIdx >= 0 || winnerName) {
            const winPlayer =
              (winnerClientId
                ? room.players.find((p) => p.clientId === winnerClientId)
                : undefined) ||
              (winnerSeatIdx >= 0 ? room.players[winnerSeatIdx] : undefined) ||
              (winnerName ? room.players.find((p) => p.displayName === winnerName) : undefined);
            if (winPlayer) winPlayer.score += 300;
            finishRoom(room);
            return;
          }
          broadcastRoom(room);
        }
        return;
      }

      if (event === 'room:chat') {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 220) : '';
        if (!text) return;

        if (EMOJI_PATTERN.test(text)) {
          sendJson(ws, 'chat:warning', {
            message: 'Emojis are not permitted in Brighter Mind 2027 chat. Text only please!',
          });
          return;
        }

        if (EXPLICIT_WORDS_PATTERN.test(text)) {
          const reason = 'Automatic moderation freeze: explicit chat language';
          const isAdminAccount =
            client.email === SUPER_ADMIN_EMAIL ||
            (client.email ? EXECUTIVE_ADMIN_EMAILS.has(client.email) : false);
          if (!isAdminAccount && client.uid) {
            const backendUser = usersById.get(client.uid);
            if (backendUser) {
              backendUser.accountStopped = true;
              backendUser.freezeReason = reason;
              backendUser.updatedAt = new Date().toISOString();
              saveStore();
            }
          }
          recordServerActivity({
            source: 'arena',
            uid: client.uid || client.clientId,
            actorName: client.displayName,
            actorEmail: client.email,
            actionType: 'admin',
            detail: `Auto-froze ${client.displayName} for explicit language in room chat`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          sendJson(ws, 'moderation:frozen', { reason });
          leaveCurrentRoom(client);
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.close(4003, reason);
            }
          }, 250);
          return;
        }

        const chatItem: ChatMessage = {
          id: `rmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: client.clientId,
          senderName: client.displayName,
          text,
          timestamp: Date.now(),
        };
        room.roomChat.push(chatItem);
        if (room.roomChat.length > 50) room.roomChat.shift();
        for (const c of onlineClients.values()) {
          if (c.roomCode === room.code) {
            sendJson(c.ws, 'room:chat_message', chatItem);
          }
        }
        return;
      }

      if (event === 'room:invite') {
        const targetId = typeof payload.targetClientId === 'string' ? payload.targetClientId : '';
        const modeRaw = payload.mode as ArenaMode;
        const mode: ArenaMode = VALID_ARENA_MODES.includes(modeRaw) ? modeRaw : 'word-scramble';
        const bounds = getRoomPlayerBounds(mode);
        const target = Array.from(onlineClients.values()).find((c) => c.clientId === targetId);
        if (!target || target.clientId === client.clientId) {
          sendJson(ws, 'room:error', { message: 'Player is no longer available.' });
          return;
        }
        leaveCurrentRoom(client);
        const code = generateRoomCode();
        const built = buildRoundsForMode(mode);
        const room: GameRoom = {
          code,
          mode,
          status: 'WAITING',
          hostClientId: client.clientId,
          minPlayers: bounds.minPlayers,
          maxPlayers: bounds.maxPlayers,
          players: [
            {
              clientId: client.clientId,
              displayName: client.displayName,
              score: 0,
              answeredRound: -1,
              foundWords: [],
            },
          ],
          roundIndex: 0,
          totalRounds: built.rounds.length,
          rounds: built.rounds,
          roundWinnerId: null,
          swipeGrid: built.swipeGrid,
          swipeValidWords: built.swipeValidWords,
          swipeEndsAt: 0,
          boardState: null,
          roomChat: [],
          timerHandle: null,
          winnerId: null,
        };
        rooms.set(code, room);
        client.roomCode = code;
        broadcastRoom(room);
        broadcastLobby();
        sendJson(target.ws, 'invite:received', {
          roomCode: code,
          fromName: client.displayName,
          mode,
        });
        return;
      }

      if (event === 'room:answer') {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        const player = room.players.find((p) => p.clientId === client.clientId);
        if (!player) return;

        if (room.mode === 'word-swipe') {
          const word =
            typeof payload.word === 'string' ? payload.word.trim().toUpperCase() : '';
          if (
            word.length >= 3 &&
            room.swipeValidWords.includes(word) &&
            !player.foundWords.includes(word)
          ) {
            player.foundWords.push(word);
            player.score += word.length * 25;
            broadcastRoom(room);
          }
          return;
        }

        const round = room.rounds[room.roundIndex];
        if (!round || player.answeredRound === room.roundIndex) return;

        let isCorrect = false;
        if (round.kind === 'word-scramble') {
          const guess =
            typeof payload.answer === 'string' ? payload.answer.trim().toUpperCase() : '';
          isCorrect = guess === round.answer;
        } else if (round.kind === 'math-sprint') {
          const num = Number(payload.answer);
          isCorrect = Number.isFinite(num) && num === round.answer;
        } else if (round.kind === 'trivia-duel') {
          const idx = Number(payload.answer);
          isCorrect = Number.isInteger(idx) && idx === round.answerIndex;
        }

        if (round.kind === 'word-scramble') {
          if (!isCorrect) {
            sendJson(ws, 'room:feedback', { correct: false });
            return;
          }
          player.answeredRound = room.roundIndex;
          player.score += 150;
          room.roundWinnerId = player.clientId;
          broadcastRoom(room);
          room.timerHandle = setTimeout(() => advanceRound(room), 1100);
          return;
        }

        player.answeredRound = room.roundIndex;
        if (isCorrect) {
          const bonus = room.roundWinnerId ? 100 : 150;
          if (!room.roundWinnerId) room.roundWinnerId = player.clientId;
          player.score += bonus;
        }
        broadcastRoom(room);

        const allAnswered = room.players.every((p) => p.answeredRound === room.roundIndex);
        if (allAnswered) {
          room.timerHandle = setTimeout(() => advanceRound(room), 1000);
        }
        return;
      }

      if (event === 'room:leave') {
        leaveCurrentRoom(client);
      }
    } catch {
      // Ignore malformed socket frames
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
    onlineClients.delete(ws);
    broadcastLobby();
  });
});

function getCanonicalOrigin(req: express.Request): string {
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = fwdProto === 'https' || fwdProto === 'http' ? fwdProto : req.protocol || 'https';
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  const safeHost = rawHost.replace(/[^a-zA-Z0-9.:-]/g, '') || 'localhost:3000';
  return `${proto}://${safeHost}`;
}

app.get('/robots.txt', (req, res) => {
  const origin = getCanonicalOrigin(req);
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      '',
      `Sitemap: ${origin}/sitemap.xml`,
      '',
    ].join('\n'),
  );
});

app.get('/sitemap.xml', (req, res) => {
  const origin = getCanonicalOrigin(req);
  const lastmod = new Date().toISOString().slice(0, 10);
  const paths = ['/', '/?tab=games', '/?tab=daily', '/?tab=arena', '/?tab=shop', '/?tab=leaderboard', '/?tab=friends'];
  const entries = paths
    .map(
      (p, idx) =>
        `  <url>\n    <loc>${origin}${p.replace(/&/g, '&amp;')}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${idx <= 2 ? 'daily' : 'weekly'}</changefreq>\n    <priority>${idx === 0 ? '1.0' : idx <= 2 ? '0.9' : '0.8'}</priority>\n  </url>`,
    )
    .join('\n');
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`,
    );
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {
          server: httpServer,
          path: '/vite-hmr',
        },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BrightMind server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
