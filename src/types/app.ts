export type ColorMode = 'dark' | 'light';

export type SubscriptionTier = 'free' | 'plus' | 'pro' | 'ultra';

export type LanguageCode = 'en' | 'es' | 'fr' | 'de' | 'pt' | 'ar';

export type MusicTrackId =
  | 'aint-over'
  | 'stuck-in-loop';

export type BoardStyleId =
  | 'classic-wood'
  | 'marble-gold'
  | 'emerald-velvet'
  | 'frost-crystal'
  | 'neon-cyber'
  | 'obsidian-ruby';

export type PurchasableGameId = 'water-sort' | 'ludo' | 'monopoly';

export type ThemeId =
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

export type BackgroundId =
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
  | 'friends'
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
  | 'runner'
  | 'water-sort'
  | 'ludo'
  | 'chess'
  | 'scrabble'
  | 'monopoly'
  | 'memory-matrix'
  | 'word-search';

export type ArenaMode =
  | 'word-scramble'
  | 'math-sprint'
  | 'trivia-duel'
  | 'word-swipe'
  | 'chess'
  | 'ludo'
  | 'scrabble'
  | 'monopoly';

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
  weeklyXp?: number;
  lastWeeklyClaimKey?: string;
  christmasXp?: number;
  claimedChristmasMilestones?: number[];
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
  activeBoardStyle?: BoardStyleId;
  language?: LanguageCode;
  slideshowEnabled?: boolean;
  slideshowIntervalSec?: number;
  unlockedThemes: ThemeId[];
  unlockedBackgrounds: BackgroundId[];
  unlockedRunners: RunnerId[];
  unlockedGames?: PurchasableGameId[];
  unlockedBoardStyles?: BoardStyleId[];
  tier: SubscriptionTier;
  isPro?: boolean;
  proCoinsClaimed?: boolean;
  accountStopped?: boolean;
  freezeReason?: string;
  lastAdminBonusDate?: string;
  lastDailyTierDate?: string;
  lastMonthlyFrostDate?: string;
  lastChristmasGiftDate?: string;
  lastClaimedGiftId?: string;
  progressEpoch?: string;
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
  freezeReason?: string;
  updatedAt?: string;
}

export type NotificationType =
  | 'reward'
  | 'tier'
  | 'milestone'
  | 'arena_invite'
  | 'friend_request'
  | 'friend_message'
  | 'frost_gift'
  | 'system';

export interface UserNotification {
  id: string;
  uid: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  senderUid?: string;
  senderName?: string;
  roomCode?: string;
  timestamp: number;
}

export interface FriendshipRecord {
  pairId: string;
  memberUids: [string, string];
  requesterUid: string;
  recipientUid: string;
  requesterName: string;
  recipientName: string;
  requesterPicture?: string;
  recipientPicture?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
  updatedAt: number;
}

export interface FriendMessage {
  id: string;
  pairId: string;
  senderUid: string;
  senderName: string;
  senderPicture?: string;
  text: string;
  timestamp: number;
}

export interface FrostTransferRecord {
  transferId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amount: number;
  note?: string;
  status: 'pending' | 'claimed';
  createdAt: number;
  claimedAt?: number;
}

export interface OnlinePlayerPresence {
  uid: string;
  clientId: string;
  displayName: string;
  profilePicture?: string;
  theme: ThemeId;
  xp: number;
  tier?: SubscriptionTier;
  inRoom: boolean;
  roomCode: string | null;
  isOnline: boolean;
  updatedAt?: number;
}

export interface FirestoreArenaPlayer {
  uid: string;
  name: string;
  seatIdx: number;
  score: number;
  ready: boolean;
  connected: boolean;
  profilePicture?: string;
  theme?: string;
}

export interface FirestoreArenaRoom {
  roomCode: string;
  mode: ArenaMode;
  status: 'waiting' | 'playing' | 'finished';
  hostUid: string;
  maxPlayers: number;
  memberUids: string[];
  players: FirestoreArenaPlayer[];
  roundIdx: number;
  rounds?: Array<Record<string, unknown>>;
  boardState?: Record<string, unknown>;
  winnerUid?: string | null;
  winnerName?: string | null;
  updatedAt?: number;
}

export interface FirestoreArenaMessage {
  id: string;
  roomCode: string;
  senderUid: string;
  senderName: string;
  senderPicture?: string;
  text: string;
  timestamp: number;
}


