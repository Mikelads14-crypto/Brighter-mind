import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BACKGROUND_OPTIONS,
  BOARD_STYLE_OPTIONS,
  PLUS_DEFAULT_THEMES,
  PURCHASABLE_GAMES,
  RUNNER_CHARACTERS,
  THEME_OPTIONS,
} from './data/themes';
import type {
  ActivityLogItem,
  AdminAccountSummary,
  AdminRole,
  BackgroundId,
  BoardStyleId,
  ColorMode,
  GameLevels,
  LanguageCode,
  LeaderboardEntry,
  PurchasableGameId,
  RunnerId,
  SubscriptionTier,
  ThemeId,
  UserProfile,
} from './types/app';

export const ADMIN_EMAIL = 'mikelads14@gmail.com';
export const EXECUTIVE_ADMIN_EMAILS = ['amarads13@gmail.com', 'amaraads13@gmail.com'];
export const AUTO_PLUS_EMAIL = 'kevinled243@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { getRedirectResult, signInWithRedirect };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

const VALID_THEMES: ThemeId[] = THEME_OPTIONS.map((t) => t.id);

const VALID_BACKGROUNDS: BackgroundId[] = BACKGROUND_OPTIONS.map((b) => b.id);

const VALID_RUNNERS: RunnerId[] = RUNNER_CHARACTERS.map((r) => r.id);

const VALID_BOARD_STYLES: BoardStyleId[] = BOARD_STYLE_OPTIONS.map((s) => s.id);

const VALID_PURCHASABLE_GAMES: PurchasableGameId[] = PURCHASABLE_GAMES.map((g) => g.id);

const VALID_LANGUAGES: LanguageCode[] = ['en', 'es', 'fr', 'de', 'pt', 'ar'];

export const ALL_THEME_IDS: ThemeId[] = [...VALID_THEMES];
export const ALL_BACKGROUND_IDS: BackgroundId[] = [...VALID_BACKGROUNDS];
export const ALL_RUNNER_IDS: RunnerId[] = [...VALID_RUNNERS];
export const ALL_BOARD_STYLE_IDS: BoardStyleId[] = [...VALID_BOARD_STYLES];

export const EXEC_DEFAULT_THEMES: ThemeId[] = [
  'purple-gold',
  'frost',
  'christmas',
  'ocean-blue',
  'sunset-amber',
  'emerald-aurora',
  'cyber-cherry',
  'sahara-dusk',
  'lavender-cloud',
  ...VALID_THEMES.slice(11, 35),
];

export const EXEC_DEFAULT_BACKGROUNDS: BackgroundId[] = [
  'purple-gold-geo',
  'frost-glacier',
  'christmas-wonderland',
  'ocean-reef',
  'aurora-night',
  'paris-eiffel',
  'santorini-greece',
  'machu-picchu',
  'kyoto-sakura',
  'colosseum-rome',
  'taj-mahal',
  'sahara-dunes',
  'clean-surface',
];

export function getVerifiedAdminRole(email?: string | null, emailVerified?: boolean): AdminRole {
  if (!emailVerified || !email) return null;
  const clean = email.trim().toLowerCase();
  if (clean === ADMIN_EMAIL) return 'super-admin';
  if (EXECUTIVE_ADMIN_EMAILS.includes(clean)) return 'executive-admin';
  return null;
}

export function isVerifiedAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  return getVerifiedAdminRole(email, emailVerified) !== null;
}

export function isVerifiedAutoPlusEmail(email?: string | null, emailVerified?: boolean): boolean {
  if (!emailVerified || !email) return false;
  return email.trim().toLowerCase() === AUTO_PLUS_EMAIL;
}

export function sanitizeProfilePicture(pic?: string | null): string | undefined {
  if (!pic || typeof pic !== 'string') return undefined;
  const trimmed = pic.trim();
  if (!trimmed || trimmed.length > 600 || /[\r\n]/.test(trimmed)) return undefined;
  if (
    /^avatar:[a-z0-9-]+$/.test(trimmed) ||
    /^\/api\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(trimmed) ||
    /^https:\/\/.+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.min(max, Math.max(min, n));
}

function normalizeTier(rawTier: unknown, isPro?: unknown): SubscriptionTier {
  if (rawTier === 'ultra' || rawTier === 'pro' || rawTier === 'plus' || rawTier === 'free') {
    return rawTier;
  }
  return isPro === true ? 'pro' : 'free';
}

function normalizeGameLevels(raw: unknown): GameLevels {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    puzzles: clampInt(src.puzzles ?? 1, 1, 1000) || 1,
    riddles: clampInt(src.riddles ?? 1, 1, 1000) || 1,
    math: clampInt(src.math ?? 1, 1, 1000) || 1,
    science: clampInt(src.science ?? 1, 1, 1000) || 1,
    'word-swipe': clampInt(src['word-swipe'] ?? 1, 1, 1000) || 1,
    vocabulary: clampInt(src.vocabulary ?? 1, 1, 1000) || 1,
    quizzes: clampInt(src.quizzes ?? 1, 1, 1000) || 1,
    unscramble: clampInt(src.unscramble ?? 1, 1, 1000) || 1,
    'color-check': clampInt(src['color-check'] ?? 1, 1, 1000) || 1,
    runner: clampInt(src.runner ?? 1, 1, 1000) || 1,
    'water-sort': clampInt(src['water-sort'] ?? 1, 1, 1000) || 1,
    ludo: clampInt(src.ludo ?? 1, 1, 1000) || 1,
    chess: clampInt(src.chess ?? 1, 1, 1000) || 1,
    scrabble: clampInt(src.scrabble ?? 1, 1, 1000) || 1,
    monopoly: clampInt(src.monopoly ?? 1, 1, 1000) || 1,
  };
}

const ALLOWED_USER_DOC_KEYS = new Set([
  'uid',
  'displayName',
  'email',
  'profilePicture',
  'lastDailyDate',
  'coins',
  'gems',
  'frostCoins',
  'xp',
  'weeklyXp',
  'lastWeeklyClaimKey',
  'christmasXp',
  'claimedChristmasMilestones',
  'streakDays',
  'dailyCompleted',
  'gamesPlayed',
  'gamesWon',
  'gameLevels',
  'activeTheme',
  'colorMode',
  'activeBackground',
  'activeRunner',
  'activeBoardStyle',
  'language',
  'slideshowEnabled',
  'slideshowIntervalSec',
  'unlockedThemes',
  'unlockedBackgrounds',
  'unlockedRunners',
  'unlockedGames',
  'unlockedBoardStyles',
  'tier',
  'isPro',
  'proCoinsClaimed',
  'accountStopped',
  'freezeReason',
  'lastAdminBonusDate',
  'lastDailyTierDate',
  'lastMonthlyFrostDate',
  'createdAt',
  'updatedAt',
]);

const pendingSignupDisplayNames = new Map<string, string>();

export async function firebaseSignUpWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<UserProfile> {
  const cleanName = displayName.trim().slice(0, 40) || 'Player';
  const cleanEmail = email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  pendingSignupDisplayNames.set(cred.user.uid, cleanName);
  try {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    await cred.user.getIdToken(true).catch(() => {});
    return await loadOrCreateGoogleProfile(
      cred.user.uid,
      cleanName,
      cred.user.email || cleanEmail,
      null,
      cred.user.photoURL,
      'backend',
    );
  } finally {
    pendingSignupDisplayNames.delete(cred.user.uid);
  }
}

export async function firebaseLogInWithEmail(
  email: string,
  password: string,
): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  await cred.user.getIdToken().catch(() => {});
  return await loadOrCreateGoogleProfile(
    cred.user.uid,
    cred.user.displayName || cleanEmail.split('@')[0] || 'Player',
    cred.user.email || cleanEmail,
    null,
    cred.user.photoURL,
    'backend',
  );
}

