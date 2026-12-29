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
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BACKGROUND_OPTIONS,
  BOARD_STYLE_OPTIONS,
  FREE_DEFAULT_THEMES,
  PLUS_DEFAULT_THEMES,
  PRO_DEFAULT_THEMES,
  PURCHASABLE_GAMES,
  RUNNER_CHARACTERS,
  THEME_OPTIONS,
} from './data/themes';
import type {
  ActivityLogItem,
  AdminAccountSummary,
  AdminRole,
  ArenaMode,
  BackgroundId,
  BoardStyleId,
  ColorMode,
  FirestoreArenaMessage,
  FirestoreArenaPlayer,
  FirestoreArenaRoom,
  FriendMessage,
  FriendshipRecord,
  FrostTransferRecord,
  GameLevels,
  LanguageCode,
  LeaderboardEntry,
  NotificationType,
  OnlinePlayerPresence,
  PurchasableGameId,
  RunnerId,
  SubscriptionTier,
  ThemeId,
  UserNotification,
  UserProfile,
} from './types/app';

export const ADMIN_EMAIL = 'mikelads14@gmail.com';
export const EXECUTIVE_ADMIN_EMAILS = ['amarads13@gmail.com', 'amaraads13@gmail.com'];
export const AUTO_PLUS_EMAILS = [
  'kevinled243@gmail.com',
  'matthewjames19978.com',
  'matthewjames19978@gmail.com',
];
export const CURRENT_PROGRESS_EPOCH = '2027-fresh-start-v1';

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

export function formatFirestoreErrorMessage(
  err: unknown,
  fallback = 'Could not sync with cloud right now. Please try again.',
): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
          return 'Cloud permission sync paused. Please refresh or sign in again.';
        }
        return parsed.error;
      }
    } catch {
      // Ignore JSON parse fallback
    }
  }
  if (raw.toLowerCase().includes('missing or insufficient permissions')) {
    return 'Cloud permission sync paused. Please refresh or sign in again.';
  }
  return raw;
}

export async function testConnection(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await getDocFromServer(doc(db, 'users', auth.currentUser.uid));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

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

export const EXEC_DEFAULT_THEMES: ThemeId[] = [...PRO_DEFAULT_THEMES];

export const EXEC_DEFAULT_BACKGROUNDS: BackgroundId[] = [
  'new-year-2027-gold-blue',
  'new-year-fireworks-harbor',
  'midnight-countdown-2027',
  'aurora-new-year-2027',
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
  'kampala-uganda',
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
  return AUTO_PLUS_EMAILS.includes(email.trim().toLowerCase());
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
    'word-swipe': clampInt(src['word-swipe'] ?? 1, 1, 1200) || 1,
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
    'memory-matrix': clampInt(src['memory-matrix'] ?? 1, 1, 1000) || 1,
    'word-search': clampInt(src['word-search'] ?? 1, 1, 1000) || 1,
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
  'lastChristmasGiftDate',
  'lastClaimedGiftId',
  'progressEpoch',
  'createdAt',
  'updatedAt',
]);

const pendingSignupDisplayNames = new Map<string, string>();
const pendingSignupNamesByEmail = new Map<string, string>();

function isPermissionDeniedError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('permission-denied') || msg.includes('missing or insufficient permissions');
}

function isMissingDocError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('not-found') || msg.includes('no document to update') || msg.includes('does not exist');
}

function isOfflineNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('client is offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('failed to fetch')
  );
}

