import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  addDoc,
  collection,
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
import type {
  ActivityLogItem,
  AdminAccountSummary,
  AdminRole,
  BackgroundId,
  ColorMode,
  GameLevels,
  LeaderboardEntry,
  RunnerId,
  ThemeId,
  UserProfile,
} from './types/app';

export const ADMIN_EMAIL = 'mikelads14@gmail.com';
export const EXECUTIVE_ADMIN_EMAILS = ['amarads13@gmail.com', 'amaraads13@gmail.com'];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

const VALID_THEMES: ThemeId[] = [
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
];
const VALID_BACKGROUNDS: BackgroundId[] = [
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

export const ALL_THEME_IDS: ThemeId[] = [...VALID_THEMES];
export const ALL_BACKGROUND_IDS: BackgroundId[] = [...VALID_BACKGROUNDS];
export const ALL_RUNNER_IDS: RunnerId[] = [...VALID_RUNNERS];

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

export function sanitizeProfilePicture(pic?: string | null): string | undefined {
  if (!pic || typeof pic !== 'string' || pic.length > 300) return undefined;
  if (
    /^avatar:[a-z0-9-]+$/.test(pic) ||
    /^\/api\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(pic) ||
    /^https:\/\/.+$/.test(pic)
  ) {
    return pic;
  }
  return undefined;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.min(max, Math.max(min, n));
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
  };
}