const REQUIRED_LEVEL_KEYS: Array<keyof GameLevels> = [
  'puzzles',
  'riddles',
  'math',
  'science',
  'word-swipe',
  'vocabulary',
  'quizzes',
  'unscramble',
];

const ALL_LEVEL_KEYS = new Set<string>([
  ...REQUIRED_LEVEL_KEYS,
  'color-check',
  'runner',
  'water-sort',
  'ludo',
  'chess',
  'scrabble',
  'monopoly',
]);

function isGameLevelsValidForRules(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj);
  for (const req of REQUIRED_LEVEL_KEYS) {
    if (!(req in obj)) return false;
  }
  for (const k of keys) {
    if (!ALL_LEVEL_KEYS.has(k)) return false;
    const v = obj[k];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 1000) return false;
  }
  return true;
}

const REQUIRED_USER_DOC_KEYS = [
  'uid',
  'displayName',
  'coins',
  'gems',
  'frostCoins',
  'xp',
  'streakDays',
  'dailyCompleted',
  'gamesPlayed',
  'gamesWon',
  'activeTheme',
  'activeBackground',
  'unlockedThemes',
  'unlockedBackgrounds',
  'tier',
  'createdAt',
  'updatedAt',
];

function isFirestoreTimestamp(val: unknown): boolean {
  return Boolean(val) && typeof (val as { toMillis?: unknown }).toMillis === 'function';
}

function isValidIntRange(val: unknown, min: number, max: number): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

function isExistingDocValidForRules(
  data: Record<string, unknown>,
  uid: string,
  authEmail: string,
  adminRole: AdminRole,
  isAutoPlus: boolean,
  resolvedTier: SubscriptionTier,
  expectedIsPro: boolean,
  resolvedThemes: ThemeId[],
  resolvedBgs: BackgroundId[],
  resolvedRunners: RunnerId[],
): boolean {
  for (const reqKey of REQUIRED_USER_DOC_KEYS) {
    if (!(reqKey in data)) return false;
  }
  if (Object.keys(data).some((k) => !ALLOWED_USER_DOC_KEYS.has(k))) return false;
  if (data.uid !== uid) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 40) {
    return false;
  }
  if ('email' in data && (typeof data.email !== 'string' || data.email.length > 120)) return false;
  if (authEmail && (typeof data.email !== 'string' || data.email.toLowerCase() !== authEmail.toLowerCase())) {
    return false;
  }
  if (
    'profilePicture' in data &&
    (typeof data.profilePicture !== 'string' || sanitizeProfilePicture(data.profilePicture) !== data.profilePicture)
  ) {
    return false;
  }
  if ('lastDailyDate' in data && (typeof data.lastDailyDate !== 'string' || data.lastDailyDate.length > 20)) {
    return false;
  }
  if ('lastWeeklyClaimKey' in data && (typeof data.lastWeeklyClaimKey !== 'string' || data.lastWeeklyClaimKey.length > 24)) {
    return false;
  }
  if ('lastAdminBonusDate' in data && (typeof data.lastAdminBonusDate !== 'string' || data.lastAdminBonusDate.length > 20)) {
    return false;
  }
  if ('lastDailyTierDate' in data && (typeof data.lastDailyTierDate !== 'string' || data.lastDailyTierDate.length > 20)) {
    return false;
  }
  if ('lastMonthlyFrostDate' in data && (typeof data.lastMonthlyFrostDate !== 'string' || data.lastMonthlyFrostDate.length > 20)) {
    return false;
  }
  if ('freezeReason' in data && (typeof data.freezeReason !== 'string' || data.freezeReason.length > 200)) {
    return false;
  }
  if (!isGameLevelsValidForRules(data.gameLevels)) return false;
  if ('colorMode' in data && data.colorMode !== 'dark' && data.colorMode !== 'light') return false;
  if (typeof data.language !== 'string' || !VALID_LANGUAGES.includes(data.language as LanguageCode)) {
    return false;
  }
  if ('slideshowEnabled' in data && typeof data.slideshowEnabled !== 'boolean') return false;
  if ('slideshowIntervalSec' in data && !isValidIntRange(data.slideshowIntervalSec, 5, 300)) return false;
  if ('activeRunner' in data && !VALID_RUNNERS.includes(data.activeRunner as RunnerId)) return false;
  if (
    typeof data.activeBoardStyle !== 'string' ||
    !VALID_BOARD_STYLES.includes(data.activeBoardStyle as BoardStyleId)
  ) {
    return false;
  }
  if (data.tier !== 'free' && data.tier !== 'plus' && data.tier !== 'pro' && data.tier !== 'ultra') {
    return false;
  }
  if ('isPro' in data && typeof data.isPro !== 'boolean') return false;
  if ('proCoinsClaimed' in data && typeof data.proCoinsClaimed !== 'boolean') return false;
  if ('accountStopped' in data && typeof data.accountStopped !== 'boolean') return false;
  if (!isValidIntRange(data.coins, 0, 10000000)) return false;
  if (!isValidIntRange(data.gems, 0, 1000000)) return false;
  if (!isValidIntRange(data.frostCoins, 0, 1000000)) return false;
  if (!isValidIntRange(data.xp, 0, 10000000)) return false;
  if (!isValidIntRange(data.weeklyXp, 0, 10000000)) return false;
  if (!isValidIntRange(data.christmasXp, 0, 10000000)) return false;
  if (
    'claimedChristmasMilestones' in data &&
    (!Array.isArray(data.claimedChristmasMilestones) ||
      data.claimedChristmasMilestones.length > 10 ||
      !data.claimedChristmasMilestones.every((m) => typeof m === 'number' && Number.isInteger(m)))
  ) {
    return false;
  }
  if (!isValidIntRange(data.streakDays, 0, 36500)) return false;
  if (!isValidIntRange(data.gamesPlayed, 0, 1000000)) return false;
  if (!isValidIntRange(data.gamesWon, 0, 1000000)) return false;
  if (!VALID_THEMES.includes(data.activeTheme as ThemeId)) return false;
  if (!VALID_BACKGROUNDS.includes(data.activeBackground as BackgroundId)) return false;
  if (
    !Array.isArray(data.unlockedThemes) ||
    data.unlockedThemes.length < 1 ||
    data.unlockedThemes.length > 50 ||
    !data.unlockedThemes.every((t) => VALID_THEMES.includes(t as ThemeId))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.unlockedBackgrounds) ||
    data.unlockedBackgrounds.length < 1 ||
    data.unlockedBackgrounds.length > 45 ||
    !data.unlockedBackgrounds.every((b) => VALID_BACKGROUNDS.includes(b as BackgroundId))
  ) {
    return false;
  }
  if (
    'unlockedRunners' in data &&
    (!Array.isArray(data.unlockedRunners) ||
      data.unlockedRunners.length < 1 ||
      data.unlockedRunners.length > 15 ||
      !data.unlockedRunners.every((r) => VALID_RUNNERS.includes(r as RunnerId)))
  ) {
    return false;
  }
  if (
    'unlockedGames' in data &&
    (!Array.isArray(data.unlockedGames) ||
      data.unlockedGames.length > 5 ||
      !data.unlockedGames.every((g) => VALID_PURCHASABLE_GAMES.includes(g as PurchasableGameId)))
  ) {
    return false;
  }
  if (
    'unlockedBoardStyles' in data &&
    (!Array.isArray(data.unlockedBoardStyles) ||
      data.unlockedBoardStyles.length > 10 ||
      !data.unlockedBoardStyles.every((s) => VALID_BOARD_STYLES.includes(s as BoardStyleId)))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.dailyCompleted) ||
    data.dailyCompleted.length > 10 ||
    !data.dailyCompleted.every((item) => typeof item === 'string')
  ) {
    return false;
  }
  if (!isFirestoreTimestamp(data.createdAt) || !isFirestoreTimestamp(data.updatedAt)) return false;

  if (adminRole !== null) {
    if (
      data.tier !== resolvedTier ||
      data.isPro !== expectedIsPro ||
      data.accountStopped === true ||
      data.unlockedThemes.length < resolvedThemes.length ||
      data.unlockedBackgrounds.length < resolvedBgs.length ||
      !Array.isArray(data.unlockedRunners) ||
      data.unlockedRunners.length < resolvedRunners.length
    ) {
      return false;
    }
  }
  if (isAutoPlus) {
    if (data.tier === 'free' || data.unlockedThemes.length < 4) return false;
  }

  return true;
}