export async function firebaseSignUpWithEmail(
  displayName: string,
  email: string,
  password: string,
  seedFromLocal?: UserProfile | null,
): Promise<UserProfile> {
  const cleanName = displayName.trim().slice(0, 40) || 'Player';
  const cleanEmail = email.trim().toLowerCase();
  pendingSignupNamesByEmail.set(cleanEmail, cleanName);
  let createdUid: string | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    createdUid = cred.user.uid;
    pendingSignupDisplayNames.set(cred.user.uid, cleanName);
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    await cred.user.getIdToken(true).catch(() => {});
    return await loadOrCreateGoogleProfile(
      cred.user.uid,
      cleanName,
      cred.user.email || cleanEmail,
      seedFromLocal ?? null,
      cred.user.photoURL,
      'backend',
    );
  } finally {
    pendingSignupNamesByEmail.delete(cleanEmail);
    if (createdUid) {
      pendingSignupDisplayNames.delete(createdUid);
    }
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
  'memory-matrix',
  'word-search',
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
    const maxLv = k === 'word-swipe' ? 1200 : 1000;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > maxLv) return false;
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
  if ('lastChristmasGiftDate' in data && (typeof data.lastChristmasGiftDate !== 'string' || data.lastChristmasGiftDate.length > 20)) {
    return false;
  }
  if ('lastClaimedGiftId' in data && (typeof data.lastClaimedGiftId !== 'string' || data.lastClaimedGiftId.length > 128)) {
    return false;
  }
  if ('freezeReason' in data && (typeof data.freezeReason !== 'string' || data.freezeReason.length > 200)) {
    return false;
  }
  if ('progressEpoch' in data && (typeof data.progressEpoch !== 'string' || data.progressEpoch.length > 48)) {
    return false;
  }
  if (!isGameLevelsValidForRules(data.gameLevels)) return false;
  if (!('colorMode' in data) || (data.colorMode !== 'dark' && data.colorMode !== 'light')) return false;
  if (typeof data.language !== 'string' || !VALID_LANGUAGES.includes(data.language as LanguageCode)) {
    return false;
  }
  if (typeof data.slideshowEnabled !== 'boolean') return false;
  if (!isValidIntRange(data.slideshowIntervalSec, 5, 300)) return false;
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
    !Array.isArray(data.claimedChristmasMilestones) ||
    data.claimedChristmasMilestones.length > 10 ||
    !data.claimedChristmasMilestones.every((m) => typeof m === 'number' && Number.isInteger(m))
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
    data.unlockedThemes.length > 55 ||
    !data.unlockedThemes.every((t) => VALID_THEMES.includes(t as ThemeId))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.unlockedBackgrounds) ||
    data.unlockedBackgrounds.length < 1 ||
    data.unlockedBackgrounds.length > 60 ||
    !data.unlockedBackgrounds.every((b) => VALID_BACKGROUNDS.includes(b as BackgroundId))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.unlockedRunners) ||
    data.unlockedRunners.length < 1 ||
    data.unlockedRunners.length > 15 ||
    !data.unlockedRunners.every((r) => VALID_RUNNERS.includes(r as RunnerId))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.unlockedGames) ||
    data.unlockedGames.length > 5 ||
    !data.unlockedGames.every((g) => VALID_PURCHASABLE_GAMES.includes(g as PurchasableGameId))
  ) {
    return false;
  }
  if (
    !Array.isArray(data.unlockedBoardStyles) ||
    data.unlockedBoardStyles.length > 10 ||
    !data.unlockedBoardStyles.every((s) => VALID_BOARD_STYLES.includes(s as BoardStyleId))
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

  if (!FREE_DEFAULT_THEMES.every((t) => (data.unlockedThemes as ThemeId[]).includes(t))) return false;
  if (!(['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface'] as BackgroundId[]).every((b) => (data.unlockedBackgrounds as BackgroundId[]).includes(b))) {
    return false;
  }

  if (adminRole !== null) {
    if (
      data.tier !== resolvedTier ||
      data.isPro !== expectedIsPro ||
      data.accountStopped === true ||
      data.unlockedThemes.length < resolvedThemes.length ||
      !resolvedThemes.every((t) => (data.unlockedThemes as ThemeId[]).includes(t)) ||
      data.unlockedBackgrounds.length < resolvedBgs.length ||
      !resolvedBgs.every((b) => (data.unlockedBackgrounds as BackgroundId[]).includes(b)) ||
      data.unlockedRunners.length < resolvedRunners.length
    ) {
      return false;
    }
  }
  if (resolvedTier === 'ultra') {
    if (
      data.unlockedThemes.length < VALID_THEMES.length ||
      !VALID_THEMES.every((t) => (data.unlockedThemes as ThemeId[]).includes(t))
    ) {
      return false;
    }
  } else if (resolvedTier === 'pro') {
    if (
      data.unlockedThemes.length < PRO_DEFAULT_THEMES.length ||
      !PRO_DEFAULT_THEMES.every((t) => (data.unlockedThemes as ThemeId[]).includes(t))
    ) {
      return false;
    }
  } else if (isAutoPlus || resolvedTier === 'plus') {
    if (
      data.tier === 'free' ||
      data.unlockedThemes.length < PLUS_DEFAULT_THEMES.length ||
      !PLUS_DEFAULT_THEMES.every((t) => (data.unlockedThemes as ThemeId[]).includes(t))
    ) {
      return false;
    }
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
  forceRepair = false,
): Promise<UserProfile> {
  const existingPromise = !forceRepair ? inFlightProfileLoads.get(uid) : undefined;
  if (existingPromise) return existingPromise;

  const task = loadOrCreateGoogleProfileInternal(
    uid,
    fallbackDisplayName,
    email,
    seedFromLocal,
    photoURL,
    providerLabel,
    forceRepair,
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
  forceRepair = false,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const currentAuthUser = auth.currentUser?.uid === uid ? auth.currentUser : null;
  const tokenEmail = currentAuthUser?.email || '';
  const authEmail = tokenEmail || email || '';
  const cleanEmailForDoc = tokenEmail ? tokenEmail.trim().slice(0, 120) : undefined;
  const emailVerified = Boolean(currentAuthUser?.emailVerified);
  const adminRole = getVerifiedAdminRole(tokenEmail, emailVerified);
  const isAutoPlus = isVerifiedAutoPlusEmail(tokenEmail, emailVerified);
  const safeGooglePhoto = sanitizeProfilePicture(photoURL || currentAuthUser?.photoURL);
  const preferredDisplayName =
    pendingSignupDisplayNames.get(uid) ||
    (authEmail ? pendingSignupNamesByEmail.get(authEmail.trim().toLowerCase()) : undefined) ||
    fallbackDisplayName;

  try {
    if (currentAuthUser) {
      await currentAuthUser.getIdToken().catch(() => {});
    }
    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (readErr) {
      if (currentAuthUser && isPermissionDeniedError(readErr)) {
        await currentAuthUser.getIdToken(true).catch(() => {});
        await new Promise((r) => setTimeout(r, 150));
        snap = await getDoc(userRef);
      } else {
        throw readErr;
      }
    }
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
        adminRole === 'super-admin' || resolvedTier === 'ultra'
          ? [...VALID_THEMES]
          : adminRole === 'executive-admin' || resolvedTier === 'pro'
            ? Array.from(new Set<ThemeId>([...PRO_DEFAULT_THEMES, ...existingThemesRaw]))
            : resolvedTier === 'plus'
              ? Array.from(new Set<ThemeId>([...PLUS_DEFAULT_THEMES, ...existingThemesRaw]))
              : Array.from(new Set<ThemeId>([...FREE_DEFAULT_THEMES, ...existingThemesRaw]));

      const resolvedBgs =
        adminRole === 'super-admin'
          ? [...VALID_BACKGROUNDS]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<BackgroundId>([...EXEC_DEFAULT_BACKGROUNDS, ...existingBgsRaw]))
            : Array.from(new Set<BackgroundId>(['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', ...existingBgsRaw]));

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
      const numericFrost =
        typeof data.frostCoins === 'number' && Number.isFinite(data.frostCoins)
          ? data.frostCoins
          : 0;
      const needsEpochReset = data.progressEpoch !== CURRENT_PROGRESS_EPOCH;

      if (needsEpochReset && currentAuthUser) {
        const starterThemes: ThemeId[] =
          adminRole === 'super-admin' || resolvedTier === 'ultra'
            ? [...VALID_THEMES]
            : adminRole === 'executive-admin' || resolvedTier === 'pro'
              ? [...PRO_DEFAULT_THEMES]
              : resolvedTier === 'plus' || isAutoPlus
                ? [...PLUS_DEFAULT_THEMES]
                : [...FREE_DEFAULT_THEMES];
        const starterBgs: BackgroundId[] =
          adminRole === 'super-admin'
            ? [...VALID_BACKGROUNDS]
            : adminRole === 'executive-admin'
              ? [...EXEC_DEFAULT_BACKGROUNDS]
              : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'];
        const starterRunners: RunnerId[] =
          adminRole === 'super-admin' ? [...VALID_RUNNERS] : ['volt-sprinter'];
        const freshLevels = normalizeGameLevels(null);
        const isFrozenNonAdmin = Boolean(data.accountStopped) && adminRole === null;
        const cleanDisplayName =
          String(data.displayName || preferredDisplayName || 'Player').trim().slice(0, 40) || 'Player';
        const emailToKeep =
          cleanEmailForDoc ||
          (typeof data.email === 'string' && data.email.trim() ? data.email.trim().slice(0, 120) : undefined);

        const resetDoc: Record<string, unknown> = {
          uid,
          displayName: cleanDisplayName,
          coins: 200,
          gems: 20,
          frostCoins: 0,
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
          gameLevels: freshLevels,
          activeTheme: 'blue-gold',
          colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
          activeBackground: 'new-year-2027-gold-blue',
          activeRunner: 'volt-sprinter',
          activeBoardStyle: 'classic-wood',
          language: safeLang,
          slideshowEnabled: safeSlideshowEnabled,
          slideshowIntervalSec: safeSlideshowInterval,
          unlockedThemes: starterThemes.slice(0, 50),
          unlockedBackgrounds: starterBgs.slice(0, 55),
          unlockedRunners: starterRunners.slice(0, 15),
          unlockedGames: [],
          unlockedBoardStyles: ['classic-wood'],
          tier: resolvedTier,
          isPro: expectedIsPro,
          proCoinsClaimed: false,
          accountStopped: isFrozenNonAdmin,
          progressEpoch: CURRENT_PROGRESS_EPOCH,
          createdAt: hasValidCreatedAt ? data.createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeFreezeReason && isFrozenNonAdmin) resetDoc.freezeReason = safeFreezeReason;
        if (emailToKeep) resetDoc.email = emailToKeep;
        if (storedPic || safeGooglePhoto) resetDoc.profilePicture = storedPic || safeGooglePhoto;

        if (adminRole !== null || !isFrozenNonAdmin) {
          try {
            await setDoc(userRef, resetDoc);
          } catch (resetErr) {
            if (isPermissionDeniedError(resetErr)) {
              await currentAuthUser.getIdToken(true).catch(() => {});
              await new Promise((r) => setTimeout(r, 150));
              await setDoc(userRef, resetDoc).catch(() => {});
            }
          }
          try {
            const progSnap = await getDocs(query(collection(db, `users/${uid}/progress`), limit(200)));
            if (!progSnap.empty) {
              const batch = writeBatch(db);
              progSnap.docs.forEach((pd) => batch.delete(pd.ref));
              await batch.commit().catch(() => {});
            }
          } catch {
            // Non-blocking progress history wipe
          }
        }

        const freshProfile: UserProfile = {
          uid,
          displayName: cleanDisplayName,
          email: emailToKeep || (authEmail ? authEmail.slice(0, 120) : undefined),
          profilePicture: storedPic || safeGooglePhoto,
          coins: 200,
          gems: 20,
          frostCoins: 0,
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
          gameLevels: freshLevels,
          activeTheme: 'blue-gold',
          colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
          activeBackground: 'new-year-2027-gold-blue',
          activeRunner: 'volt-sprinter',
          activeBoardStyle: 'classic-wood',
          language: safeLang,
          slideshowEnabled: safeSlideshowEnabled,
          slideshowIntervalSec: safeSlideshowInterval,
          unlockedThemes: starterThemes,
          unlockedBackgrounds: starterBgs,
          unlockedRunners: starterRunners,
          unlockedGames: [],
          unlockedBoardStyles: ['classic-wood'],
          tier: resolvedTier,
          isPro: expectedIsPro,
          proCoinsClaimed: false,
          accountStopped: isFrozenNonAdmin,
          freezeReason: safeFreezeReason,
          lastAdminBonusDate: '',
          lastDailyTierDate: '',
          lastMonthlyFrostDate: '',
          lastChristmasGiftDate: '',
          lastClaimedGiftId: '',
          progressEpoch: CURRENT_PROGRESS_EPOCH,
          authProvider: providerLabel,
        };
        await syncPublicLeaderboard(freshProfile).catch(() => {});
        return freshProfile;
      }

      let repairedOk = false;
      if ((needsRepair || forceRepair) && currentAuthUser) {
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
          activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
          colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
          activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
            ? data.activeBackground
            : 'new-year-2027-gold-blue',
          activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
          activeBoardStyle: safeBoardStyle,
          language: safeLang,
          slideshowEnabled: safeSlideshowEnabled,
          slideshowIntervalSec: safeSlideshowInterval,
          unlockedThemes: resolvedThemes.slice(0, 50),
          unlockedBackgrounds: resolvedBgs.slice(0, 55),
          unlockedRunners: resolvedRunners.slice(0, 15),
          unlockedGames: existingGamesRaw.slice(0, 5),
          unlockedBoardStyles: resolvedBoardStyles.slice(0, 10),
          tier: resolvedTier,
          isPro: expectedIsPro,
          proCoinsClaimed: Boolean(data.proCoinsClaimed),
          accountStopped: Boolean(data.accountStopped) && adminRole === null,
          progressEpoch:
            typeof data.progressEpoch === 'string' && data.progressEpoch.trim()
              ? data.progressEpoch.trim().slice(0, 48)
              : CURRENT_PROGRESS_EPOCH,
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
        if (typeof data.lastChristmasGiftDate === 'string' && data.lastChristmasGiftDate) {
          cleanDoc.lastChristmasGiftDate = data.lastChristmasGiftDate.slice(0, 20);
        }
        if (typeof data.lastClaimedGiftId === 'string' && data.lastClaimedGiftId) {
          cleanDoc.lastClaimedGiftId = data.lastClaimedGiftId.slice(0, 128);
        }
        if (adminRole !== null || !cleanDoc.accountStopped) {
          try {
            await setDoc(userRef, cleanDoc);
            repairedOk = true;
          } catch (repairErr) {
            if (isPermissionDeniedError(repairErr)) {
              await currentAuthUser.getIdToken(true).catch(() => {});
              await new Promise((r) => setTimeout(r, 150));
              await setDoc(userRef, cleanDoc)
                .then(() => {
                  repairedOk = true;
                })
                .catch((retryErr) => {
                  console.warn('Profile repair skipped or denied:', {
                    uid,
                    needsRepair,
                    forceRepair,
                    keys: Object.keys(data),
                    err: retryErr instanceof Error ? retryErr.message : String(retryErr),
                  });
                });
            } else {
              console.warn('Profile repair skipped or denied:', {
                uid,
                needsRepair,
                forceRepair,
                err: repairErr instanceof Error ? repairErr.message : String(repairErr),
              });
            }
          }
        }
      } else if (
        cleanEmailForDoc &&
        data.email !== cleanEmailForDoc &&
        currentAuthUser &&
        (adminRole !== null || !data.accountStopped)
      ) {
        await updateDoc(userRef, { email: cleanEmailForDoc, updatedAt: serverTimestamp() }).catch(() => {});
      }

      const effectiveResolvedTier = needsRepair && !repairedOk ? baseTier : resolvedTier;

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
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
        colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
          ? data.activeBackground
          : 'new-year-2027-gold-blue',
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
        tier: effectiveResolvedTier,
        isPro: effectiveResolvedTier === 'pro' || effectiveResolvedTier === 'ultra' || adminRole !== null,
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped) && adminRole === null,
        freezeReason: safeFreezeReason,
        lastAdminBonusDate:
          typeof data.lastAdminBonusDate === 'string' ? data.lastAdminBonusDate : '',
        lastDailyTierDate:
          typeof data.lastDailyTierDate === 'string' ? data.lastDailyTierDate : '',
        lastMonthlyFrostDate:
          typeof data.lastMonthlyFrostDate === 'string' ? data.lastMonthlyFrostDate : '',
        lastChristmasGiftDate:
          typeof data.lastChristmasGiftDate === 'string' ? data.lastChristmasGiftDate : '',
        lastClaimedGiftId:
          typeof data.lastClaimedGiftId === 'string' ? data.lastClaimedGiftId : '',
        progressEpoch:
          typeof data.progressEpoch === 'string' ? data.progressEpoch : '',
        authProvider: providerLabel,
      };
    }

    const epochSeed =
      seedFromLocal && seedFromLocal.progressEpoch === CURRENT_PROGRESS_EPOCH
        ? seedFromLocal
        : null;

    const cleanName = (preferredDisplayName || epochSeed?.displayName || 'Player')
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

    const seededThemes = Array.isArray(epochSeed?.unlockedThemes)
      ? (Array.from(new Set(epochSeed.unlockedThemes.filter((t) => VALID_THEMES.includes(t)))) as ThemeId[])
      : [];
    const seededBgs = Array.isArray(epochSeed?.unlockedBackgrounds)
      ? (Array.from(new Set(epochSeed.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)))) as BackgroundId[])
      : [];
    const seededRunners = Array.isArray(epochSeed?.unlockedRunners)
      ? (Array.from(new Set(epochSeed.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)))) as RunnerId[])
      : [];

    const unlockedThemes =
      adminRole === 'super-admin' || initialTier === 'ultra'
        ? [...VALID_THEMES]
        : adminRole === 'executive-admin' || initialTier === 'pro'
          ? [...PRO_DEFAULT_THEMES]
          : initialTier === 'plus'
            ? [...PLUS_DEFAULT_THEMES]
            : seededThemes.length > 0
              ? Array.from(new Set<ThemeId>([...FREE_DEFAULT_THEMES, ...seededThemes])).slice(0, 50)
              : [...FREE_DEFAULT_THEMES];
    const unlockedBackgrounds =
      adminRole === 'super-admin'
        ? [...VALID_BACKGROUNDS]
        : adminRole === 'executive-admin'
          ? [...EXEC_DEFAULT_BACKGROUNDS]
          : Array.from(
              new Set<BackgroundId>(['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda', ...seededBgs]),
            ).slice(0, 55);
    const unlockedRunners =
      adminRole === 'super-admin'
        ? [...VALID_RUNNERS]
        : seededRunners.length > 0
          ? seededRunners.slice(0, 15)
          : (['volt-sprinter'] as RunnerId[]);

    const safeSeedTheme: ThemeId =
      epochSeed?.activeTheme && VALID_THEMES.includes(epochSeed.activeTheme)
        ? epochSeed.activeTheme
        : 'blue-gold';
    const safeSeedBg: BackgroundId =
      epochSeed?.activeBackground && VALID_BACKGROUNDS.includes(epochSeed.activeBackground)
        ? epochSeed.activeBackground
        : 'new-year-2027-gold-blue';
    const safeSeedRunner: RunnerId =
      epochSeed?.activeRunner && VALID_RUNNERS.includes(epochSeed.activeRunner)
        ? epochSeed.activeRunner
        : 'volt-sprinter';
    const safeSeedColorMode: ColorMode =
      epochSeed?.colorMode === 'light' || epochSeed?.colorMode === 'dark'
        ? epochSeed.colorMode
        : 'dark';
    const safeSeedDaily = Array.isArray(epochSeed?.dailyCompleted)
      ? epochSeed.dailyCompleted.filter((item): item is string => typeof item === 'string').slice(0, 10)
      : [];

    const initialPic =
      sanitizeProfilePicture(seedFromLocal?.profilePicture) || safeGooglePhoto;

    const newProfile: Record<string, unknown> = {
      uid,
      displayName: cleanName,
      coins: epochSeed ? clampInt(epochSeed.coins, 0, 200) : 200,
      gems: epochSeed ? clampInt(epochSeed.gems, 0, 20) : 20,
      frostCoins: isAutoPlus && tokenEmail.trim().toLowerCase() === 'kevinled243@gmail.com' ? 20 : 0,
      xp: epochSeed ? clampInt(epochSeed.xp, 0, 10000000) : 0,
      weeklyXp: 0,
      lastWeeklyClaimKey: '',
      christmasXp: 0,
      claimedChristmasMilestones: [],
      streakDays: epochSeed ? clampInt(epochSeed.streakDays, 1, 36500) : 1,
      lastDailyDate: typeof epochSeed?.lastDailyDate === 'string' ? epochSeed.lastDailyDate.slice(0, 20) : '',
      dailyCompleted: safeSeedDaily,
      gamesPlayed: epochSeed ? clampInt(epochSeed.gamesPlayed, 0, 1000000) : 0,
      gamesWon: epochSeed ? clampInt(epochSeed.gamesWon, 0, 1000000) : 0,
      gameLevels: normalizeGameLevels(epochSeed?.gameLevels),
      activeTheme: safeSeedTheme,
      colorMode: safeSeedColorMode,
      activeBackground: safeSeedBg,
      activeRunner: safeSeedRunner,
      activeBoardStyle: 'classic-wood' as BoardStyleId,
      language: epochSeed?.language && VALID_LANGUAGES.includes(epochSeed.language) ? epochSeed.language : 'en',
      slideshowEnabled: Boolean(epochSeed?.slideshowEnabled),
      slideshowIntervalSec: clampInt(epochSeed?.slideshowIntervalSec ?? 20, 5, 300),
      unlockedThemes,
      unlockedBackgrounds,
      unlockedRunners,
      unlockedGames: [],
      unlockedBoardStyles: ['classic-wood'],
      tier: initialTier,
      isPro: initialTier === 'pro' || initialTier === 'ultra',
      proCoinsClaimed: false,
      accountStopped: false,
      progressEpoch: CURRENT_PROGRESS_EPOCH,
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
    const buildCleanMinimalProfile = (): Record<string, unknown> => {
      const minimal: Record<string, unknown> = {
        uid,
        displayName: cleanName,
        coins: 200,
        gems: 20,
        frostCoins: isAutoPlus && tokenEmail.trim().toLowerCase() === 'kevinled243@gmail.com' ? 20 : 0,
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
        gameLevels: normalizeGameLevels(null),
        activeTheme: 'blue-gold',
        colorMode: 'dark',
        activeBackground: 'new-year-2027-gold-blue',
        activeRunner: 'volt-sprinter',
        activeBoardStyle: 'classic-wood',
        language: 'en',
        slideshowEnabled: false,
        slideshowIntervalSec: 20,
        unlockedThemes:
          adminRole === 'super-admin' || initialTier === 'ultra'
            ? [...VALID_THEMES]
            : adminRole === 'executive-admin' || initialTier === 'pro'
              ? [...PRO_DEFAULT_THEMES]
              : initialTier === 'plus'
                ? [...PLUS_DEFAULT_THEMES]
                : [...FREE_DEFAULT_THEMES],
        unlockedBackgrounds:
          adminRole === 'super-admin'
            ? [...VALID_BACKGROUNDS]
            : adminRole === 'executive-admin'
              ? [...EXEC_DEFAULT_BACKGROUNDS]
              : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface'],
        unlockedRunners:
          adminRole === 'super-admin' ? [...VALID_RUNNERS] : ['volt-sprinter'],
        unlockedGames: [],
        unlockedBoardStyles: ['classic-wood'],
        tier: initialTier,
        isPro: initialTier === 'pro' || initialTier === 'ultra',
        proCoinsClaimed: false,
        accountStopped: false,
        progressEpoch: CURRENT_PROGRESS_EPOCH,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanEmailForDoc) {
        minimal.email = cleanEmailForDoc;
      }
      return minimal;
    };

    try {
      await setDoc(userRef, newProfile);
    } catch (createErr) {
      // If a concurrent tab created the doc or token propagation lagged, recover cleanly
      if (currentAuthUser && isPermissionDeniedError(createErr)) {
        await currentAuthUser.getIdToken(true).catch(() => {});
        await new Promise((r) => setTimeout(r, 150));
      }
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
      try {
        await setDoc(userRef, newProfile);
        finalDoc = newProfile;
      } catch {
        const cleanMinimal = buildCleanMinimalProfile();
        await setDoc(userRef, cleanMinimal);
        finalDoc = cleanMinimal;
      }
    }
    const builtProfile: UserProfile = {
      uid,
      displayName: cleanName,
      email: cleanEmailForDoc || (authEmail ? authEmail.slice(0, 120) : undefined),
      profilePicture: initialPic,
      coins: finalDoc.coins as number,
      gems: finalDoc.gems as number,
      frostCoins: typeof finalDoc.frostCoins === 'number' ? finalDoc.frostCoins : 0,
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
      progressEpoch: CURRENT_PROGRESS_EPOCH,
      authProvider: providerLabel,
    };

    await syncPublicLeaderboard(builtProfile).catch(() => {});
    return builtProfile;
  }
  catch (error) {
    if (!isOfflineNetworkError(error)) {
      throw error;
    }
    console.warn('Offline profile load/create fallback used:', error);
    const sameAccountLocal =
      seedFromLocal &&
      seedFromLocal.uid === uid &&
      seedFromLocal.progressEpoch === CURRENT_PROGRESS_EPOCH
        ? seedFromLocal
        : null;
    if (sameAccountLocal) {
      return {
        ...sameAccountLocal,
        authProvider: providerLabel,
      };
    }
    const resolvedFallbackEmail = email || auth.currentUser?.email || '';
    const cleanEmail = resolvedFallbackEmail ? resolvedFallbackEmail.trim().toLowerCase() : '';
    const isPlus = AUTO_PLUS_EMAILS.includes(cleanEmail);
    const fallbackUser: UserProfile = {
      uid,
      displayName: fallbackDisplayName || seedFromLocal?.displayName || auth.currentUser?.displayName || 'Player',
      email: cleanEmail ? cleanEmail.slice(0, 120) : undefined,
      profilePicture: sanitizeProfilePicture(photoURL || auth.currentUser?.photoURL) || seedFromLocal?.profilePicture || 'avatar:volt',
      coins: 200,
      gems: 20,
      frostCoins: 0,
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
      gameLevels: normalizeGameLevels(null),
      activeTheme: 'blue-gold',
      colorMode: 'dark',
      activeBackground: 'new-year-2027-gold-blue',
      activeRunner: 'volt-sprinter',
      activeBoardStyle: 'classic-wood',
      language: 'en',
      slideshowEnabled: false,
      slideshowIntervalSec: 20,
      unlockedThemes: isPlus ? [...PLUS_DEFAULT_THEMES] : [...FREE_DEFAULT_THEMES],
      unlockedBackgrounds: ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'],
      unlockedRunners: ['volt-sprinter'],
      unlockedGames: [],
      unlockedBoardStyles: ['classic-wood'],
      tier: isPlus ? 'plus' : 'free',
      isPro: false,
      proCoinsClaimed: false,
      accountStopped: false,
      progressEpoch: CURRENT_PROGRESS_EPOCH,
      authProvider: providerLabel,
    };
    return fallbackUser;
  }
}