export async function loadOrCreateGoogleProfile(
  uid: string,
  fallbackDisplayName: string,
  email: string | null,
  seedFromLocal?: UserProfile | null,
  photoURL?: string | null,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const authEmail = auth.currentUser?.email || email || '';
  const cleanEmail = authEmail ? authEmail.slice(0, 120) : undefined;
  const adminRole = getVerifiedAdminRole(authEmail, auth.currentUser?.emailVerified);
  const safeGooglePhoto = sanitizeProfilePicture(photoURL || auth.currentUser?.photoURL);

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
            ? data.dailyCompleted.slice(0, 10)
            : [];

      const missingRequired =
        typeof data.uid !== 'string' ||
        typeof data.displayName !== 'string' ||
        typeof data.coins !== 'number' ||
        typeof data.gems !== 'number' ||
        typeof data.xp !== 'number' ||
        typeof data.streakDays !== 'number' ||
        !Array.isArray(data.dailyCompleted) ||
        typeof data.gamesPlayed !== 'number' ||
        typeof data.gamesWon !== 'number' ||
        !VALID_THEMES.includes(data.activeTheme) ||
        !VALID_BACKGROUNDS.includes(data.activeBackground) ||
        !Array.isArray(data.unlockedThemes) ||
        data.unlockedThemes.length === 0 ||
        !Array.isArray(data.unlockedBackgrounds) ||
        data.unlockedBackgrounds.length === 0 ||
        !data.createdAt;

      if (missingRequired && auth.currentUser?.uid === uid && auth.currentUser?.emailVerified) {
        const repairPayload: Record<string, unknown> = {
          uid,
          displayName: String(data.displayName || fallbackDisplayName || 'Player').slice(0, 40),
          dailyCompleted: Array.isArray(data.dailyCompleted) ? data.dailyCompleted.slice(0, 10) : [],
          gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000),
          gamesWon: clampInt(data.gamesWon, 0, 1000000),
          activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
          activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
            ? data.activeBackground
            : 'purple-gold-geo',
          unlockedThemes:
            Array.isArray(data.unlockedThemes) && data.unlockedThemes.length > 0
              ? data.unlockedThemes.filter((t: unknown) => VALID_THEMES.includes(t as ThemeId)).slice(0, 18)
              : ['purple-gold'],
          unlockedBackgrounds:
            Array.isArray(data.unlockedBackgrounds) && data.unlockedBackgrounds.length > 0
              ? data.unlockedBackgrounds.filter((b: unknown) => VALID_BACKGROUNDS.includes(b as BackgroundId)).slice(0, 22)
              : ['purple-gold-geo', 'clean-surface'],
          updatedAt: serverTimestamp(),
        };
        if (!data.createdAt) {
          repairPayload.createdAt = serverTimestamp();
        }
        if (cleanEmail && data.email !== cleanEmail) {
          repairPayload.email = cleanEmail;
        }
        await updateDoc(userRef, repairPayload).catch(() => {});
      } else if (
        cleanEmail &&
        data.email !== cleanEmail &&
        auth.currentUser?.uid === uid &&
        auth.currentUser?.emailVerified
      ) {
        await updateDoc(userRef, { email: cleanEmail, updatedAt: serverTimestamp() }).catch(() => {});
      }

      const existingThemes = Array.isArray(data.unlockedThemes)
        ? (data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)) as ThemeId[])
        : (['purple-gold'] as ThemeId[]);
      const existingBgs = Array.isArray(data.unlockedBackgrounds)
        ? (data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)) as BackgroundId[])
        : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
      const existingRunners = Array.isArray(data.unlockedRunners)
        ? (data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)) as RunnerId[])
        : (['volt-sprinter'] as RunnerId[]);

      const unlockedThemes =
        adminRole === 'super-admin'
          ? [...VALID_THEMES]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<ThemeId>([...EXEC_DEFAULT_THEMES, ...existingThemes]))
            : existingThemes;

      const unlockedBackgrounds =
        adminRole === 'super-admin'
          ? [...VALID_BACKGROUNDS]
          : adminRole === 'executive-admin'
            ? Array.from(new Set<BackgroundId>([...EXEC_DEFAULT_BACKGROUNDS, ...existingBgs]))
            : existingBgs;

      const unlockedRunners =
        adminRole === 'super-admin'
          ? [...VALID_RUNNERS]
          : existingRunners.length > 0
            ? existingRunners
            : (['volt-sprinter'] as RunnerId[]);

      const storedPic = sanitizeProfilePicture(
        typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
      );

      return {
        uid,
        displayName: String(data.displayName || fallbackDisplayName).slice(0, 40),
        email: cleanEmail,
        profilePicture: storedPic || safeGooglePhoto,
        coins: clampInt(data.coins, 0, 10000000),
        gems: clampInt(data.gems, 0, 1000000),
        xp: clampInt(data.xp, 0, 10000000),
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
        unlockedThemes,
        unlockedBackgrounds,
        unlockedRunners,
        isPro: Boolean(data.isPro) || adminRole !== null,
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped) && adminRole === null,
        lastAdminBonusDate:
          typeof data.lastAdminBonusDate === 'string' ? data.lastAdminBonusDate : '',
        authProvider: 'google',
      };
    }

    const cleanName = (seedFromLocal?.displayName || fallbackDisplayName || 'Player')
      .trim()
      .slice(0, 40);
    const unlockedThemes =
      adminRole === 'super-admin'
        ? [...VALID_THEMES]
        : adminRole === 'executive-admin'
          ? [...EXEC_DEFAULT_THEMES]
          : seedFromLocal?.unlockedThemes?.length
            ? seedFromLocal.unlockedThemes.slice(0, 15)
            : (['purple-gold'] as ThemeId[]);
    const unlockedBackgrounds =
      adminRole === 'super-admin'
        ? [...VALID_BACKGROUNDS]
        : adminRole === 'executive-admin'
          ? [...EXEC_DEFAULT_BACKGROUNDS]
          : seedFromLocal?.unlockedBackgrounds?.length
            ? seedFromLocal.unlockedBackgrounds.slice(0, 20)
            : (['purple-gold-geo', 'clean-surface'] as BackgroundId[]);
    const unlockedRunners =
      adminRole === 'super-admin'
        ? [...VALID_RUNNERS]
        : seedFromLocal?.unlockedRunners?.length
          ? seedFromLocal.unlockedRunners.slice(0, 12)
          : (['volt-sprinter'] as RunnerId[]);

    const initialPic =
      sanitizeProfilePicture(seedFromLocal?.profilePicture) || safeGooglePhoto;

    const newProfile: Record<string, unknown> = {
      uid,
      displayName: cleanName || 'Player',
      coins: seedFromLocal ? clampInt(seedFromLocal.coins, 0, 10000000) : 200,
      gems: seedFromLocal ? clampInt(seedFromLocal.gems, 0, 1000000) : 20,
      xp: seedFromLocal ? clampInt(seedFromLocal.xp, 0, 10000000) : 0,
      streakDays: seedFromLocal ? clampInt(seedFromLocal.streakDays, 1, 36500) : 1,
      lastDailyDate: seedFromLocal?.lastDailyDate?.slice(0, 20) || '',
      dailyCompleted: (seedFromLocal?.dailyCompleted || []).slice(0, 10),
      gamesPlayed: seedFromLocal ? clampInt(seedFromLocal.gamesPlayed, 0, 1000000) : 0,
      gamesWon: seedFromLocal ? clampInt(seedFromLocal.gamesWon, 0, 1000000) : 0,
      gameLevels: normalizeGameLevels(seedFromLocal?.gameLevels),
      activeTheme: seedFromLocal?.activeTheme || ('purple-gold' as ThemeId),
      colorMode: seedFromLocal?.colorMode || ('dark' as ColorMode),
      activeBackground: seedFromLocal?.activeBackground || ('purple-gold-geo' as BackgroundId),
      activeRunner: seedFromLocal?.activeRunner || ('volt-sprinter' as RunnerId),
      unlockedThemes,
      unlockedBackgrounds,
      unlockedRunners,
      isPro: adminRole !== null,
      proCoinsClaimed: false,
      accountStopped: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanEmail && auth.currentUser?.emailVerified) {
      newProfile.email = cleanEmail;
    }
    if (initialPic) {
      newProfile.profilePicture = initialPic;
    }

    await setDoc(userRef, newProfile);
    const builtProfile: UserProfile = {
      uid,
      displayName: cleanName || 'Player',
      email: cleanEmail,
      profilePicture: initialPic,
      coins: newProfile.coins as number,
      gems: newProfile.gems as number,
      xp: newProfile.xp as number,
      streakDays: newProfile.streakDays as number,
      lastDailyDate: newProfile.lastDailyDate as string,
      dailyCompleted: newProfile.dailyCompleted as string[],
      gamesPlayed: newProfile.gamesPlayed as number,
      gamesWon: newProfile.gamesWon as number,
      gameLevels: newProfile.gameLevels as GameLevels,
      activeTheme: newProfile.activeTheme as ThemeId,
      colorMode: newProfile.colorMode as ColorMode,
      activeBackground: newProfile.activeBackground as BackgroundId,
      activeRunner: newProfile.activeRunner as RunnerId,
      unlockedThemes,
      unlockedBackgrounds,
      unlockedRunners,
      isPro: adminRole !== null,
      proCoinsClaimed: false,
      accountStopped: false,
      lastAdminBonusDate: '',
      authProvider: 'google',
    };

    await syncPublicLeaderboard(builtProfile);
    return builtProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;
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
    if (updates.displayName) {
      payload.displayName = updates.displayName.trim().slice(0, 40);
    }
    const safePic = sanitizeProfilePicture(updates.profilePicture);
    if (safePic) {
      payload.profilePicture = safePic;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGoogleUnlock(
  uid: string,
  data: {
    coins: number;
    gems: number;
    unlockedThemes: ThemeId[];
    unlockedBackgrounds: BackgroundId[];
    unlockedRunners: RunnerId[];
    activeTheme: ThemeId;
    activeBackground: BackgroundId;
    activeRunner: RunnerId;
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;
    const safeThemes = data.unlockedThemes.filter((t) => VALID_THEMES.includes(t)).slice(0, 18);
    const safeBgs = data.unlockedBackgrounds.filter((b) => VALID_BACKGROUNDS.includes(b)).slice(0, 22);
    const safeRunners = data.unlockedRunners.filter((r) => VALID_RUNNERS.includes(r)).slice(0, 14);
    await updateDoc(doc(db, 'users', uid), {
      coins: clampInt(data.coins, 0, 10000000),
      gems: clampInt(data.gems, 0, 1000000),
      unlockedThemes: safeThemes.length > 0 ? safeThemes : ['purple-gold'],
      unlockedBackgrounds: safeBgs.length > 0 ? safeBgs : ['purple-gold-geo', 'clean-surface'],
      unlockedRunners: safeRunners.length > 0 ? safeRunners : ['volt-sprinter'],
      activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
      activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
        ? data.activeBackground
        : 'purple-gold-geo',
      activeRunner: VALID_RUNNERS.includes(data.activeRunner) ? data.activeRunner : 'volt-sprinter',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimDailyAdminBonusFirestore(
  uid: string,
  todayKey: string,
  currentCoins: number,
): Promise<{ coins: number; awarded: boolean }> {
  const path = `users/${uid}`;
  const cleanDate = todayKey.slice(0, 20);
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return { coins: currentCoins, awarded: false };
  }
  try {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        return { coins: currentCoins, awarded: false };
      }
      const data = snap.data();
      const liveCoins = clampInt(data.coins, 0, 10000000);
      if (data.lastAdminBonusDate === cleanDate) {
        return { coins: liveCoins, awarded: false };
      }
      const nextCoins = Math.min(10000000, liveCoins + 1000);
      if (nextCoins === liveCoins) {
        return { coins: liveCoins, awarded: false };
      }
      tx.update(userRef, {
        coins: nextCoins,
        lastAdminBonusDate: cleanDate,
        updatedAt: serverTimestamp(),
      });
      return { coins: nextCoins, awarded: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGoogleUserProStatus(
  targetUid: string,
  nextIsPro: boolean,
  _currentCoins = 0,
  _alreadyClaimed = false,
): Promise<{ isPro: boolean; proCoinsClaimed: boolean; coins: number; coinsAdded: number }> {
  const path = `users/${targetUid}`;
  try {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', targetUid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('User profile not found.');
      }
      const data = snap.data();
      const liveCoins = clampInt(data.coins, 0, 10000000);
      const liveClaimed = Boolean(data.proCoinsClaimed);
      const grantCoins = nextIsPro && !liveClaimed ? 10000 : 0;
      const nextCoins = Math.min(10000000, liveCoins + grantCoins);
      const nextClaimed = liveClaimed || nextIsPro;
      tx.update(userRef, {
        isPro: nextIsPro,
        proCoinsClaimed: nextClaimed,
        coins: nextCoins,
        updatedAt: serverTimestamp(),
      });
      return {
        isPro: nextIsPro,
        proCoinsClaimed: nextClaimed,
        coins: nextCoins,
        coinsAdded: nextCoins - liveCoins,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setGoogleUserStoppedStatus(
  targetUid: string,
  stopped: boolean,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStopped: stopped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
      xp: clampInt(profile.xp, 0, 10000000),
      streakDays: clampInt(profile.streakDays, 0, 36500),
      lastDailyDate: (profile.lastDailyDate || today).slice(0, 20),
      dailyCompleted: profile.dailyCompleted.slice(0, 10),
      gamesPlayed: clampInt(profile.gamesPlayed, 0, 1000000),
      gamesWon: clampInt(profile.gamesWon, 0, 1000000),
      gameLevels: normalizeGameLevels(profile.gameLevels),
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, progressPath), {
      uid: profile.uid,
      gameType: gameType.slice(0, 32),
      score: clampInt(score, 0, 1000000),
      coinsEarned: clampInt(coinsEarned, 0, 10000),
      gemsEarned: clampInt(gemsEarned, 0, 1000),
      dateKey: today,
      createdAt: serverTimestamp(),
    });

    await syncPublicLeaderboard(profile);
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
      gamesWon: clampInt(profile.gamesWon, 0, 1000000),
      isPro: Boolean(profile.isPro),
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
        gamesWon: clampInt(data.gamesWon, 0, 1000000),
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
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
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
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
    googleAccounts = usersSnap.docs.map((d) => {
      const data = d.data();
      const updatedTs = data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : undefined;
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Player'),
        email: typeof data.email === 'string' ? data.email : undefined,
        profilePicture: sanitizeProfilePicture(
          typeof data.profilePicture === 'string' ? data.profilePicture : undefined,
        ),
        provider: 'google',
        coins: clampInt(data.coins, 0, 10000000),
        gems: clampInt(data.gems, 0, 1000000),
        xp: clampInt(data.xp, 0, 10000000),
        gamesPlayed: clampInt(data.gamesPlayed, 0, 1000000),
        gamesWon: clampInt(data.gamesWon, 0, 1000000),
        streakDays: clampInt(data.streakDays, 0, 36500),
        activeTheme: VALID_THEMES.includes(data.activeTheme) ? data.activeTheme : 'purple-gold',
        activeBackground: VALID_BACKGROUNDS.includes(data.activeBackground)
          ? data.activeBackground
          : 'purple-gold-geo',
        isPro: Boolean(data.isPro),
        proCoinsClaimed: Boolean(data.proCoinsClaimed),
        accountStopped: Boolean(data.accountStopped),
        updatedAt: updatedTs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const actSnap = await getDocs(
      query(collection(db, 'activity'), orderBy('createdAt', 'desc'), limit(100)),
    );
    googleActivity = actSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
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
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activity');
  }

  return { googleAccounts, googleActivity };
}