const inFlightProfileLoads = new Map<string, Promise<UserProfile>>();

export function loadOrCreateGoogleProfile(
  uid: string,
  fallbackDisplayName: string,
  email: string | null,
  seedFromLocal?: UserProfile | null,
  photoURL?: string | null,
  providerLabel: 'google' | 'backend' = 'google',
): Promise<UserProfile> {
  const existingPromise = inFlightProfileLoads.get(uid);
  if (existingPromise) return existingPromise;

  const task = loadOrCreateGoogleProfileInternal(
    uid,
    fallbackDisplayName,
    email,
    seedFromLocal,
    photoURL,
    providerLabel,
  ).finally(() => {
    if (inFlightProfileLoads.get(uid) === task) {
      inFlightProfileLoads.delete(uid);
    }
  });
  inFlightProfileLoads.set(uid, task);
  return task;
}

async function loadOrCreateGoogleProfileInternal(
  uid: string,
  fallbackDisplayName: string,
  email: string | null,
  seedFromLocal?: UserProfile | null,
  photoURL?: string | null,
  providerLabel: 'google' | 'backend' = 'google',
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const currentAuthUser = auth.currentUser?.uid === uid ? auth.currentUser : null;
  const tokenEmail = currentAuthUser?.email || '';
  const authEmail = tokenEmail || email || '';
  const cleanEmailForDoc = tokenEmail ? tokenEmail.slice(0, 120) : undefined;
  const emailVerified = Boolean(currentAuthUser?.emailVerified);
  const adminRole = getVerifiedAdminRole(tokenEmail, emailVerified);
  const isAutoPlus = isVerifiedAutoPlusEmail(tokenEmail, emailVerified);
  const safeGooglePhoto = sanitizeProfilePicture(photoURL || currentAuthUser?.photoURL);
  const preferredDisplayName = pendingSignupDisplayNames.get(uid) || fallbackDisplayName;

  try {
    const snap = await getDoc(userRef);
    const today = new Date().toISOString().slice(0, 10);

    if (snap.exists()) {
      const data = snap.data();
      const lastDate = typeof data.lastDailyDate === 'string' ? data.lastDailyDate : '';
      const dailyCompleted =
        lastDate && lastDate !== today
          ? []
          : Array.isArray(data.dailyCompleted)
            ? data.dailyCompleted.filter((item): item is string => typeof item === 'string').slice(0, 10)
            : [];

      const existingThemesRaw = Array.isArray(data.unlockedThemes)
        ? (Array.from(new Set(data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)))) as ThemeId[])
        : (['purple-gold'] as ThemeId[]);
      const existingBgsRaw = Array.isArray(data.unlockedBackgrounds)
        ? (Array.from(new Set(data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)))) as BackgroundId[])
        : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
      const existingRunnersRaw = Array.isArray(data.unlockedRunners)
        ? (Array.from(new Set(data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)))) as RunnerId[])
        : (['volt-sprinter'] as RunnerId[]);
      const existingGamesRaw = Array.isArray(data.unlockedGames)
        ? (Array.from(new Set(data.unlockedGames.filter((g) => VALID_PURCHASABLE_GAMES.includes(g)))) as PurchasableGameId[])
        : ([] as PurchasableGameId[]);
      const existingBoardStylesRaw = Array.isArray(data.unlockedBoardStyles)
        ? (Array.from(new Set(data.unlockedBoardStyles.filter((s) => VALID_BOARD_STYLES.includes(s)))) as BoardStyleId[])
        : (['classic-wood'] as BoardStyleId[]);

      const baseTier = normalizeTier(data.tier, data.isPro);
      const resolvedTier: SubscriptionTier =
        adminRole === 'super-admin'
          ? 'ultra'
          : adminRole === 'executive-admin'
            ? 'pro'
            : isAutoPlus && baseTier === 'free'
              ? 'plus'
              : baseTier;
      const expectedIsPro = resolvedTier === 'pro' || resolvedTier === 'ultra' || adminRole !== null;

      const resolvedThemes =
        adminRole === 'super-admin'
          ? [...VALID_THEMES]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<ThemeId>([...EXEC_DEFAULT_THEMES, ...existingThemesRaw]))
            : resolvedTier === 'plus'
              ? Array.from(new Set<ThemeId>([...PLUS_DEFAULT_THEMES, ...existingThemesRaw]))
              : existingThemesRaw.length > 0
                ? existingThemesRaw
                : (['purple-gold'] as ThemeId[]);

      const resolvedBgs =
        adminRole === 'super-admin'
          ? [...VALID_BACKGROUNDS]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<BackgroundId>([...EXEC_DEFAULT_BACKGROUNDS, ...existingBgsRaw]))
            : existingBgsRaw.length > 0
              ? existingBgsRaw
              : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);

      const resolvedRunners =
        adminRole === 'super-admin'
          ? [...VALID_RUNNERS]
          : existingRunnersRaw.length > 0
            ? existingRunnersRaw
            : (['volt-sprinter'] as RunnerId[]);

      const resolvedBoardStyles =
        existingBoardStylesRaw.length > 0 ? existingBoardStylesRaw : (['classic-wood'] as BoardStyleId[]);

      const hasValidCreatedAt = isFirestoreTimestamp(data.createdAt);
      const needsRepair = !isExistingDocValidForRules(
        data,
        uid,
        cleanEmailForDoc || '',
        adminRole,
        isAutoPlus,
        resolvedTier,
        expectedIsPro,
        resolvedThemes,
        resolvedBgs,
        resolvedRunners,
      );

      const storedPic = sanitizeProfilePicture(
        typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
      );

      const safeLang: LanguageCode =
        typeof data.language === 'string' && VALID_LANGUAGES.includes(data.language as LanguageCode)
          ? (data.language as LanguageCode)
          : 'en';
      const safeBoardStyle: BoardStyleId =
        typeof data.activeBoardStyle === 'string' && VALID_BOARD_STYLES.includes(data.activeBoardStyle as BoardStyleId)
          ? (data.activeBoardStyle as BoardStyleId)
          : 'classic-wood';
      const safeSlideshowEnabled = Boolean(data.slideshowEnabled);
      const safeSlideshowInterval = clampInt(data.slideshowIntervalSec ?? 20, 5, 300);
      const safeWeeklyXp = clampInt(data.weeklyXp ?? 0, 0, 10000000);
      const safeChristmasXp = clampInt(data.christmasXp ?? 0, 0, 10000000);
      const safeClaimedChristmas = Array.isArray(data.claimedChristmasMilestones)
        ? data.claimedChristmasMilestones.filter((m): m is number => typeof m === 'number' && Number.isInteger(m)).slice(0, 10)
        : [];
      const safeLastWeeklyClaim = typeof data.lastWeeklyClaimKey === 'string' ? data.lastWeeklyClaimKey.slice(0, 24) : '';
      const safeFreezeReason = typeof data.freezeReason === 'string' ? data.freezeReason.slice(0, 200) : '';
      const numericCoins = typeof data.coins === 'number' && Number.isFinite(data.coins) ? data.coins : 200;
      const numericGems = typeof data.gems === 'number' && Number.isFinite(data.gems) ? data.gems : 20;
      const numericFrost = typeof data.frostCoins === 'number' && Number.isFinite(data.frostCoins) ? data.frostCoins : 0;

      if (needsRepair && currentAuthUser) {
        const cleanDoc: Record<string, unknown> = {
          uid,
          displayName: String(data.displayName || preferredDisplayName || 'Player').trim().slice(0, 40) || 'Player',
          coins: clampInt(numericCoins, 0, 10000000),
          gems: clampInt(numericGems, 0, 1000000),
          frostCoins: clampInt(numericFrost, 0, 1000000),
          xp: clampInt(data.xp ?? 0, 0, 10000000),
          weeklyXp: safeWeeklyXp,
          lastWeeklyClaimKey: safeLastWeeklyClaim,
          christmasXp: safeChristmasXp,
          claimedChristmasMilestones: safeClaimedChristmas,
          streakDays: clampInt(data.streakDays ?? 1, 0, 36500),
          lastDailyDate: typeof data.lastDailyDate === 'string' ? data.lastDailyDate.slice(0, 20) : '',
          dailyCompleted,
          gamesPlayed: clampInt(data.gamesPlayed ?? 0, 0, 1000000),
          gamesWon: clampInt(data.gamesWon ?? 0, 0, 1000000),
          gameLevels: normalizeGameLevels(data.gameLevels),
          activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
          colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
          activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
            ? data.activeBackground
            : 'purple-gold-geo',
          activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
          activeBoardStyle: safeBoardStyle,
          language: safeLang,
          slideshowEnabled: safeSlideshowEnabled,
          slideshowIntervalSec: safeSlideshowInterval,
          unlockedThemes: resolvedThemes.slice(0, 50),
          unlockedBackgrounds: resolvedBgs.slice(0, 45),
          unlockedRunners: resolvedRunners.slice(0, 15),
          unlockedGames: existingGamesRaw.slice(0, 5),
          unlockedBoardStyles: resolvedBoardStyles.slice(0, 10),
          tier: resolvedTier,
          isPro: expectedIsPro,
          proCoinsClaimed: Boolean(data.proCoinsClaimed),
          accountStopped: Boolean(data.accountStopped) && adminRole === null,
          createdAt: hasValidCreatedAt ? data.createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeFreezeReason && cleanDoc.accountStopped) cleanDoc.freezeReason = safeFreezeReason;
        if (cleanEmailForDoc) cleanDoc.email = cleanEmailForDoc;
        if (storedPic || safeGooglePhoto) cleanDoc.profilePicture = storedPic || safeGooglePhoto;
        if (typeof data.lastAdminBonusDate === 'string' && data.lastAdminBonusDate) {
          cleanDoc.lastAdminBonusDate = data.lastAdminBonusDate.slice(0, 20);
        }
        if (
          typeof data.lastDailyTierDate === 'string' &&
          data.lastDailyTierDate.length >= 8 &&
          data.lastDailyTierDate.length <= 20
        ) {
          cleanDoc.lastDailyTierDate = data.lastDailyTierDate;
        }
        if (typeof data.lastMonthlyFrostDate === 'string' && data.lastMonthlyFrostDate) {
          cleanDoc.lastMonthlyFrostDate = data.lastMonthlyFrostDate.slice(0, 20);
        }
        if (adminRole !== null || !cleanDoc.accountStopped) {
          await setDoc(userRef, cleanDoc).catch((repairErr) => {
            console.warn('Profile repair skipped or denied:', repairErr);
          });
        }
      } else if (
        cleanEmailForDoc &&
        data.email !== cleanEmailForDoc &&
        currentAuthUser &&
        (adminRole !== null || !data.accountStopped)
      ) {
        await updateDoc(userRef, { email: cleanEmailForDoc, updatedAt: serverTimestamp() }).catch(() => {});
      }

      return {
        uid,
        displayName: String(data.displayName || preferredDisplayName || 'Player').trim().slice(0, 40) || 'Player',
        email: cleanEmailForDoc || (authEmail ? authEmail.slice(0, 120) : undefined),
        profilePicture: storedPic || safeGooglePhoto,
        coins: clampInt(numericCoins, 0, 10000000),
        gems: clampInt(numericGems, 0, 1000000),
        frostCoins: clampInt(numericFrost, 0, 1000000),
        xp: clampInt(data.xp, 0, 10000000),
        weeklyXp: safeWeeklyXp,
        lastWeeklyClaimKey: safeLastWeeklyClaim,
        christmasXp: safeChristmasXp,
        claimedChristmasMilestones: safeClaimedChristmas,
        streakDays: clampInt(data.streakDays, 0, 36500),
        lastDailyDate: lastDate,
        dailyCompleted,
        gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000),
        gamesWon: clampInt(data.gamesWon, 0, 1000000),
        gameLevels: normalizeGameLevels(data.gameLevels),
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
        colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
          ? data.activeBackground
          : 'purple-gold-geo',
        activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
        activeBoardStyle: safeBoardStyle,
        language: safeLang,
        slideshowEnabled: safeSlideshowEnabled,
        slideshowIntervalSec: safeSlideshowInterval,
        unlockedThemes: resolvedThemes,
        unlockedBackgrounds: resolvedBgs,
        unlockedRunners: resolvedRunners,
        unlockedGames: existingGamesRaw,
        unlockedBoardStyles: resolvedBoardStyles,
        tier: resolvedTier,
        isPro: resolvedTier === 'pro' || resolvedTier === 'ultra' || adminRole !== null,
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped) && adminRole === null,
        freezeReason: safeFreezeReason,
        lastAdminBonusDate:
          typeof data.lastAdminBonusDate === 'string' ? data.lastAdminBonusDate : '',
        lastDailyTierDate:
          typeof data.lastDailyTierDate === 'string' ? data.lastDailyTierDate : '',
        lastMonthlyFrostDate:
          typeof data.lastMonthlyFrostDate === 'string' ? data.lastMonthlyFrostDate : '',
        authProvider: providerLabel,
      };
    }

    const cleanName = (preferredDisplayName || seedFromLocal?.displayName || 'Player')
      .trim()
      .slice(0, 40) || 'Player';

    const initialTier: SubscriptionTier =
      adminRole === 'super-admin'
        ? 'ultra'
        : adminRole === 'executive-admin'
          ? 'pro'
          : isAutoPlus
            ? 'plus'
            : 'free';

    const seededThemes = Array.isArray(seedFromLocal?.unlockedThemes)
      ? (Array.from(new Set(seedFromLocal.unlockedThemes.filter((t) => VALID_THEMES.includes(t)))) as ThemeId[])
      : [];
    const seededBgs = Array.isArray(seedFromLocal?.unlockedBackgrounds)
      ? (Array.from(new Set(seedFromLocal.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)))) as BackgroundId[])
      : [];
    const seededRunners = Array.isArray(seedFromLocal?.unlockedRunners)
      ? (Array.from(new Set(seedFromLocal.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)))) as RunnerId[])
      : [];

    const unlockedThemes =
      adminRole === 'super-admin'
        ? [...VALID_THEMES]
        : adminRole === 'executive-admin'
          ? [...EXEC_DEFAULT_THEMES]
          : initialTier === 'plus'
            ? [...PLUS_DEFAULT_THEMES]
            : seededThemes.length > 0
              ? seededThemes.slice(0, 45)
              : (['purple-gold'] as ThemeId[]);
    const unlockedBackgrounds =
      adminRole === 'super-admin'
        ? [...VALID_BACKGROUNDS]
        : adminRole === 'executive-admin'
          ? [...EXEC_DEFAULT_BACKGROUNDS]
          : seededBgs.length > 0
            ? seededBgs.slice(0, 45)
            : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
    const unlockedRunners =
      adminRole === 'super-admin'
        ? [...VALID_RUNNERS]
        : seededRunners.length > 0
          ? seededRunners.slice(0, 15)
          : (['volt-sprinter'] as RunnerId[]);

    const safeSeedTheme: ThemeId =
      seedFromLocal?.activeTheme && VALID_THEMES.includes(seedFromLocal.activeTheme)
        ? seedFromLocal.activeTheme
        : 'purple-gold';
    const safeSeedBg: BackgroundId =
      seedFromLocal?.activeBackground && VALID_BACKGROUNDS.includes(seedFromLocal.activeBackground)
        ? seedFromLocal.activeBackground
        : 'purple-gold-geo';
    const safeSeedRunner: RunnerId =
      seedFromLocal?.activeRunner && VALID_RUNNERS.includes(seedFromLocal.activeRunner)
        ? seedFromLocal.activeRunner
        : 'volt-sprinter';
    const safeSeedColorMode: ColorMode =
      seedFromLocal?.colorMode === 'light' || seedFromLocal?.colorMode === 'dark'
        ? seedFromLocal.colorMode
        : 'dark';
    const safeSeedDaily = Array.isArray(seedFromLocal?.dailyCompleted)
      ? seedFromLocal.dailyCompleted.filter((item): item is string => typeof item === 'string').slice(0, 10)
      : [];

    const initialPic =
      sanitizeProfilePicture(seedFromLocal?.profilePicture) || safeGooglePhoto;

    const newProfile: Record<string, unknown> = {
      uid,
      displayName: cleanName,
      coins: seedFromLocal ? clampInt(seedFromLocal.coins, 0, 200) : 200,
      gems: seedFromLocal ? clampInt(seedFromLocal.gems, 0, 20) : 20,
      frostCoins: 0,
      xp: seedFromLocal ? clampInt(seedFromLocal.xp, 0, 10000000) : 0,
      weeklyXp: 0,
      lastWeeklyClaimKey: '',
      christmasXp: 0,
      claimedChristmasMilestones: [],
      streakDays: seedFromLocal ? clampInt(seedFromLocal.streakDays, 1, 36500) : 1,
      lastDailyDate: typeof seedFromLocal?.lastDailyDate === 'string' ? seedFromLocal.lastDailyDate.slice(0, 20) : '',
      dailyCompleted: safeSeedDaily,
      gamesPlayed: seedFromLocal ? clampInt(seedFromLocal.gamesPlayed, 0, 1000000) : 0,
      gamesWon: seedFromLocal ? clampInt(seedFromLocal.gamesWon, 0, 1000000) : 0,
      gameLevels: normalizeGameLevels(seedFromLocal?.gameLevels),
      activeTheme: safeSeedTheme,
      colorMode: safeSeedColorMode,
      activeBackground: safeSeedBg,
      activeRunner: safeSeedRunner,
      activeBoardStyle: 'classic-wood' as BoardStyleId,
      language: seedFromLocal?.language && VALID_LANGUAGES.includes(seedFromLocal.language) ? seedFromLocal.language : 'en',
      slideshowEnabled: Boolean(seedFromLocal?.slideshowEnabled),
      slideshowIntervalSec: clampInt(seedFromLocal?.slideshowIntervalSec ?? 20, 5, 300),
      unlockedThemes,
      unlockedBackgrounds,
      unlockedRunners,
      unlockedGames: [],
      unlockedBoardStyles: ['classic-wood'],
      tier: initialTier,
      isPro: initialTier === 'pro' || initialTier === 'ultra',
      proCoinsClaimed: false,
      accountStopped: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanEmailForDoc) {
      newProfile.email = cleanEmailForDoc;
    }
    if (initialPic) {
      newProfile.profilePicture = initialPic;
    }

    if (currentAuthUser) {
      await currentAuthUser.getIdToken().catch(() => {});
    }

    let finalDoc: Record<string, unknown> = newProfile;
    try {
      await setDoc(userRef, newProfile);
    } catch (createErr) {
      // If a concurrent tab created the doc or a guest seed hit a rule cap, recover cleanly
      const retryExisting = await getDoc(userRef).catch(() => null);
      if (retryExisting && retryExisting.exists()) {
        return await loadOrCreateGoogleProfileInternal(
          uid,
          fallbackDisplayName,
          email,
          null,
          photoURL,
          providerLabel,
        );
      }
      if (seedFromLocal) {
        const cleanMinimal: Record<string, unknown> = {
          ...newProfile,
          coins: 200,
          gems: 20,
          frostCoins: 0,
          xp: 0,
          streakDays: 1,
          lastDailyDate: '',
          dailyCompleted: [],
          gamesPlayed: 0,
          gamesWon: 0,
          gameLevels: normalizeGameLevels(null),
          unlockedThemes:
            adminRole === 'super-admin'
              ? [...VALID_THEMES]
              : adminRole === 'executive-admin'
                ? [...EXEC_DEFAULT_THEMES]
                : initialTier === 'plus'
                  ? [...PLUS_DEFAULT_THEMES]
                  : ['purple-gold'],
          unlockedBackgrounds:
            adminRole === 'super-admin'
              ? [...VALID_BACKGROUNDS]
              : adminRole === 'executive-admin'
                ? [...EXEC_DEFAULT_BACKGROUNDS]
                : ['purple-gold-geo', 'clean-surface'],
          unlockedRunners:
            adminRole === 'super-admin' ? [...VALID_RUNNERS] : ['volt-sprinter'],
        };
        await setDoc(userRef, cleanMinimal);
        finalDoc = cleanMinimal;
      } else {
        throw createErr;
      }
    }
    const builtProfile: UserProfile = {
      uid,
      displayName: cleanName,
      email: cleanEmailForDoc || (authEmail ? authEmail.slice(0, 120) : undefined),
      profilePicture: initialPic,
      coins: finalDoc.coins as number,
      gems: finalDoc.gems as number,
      frostCoins: 0,
      xp: finalDoc.xp as number,
      weeklyXp: 0,
      lastWeeklyClaimKey: '',
      christmasXp: 0,
      claimedChristmasMilestones: [],
      streakDays: finalDoc.streakDays as number,
      lastDailyDate: finalDoc.lastDailyDate as string,
      dailyCompleted: finalDoc.dailyCompleted as string[],
      gamesPlayed: finalDoc.gamesPlayed as number,
      gamesWon: finalDoc.gamesWon as number,
      gameLevels: finalDoc.gameLevels as GameLevels,
      activeTheme: safeSeedTheme,
      colorMode: safeSeedColorMode,
      activeBackground: safeSeedBg,
      activeRunner: safeSeedRunner,
      activeBoardStyle: 'classic-wood',
      language: finalDoc.language as LanguageCode,
      slideshowEnabled: finalDoc.slideshowEnabled as boolean,
      slideshowIntervalSec: finalDoc.slideshowIntervalSec as number,
      unlockedThemes: finalDoc.unlockedThemes as ThemeId[],
      unlockedBackgrounds: finalDoc.unlockedBackgrounds as BackgroundId[],
      unlockedRunners: finalDoc.unlockedRunners as RunnerId[],
      unlockedGames: [],
      unlockedBoardStyles: ['classic-wood'],
      tier: initialTier,
      isPro: initialTier === 'pro' || initialTier === 'ultra',
      proCoinsClaimed: false,
      accountStopped: false,
      lastAdminBonusDate: '',
      lastDailyTierDate: '',
      lastMonthlyFrostDate: '',
      authProvider: providerLabel,
    };

    await syncPublicLeaderboard(builtProfile).catch(() => {});
    return builtProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function claimTierAndAdminRewardsFirestore(
  uid: string,
  todayKey: string,
  profile: UserProfile,
): Promise<{
  coins: number;
  gems: number;
  frostCoins: number;
  tier: SubscriptionTier;
  isPro: boolean;
  unlockedThemes: ThemeId[];
  unlockedBackgrounds: BackgroundId[];
  unlockedRunners: RunnerId[];
  lastDailyTierDate: string;
  lastMonthlyFrostDate: string;
  coinsAdded: number;
  gemsAdded: number;
  frostAdded: number;
  notice: string | null;
}> {
  const path = `users/${uid}`;
  const cleanDay = todayKey.slice(0, 10);
  const cleanMonth = todayKey.slice(0, 7);

  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return {
      coins: profile.coins,
      gems: profile.gems,
      frostCoins: profile.frostCoins,
      tier: profile.tier,
      isPro: Boolean(profile.isPro),
      unlockedThemes: profile.unlockedThemes,
      unlockedBackgrounds: profile.unlockedBackgrounds,
      unlockedRunners: profile.unlockedRunners,
      lastDailyTierDate: profile.lastDailyTierDate || '',
      lastMonthlyFrostDate: profile.lastMonthlyFrostDate || '',
      coinsAdded: 0,
      gemsAdded: 0,
      frostAdded: 0,
      notice: null,
    };
  }

  const email = auth.currentUser.email;
  const emailVerified = auth.currentUser.emailVerified;
  const adminRole = getVerifiedAdminRole(email, emailVerified);
  const isAutoPlus = isVerifiedAutoPlusEmail(email, emailVerified);

  try {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        return {
          coins: profile.coins,
          gems: profile.gems,
          frostCoins: profile.frostCoins,
          tier: profile.tier,
          isPro: Boolean(profile.isPro),
          unlockedThemes: profile.unlockedThemes,
          unlockedBackgrounds: profile.unlockedBackgrounds,
          unlockedRunners: profile.unlockedRunners,
          lastDailyTierDate: profile.lastDailyTierDate || '',
          lastMonthlyFrostDate: profile.lastMonthlyFrostDate || '',
          coinsAdded: 0,
          gemsAdded: 0,
          frostAdded: 0,
          notice: null,
        };
      }

      const data = snap.data();
      const liveCoins = clampInt(data.coins, 0, 10000000);
      const liveGems = clampInt(data.gems, 0, 1000000);
      const liveFrost = clampInt(data.frostCoins ?? 0, 0, 1000000);
      const liveThemes = Array.isArray(data.unlockedThemes)
        ? (data.unlockedThemes.filter((t: unknown) => VALID_THEMES.includes(t as ThemeId)) as ThemeId[])
        : (['purple-gold'] as ThemeId[]);
      const liveBgs = Array.isArray(data.unlockedBackgrounds)
        ? (data.unlockedBackgrounds.filter((b: unknown) => VALID_BACKGROUNDS.includes(b as BackgroundId)) as BackgroundId[])
        : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
      const liveRunners = Array.isArray(data.unlockedRunners)
        ? (data.unlockedRunners.filter((r: unknown) => VALID_RUNNERS.includes(r as RunnerId)) as RunnerId[])
        : (['volt-sprinter'] as RunnerId[]);

      const existingTier = normalizeTier(data.tier, data.isPro);
      const nextTier: SubscriptionTier =
        adminRole === 'super-admin'
          ? 'ultra'
          : adminRole === 'executive-admin'
            ? 'pro'
            : isAutoPlus && existingTier === 'free'
              ? 'plus'
              : existingTier;
      const nextIsPro = nextTier === 'pro' || nextTier === 'ultra' || adminRole !== null;

      const nextThemes =
        adminRole === 'super-admin'
          ? [...VALID_THEMES]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<ThemeId>([...EXEC_DEFAULT_THEMES, ...liveThemes]))
            : isAutoPlus && nextTier === 'plus'
              ? Array.from(new Set<ThemeId>([...PLUS_DEFAULT_THEMES, ...liveThemes]))
              : liveThemes;

      const nextBgs =
        adminRole === 'super-admin'
          ? [...VALID_BACKGROUNDS]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<BackgroundId>([...EXEC_DEFAULT_BACKGROUNDS, ...liveBgs]))
            : liveBgs;

      const nextRunners = adminRole === 'super-admin' ? [...VALID_RUNNERS] : liveRunners;

      const lastDaily = typeof data.lastDailyTierDate === 'string' ? data.lastDailyTierDate : '';
      const lastMonthly =
        typeof data.lastMonthlyFrostDate === 'string' ? data.lastMonthlyFrostDate : '';

      let coinsAdded = 0;
      let gemsAdded = 0;
      let frostAdded = 0;

      const dailyDue = lastDaily !== cleanDay;
      if (dailyDue) {
        if (adminRole === 'super-admin') {
          coinsAdded += 5000;
          frostAdded += 50;
        } else if (adminRole === 'executive-admin') {
          coinsAdded += 1000;
          frostAdded += 25;
        } else if (nextTier === 'ultra') {
          frostAdded += 50;
        } else if (nextTier === 'pro') {
          frostAdded += 25;
        } else if (nextTier === 'plus') {
          coinsAdded += 500;
          gemsAdded += 50;
        }
      }

      const monthlyDue = nextTier === 'plus' && lastMonthly !== cleanMonth;
      if (monthlyDue) {
        frostAdded += 2;
      }

      const nextCoins = Math.min(10000000, liveCoins + coinsAdded);
      const nextGems = Math.min(1000000, liveGems + gemsAdded);
      const nextFrost = Math.min(1000000, liveFrost + frostAdded);

      const needsRoleSync =
        nextTier !== data.tier ||
        nextIsPro !== Boolean(data.isPro) ||
        nextThemes.length !== liveThemes.length ||
        nextBgs.length !== liveBgs.length ||
        nextRunners.length !== liveRunners.length;

      const shouldClaimDaily = dailyDue && (coinsAdded > 0 || gemsAdded > 0 || frostAdded > 0);
      const shouldClaimMonthly = monthlyDue;

      if (!needsRoleSync && !shouldClaimDaily && !shouldClaimMonthly) {
        return {
          coins: liveCoins,
          gems: liveGems,
          frostCoins: liveFrost,
          tier: nextTier,
          isPro: nextIsPro,
          unlockedThemes: nextThemes,
          unlockedBackgrounds: nextBgs,
          unlockedRunners: nextRunners,
          lastDailyTierDate: lastDaily,
          lastMonthlyFrostDate: lastMonthly,
          coinsAdded: 0,
          gemsAdded: 0,
          frostAdded: 0,
          notice: null,
        };
      }

      const updatePayload: Record<string, unknown> = {
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        tier: nextTier,
        isPro: nextIsPro,
        unlockedThemes: nextThemes.slice(0, 50),
        unlockedBackgrounds: nextBgs.slice(0, 45),
        unlockedRunners: nextRunners.slice(0, 15),
        updatedAt: serverTimestamp(),
      };
      if (shouldClaimDaily) {
        updatePayload.lastDailyTierDate = cleanDay;
        if (adminRole) {
          updatePayload.lastAdminBonusDate = cleanDay;
        }
      }
      if (shouldClaimMonthly) {
        updatePayload.lastMonthlyFrostDate = cleanMonth;
      }

      tx.update(userRef, updatePayload);

      const parts: string[] = [];
      if (nextCoins - liveCoins > 0) parts.push(`+${(nextCoins - liveCoins).toLocaleString()} Coins`);
      if (nextGems - liveGems > 0) parts.push(`+${nextGems - liveGems} Gems`);
      if (nextFrost - liveFrost > 0) parts.push(`+${nextFrost - liveFrost} Frost Coins`);

      const notice =
        parts.length > 0
          ? `${
              adminRole === 'super-admin'
                ? 'Ultra Super Admin Daily Reward'
                : adminRole === 'executive-admin'
                  ? 'Executive Admin Daily Reward'
                  : nextTier === 'ultra'
                    ? 'Ultra 5K Daily Reward'
                    : nextTier === 'pro'
                      ? 'Pro 4K Daily Reward'
                      : 'Plus 1K Reward'
            }: ${parts.join(' · ')} added!`
          : null;

      return {
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        tier: nextTier,
        isPro: nextIsPro,
        unlockedThemes: nextThemes,
        unlockedBackgrounds: nextBgs,
        unlockedRunners: nextRunners,
        lastDailyTierDate: shouldClaimDaily ? cleanDay : lastDaily,
        lastMonthlyFrostDate: shouldClaimMonthly ? cleanMonth : lastMonthly,
        coinsAdded: nextCoins - liveCoins,
        gemsAdded: nextGems - liveGems,
        frostAdded: nextFrost - liveFrost,
        notice,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGoogleCustomization(
  uid: string,
  updates: {
    displayName?: string;
    profilePicture?: string;
    activeTheme: ThemeId;
    colorMode?: ColorMode;
    activeBackground: BackgroundId;
    activeRunner?: RunnerId;
    activeBoardStyle?: BoardStyleId;
    language?: LanguageCode;
    slideshowEnabled?: boolean;
    slideshowIntervalSec?: number;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const buildPayload = (): Record<string, unknown> => {
    const payload: Record<string, unknown> = {
      activeTheme: VALID_THEMES.includes(updates.activeTheme) ? updates.activeTheme : 'purple-gold',
      activeBackground: VALID_BACKGROUNDS.includes(updates.activeBackground)
        ? updates.activeBackground
        : 'purple-gold-geo',
      updatedAt: serverTimestamp(),
    };
    if (updates.colorMode === 'dark' || updates.colorMode === 'light') {
      payload.colorMode = updates.colorMode;
    }
    if (updates.activeRunner && VALID_RUNNERS.includes(updates.activeRunner)) {
      payload.activeRunner = updates.activeRunner;
    }
    if (updates.activeBoardStyle && VALID_BOARD_STYLES.includes(updates.activeBoardStyle)) {
      payload.activeBoardStyle = updates.activeBoardStyle;
    }
    if (updates.language && VALID_LANGUAGES.includes(updates.language)) {
      payload.language = updates.language;
    }
    if (typeof updates.slideshowEnabled === 'boolean') {
      payload.slideshowEnabled = updates.slideshowEnabled;
    }
    if (typeof updates.slideshowIntervalSec === 'number') {
      payload.slideshowIntervalSec = clampInt(updates.slideshowIntervalSec, 5, 300);
    }
    if (updates.displayName) {
      payload.displayName = updates.displayName.trim().slice(0, 40);
    }
    const safePic = sanitizeProfilePicture(updates.profilePicture);
    if (safePic) {
      payload.profilePicture = safePic;
    }
    return payload;
  };

  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;
    try {
      await updateDoc(doc(db, 'users', uid), buildPayload());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        await loadOrCreateGoogleProfile(
          uid,
          auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Player',
          auth.currentUser.email,
          null,
          auth.currentUser.photoURL,
        );
        await updateDoc(doc(db, 'users', uid), buildPayload());
      } else {
        throw err;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGoogleUnlock(
  uid: string,
  data: {
    coins: number;
    gems: number;
    frostCoins: number;
    unlockedThemes: ThemeId[];
    unlockedBackgrounds: BackgroundId[];
    unlockedRunners: RunnerId[];
    unlockedGames?: PurchasableGameId[];
    unlockedBoardStyles?: BoardStyleId[];
    activeTheme: ThemeId;
    activeBackground: BackgroundId;
    activeRunner: RunnerId;
    activeBoardStyle?: BoardStyleId;
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;
    const safeThemes = data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)).slice(0, 50);
    const safeBgs = data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)).slice(0, 45);
    const safeRunners = data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)).slice(0, 15);
    const payload: Record<string, unknown> = {
      coins: clampInt(data.coins, 0, 10000000),
      gems: clampInt(data.gems, 0, 1000000),
      frostCoins: clampInt(data.frostCoins, 0, 1000000),
      unlockedThemes: safeThemes.length > 0 ? safeThemes : ['purple-gold'],
      unlockedBackgrounds: safeBgs.length > 0 ? safeBgs : ['purple-gold-geo', 'clean-surface'],
      unlockedRunners: safeRunners.length > 0 ? safeRunners : ['volt-sprinter'],
      activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
      activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
        ? data.activeBackground
        : 'purple-gold-geo',
      activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
      updatedAt: serverTimestamp(),
    };
    if (data.unlockedGames !== undefined) {
      payload.unlockedGames = data.unlockedGames
        .filter((g) => VALID_PURCHASABLE_GAMES.includes(g))
        .slice(0, 5);
    }
    if (data.unlockedBoardStyles !== undefined) {
      const safeStyles = data.unlockedBoardStyles
        .filter((s) => VALID_BOARD_STYLES.includes(s))
        .slice(0, 10);
      payload.unlockedBoardStyles = safeStyles.length > 0 ? safeStyles : ['classic-wood'];
    }
    if (data.activeBoardStyle && VALID_BOARD_STYLES.includes(data.activeBoardStyle)) {
      payload.activeBoardStyle = data.activeBoardStyle;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGoogleUserTierStatus(
  targetUid: string,
  nextTier: SubscriptionTier,
): Promise<{
  tier: SubscriptionTier;
  isPro: boolean;
  proCoinsClaimed: boolean;
  coins: number;
  coinsAdded: number;
  unlockedThemes: ThemeId[];
}> {
  const path = `users/${targetUid}`;
  try {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', targetUid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('User profile not found.');
      }
      const data = snap.data();
      const rawCoins = typeof data.coins === 'number' && Number.isFinite(data.coins) ? data.coins : 0;
      const liveCoins = Math.min(10000000, Math.max(0, Math.ceil(rawCoins)));
      const liveClaimed = Boolean(data.proCoinsClaimed);
      const grantWelcome = (nextTier === 'pro' || nextTier === 'ultra') && !liveClaimed ? 10000 : 0;
      const nextCoins = Math.min(10000000, liveCoins + grantWelcome);
      const nextClaimed = liveClaimed || nextTier === 'pro' || nextTier === 'ultra';
      const nextIsPro = nextTier === 'pro' || nextTier === 'ultra';

      const currentThemes = Array.isArray(data.unlockedThemes)
        ? (Array.from(
            new Set(data.unlockedThemes.filter((t: unknown) => VALID_THEMES.includes(t as ThemeId))),
          ) as ThemeId[])
        : (['purple-gold'] as ThemeId[]);
      const safeCurrent = currentThemes.length > 0 ? currentThemes : (['purple-gold'] as ThemeId[]);
      const nextThemes =
        nextTier === 'ultra'
          ? [...VALID_THEMES]
          : nextTier === 'plus' || nextTier === 'pro'
            ? Array.from(new Set<ThemeId>([...PLUS_DEFAULT_THEMES, ...safeCurrent])).slice(0, 50)
            : safeCurrent;

      tx.update(userRef, {
        tier: nextTier,
        isPro: nextIsPro,
        proCoinsClaimed: nextClaimed,
        coins: nextCoins,
        unlockedThemes: nextThemes,
        updatedAt: serverTimestamp(),
      });
      return {
        tier: nextTier,
        isPro: nextIsPro,
        proCoinsClaimed: nextClaimed,
        coins: nextCoins,
        coinsAdded: nextCoins - liveCoins,
        unlockedThemes: nextThemes,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGoogleUserStoppedStatus(
  targetUid: string,
  stopped: boolean,
  freezeReason?: string,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStopped: stopped,
      freezeReason: stopped ? (freezeReason || 'Frozen by administrator').slice(0, 200) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function freezeUserForModeration(
  uid: string,
  reason: string,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStopped: true,
      freezeReason: reason.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'leaderboard', uid), {
      isPublic: false,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoogleUserAccount(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
    await deleteDoc(doc(db, 'leaderboard', targetUid)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordGoogleProgress(
  profile: UserProfile,
  gameType: string,
  score: number,
  coinsEarned: number,
  gemsEarned: number,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return;
  const userPath = `users/${profile.uid}`;
  const progressPath = `users/${profile.uid}/progress`;
  const today = new Date().toISOString().slice(0, 10);

  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coins: clampInt(profile.coins, 0, 10000000),
      gems: clampInt(profile.gems, 0, 1000000),
      frostCoins: clampInt(profile.frostCoins, 0, 1000000),
      xp: clampInt(profile.xp, 0, 10000000),
      weeklyXp: clampInt(profile.weeklyXp ?? 0, 0, 10000000),
      lastWeeklyClaimKey: (profile.lastWeeklyClaimKey || '').slice(0, 24),
      christmasXp: clampInt(profile.christmasXp ?? 0, 0, 10000000),
      claimedChristmasMilestones: (profile.claimedChristmasMilestones || []).slice(0, 10),
      streakDays: clampInt(profile.streakDays, 0, 36500),
      lastDailyDate: (profile.lastDailyDate || today).slice(0, 20),
      dailyCompleted: profile.dailyCompleted.slice(0, 10),
      gamesPlayed: clampInt(profile.gamesPlayed, 0, 1000000),
      gamesWon: clampInt(profile.gamesWon, 0, 1000000),
      gameLevels: normalizeGameLevels(profile.gameLevels),
      updatedAt: serverTimestamp(),
    });

    if (gameType !== 'xp-claim') {
      await addDoc(collection(db, progressPath), {
        uid: profile.uid,
        gameType: gameType.slice(0, 32),
        score: clampInt(score, 0, 1000000),
        coinsEarned: clampInt(coinsEarned, 0, 10000),
        gemsEarned: clampInt(gemsEarned, 0, 1000),
        dateKey: today,
        createdAt: serverTimestamp(),
      });
    }

    await syncPublicLeaderboard(profile).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncPublicLeaderboard(profile: UserProfile): Promise<void> {
  const path = `leaderboard/${profile.uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: profile.uid,
      displayName: profile.displayName.trim().slice(0, 40) || 'Player',
      xp: clampInt(profile.xp, 0, 10000000),
      coins: clampInt(profile.coins, 0, 10000000),
      gems: clampInt(profile.gems, 0, 1000000),
      frostCoins: clampInt(profile.frostCoins, 0, 1000000),
      gamesWon: clampInt(profile.gamesWon, 0, 1000000),
      tier: profile.tier || 'free',
      isPro: profile.tier === 'pro' || profile.tier === 'ultra' || Boolean(profile.isPro),
      isPublic: !profile.accountStopped,
      updatedAt: serverTimestamp(),
    };
    const safePic = sanitizeProfilePicture(profile.profilePicture);
    if (safePic) {
      payload.profilePicture = safePic;
    }
    await setDoc(doc(db, 'leaderboard', profile.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGoogleLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('xp', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Player'),
        profilePicture: sanitizeProfilePicture(
          typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
        ),
        xp: clampInt(data.xp, 0, 10000000),
        coins: clampInt(data.coins, 0, 10000000),
        gems: clampInt(data.gems, 0, 1000000),
        frostCoins: clampInt(data.frostCoins ?? 0, 0, 1000000),
        gamesWon: clampInt(data.gamesWon, 0, 1000000),
        tier: normalizeTier(data.tier, data.isPro),
        isPro: Boolean(data.isPro),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logFirestoreActivity(
  profile: UserProfile,
  entry: {
    actionType: 'login' | 'signup' | 'game' | 'unlock' | 'daily' | 'admin';
    detail: string;
    coinsDelta?: number;
    gemsDelta?: number;
  },
): Promise<void> {
  if (!auth.currentUser) return;
  const path = 'activity';
  try {
    const payload: Record<string, unknown> = {
      uid: auth.currentUser.uid,
      actorName: (profile.displayName || 'Player').trim().slice(0, 40) || 'Player',
      actionType: entry.actionType,
      detail: entry.detail.trim().slice(0, 200) || 'Activity',
      coinsDelta: clampInt(entry.coinsDelta ?? 0, -10000, 10000),
      gemsDelta: clampInt(entry.gemsDelta ?? 0, -1000, 1000),
      createdAt: serverTimestamp(),
    };
    if (auth.currentUser.email) {
      payload.actorEmail = auth.currentUser.email.slice(0, 120);
    }
    await addDoc(collection(db, path), payload);
  } catch {
    // Non-blocking activity log
  }
}

export async function fetchAdminFirestoreOverview(): Promise<{
  googleAccounts: AdminAccountSummary[];
  googleActivity: ActivityLogItem[];
}> {
  if (!auth.currentUser || !isVerifiedAdminEmail(auth.currentUser.email, auth.currentUser.emailVerified)) {
    throw new Error('Admin verification required.');
  }

  let googleAccounts: AdminAccountSummary[] = [];
  let googleActivity: ActivityLogItem[] = [];

  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(500)));
    googleAccounts = usersSnap.docs.map((d) => {
      const data = d.data();
      const updatedTs =
        typeof data.updatedAt?.toDate === 'function'
          ? data.updatedAt.toDate().toISOString()
          : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : typeof data.updatedAt === 'number'
              ? new Date(data.updatedAt).toISOString()
              : undefined;
      const tier = normalizeTier(data.tier, data.isPro);
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Player'),
        email: typeof data.email === 'string' && data.email.trim() ? data.email.trim() : undefined,
        profilePicture: sanitizeProfilePicture(
          typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
        ),
        provider: 'google',
        coins: clampInt(data.coins, 0, 10000000),
        gems: clampInt(data.gems, 0, 1000000),
        frostCoins: clampInt(data.frostCoins ?? 0, 0, 1000000),
        xp: clampInt(data.xp, 0, 10000000),
        gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000),
        gamesWon: clampInt(data.gamesWon, 0, 1000000),
        streakDays: clampInt(data.streakDays, 0, 36500),
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
          ? data.activeBackground
          : 'purple-gold-geo',
        tier,
        isPro: tier === 'pro' || tier === 'ultra' || Boolean(data.isPro),
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped),
        freezeReason: typeof data.freezeReason === 'string' ? data.freezeReason : undefined,
        updatedAt: updatedTs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const actSnap = await getDocs(
      query(collection(db, 'activity'), orderBy('createdAt', 'desc'), limit(150)),
    );
    googleActivity = actSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        typeof data.createdAt?.toMillis === 'function'
          ? data.createdAt.toMillis()
          : typeof data.createdAt === 'number'
            ? data.createdAt
            : Date.now();
      return {
        id: d.id,
        source: 'google',
        uid: String(data.uid || ''),
        actorName: String(data.actorName || 'Player'),
        actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : undefined,
        actionType: (data.actionType || 'game') as ActivityLogItem['actionType'],
        detail: String(data.detail || ''),
        coinsDelta: clampInt(data.coinsDelta ?? 0, -10000, 10000),
        gemsDelta: clampInt(data.gemsDelta ?? 0, -1000, 1000),
        timestamp: ts,
      };
    });
  } catch {
    // Do not block viewing signed accounts if optional activity feed cannot load
    googleActivity = [];
  }

  return { googleAccounts, googleActivity };
}