export function getPlusDailyFrostAmount(_uid: string, _dayKey: string): number {
  return 10;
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
  lastChristmasGiftDate: string;
  coinsAdded: number;
  gemsAdded: number;
  frostAdded: number;
  christmasGiftAdded: number;
  notice: string | null;
}> {
  const path = `users/${uid}`;
  const cleanDay = todayKey.slice(0, 10);
  const cleanMonth = todayKey.slice(0, 7);
  const now = new Date();
  const isDec25Local = now.getMonth() === 11 && now.getDate() === 25;
  const isDec25Utc = now.getUTCMonth() === 11 && now.getUTCDate() === 25;
  const isChristmasDay = isDec25Local || isDec25Utc || cleanDay.endsWith('-12-25');
  const christmasYear = isDec25Utc ? now.getUTCFullYear() : now.getFullYear();
  const christmasGiftKey = `${christmasYear}-12-25`;

  const emptyResult = {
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
    lastChristmasGiftDate: profile.lastChristmasGiftDate || '',
    coinsAdded: 0,
    gemsAdded: 0,
    frostAdded: 0,
    christmasGiftAdded: 0,
    notice: null,
  };

  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return emptyResult;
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
        return emptyResult;
      }

      const data = snap.data();
      if (adminRole === null && data.accountStopped === true) {
        return emptyResult;
      }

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
        adminRole === 'super-admin' || nextTier === 'ultra'
          ? [...VALID_THEMES]
          : adminRole === 'executive-admin' || nextTier === 'pro'
            ? Array.from(new Set<ThemeId>([...PRO_DEFAULT_THEMES, ...liveThemes]))
            : nextTier === 'plus' || isAutoPlus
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
      const lastChristmas =
        typeof data.lastChristmasGiftDate === 'string' ? data.lastChristmasGiftDate : '';

      let coinsAdded = 0;
      let gemsAdded = 0;
      let frostAdded = 0;
      let christmasGiftAdded = 0;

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
          frostAdded += 10;
        }
      }

      const monthlyDue = nextTier === 'plus' && lastMonthly !== cleanMonth;
      if (monthlyDue) {
        frostAdded += 2;
      }

      const christmasGiftDue = isChristmasDay && adminRole === null && lastChristmas !== christmasGiftKey;
      if (christmasGiftDue) {
        christmasGiftAdded = 100;
        frostAdded += 100;
      }

      const nextCoins = Math.min(10000000, liveCoins + coinsAdded);
      const nextGems = Math.min(1000000, liveGems + gemsAdded);
      const nextFrost = Math.min(1000000, liveFrost + frostAdded);

      const hasPrivilegedRoleSync =
        (adminRole !== null &&
          (nextTier !== data.tier ||
            nextIsPro !== Boolean(data.isPro) ||
            nextThemes.length !== liveThemes.length ||
            nextBgs.length !== liveBgs.length ||
            nextRunners.length !== liveRunners.length)) ||
        (isAutoPlus && (existingTier === 'free' || (nextTier === 'plus' && nextThemes.length !== liveThemes.length)));

      const shouldClaimDaily = dailyDue && (coinsAdded > 0 || gemsAdded > 0 || (frostAdded - christmasGiftAdded) > 0);
      const shouldClaimMonthly = monthlyDue;

      if (!hasPrivilegedRoleSync && !shouldClaimDaily && !shouldClaimMonthly && !christmasGiftDue) {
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
          lastChristmasGiftDate: lastChristmas,
          coinsAdded: 0,
          gemsAdded: 0,
          frostAdded: 0,
          christmasGiftAdded: 0,
          notice: null,
        };
      }

      const updatePayload: Record<string, unknown> = {
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        tier: nextTier,
        isPro: nextIsPro,
        updatedAt: serverTimestamp(),
      };
      if (adminRole !== null || (isAutoPlus && nextTier === 'plus')) {
        updatePayload.unlockedThemes = nextThemes.slice(0, 50);
        updatePayload.unlockedBackgrounds = nextBgs.slice(0, 55);
        updatePayload.unlockedRunners = nextRunners.slice(0, 15);
      }
      if (shouldClaimDaily) {
        updatePayload.lastDailyTierDate = cleanDay;
        if (adminRole) {
          updatePayload.lastAdminBonusDate = cleanDay;
        }
      }
      if (shouldClaimMonthly) {
        updatePayload.lastMonthlyFrostDate = cleanMonth;
      }
      if (christmasGiftDue) {
        updatePayload.lastChristmasGiftDate = christmasGiftKey;
      }

      tx.update(userRef, updatePayload);

      const parts: string[] = [];
      if (nextCoins - liveCoins > 0) parts.push(`+${(nextCoins - liveCoins).toLocaleString()} Coins`);
      if (nextGems - liveGems > 0) parts.push(`+${nextGems - liveGems} Gems`);
      if (nextFrost - liveFrost > 0) parts.push(`+${nextFrost - liveFrost} Frost Coins`);

      const noticeTitle = christmasGiftDue
        ? 'Christmas Day Gift (Dec 25)'
        : adminRole === 'super-admin'
          ? 'Ultra Super Admin Daily Reward'
          : adminRole === 'executive-admin'
            ? 'Executive Admin Daily Reward'
            : nextTier === 'ultra'
              ? 'Ultra 5K Daily Reward'
              : nextTier === 'pro'
                ? 'Pro 4K Daily Reward'
                : 'Plus 1K Daily Reward';

      const notice = parts.length > 0 ? `${noticeTitle}: ${parts.join(' · ')} added!` : null;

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
        lastChristmasGiftDate: christmasGiftDue ? christmasGiftKey : lastChristmas,
        coinsAdded: nextCoins - liveCoins,
        gemsAdded: nextGems - liveGems,
        frostAdded: nextFrost - liveFrost,
        christmasGiftAdded,
        notice,
      };
    });
  } catch (error) {
    console.warn('Tier/Christmas daily claim skipped:', path, error);
    return emptyResult;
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
      activeTheme: VALID_THEMES.includes(updates.activeTheme) ? updates.activeTheme : 'blue-gold',
      activeBackground: VALID_BACKGROUNDS.includes(updates.activeBackground)
        ? updates.activeBackground
        : 'new-year-2027-gold-blue',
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
    const cleanName = typeof updates.displayName === 'string' ? updates.displayName.trim().slice(0, 40) : '';
    if (cleanName) {
      payload.displayName = cleanName;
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
      if (isPermissionDeniedError(err) || isMissingDocError(err)) {
        await auth.currentUser.getIdToken(true).catch(() => {});
        const providerLabel = auth.currentUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'backend';
        await loadOrCreateGoogleProfile(
          uid,
          auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Player',
          auth.currentUser.email,
          null,
          auth.currentUser.photoURL,
          providerLabel,
          true,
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
    spentCoins?: number;
    spentGems?: number;
    spentFrostCoins?: number;
    unlockedThemes: ThemeId[];
    unlockedBackgrounds: BackgroundId[];
    unlockedRunners: RunnerId[];
    unlockedGames?: PurchasableGameId[];
    unlockedBoardStyles?: BoardStyleId[];
    activeTheme: ThemeId;
    colorMode?: ColorMode;
    activeBackground: BackgroundId;
    activeRunner: RunnerId;
    activeBoardStyle?: BoardStyleId;
  },
): Promise<{
  coins: number;
  gems: number;
  frostCoins: number;
  unlockedThemes: ThemeId[];
  unlockedBackgrounds: BackgroundId[];
  unlockedRunners: RunnerId[];
  unlockedGames: PurchasableGameId[];
  unlockedBoardStyles: BoardStyleId[];
}> {
  const path = `users/${uid}`;
  const safeThemes = data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)).slice(0, 50);
  const safeBgs = data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)).slice(0, 55);
  const safeRunners = data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)).slice(0, 15);
  const safeGamesInput = (data.unlockedGames || [])
    .filter((g) => VALID_PURCHASABLE_GAMES.includes(g))
    .slice(0, 5);
  const safeBoardStylesInput = (data.unlockedBoardStyles || [])
    .filter((s) => VALID_BOARD_STYLES.includes(s))
    .slice(0, 10);

  const runUnlockTx = async () => {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('permission-denied: User profile missing');
      }
      const live = snap.data();
      const liveCoins = clampInt(live.coins, 0, 10000000);
      const liveGems = clampInt(live.gems, 0, 1000000);
      const liveFrost = clampInt(live.frostCoins ?? 0, 0, 1000000);

      const spentCoins = Math.max(0, Math.floor(data.spentCoins ?? 0));
      const spentGems = Math.max(0, Math.floor(data.spentGems ?? 0));
      const spentFrost = Math.max(0, Math.floor(data.spentFrostCoins ?? 0));

      const targetCoins = clampInt(data.coins, 0, 10000000);
      const targetGems = clampInt(data.gems, 0, 1000000);
      const targetFrost = clampInt(data.frostCoins, 0, 1000000);

      const nextCoins =
        spentCoins > 0
          ? Math.min(liveCoins, Math.max(0, liveCoins - spentCoins), targetCoins)
          : Math.min(liveCoins, targetCoins);
      const nextGems =
        spentGems > 0
          ? Math.min(liveGems, Math.max(0, liveGems - spentGems), targetGems)
          : Math.min(liveGems, targetGems);
      const nextFrost =
        spentFrost > 0
          ? Math.min(liveFrost, Math.max(0, liveFrost - spentFrost), targetFrost)
          : Math.min(liveFrost, targetFrost);

      const liveThemes = Array.isArray(live.unlockedThemes)
        ? (live.unlockedThemes.filter((t: unknown) => VALID_THEMES.includes(t as ThemeId)) as ThemeId[])
        : [...FREE_DEFAULT_THEMES];
      const liveBgs = Array.isArray(live.unlockedBackgrounds)
        ? (live.unlockedBackgrounds.filter((b: unknown) => VALID_BACKGROUNDS.includes(b as BackgroundId)) as BackgroundId[])
        : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
      const liveRunners = Array.isArray(live.unlockedRunners)
        ? (live.unlockedRunners.filter((r: unknown) => VALID_RUNNERS.includes(r as RunnerId)) as RunnerId[])
        : (['volt-sprinter'] as RunnerId[]);
      const liveGames = Array.isArray(live.unlockedGames)
        ? (live.unlockedGames.filter((g: unknown) => VALID_PURCHASABLE_GAMES.includes(g as PurchasableGameId)) as PurchasableGameId[])
        : ([] as PurchasableGameId[]);
      const liveStyles = Array.isArray(live.unlockedBoardStyles)
        ? (live.unlockedBoardStyles.filter((s: unknown) => VALID_BOARD_STYLES.includes(s as BoardStyleId)) as BoardStyleId[])
        : (['classic-wood'] as BoardStyleId[]);

      const mergedThemes = Array.from(new Set<ThemeId>([...liveThemes, ...safeThemes])).slice(0, 50);
      const mergedBgs = Array.from(new Set<BackgroundId>([...liveBgs, ...safeBgs])).slice(0, 55);
      const mergedRunners = Array.from(new Set<RunnerId>([...liveRunners, ...safeRunners])).slice(0, 15);
      const mergedGames = Array.from(new Set<PurchasableGameId>([...liveGames, ...safeGamesInput])).slice(0, 5);
      const mergedStyles = Array.from(new Set<BoardStyleId>([...liveStyles, ...safeBoardStylesInput])).slice(0, 10);

      const finalThemes = mergedThemes.length > 0 ? mergedThemes : [...FREE_DEFAULT_THEMES];
      const finalBgs: BackgroundId[] =
        mergedBgs.length > 0 ? mergedBgs : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface'];
      const finalRunners: RunnerId[] =
        mergedRunners.length > 0 ? mergedRunners : ['volt-sprinter'];
      const finalStyles: BoardStyleId[] =
        mergedStyles.length > 0 ? mergedStyles : ['classic-wood'];

      const payload: Record<string, unknown> = {
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedThemes: finalThemes,
        unlockedBackgrounds: finalBgs,
        unlockedRunners: finalRunners,
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
          ? data.activeBackground
          : 'new-year-2027-gold-blue',
        activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
        updatedAt: serverTimestamp(),
      };
      if (data.colorMode === 'dark' || data.colorMode === 'light') {
        payload.colorMode = data.colorMode;
      }
      if (data.unlockedGames !== undefined) {
        payload.unlockedGames = mergedGames;
      }
      if (data.unlockedBoardStyles !== undefined) {
        payload.unlockedBoardStyles = finalStyles;
      }
      if (data.activeBoardStyle && VALID_BOARD_STYLES.includes(data.activeBoardStyle)) {
        payload.activeBoardStyle = data.activeBoardStyle;
      }

      tx.update(userRef, payload);

      return {
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedThemes: finalThemes,
        unlockedBackgrounds: finalBgs,
        unlockedRunners: finalRunners,
        unlockedGames: mergedGames,
        unlockedBoardStyles: finalStyles,
      };
    });
  };

  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return {
        coins: clampInt(data.coins, 0, 10000000),
        gems: clampInt(data.gems, 0, 1000000),
        frostCoins: clampInt(data.frostCoins, 0, 1000000),
        unlockedThemes: safeThemes.length > 0 ? safeThemes : [...FREE_DEFAULT_THEMES],
        unlockedBackgrounds: safeBgs.length > 0 ? safeBgs : ['purple-gold-geo', 'clean-surface'],
        unlockedRunners: safeRunners.length > 0 ? safeRunners : ['volt-sprinter'],
        unlockedGames: safeGamesInput,
        unlockedBoardStyles: safeBoardStylesInput.length > 0 ? safeBoardStylesInput : ['classic-wood'],
      };
    }

    try {
      return await runUnlockTx();
    } catch (err) {
      if (isPermissionDeniedError(err) || isMissingDocError(err)) {
        await auth.currentUser.getIdToken(true).catch(() => {});
        const providerLabel = auth.currentUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'backend';
        await loadOrCreateGoogleProfile(
          uid,
          auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Player',
          auth.currentUser.email,
          null,
          auth.currentUser.photoURL,
          providerLabel,
          true,
        );
        return await runUnlockTx();
      }
      throw err;
    }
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
      const safeCurrent = currentThemes.length > 0 ? currentThemes : ([...FREE_DEFAULT_THEMES] as ThemeId[]);
      const nextThemes =
        nextTier === 'ultra'
          ? [...VALID_THEMES]
          : nextTier === 'pro'
            ? Array.from(new Set<ThemeId>([...PRO_DEFAULT_THEMES, ...safeCurrent])).slice(0, 50)
            : nextTier === 'plus'
              ? Array.from(new Set<ThemeId>([...PLUS_DEFAULT_THEMES, ...safeCurrent])).slice(0, 50)
              : Array.from(new Set<ThemeId>([...FREE_DEFAULT_THEMES, ...safeCurrent])).slice(0, 50);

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

