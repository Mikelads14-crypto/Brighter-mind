export type ColorMode = 'dark' | 'light';

export type SubscriptionTier = 'free' | 'plus' | 'pro' | 'ultra';

export type ThemeId =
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

export type BackgroundId =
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
  | 'clean-surface';

export type RunnerId =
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

export type NavTab =
  | 'home'
  | 'games'
  | 'daily'
  | 'arena'
  | 'shop'
  | 'profile'
  | 'login'
  | 'signup'
  | 'admin';

export type GameModeId =
  | 'puzzles'
  | 'riddles'
  | 'math'
  | 'science'
  | 'word-swipe'
  | 'vocabulary'
  | 'quizzes'
  | 'unscramble'
  | 'color-check'
  | 'runner';

export type ArenaMode = 'word-scramble' | 'math-sprint' | 'trivia-duel' | 'word-swipe';

export type AdminRole = 'super-admin' | 'executive-admin' | null;

export type GameLevels = Record<GameModeId, number>;

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  profilePicture?: string;
  coins: number;
  gems: number;
  frostCoins: number;
  xp: number;
  streakDays: number;
  lastDailyDate?: string;
  dailyCompleted: string[];
  gamesPlayed: number;
  gamesWon: number;
  gameLevels: GameLevels;
  activeTheme: ThemeId;
  colorMode: ColorMode;
  activeBackground: BackgroundId;
  activeRunner: RunnerId;
  unlockedThemes: ThemeId[];
  unlockedBackgrounds: BackgroundId[];
  unlockedRunners: RunnerId[];
  tier: SubscriptionTier;
  isPro?: boolean;
  proCoinsClaimed?: boolean;
  accountStopped?: boolean;
  lastAdminBonusDate?: string;
  lastDailyTierDate?: string;
  lastMonthlyFrostDate?: string;
  authProvider: 'google' | 'backend' | 'guest';
}

export interface DailyChallengeItem {
  id: string;
  title: string;
  gameType: GameModeId;
  rewardCoins: number;
  rewardGems: number;
  rewardXp: number;
  previewHint: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  profilePicture?: string;
  xp: number;
  coins: number;
  gems: number;
  frostCoins?: number;
  gamesWon: number;
  tier?: SubscriptionTier;
  isPro?: boolean;
}

export interface ActivityLogItem {
  id: string;
  source: 'google' | 'server' | 'arena';
  uid: string;
  actorName: string;
  actorEmail?: string;
  actionType: 'login' | 'signup' | 'game' | 'unlock' | 'daily' | 'arena' | 'admin';
  detail: string;
  coinsDelta: number;
  gemsDelta: number;
  timestamp: number;
}

export interface AdminAccountSummary {
  uid: string;
  displayName: string;
  email?: string;
  profilePicture?: string;
  provider: 'google' | 'backend';
  coins: number;
  gems: number;
  frostCoins: number;
  xp: number;
  gamesPlayed: number;
  gamesWon: number;
  streakDays: number;
  activeTheme: ThemeId;
  activeBackground: BackgroundId;
  tier: SubscriptionTier;
  isPro?: boolean;
  proCoinsClaimed?: boolean;
  accountStopped?: boolean;
  updatedAt?: string;
}