export async function resetAllFirestoreAccountsProgress(
  forceAll = false,
): Promise<{ resetCount: number; leaderboardCleared: number }> {
  if (
    !auth.currentUser ||
    getVerifiedAdminRole(auth.currentUser.email, auth.currentUser.emailVerified) !== 'super-admin'
  ) {
    throw new Error('Only the Super Admin can reset all accounts.');
  }

  let resetCount = 0;
  let leaderboardCleared = 0;
  const freshLevels = normalizeGameLevels(null);
  const usersSnap = await getDocs(query(collection(db, 'users'), limit(500)));

  for (const userDoc of usersSnap.docs) {
    const data = userDoc.data();
    const targetUid = String(data.uid || userDoc.id);
    if (!forceAll && data.progressEpoch === CURRENT_PROGRESS_EPOCH) {
      continue;
    }

    const rawEmail = typeof data.email === 'string' && data.email.trim() ? data.email.trim() : '';
    const lowerEmail = rawEmail.toLowerCase();
    const targetIsSuper = lowerEmail === ADMIN_EMAIL;
    const targetIsExec = EXECUTIVE_ADMIN_EMAILS.includes(lowerEmail);
    const targetIsAutoPlus = AUTO_PLUS_EMAILS.includes(lowerEmail);

    const preservedTier: SubscriptionTier =
      typeof data.tier === 'string' &&
      (data.tier === 'free' || data.tier === 'plus' || data.tier === 'pro' || data.tier === 'ultra')
        ? data.tier
        : targetIsSuper
          ? 'ultra'
          : targetIsExec
            ? 'pro'
            : targetIsAutoPlus
              ? 'plus'
              : 'free';

    const starterThemes: ThemeId[] =
      targetIsSuper || preservedTier === 'ultra'
        ? [...VALID_THEMES]
        : targetIsExec || preservedTier === 'pro'
          ? [...PRO_DEFAULT_THEMES]
          : preservedTier === 'plus' || targetIsAutoPlus
            ? [...PLUS_DEFAULT_THEMES]
            : [...FREE_DEFAULT_THEMES];
    const starterBgs: BackgroundId[] = targetIsSuper
      ? [...VALID_BACKGROUNDS]
      : targetIsExec
        ? [...EXEC_DEFAULT_BACKGROUNDS]
        : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'];
    const starterRunners: RunnerId[] = targetIsSuper ? [...VALID_RUNNERS] : ['volt-sprinter'];

    const safeLang: LanguageCode =
      typeof data.language === 'string' && VALID_LANGUAGES.includes(data.language as LanguageCode)
        ? (data.language as LanguageCode)
        : 'en';
    const storedPic = sanitizeProfilePicture(
      typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
    );
    const isFrozen = typeof data.accountStopped === 'boolean' ? data.accountStopped : false;

    const resetDoc: Record<string, unknown> = {
      uid: targetUid,
      displayName: String(data.displayName || 'Player').trim().slice(0, 40) || 'Player',
      coins: 200,
      gems: 20,
      frostCoins: 0,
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
      gameLevels: freshLevels,
      activeTheme: 'blue-gold',
      colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
      activeBackground: 'new-year-2027-gold-blue',
      activeRunner: 'volt-sprinter',
      activeBoardStyle: 'classic-wood',
      language: safeLang,
      slideshowEnabled: Boolean(data.slideshowEnabled),
      slideshowIntervalSec: clampInt(data.slideshowIntervalSec ?? 20, 5, 300),
      unlockedThemes: starterThemes.slice(0, 50),
      unlockedBackgrounds: starterBgs.slice(0, 55),
      unlockedRunners: starterRunners.slice(0, 15),
      unlockedGames: [],
      unlockedBoardStyles: ['classic-wood'],
      tier: preservedTier,
      isPro: typeof data.isPro === 'boolean' ? data.isPro : preservedTier === 'pro' || preservedTier === 'ultra',
      proCoinsClaimed: false,
      accountStopped: isFrozen,
      progressEpoch: CURRENT_PROGRESS_EPOCH,
      createdAt: isFirestoreTimestamp(data.createdAt) ? data.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (rawEmail) resetDoc.email = rawEmail.slice(0, 120);
    if (storedPic) resetDoc.profilePicture = storedPic;
    if (isFrozen && typeof data.freezeReason === 'string' && data.freezeReason.trim()) {
      resetDoc.freezeReason = data.freezeReason.trim().slice(0, 200);
    }

    await setDoc(userDoc.ref, resetDoc);
    resetCount += 1;

    try {
      const progSnap = await getDocs(
        query(collection(db, `users/${targetUid}/progress`), limit(200)),
      );
      if (!progSnap.empty) {
        const batch = writeBatch(db);
        progSnap.docs.forEach((pd) => batch.delete(pd.ref));
        await batch.commit().catch(() => {});
      }
    } catch {
      // Non-blocking progress history cleanup
    }
  }

  try {
    const lbSnap = await getDocs(query(collection(db, 'leaderboard'), limit(500)));
    for (const lbDoc of lbSnap.docs) {
      const lbData = lbDoc.data();
      if (forceAll || (lbData.xp ?? 0) > 0 || (lbData.gamesWon ?? 0) > 0 || (lbData.coins ?? 200) !== 200) {
        await deleteDoc(lbDoc.ref).catch(() => {});
        leaderboardCleared += 1;
      }
    }
  } catch {
    // Non-blocking leaderboard sweep
  }

  if (forceAll) {
    try {
      const actSnap = await getDocs(query(collection(db, 'activity'), limit(300)));
      if (!actSnap.empty) {
        const batch = writeBatch(db);
        actSnap.docs.forEach((ad) => batch.delete(ad.ref));
        await batch.commit().catch(() => {});
      }
    } catch {
      // Non-blocking activity log cleanup
    }
  }

  return { resetCount, leaderboardCleared };
}

export interface ProgressDeltaInput {
  coinsDelta?: number;
  gemsDelta?: number;
  frostCoinsDelta?: number;
  xpDelta?: number;
  weeklyXpDelta?: number;
  christmasXpDelta?: number;
  gamesPlayedDelta?: number;
  gamesWonDelta?: number;
}

export async function recordGoogleProgress(
  profile: UserProfile,
  gameType: string,
  score: number,
  coinsEarned: number,
  gemsEarned: number,
  deltas?: ProgressDeltaInput,
): Promise<UserProfile | null> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return null;
  const userPath = `users/${profile.uid}`;
  const progressPath = `users/${profile.uid}/progress`;
  const today = new Date().toISOString().slice(0, 10);

  const runProgressTx = async (batchDeltas?: ProgressDeltaInput) => {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', profile.uid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('permission-denied: User profile missing');
      }
      const live = snap.data();
      const liveCoins = clampInt(live.coins, 0, 10000000);
      const liveGems = clampInt(live.gems, 0, 1000000);
      const liveFrost = clampInt(live.frostCoins ?? 0, 0, 1000000);
      const liveXp = clampInt(live.xp ?? 0, 0, 10000000);
      const liveWeeklyXp = clampInt(live.weeklyXp ?? 0, 0, 10000000);
      const liveChristmasXp = clampInt(live.christmasXp ?? 0, 0, 10000000);
      const livePlayed = clampInt(live.gamesPlayed ?? 0, 0, 1000000);
      const liveWon = clampInt(live.gamesWon ?? 0, 0, 1000000);
      const liveStreak = clampInt(live.streakDays ?? 1, 0, 36500);

      const safeCoins = batchDeltas && typeof batchDeltas.coinsDelta === 'number'
        ? Math.min(liveCoins + 2000, clampInt(liveCoins + Math.trunc(batchDeltas.coinsDelta), 0, 10000000))
        : Math.min(liveCoins + 2000, clampInt(profile.coins, 0, 10000000));
      const safeGems = batchDeltas && typeof batchDeltas.gemsDelta === 'number'
        ? Math.min(liveGems + 200, clampInt(liveGems + Math.trunc(batchDeltas.gemsDelta), 0, 1000000))
        : Math.min(liveGems + 200, clampInt(profile.gems, 0, 1000000));
      const safeFrost = batchDeltas && typeof batchDeltas.frostCoinsDelta === 'number'
        ? Math.min(liveFrost + 15, clampInt(liveFrost + Math.trunc(batchDeltas.frostCoinsDelta), 0, 1000000))
        : Math.min(liveFrost + 15, clampInt(profile.frostCoins, 0, 1000000));

      const nextXp = batchDeltas && typeof batchDeltas.xpDelta === 'number'
        ? clampInt(Math.max(liveXp + Math.max(0, Math.trunc(batchDeltas.xpDelta)), clampInt(profile.xp, 0, 10000000)), 0, 10000000)
        : clampInt(Math.max(liveXp, clampInt(profile.xp, 0, 10000000)), 0, 10000000);
      const nextWeeklyXp = batchDeltas && typeof batchDeltas.weeklyXpDelta === 'number'
        ? clampInt(Math.max(liveWeeklyXp + Math.max(0, Math.trunc(batchDeltas.weeklyXpDelta)), clampInt(profile.weeklyXp ?? 0, 0, 10000000)), 0, 10000000)
        : clampInt(Math.max(liveWeeklyXp, clampInt(profile.weeklyXp ?? 0, 0, 10000000)), 0, 10000000);
      const nextChristmasXp = batchDeltas && typeof batchDeltas.christmasXpDelta === 'number'
        ? clampInt(Math.max(liveChristmasXp + Math.max(0, Math.trunc(batchDeltas.christmasXpDelta)), clampInt(profile.christmasXp ?? 0, 0, 10000000)), 0, 10000000)
        : clampInt(Math.max(liveChristmasXp, clampInt(profile.christmasXp ?? 0, 0, 10000000)), 0, 10000000);
      const nextPlayed = batchDeltas && typeof batchDeltas.gamesPlayedDelta === 'number'
        ? clampInt(Math.max(livePlayed + Math.max(0, Math.trunc(batchDeltas.gamesPlayedDelta)), clampInt(profile.gamesPlayed, 0, 1000000)), 0, 1000000)
        : clampInt(Math.max(livePlayed + (gameType === 'xp-claim' || gameType === 'hint-spend' ? 0 : 1), clampInt(profile.gamesPlayed, 0, 1000000)), 0, 1000000);
      const nextWon = batchDeltas && typeof batchDeltas.gamesWonDelta === 'number'
        ? clampInt(Math.max(liveWon + Math.max(0, Math.trunc(batchDeltas.gamesWonDelta)), clampInt(profile.gamesWon, 0, 1000000)), 0, 1000000)
        : clampInt(Math.max(liveWon, clampInt(profile.gamesWon, 0, 1000000)), 0, 1000000);

      const liveLevels = normalizeGameLevels(live.gameLevels);
      const localLevels = normalizeGameLevels(profile.gameLevels);
      const mergedLevels = { ...liveLevels } as GameLevels;
      for (const k of Object.keys(localLevels) as Array<keyof GameLevels>) {
        mergedLevels[k] = Math.max(liveLevels[k] ?? 1, localLevels[k] ?? 1);
      }

      const liveMilestones = Array.isArray(live.claimedChristmasMilestones)
        ? live.claimedChristmasMilestones.filter((m): m is number => typeof m === 'number' && Number.isInteger(m))
        : [];
      const mergedMilestones = Array.from(
        new Set<number>([...liveMilestones, ...(Array.isArray(profile.claimedChristmasMilestones) ? profile.claimedChristmasMilestones.filter((m): m is number => typeof m === 'number' && Number.isInteger(m)) : [])]),
      ).slice(0, 10);

      const liveDailyDate = typeof live.lastDailyDate === 'string' ? live.lastDailyDate : '';
      const liveDaily =
        liveDailyDate === today && Array.isArray(live.dailyCompleted)
          ? live.dailyCompleted.filter((d): d is string => typeof d === 'string')
          : [];
      const localDailyDate = typeof profile.lastDailyDate === 'string' ? profile.lastDailyDate : '';
      const localDaily =
        (localDailyDate === today || !localDailyDate) && Array.isArray(profile.dailyCompleted)
          ? profile.dailyCompleted.filter((d): d is string => typeof d === 'string')
          : [];
      const mergedDaily = Array.from(new Set<string>([...liveDaily, ...localDaily])).slice(0, 10);
      const nextLastDailyDate = (localDailyDate || liveDailyDate || (mergedDaily.length > 0 ? today : '')).slice(0, 20);
      const liveWeeklyClaimKey =
        typeof live.lastWeeklyClaimKey === 'string' ? live.lastWeeklyClaimKey : '';
      const nextLastWeeklyClaimKey = (profile.lastWeeklyClaimKey || liveWeeklyClaimKey || '').slice(0, 24);
      const nextStreak = Math.max(liveStreak, clampInt(profile.streakDays, 0, 36500));

      tx.update(userRef, {
        coins: safeCoins,
        gems: safeGems,
        frostCoins: safeFrost,
        xp: nextXp,
        weeklyXp: nextWeeklyXp,
        lastWeeklyClaimKey: nextLastWeeklyClaimKey,
        christmasXp: nextChristmasXp,
        claimedChristmasMilestones: mergedMilestones,
        streakDays: nextStreak,
        lastDailyDate: nextLastDailyDate,
        dailyCompleted: mergedDaily,
        gamesPlayed: nextPlayed,
        gamesWon: nextWon,
        gameLevels: mergedLevels,
        updatedAt: serverTimestamp(),
      });

      return {
        ...profile,
        coins: safeCoins,
        gems: safeGems,
        frostCoins: safeFrost,
        xp: nextXp,
        weeklyXp: nextWeeklyXp,
        lastWeeklyClaimKey: nextLastWeeklyClaimKey,
        christmasXp: nextChristmasXp,
        claimedChristmasMilestones: mergedMilestones,
        streakDays: nextStreak,
        lastDailyDate: nextLastDailyDate,
        dailyCompleted: mergedDaily,
        gamesPlayed: nextPlayed,
        gamesWon: nextWon,
        gameLevels: mergedLevels,
      };
    });
  };

  try {
    let remCoins = deltas?.coinsDelta ?? 0;
    let remGems = deltas?.gemsDelta ?? 0;
    let remFrost = deltas?.frostCoinsDelta ?? 0;
    let firstPass = true;
    let syncedProfile: UserProfile = profile;

    do {
      const stepCoins = remCoins > 2000 ? 2000 : remCoins;
      const stepGems = remGems > 200 ? 200 : remGems;
      const stepFrost = remFrost > 15 ? 15 : remFrost;
      const stepDeltas: ProgressDeltaInput | undefined = deltas
        ? {
            coinsDelta: stepCoins,
            gemsDelta: stepGems,
            frostCoinsDelta: stepFrost,
            xpDelta: firstPass ? deltas.xpDelta : 0,
            weeklyXpDelta: firstPass ? deltas.weeklyXpDelta : 0,
            christmasXpDelta: firstPass ? deltas.christmasXpDelta : 0,
            gamesPlayedDelta: firstPass ? deltas.gamesPlayedDelta : 0,
            gamesWonDelta: firstPass ? deltas.gamesWonDelta : 0,
          }
        : undefined;

      try {
        syncedProfile = await runProgressTx(stepDeltas);
      } catch (err) {
        if (isPermissionDeniedError(err) || isMissingDocError(err)) {
          await auth.currentUser.getIdToken(true).catch(() => {});
          inFlightProfileLoads.delete(profile.uid);
          await loadOrCreateGoogleProfile(
            profile.uid,
            auth.currentUser.displayName || profile.displayName || 'Player',
            auth.currentUser.email || profile.email || null,
            null,
            auth.currentUser.photoURL,
            profile.authProvider === 'google' ? 'google' : 'backend',
            true,
          );
          syncedProfile = await runProgressTx(stepDeltas);
        } else {
          throw err;
        }
      }

      remCoins -= stepCoins;
      remGems -= stepGems;
      remFrost -= stepFrost;
      firstPass = false;
    } while (deltas && (remCoins > 0 || remGems > 0 || remFrost > 0));

    if (gameType !== 'xp-claim' && gameType !== 'hint-spend') {
      await addDoc(collection(db, progressPath), {
        uid: profile.uid,
        gameType: gameType.slice(0, 32),
        score: clampInt(score, 0, 1000000),
        coinsEarned: clampInt(coinsEarned, 0, 10000),
        gemsEarned: clampInt(gemsEarned, 0, 1000),
        dateKey: today,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

    await syncPublicLeaderboard(syncedProfile).catch(() => {});
    return syncedProfile;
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
    const isSuper =
      getVerifiedAdminRole(auth.currentUser.email, auth.currentUser.emailVerified) === 'super-admin';

    googleAccounts = await Promise.all(
      usersSnap.docs.map(async (d) => {
        const data = d.data();
        const updatedTs =
          typeof data.updatedAt?.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : typeof data.updatedAt === 'string'
              ? data.updatedAt
              : typeof data.updatedAt === 'number'
                ? new Date(data.updatedAt).toISOString()
                : undefined;
        let tier = normalizeTier(data.tier, data.isPro);
        const accEmail =
          typeof data.email === 'string' && data.email.trim() ? data.email.trim() : undefined;

        if (isSuper && accEmail && AUTO_PLUS_EMAILS.includes(accEmail.toLowerCase()) && tier === 'free') {
          try {
            const promoted = await setGoogleUserTierStatus(d.id, 'plus');
            tier = promoted.tier;
          } catch {
            // Non-blocking auto-promotion retry
          }
        }

        return {
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || 'Player'),
          email: accEmail,
          profilePicture: sanitizeProfilePicture(
            typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
          ),
          provider: 'google' as const,
          coins: clampInt(data.coins, 0, 10000000),
          gems: clampInt(data.gems, 0, 1000000),
          frostCoins: clampInt(data.frostCoins ?? 0, 0, 1000000),
          xp: clampInt(data.xp, 0, 10000000),
          gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000),
          gamesWon: clampInt(data.gamesWon, 0, 1000000),
          streakDays: clampInt(data.streakDays, 0, 36500),
          activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
          activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
            ? data.activeBackground
            : 'new-year-2027-gold-blue',
          tier,
          isPro: tier === 'pro' || tier === 'ultra' || Boolean(data.isPro),
          proCoinsClaimed: Boolean(data.proCoinsClaimed),
          accountStopped: Boolean(data.accountStopped),
          freezeReason: typeof data.freezeReason === 'string' ? data.freezeReason : undefined,
          updatedAt: updatedTs,
        };
      }),
    );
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

export function subscribeToUserProfile(
  uid: string,
  providerLabel: 'google' | 'backend',
  onProfile: (profile: UserProfile) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const data = snap.data();
      const currentAuthUser = auth.currentUser?.uid === uid ? auth.currentUser : null;
      const tokenEmail = currentAuthUser?.email || '';
      const emailVerified = Boolean(currentAuthUser?.emailVerified);
      const adminRole = getVerifiedAdminRole(tokenEmail, emailVerified);
      const safePic = sanitizeProfilePicture(
        typeof data.profilePicture === 'string' ? data.profilePicture : currentAuthUser?.photoURL,
      );
      const today = new Date().toISOString().slice(0, 10);
      const lastDate = typeof data.lastDailyDate === 'string' ? data.lastDailyDate : '';
      const dailyCompleted =
        lastDate && lastDate !== today
          ? []
          : Array.isArray(data.dailyCompleted)
            ? data.dailyCompleted.filter((item): item is string => typeof item === 'string').slice(0, 10)
            : [];

      const themes = Array.isArray(data.unlockedThemes)
        ? (Array.from(new Set(data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)))) as ThemeId[])
        : (['blue-gold'] as ThemeId[]);
      const bgs = Array.isArray(data.unlockedBackgrounds)
        ? (Array.from(new Set(data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)))) as BackgroundId[])
        : (['new-year-2027-gold-blue', 'clean-surface'] as BackgroundId[]);
      const runners = Array.isArray(data.unlockedRunners)
        ? (Array.from(new Set(data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)))) as RunnerId[])
        : (['volt-sprinter'] as RunnerId[]);
      const games = Array.isArray(data.unlockedGames)
        ? (Array.from(new Set(data.unlockedGames.filter((g) => VALID_PURCHASABLE_GAMES.includes(g)))) as PurchasableGameId[])
        : ([] as PurchasableGameId[]);
      const boardStyles = Array.isArray(data.unlockedBoardStyles)
        ? (Array.from(new Set(data.unlockedBoardStyles.filter((s) => VALID_BOARD_STYLES.includes(s)))) as BoardStyleId[])
        : (['classic-wood'] as BoardStyleId[]);

      const resolvedTier =
        adminRole === 'super-admin'
          ? 'ultra'
          : adminRole === 'executive-admin'
            ? 'pro'
            : normalizeTier(data.tier, data.isPro);

      onProfile({
        uid,
        displayName: String(data.displayName || currentAuthUser?.displayName || 'Player').trim().slice(0, 40) || 'Player',
        email:
          typeof data.email === 'string' && data.email.trim()
            ? data.email.trim().slice(0, 120)
            : tokenEmail || undefined,
        profilePicture: safePic,
        coins: clampInt(data.coins ?? 200, 0, 10000000),
        gems: clampInt(data.gems ?? 20, 0, 1000000),
        frostCoins: clampInt(data.frostCoins ?? 0, 0, 1000000),
        xp: clampInt(data.xp ?? 0, 0, 10000000),
        weeklyXp: clampInt(data.weeklyXp ?? 0, 0, 10000000),
        lastWeeklyClaimKey: typeof data.lastWeeklyClaimKey === 'string' ? data.lastWeeklyClaimKey.slice(0, 24) : '',
        christmasXp: clampInt(data.christmasXp ?? 0, 0, 10000000),
        claimedChristmasMilestones: Array.isArray(data.claimedChristmasMilestones)
          ? data.claimedChristmasMilestones.filter((m): m is number => typeof m === 'number' && Number.isInteger(m)).slice(0, 10)
          : [],
        streakDays: clampInt(data.streakDays ?? 1, 0, 36500),
        lastDailyDate: lastDate,
        dailyCompleted,
        gamesPlayed: clampInt(data.gamesPlayed ?? 0, 0, 1000000),
        gamesWon: clampInt(data.gamesWon ?? 0, 0, 1000000),
        gameLevels: normalizeGameLevels(data.gameLevels),
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
        colorMode: data.colorMode === 'light' || data.colorMode === 'dark' ? data.colorMode : 'dark',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground) ? data.activeBackground : 'new-year-2027-gold-blue',
        activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
        activeBoardStyle:
          typeof data.activeBoardStyle === 'string' && VALID_BOARD_STYLES.includes(data.activeBoardStyle as BoardStyleId)
            ? (data.activeBoardStyle as BoardStyleId)
            : 'classic-wood',
        language:
          typeof data.language === 'string' && VALID_LANGUAGES.includes(data.language as LanguageCode)
            ? (data.language as LanguageCode)
            : 'en',
        slideshowEnabled: Boolean(data.slideshowEnabled),
        slideshowIntervalSec: clampInt(data.slideshowIntervalSec ?? 20, 5, 300),
        unlockedThemes: themes.length > 0 ? themes : ['blue-gold'],
        unlockedBackgrounds: bgs.length > 0 ? bgs : ['new-year-2027-gold-blue', 'clean-surface'],
        unlockedRunners: runners.length > 0 ? runners : ['volt-sprinter'],
        unlockedGames: games,
        unlockedBoardStyles: boardStyles.length > 0 ? boardStyles : ['classic-wood'],
        tier: resolvedTier,
        isPro: resolvedTier === 'pro' || resolvedTier === 'ultra' || adminRole !== null,
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped) && adminRole === null,
        freezeReason: typeof data.freezeReason === 'string' ? data.freezeReason.slice(0, 200) : '',
        lastAdminBonusDate: typeof data.lastAdminBonusDate === 'string' ? data.lastAdminBonusDate : '',
        lastDailyTierDate: typeof data.lastDailyTierDate === 'string' ? data.lastDailyTierDate : '',
        lastMonthlyFrostDate: typeof data.lastMonthlyFrostDate === 'string' ? data.lastMonthlyFrostDate : '',
        lastChristmasGiftDate: typeof data.lastChristmasGiftDate === 'string' ? data.lastChristmasGiftDate : '',
        lastClaimedGiftId: typeof data.lastClaimedGiftId === 'string' ? data.lastClaimedGiftId : '',
        progressEpoch: typeof data.progressEpoch === 'string' ? data.progressEpoch : '',
        authProvider: providerLabel,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export function subscribeToNotifications(
  uid: string,
  onData: (items: UserNotification[]) => void,
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: UserNotification[] = snap.docs.map((d) => {
        const data = d.data();
        const ts =
          typeof data.createdAt?.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now();
        return {
          id: d.id,
          uid: String(data.uid || uid),
          type: (data.type || 'system') as NotificationType,
          title: String(data.title || 'Notification'),
          body: String(data.body || ''),
          read: Boolean(data.read),
          senderUid: typeof data.senderUid === 'string' ? data.senderUid : undefined,
          senderName: typeof data.senderName === 'string' ? data.senderName : undefined,
          roomCode: typeof data.roomCode === 'string' ? data.roomCode : undefined,
          timestamp: ts,
        };
      });
      onData(items);
    },
    (error) => {
      console.warn('Notifications listener error:', error);
    },
  );
}

export async function createUserNotification(
  targetUid: string,
  params: {
    type: NotificationType;
    title: string;
    body: string;
    senderUid?: string;
    senderName?: string;
    roomCode?: string;
  },
): Promise<void> {
  if (!auth.currentUser || !targetUid) return;
  const path = `users/${targetUid}/notifications`;
  try {
    const payload: Record<string, unknown> = {
      uid: targetUid,
      type: params.type,
      title: params.title.trim().slice(0, 80) || 'BrightMind Notice',
      body: params.body.trim().slice(0, 240) || 'Update available',
      read: false,
      createdAt: serverTimestamp(),
    };
    if (params.senderUid) payload.senderUid = params.senderUid;
    if (params.senderName) payload.senderName = params.senderName.trim().slice(0, 40);
    if (params.roomCode) {
      const cleanCode = params.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (cleanCode.length >= 4) payload.roomCode = cleanCode;
    }
    await addDoc(collection(db, path), payload);
  } catch {
    // Non-blocking notification delivery
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await updateDoc(doc(db, `users/${uid}/notifications`, notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds.slice(0, 40)) {
      batch.update(doc(db, `users/${uid}/notifications`, id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export async function deleteNotification(uid: string, notificationId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await deleteDoc(doc(db, `users/${uid}/notifications`, notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/notifications/${notificationId}`);
  }
}

export async function upsertArenaPresence(
  profile: UserProfile,
  inRoom = false,
  roomCode: string | null = null,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return;
  const path = `arenaPresence/${profile.uid}`;
  try {
    const cleanCode = roomCode ? roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) : '';
    const payload: Record<string, unknown> = {
      uid: profile.uid,
      displayName: profile.displayName.trim().slice(0, 40) || 'Player',
      activeTheme: VALID_THEMES.includes(profile.activeTheme) ? profile.activeTheme : 'blue-gold',
      xp: clampInt(profile.xp, 0, 10000000),
      tier: profile.tier || 'free',
      inRoom: Boolean(inRoom && cleanCode),
      roomCode: cleanCode,
      isOnline: !profile.accountStopped,
      updatedAt: serverTimestamp(),
    };
    const safePic = sanitizeProfilePicture(profile.profilePicture);
    if (safePic) payload.profilePicture = safePic;
    await setDoc(doc(db, 'arenaPresence', profile.uid), payload);
  } catch {
    // Non-blocking presence update
  }
}

export async function removeArenaPresence(uid: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await deleteDoc(doc(db, 'arenaPresence', uid));
  } catch {
    // Ignore on logout
  }
}

export function subscribeToArenaPresence(
  onData: (players: OnlinePlayerPresence[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'arenaPresence'), where('isOnline', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const list: OnlinePlayerPresence[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const updatedMs =
          typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : now;
        // Skip ghost tabs stale > 30 minutes
        if (now - updatedMs > 30 * 60 * 1000) continue;
        list.push({
          uid: String(data.uid || d.id),
          clientId: String(data.uid || d.id),
          displayName: String(data.displayName || 'Player'),
          profilePicture: sanitizeProfilePicture(
            typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
          ),
          theme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'blue-gold',
          xp: clampInt(data.xp ?? 0, 0, 10000000),
          tier: normalizeTier(data.tier),
          inRoom: Boolean(data.inRoom),
          roomCode: typeof data.roomCode === 'string' && data.roomCode ? data.roomCode : null,
          isOnline: Boolean(data.isOnline),
          updatedAt: updatedMs,
        });
      }
      onData(list);
    },
    (error) => {
      console.warn('Arena presence listener warning:', error);
    },
  );
}

function mapFirestoreArenaRoom(docId: string, data: Record<string, unknown>): FirestoreArenaRoom {
  const rawPlayers = Array.isArray(data.players) ? data.players : [];
  const players: FirestoreArenaPlayer[] = rawPlayers.slice(0, 4).map((p, idx) => {
    const obj = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    return {
      uid: String(obj.uid || ''),
      name: String(obj.name || `Player ${idx + 1}`),
      seatIdx: typeof obj.seatIdx === 'number' ? obj.seatIdx : idx,
      score: typeof obj.score === 'number' ? obj.score : 0,
      ready: Boolean(obj.ready),
      connected: obj.connected !== false,
      profilePicture: sanitizeProfilePicture(typeof obj.profilePicture === 'string' ? obj.profilePicture : undefined),
      theme: typeof obj.theme === 'string' ? obj.theme : undefined,
    };
  });
  return {
    roomCode: String(data.roomCode || docId),
    mode: String(data.mode || 'word-scramble') as ArenaMode,
    status: (data.status === 'playing' || data.status === 'finished' ? data.status : 'waiting'),
    hostUid: String(data.hostUid || ''),
    maxPlayers: clampInt(data.maxPlayers ?? 2, 2, 4),
    memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String).slice(0, 4) : [],
    players,
    roundIdx: clampInt(data.roundIdx ?? 0, 0, 50),
    rounds: Array.isArray(data.rounds) ? (data.rounds as Array<Record<string, unknown>>) : undefined,
    boardState:
      data.boardState && typeof data.boardState === 'object' && !Array.isArray(data.boardState)
        ? (data.boardState as Record<string, unknown>)
        : undefined,
    winnerUid: typeof data.winnerUid === 'string' ? data.winnerUid : null,
    winnerName: typeof data.winnerName === 'string' ? data.winnerName : null,
    updatedAt:
      typeof (data.updatedAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
        ? (data.updatedAt as { toMillis: () => number }).toMillis()
        : Date.now(),
  };
}

export function subscribeToWaitingArenaRooms(
  onData: (rooms: FirestoreArenaRoom[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'arenaRooms'), where('status', '==', 'waiting'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapFirestoreArenaRoom(d.id, d.data())));
    },
    (error) => {
      console.warn('Waiting rooms listener warning:', error);
    },
  );
}

export function subscribeToFirestoreArenaRoom(
  roomCode: string,
  onRoom: (room: FirestoreArenaRoom | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'arenaRooms', roomCode),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(mapFirestoreArenaRoom(snap.id, snap.data()));
    },
    (error) => {
      console.warn('Room snapshot warning:', error);
    },
  );
}

export async function createFirestoreArenaRoom(
  profile: UserProfile,
  mode: ArenaMode,
  maxPlayers = 2,
): Promise<FirestoreArenaRoom> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) {
    throw new Error('Sign in with Google or an online account to create a cloud room.');
  }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let roomCode = '';
  for (let i = 0; i < 6; i++) {
    roomCode += chars[Math.floor(Math.random() * chars.length)];
  }
  const clampedMax = Math.min(4, Math.max(2, Math.floor(maxPlayers)));
  const hostPlayer: FirestoreArenaPlayer = {
    uid: profile.uid,
    name: profile.displayName.trim().slice(0, 40) || 'Player',
    seatIdx: 0,
    score: 0,
    ready: true,
    connected: true,
    ...(sanitizeProfilePicture(profile.profilePicture) ? { profilePicture: sanitizeProfilePicture(profile.profilePicture) } : {}),
    theme: profile.activeTheme,
  };
  const payload = {
    roomCode,
    mode,
    status: 'waiting' as const,
    hostUid: profile.uid,
    maxPlayers: clampedMax,
    memberUids: [profile.uid],
    players: [hostPlayer],
    roundIdx: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'arenaRooms', roomCode), payload);
    return {
      roomCode,
      mode,
      status: 'waiting',
      hostUid: profile.uid,
      maxPlayers: clampedMax,
      memberUids: [profile.uid],
      players: [hostPlayer],
      roundIdx: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `arenaRooms/${roomCode}`);
  }
}

export async function joinFirestoreArenaRoom(
  roomCode: string,
  profile: UserProfile,
): Promise<FirestoreArenaRoom> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) {
    throw new Error('Sign in to join this room.');
  }
  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (cleanCode.length < 4) throw new Error('Enter a valid room code.');
  const roomRef = doc(db, 'arenaRooms', cleanCode);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error(`Room ${cleanCode} was not found.`);
      const room = mapFirestoreArenaRoom(snap.id, snap.data());
      if (room.memberUids.includes(profile.uid)) return room;
      if (room.status !== 'waiting') throw new Error('This match has already started.');
      if (room.memberUids.length >= room.maxPlayers) throw new Error('This room is already full.');
      const nextPlayer: FirestoreArenaPlayer = {
        uid: profile.uid,
        name: profile.displayName.trim().slice(0, 40) || 'Player',
        seatIdx: room.players.length,
        score: 0,
        ready: true,
        connected: true,
        ...(sanitizeProfilePicture(profile.profilePicture) ? { profilePicture: sanitizeProfilePicture(profile.profilePicture) } : {}),
        theme: profile.activeTheme,
      };
      const nextMemberUids = [...room.memberUids, profile.uid];
      const nextPlayers = [...room.players, nextPlayer];
      tx.update(roomRef, {
        memberUids: nextMemberUids,
        players: nextPlayers,
        updatedAt: serverTimestamp(),
      });
      return {
        ...room,
        memberUids: nextMemberUids,
        players: nextPlayers,
      };
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Room ') || error.message.includes('already'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `arenaRooms/${cleanCode}`);
  }
}

export async function updateFirestoreArenaRoom(
  roomCode: string,
  patch: Partial<{
    status: 'waiting' | 'playing' | 'finished';
    players: FirestoreArenaPlayer[];
    roundIdx: number;
    rounds: Array<Record<string, unknown>>;
    boardState: Record<string, unknown>;
    winnerUid: string;
    winnerName: string;
  }>,
): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'arenaRooms', roomCode), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `arenaRooms/${roomCode}`);
  }
}

export async function leaveFirestoreArenaRoom(roomCode: string, uid: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const roomRef = doc(db, 'arenaRooms', roomCode);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return;
    const room = mapFirestoreArenaRoom(snap.id, snap.data());
    if (room.status === 'finished') {
      if (room.hostUid === uid || room.memberUids.length <= 1) {
        await deleteDoc(roomRef).catch(() => {});
      }
      return;
    }
    const remainingMembers = room.memberUids.filter((id) => id !== uid);
    const remainingPlayers = room.players.filter((p) => p.uid !== uid);
    if (remainingMembers.length === 0 || room.hostUid === uid) {
      await deleteDoc(roomRef);
      return;
    }
    const updateData: Record<string, unknown> = {
      memberUids: remainingMembers,
      players: remainingPlayers,
      updatedAt: serverTimestamp(),
    };
    if (room.status === 'playing' && remainingPlayers.length === 1) {
      updateData.status = 'finished';
      updateData.winnerUid = remainingPlayers[0].uid;
      updateData.winnerName = remainingPlayers[0].name;
    }
    await updateDoc(roomRef, updateData);
  } catch {
    // Non-blocking room exit
  }
}

export function subscribeToLobbyMessages(
  onData: (messages: FirestoreArenaMessage[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'arenaMessages'),
    where('roomCode', '==', 'LOBBY'),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomCode: String(data.roomCode || 'LOBBY'),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            senderPicture: sanitizeProfilePicture(
              typeof data.senderPicture === 'string' ? data.senderPicture : undefined,
            ),
            text: String(data.text || ''),
            timestamp:
              typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now(),
          };
        })
        .reverse();
      onData(list);
    },
    (error) => {
      console.warn('Lobby chat listener warning:', error);
    },
  );
}

export async function sendLobbyMessage(profile: UserProfile, text: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return;
  const payload: Record<string, unknown> = {
    roomCode: 'LOBBY',
    senderUid: profile.uid,
    senderName: profile.displayName.trim().slice(0, 40) || 'Player',
    text: text.trim().slice(0, 280),
    createdAt: serverTimestamp(),
  };
  const safePic = sanitizeProfilePicture(profile.profilePicture);
  if (safePic) payload.senderPicture = safePic;
  try {
    await addDoc(collection(db, 'arenaMessages'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'arenaMessages');
  }
}

export function subscribeToRoomMessages(
  roomCode: string,
  onData: (messages: FirestoreArenaMessage[]) => void,
): Unsubscribe {
  const path = `arenaRooms/${roomCode}/messages`;
  const q = query(
    collection(db, path),
    where('roomCode', '==', roomCode),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomCode: String(data.roomCode || roomCode),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            senderPicture: sanitizeProfilePicture(
              typeof data.senderPicture === 'string' ? data.senderPicture : undefined,
            ),
            text: String(data.text || ''),
            timestamp:
              typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now(),
          };
        })
        .reverse();
      onData(list);
    },
    (error) => {
      console.warn('Room chat listener warning:', error);
    },
  );
}

export async function sendRoomMessage(
  roomCode: string,
  profile: UserProfile,
  text: string,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) return;
  const path = `arenaRooms/${roomCode}/messages`;
  const payload: Record<string, unknown> = {
    roomCode,
    senderUid: profile.uid,
    senderName: profile.displayName.trim().slice(0, 40) || 'Player',
    text: text.trim().slice(0, 280),
    createdAt: serverTimestamp(),
  };
  const safePic = sanitizeProfilePicture(profile.profilePicture);
  if (safePic) payload.senderPicture = safePic;
  try {
    await addDoc(collection(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchDiscoverablePlayers(): Promise<LeaderboardEntry[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      orderBy('xp', 'desc'),
      limit(50),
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
  } catch {
    return [];
  }
}

export function getFriendshipPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function subscribeToFriendships(
  uid: string,
  onData: (items: FriendshipRecord[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'friendships'),
    where('memberUids', 'array-contains', uid),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendshipRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const members = Array.isArray(data.memberUids) ? data.memberUids.map(String) : [];
        return {
          pairId: String(data.pairId || d.id),
          memberUids: [members[0] || '', members[1] || ''] as [string, string],
          requesterUid: String(data.requesterUid || ''),
          recipientUid: String(data.recipientUid || ''),
          requesterName: String(data.requesterName || 'Player'),
          recipientName: String(data.recipientName || 'Player'),
          requesterPicture: sanitizeProfilePicture(
            typeof data.requesterPicture === 'string' ? data.requesterPicture : undefined,
          ),
          recipientPicture: sanitizeProfilePicture(
            typeof data.recipientPicture === 'string' ? data.recipientPicture : undefined,
          ),
          status:
            data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending',
          createdAt:
            typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now(),
          updatedAt:
            typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : Date.now(),
        };
      });
      onData(list.sort((a, b) => b.updatedAt - a.updatedAt));
    },
    (error) => {
      console.warn('Friendships listener warning:', error);
    },
  );
}

export async function sendFriendRequest(
  me: UserProfile,
  target: { uid: string; displayName: string; profilePicture?: string },
): Promise<FriendshipRecord> {
  if (!auth.currentUser || auth.currentUser.uid !== me.uid) {
    throw new Error('Sign in with a cloud account to add friends.');
  }
  if (!target.uid || target.uid === me.uid) {
    throw new Error('Cannot send a friend request to yourself.');
  }
  const pairId = getFriendshipPairId(me.uid, target.uid);
  const friendRef = doc(db, 'friendships', pairId);
  const memberUids: [string, string] =
    me.uid < target.uid ? [me.uid, target.uid] : [target.uid, me.uid];

  const existing = await getDoc(friendRef).catch(() => null);
  if (existing && existing.exists()) {
    const data = existing.data();
    if (data.status === 'accepted') {
      throw new Error('You are already friends with this player.');
    }
    if (data.status === 'pending') {
      throw new Error('A friend request is already pending.');
    }
    // Clear declined record so a fresh request can be sent by either side
    await deleteDoc(friendRef);
  }

  const reqPic = sanitizeProfilePicture(me.profilePicture);
  const recPic = sanitizeProfilePicture(target.profilePicture);
  const payload: Record<string, unknown> = {
    pairId,
    memberUids,
    requesterUid: me.uid,
    recipientUid: target.uid,
    requesterName: me.displayName.trim().slice(0, 40) || 'Player',
    recipientName: target.displayName.trim().slice(0, 40) || 'Player',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (reqPic) payload.requesterPicture = reqPic;
  if (recPic) payload.recipientPicture = recPic;

  await setDoc(friendRef, payload);

  await createUserNotification(target.uid, {
    type: 'friend_request',
    title: `Friend Request from ${me.displayName}`,
    body: `${me.displayName} wants to add you as a friend in BrightMind.`,
    senderUid: me.uid,
    senderName: me.displayName,
  }).catch(() => {});

  return {
    pairId,
    memberUids,
    requesterUid: me.uid,
    recipientUid: target.uid,
    requesterName: String(payload.requesterName),
    recipientName: String(payload.recipientName),
    requesterPicture: reqPic,
    recipientPicture: recPic,
    status: 'pending',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function respondToFriendRequest(
  pairId: string,
  accept: boolean,
  me: UserProfile,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== me.uid) return;
  const friendRef = doc(db, 'friendships', pairId);
  const snap = await getDoc(friendRef);
  if (!snap.exists()) return;
  const data = snap.data();
  const myPic = sanitizeProfilePicture(me.profilePicture);
  const patch: Record<string, unknown> = {
    status: accept ? 'accepted' : 'declined',
    recipientName: me.displayName.trim().slice(0, 40) || data.recipientName || 'Player',
    updatedAt: serverTimestamp(),
  };
  if (myPic) patch.recipientPicture = myPic;
  await updateDoc(friendRef, patch);

  if (accept && typeof data.requesterUid === 'string') {
    await createUserNotification(data.requesterUid, {
      type: 'friend_request',
      title: `${me.displayName} accepted your friend request`,
      body: `You can now chat and gift Frost Coins with ${me.displayName}.`,
      senderUid: me.uid,
      senderName: me.displayName,
    }).catch(() => {});
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  if (!auth.currentUser) return;
  await deleteDoc(doc(db, 'friendships', pairId));
}

export function subscribeToFriendMessages(
  pairId: string,
  onData: (messages: FriendMessage[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, `friendships/${pairId}/messages`),
    where('pairId', '==', pairId),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            pairId: String(data.pairId || pairId),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            senderPicture: sanitizeProfilePicture(
              typeof data.senderPicture === 'string' ? data.senderPicture : undefined,
            ),
            text: String(data.text || ''),
            timestamp:
              typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now(),
          };
        })
        .reverse();
      onData(list);
    },
    (error) => {
      console.warn('Friend chat listener warning:', error);
    },
  );
}

export async function sendFriendMessage(
  pairId: string,
  me: UserProfile,
  recipientUid: string,
  text: string,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== me.uid) {
    throw new Error('Sign in with a cloud account to chat with friends.');
  }
  const cleanText = text.trim().slice(0, 280);
  if (!cleanText) return;
  const payload: Record<string, unknown> = {
    pairId,
    senderUid: me.uid,
    senderName: me.displayName.trim().slice(0, 40) || 'Player',
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  const safePic = sanitizeProfilePicture(me.profilePicture);
  if (safePic) payload.senderPicture = safePic;

  await addDoc(collection(db, `friendships/${pairId}/messages`), payload);

  await createUserNotification(recipientUid, {
    type: 'friend_message',
    title: `Message from ${me.displayName}`,
    body: cleanText.slice(0, 140),
    senderUid: me.uid,
    senderName: me.displayName,
  }).catch(() => {});
}

export function subscribeToFrostTransfers(
  uid: string,
  onData: (incoming: FrostTransferRecord[], sent: FrostTransferRecord[]) => void,
): Unsubscribe {
  let incomingList: FrostTransferRecord[] = [];
  let sentList: FrostTransferRecord[] = [];

  const mapDoc = (id: string, data: Record<string, unknown>): FrostTransferRecord => ({
    transferId: String(data.transferId || id),
    fromUid: String(data.fromUid || ''),
    fromName: String(data.fromName || 'Friend'),
    toUid: String(data.toUid || ''),
    toName: String(data.toName || 'Friend'),
    amount: clampInt(data.amount ?? 1, 1, 100),
    note: typeof data.note === 'string' ? data.note : undefined,
    status: data.status === 'claimed' ? 'claimed' : 'pending',
    createdAt:
      typeof (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
        ? (data.createdAt as { toMillis: () => number }).toMillis()
        : Date.now(),
    claimedAt:
      typeof (data.claimedAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
        ? (data.claimedAt as { toMillis: () => number }).toMillis()
        : undefined,
  });

  const emit = () => {
    onData(
      [...incomingList].sort((a, b) => b.createdAt - a.createdAt),
      [...sentList].sort((a, b) => b.createdAt - a.createdAt),
    );
  };

  const qIn = query(collection(db, 'frostTransfers'), where('toUid', '==', uid), limit(30));
  const qOut = query(collection(db, 'frostTransfers'), where('fromUid', '==', uid), limit(30));

  const unsubIn = onSnapshot(
    qIn,
    (snap) => {
      incomingList = snap.docs.map((d) => mapDoc(d.id, d.data()));
      emit();
    },
    (error) => console.warn('Incoming frost transfers listener warning:', error),
  );
  const unsubOut = onSnapshot(
    qOut,
    (snap) => {
      sentList = snap.docs.map((d) => mapDoc(d.id, d.data()));
      emit();
    },
    (error) => console.warn('Outgoing frost transfers listener warning:', error),
  );

  return () => {
    unsubIn();
    unsubOut();
  };
}

export async function sendFrostCoinsToFriend(
  me: UserProfile,
  target: { uid: string; displayName: string },
  amount: number,
  note?: string,
): Promise<{ newFrostCoins: number; transfer: FrostTransferRecord }> {
  if (!auth.currentUser || auth.currentUser.uid !== me.uid) {
    throw new Error('Sign in with a cloud account to send Frost Coins.');
  }
  const safeAmount = Math.min(100, Math.max(1, Math.floor(amount)));
  if (me.frostCoins < safeAmount) {
    throw new Error(`Need at least ${safeAmount} Frost Coins.`);
  }
  const transferRef = doc(collection(db, 'frostTransfers'));
  const transferId = transferRef.id;
  const userRef = doc(db, 'users', me.uid);
  const cleanNote = (note || '').trim().slice(0, 120);

  const newFrostCoins = await runTransaction(db, async (tx) => {
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists()) throw new Error('Account profile not found.');
    const uData = uSnap.data();
    const liveFrost = clampInt(uData.frostCoins ?? 0, 0, 1000000);
    if (liveFrost < safeAmount) {
      throw new Error(`Not enough Frost Coins (${liveFrost} available).`);
    }
    const remainingFrost = liveFrost - safeAmount;
    const payload: Record<string, unknown> = {
      transferId,
      fromUid: me.uid,
      fromName: me.displayName.trim().slice(0, 40) || 'Player',
      toUid: target.uid,
      toName: target.displayName.trim().slice(0, 40) || 'Friend',
      amount: safeAmount,
      status: 'pending',
      createdAt: serverTimestamp(),
    };
    if (cleanNote) payload.note = cleanNote;

    tx.update(userRef, {
      frostCoins: remainingFrost,
      updatedAt: serverTimestamp(),
    });
    tx.set(transferRef, payload);
    return remainingFrost;
  });

  await createUserNotification(target.uid, {
    type: 'frost_gift',
    title: `${me.displayName} sent +${safeAmount} Frost Coins!`,
    body: cleanNote
      ? `Open Friends to claim +${safeAmount} Frost Coins: "${cleanNote}"`
      : `Open Friends to claim your +${safeAmount} Frost Coin gift from ${me.displayName}!`,
    senderUid: me.uid,
    senderName: me.displayName,
  }).catch(() => {});

  return {
    newFrostCoins,
    transfer: {
      transferId,
      fromUid: me.uid,
      fromName: me.displayName,
      toUid: target.uid,
      toName: target.displayName,
      amount: safeAmount,
      note: cleanNote || undefined,
      status: 'pending',
      createdAt: Date.now(),
    },
  };
}

export async function claimFrostCoinGift(
  uid: string,
  transferId: string,
): Promise<{ newFrostCoins: number; amount: number; fromName: string }> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in with your cloud account to claim gifts.');
  }
  const transferRef = doc(db, 'frostTransfers', transferId);
  const userRef = doc(db, 'users', uid);

  return await runTransaction(db, async (tx) => {
    const tSnap = await tx.get(transferRef);
    const uSnap = await tx.get(userRef);
    if (!tSnap.exists()) throw new Error('Gift transfer not found.');
    if (!uSnap.exists()) throw new Error('User profile not found.');

    const tData = tSnap.data();
    const uData = uSnap.data();
    if (tData.toUid !== uid) throw new Error('This gift belongs to another account.');
    if (tData.status !== 'pending') throw new Error('This gift has already been claimed.');

    const amount = clampInt(tData.amount ?? 0, 1, 100);
    const liveFrost = clampInt(uData.frostCoins ?? 0, 0, 1000000);
    const nextFrost = Math.min(1000000, liveFrost + amount);

    tx.update(transferRef, {
      status: 'claimed',
      claimedAt: serverTimestamp(),
    });
    tx.update(userRef, {
      frostCoins: nextFrost,
      lastClaimedGiftId: transferId,
      updatedAt: serverTimestamp(),
    });

    return {
      newFrostCoins: nextFrost,
      amount,
      fromName: String(tData.fromName || 'Friend'),
    };
  });
}


