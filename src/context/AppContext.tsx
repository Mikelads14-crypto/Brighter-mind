import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ALL_BACKGROUND_IDS,
  ALL_RUNNER_IDS,
  ALL_THEME_IDS,
  auth,
  claimTierAndAdminRewardsFirestore,
  fetchGoogleLeaderboard,
  firebaseLogInWithEmail,
  firebaseSignUpWithEmail,
  getRedirectResult,
  getVerifiedAdminRole,
  googleProvider,
  loadOrCreateGoogleProfile,
  logFirestoreActivity,
  recordGoogleProgress,
  sanitizeProfilePicture,
  setGoogleUserStoppedStatus,
  setGoogleUserTierStatus,
  signInWithRedirect,
  syncPublicLeaderboard,
  updateGoogleCustomization,
  updateGoogleUnlock,
} from '../firebase';
import { BACKGROUND_OPTIONS, PLUS_DEFAULT_THEMES, RUNNER_CHARACTERS, THEME_OPTIONS } from '../data/themes';
import { useOnlineStatus } from '../hooks/usePWA';
import type {
  AdminRole,
  BackgroundId,
  ColorMode,
  DailyChallengeItem,
  GameModeId,
  LeaderboardEntry,
  NavTab,
  RunnerId,
  SubscriptionTier,
  ThemeId,
  UserProfile,
} from '../types/app';

const OFFLINE_CACHE_KEY = 'brightmind_offline_profile_v1';

const DEFAULT_GUEST: UserProfile = {
  uid: 'guest-local',
  displayName: 'Explorer',
  coins: 200,
  gems: 20,
  frostCoins: 0,
  xp: 0,
  streakDays: 1,
  lastDailyDate: '',
  dailyCompleted: [],
  gamesPlayed: 0,
  gamesWon: 0,
  gameLevels: {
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
  },
  activeTheme: 'purple-gold',
  colorMode: 'dark',
  activeBackground: 'purple-gold-geo',
  activeRunner: 'volt-sprinter',
  unlockedThemes: ['purple-gold'],
  unlockedBackgrounds: ['purple-gold-geo', 'clean-surface'],
  unlockedRunners: ['volt-sprinter'],
  tier: 'free',
  isPro: false,
  proCoinsClaimed: false,
  accountStopped: false,
  lastAdminBonusDate: '',
  lastDailyTierDate: '',
  lastMonthlyFrostDate: '',
  authProvider: 'guest',
};

function readOfflineCachedProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return DEFAULT_GUEST;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed.displayName !== 'string') return DEFAULT_GUEST;
    return {
      ...DEFAULT_GUEST,
      ...parsed,
      frostCoins: typeof parsed.frostCoins === 'number' ? parsed.frostCoins : 0,
      tier:
        parsed.tier === 'ultra' || parsed.tier === 'pro' || parsed.tier === 'plus' || parsed.tier === 'free'
          ? parsed.tier
          : parsed.isPro
            ? 'pro'
            : 'free',
      gameLevels: {
        ...DEFAULT_GUEST.gameLevels,
        ...(parsed.gameLevels || {}),
      },
      unlockedThemes:
        Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
          ? parsed.unlockedThemes
          : DEFAULT_GUEST.unlockedThemes,
      unlockedBackgrounds:
        Array.isArray(parsed.unlockedBackgrounds) && parsed.unlockedBackgrounds.length > 0
          ? parsed.unlockedBackgrounds
          : DEFAULT_GUEST.unlockedBackgrounds,
      unlockedRunners:
        Array.isArray(parsed.unlockedRunners) && parsed.unlockedRunners.length > 0
          ? parsed.unlockedRunners
          : DEFAULT_GUEST.unlockedRunners,
    };
  } catch {
    return DEFAULT_GUEST;
  }
}

const FALLBACK_DAILY: DailyChallengeItem[] = [
  {
    id: 'daily-scramble',
    title: 'Daily Word Unscramble',
    gameType: 'unscramble',
    rewardCoins: 60,
    rewardGems: 4,
    rewardXp: 120,
    previewHint: 'Unscramble 4 themed words',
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
    previewHint: 'Answer 4 science mysteries',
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
];

export type PurchaseCurrency = 'coins' | 'gems' | 'frostCoins';
export type VisualResolutionTier = '5K' | '4K' | '1K' | 'HD';

interface AppContextValue {
  user: UserProfile;
  isOnline: boolean;
  hasPro4KVisuals: boolean;
  visualResolutionTier: VisualResolutionTier;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isExecutiveAdmin: boolean;
  adminRole: AdminRole;
  adminDailyClaimNotice: string | null;
  dismissAdminDailyNotice: () => void;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeGameMode: GameModeId | null;
  activeDailyId: string | null;
  launchGame: (mode: GameModeId, dailyId?: string | null) => void;
  dailyChallenges: DailyChallengeItem[];
  leaderboard: LeaderboardEntry[];
  refreshLeaderboard: () => Promise<void>;
  signUpWithBackend: (displayName: string, email: string, password: string) => Promise<boolean>;
  logInWithBackend: (email: string, password: string) => Promise<boolean>;
  logInWithGoogle: () => Promise<boolean>;
  logOut: () => Promise<void>;
  clearAuthError: () => void;
  updateDisplayName: (name: string) => Promise<void>;
  updateProfilePicture: (pic: string) => Promise<{ ok: boolean; error?: string }>;
  uploadAvatarDataUrl: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  toggleColorMode: (mode?: ColorMode) => Promise<void>;
  selectOrUnlockTheme: (
    themeId: ThemeId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockBackground: (
    bgId: BackgroundId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockRunner: (
    runnerId: RunnerId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  adminSetUserTier: (
    provider: 'google' | 'backend',
    uid: string,
    nextTier: SubscriptionTier,
    proCoinsClaimed?: boolean,
  ) => Promise<{ ok: boolean; error?: string; coinsAdded?: number }>;
  adminSetUserPro: (
    provider: 'google' | 'backend',
    uid: string,
    nextIsPro: boolean,
    currentCoins?: number,
    proCoinsClaimed?: boolean,
  ) => Promise<{ ok: boolean; error?: string; coinsAdded?: number }>;
  adminSetUserStopped: (
    provider: 'google' | 'backend',
    uid: string,
    stopped: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  spendCoinsForHint: (cost: number) => boolean;
  recordGameCompletion: (params: {
    gameType: string;
    score: number;
    won: boolean;
    coinsEarned: number;
    gemsEarned: number;
    xpEarned: number;
    dailyChallengeId?: string | null;
    completedLevel?: number;
  }) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized yet in Firebase Auth. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try logging in instead.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password in Firebase Authentication -> Sign-in method, or use Continue with Google.';
  }
  return raw;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<UserProfile>(() => readOfflineCachedProfile());
  const [backendToken, setBackendToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeGameMode, setActiveGameMode] = useState<GameModeId | null>(null);
  const [activeDailyId, setActiveDailyId] = useState<string | null>(null);
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallengeItem[]>(FALLBACK_DAILY);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [adminDailyClaimNotice, setAdminDailyClaimNotice] = useState<string | null>(null);
  const loggedSessionUidRef = useRef<string | null>(null);
  const claimedRewardKeyRef = useRef<string | null>(null);

  const adminRole: AdminRole =
    user.authProvider === 'google'
      ? getVerifiedAdminRole(user.email, auth.currentUser?.emailVerified)
      : null;
  const isAdmin = adminRole !== null;
  const isSuperAdmin = adminRole === 'super-admin';
  const isExecutiveAdmin = adminRole === 'executive-admin';

  const effectiveTier: SubscriptionTier = isSuperAdmin
    ? 'ultra'
    : isExecutiveAdmin
      ? 'pro'
      : user.tier || (user.isPro ? 'pro' : 'free');

  const visualResolutionTier: VisualResolutionTier =
    effectiveTier === 'ultra'
      ? '5K'
      : effectiveTier === 'pro'
        ? '4K'
        : effectiveTier === 'plus'
          ? '1K'
          : 'HD';

  const hasPro4KVisuals = visualResolutionTier === '4K' || visualResolutionTier === '5K';

  const dismissAdminDailyNotice = useCallback(() => setAdminDailyClaimNotice(null), []);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage quota issues
    }
  }, [user]);

  useEffect(() => {
    const root = document.documentElement;
    const mode: ColorMode = user.colorMode === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', user.activeTheme);
    root.setAttribute('data-mode', mode);
    root.classList.toggle('dark', mode === 'dark');
  }, [user.activeTheme, user.colorMode]);

  // Complete any redirect sign-in returned from mobile / Netlify popup fallback
  useEffect(() => {
    if (!isOnline) return;
    getRedirectResult(auth).catch((err) => {
      if (err) {
        setAuthError(formatFirebaseAuthError(err));
      }
    });
  }, [isOnline]);

  // Claim daily & monthly rewards for Super Admin (Ultra), Executive Admin (Pro), Ultra, Pro, and Plus
  const maybeClaimTierAndAdminRewards = useCallback(
    async (profile: UserProfile): Promise<UserProfile> => {
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== profile.uid) return profile;
      const today = new Date().toISOString().slice(0, 10);
      const claimKey = `${profile.uid}:${today}`;
      if (claimedRewardKeyRef.current === claimKey) {
        return profile;
      }
      claimedRewardKeyRef.current = claimKey;
      try {
        const res = await claimTierAndAdminRewardsFirestore(profile.uid, today, profile);
        const updated: UserProfile = {
          ...profile,
          coins: res.coins,
          gems: res.gems,
          frostCoins: res.frostCoins,
          tier: res.tier,
          isPro: res.isPro,
          unlockedThemes: res.unlockedThemes,
          unlockedBackgrounds: res.unlockedBackgrounds,
          unlockedRunners: res.unlockedRunners,
          lastDailyTierDate: res.lastDailyTierDate,
          lastMonthlyFrostDate: res.lastMonthlyFrostDate,
        };
        if (res.notice) {
          setAdminDailyClaimNotice(res.notice);
          logFirestoreActivity(updated, {
            actionType: getVerifiedAdminRole(profile.email, auth.currentUser?.emailVerified)
              ? 'admin'
              : 'daily',
            detail: res.notice.slice(0, 180),
            coinsDelta: Math.min(10000, res.coinsAdded),
            gemsDelta: Math.min(1000, res.gemsAdded),
          });
        }
        return updated;
      } catch {
        return profile;
      }
    },
    [isOnline],
  );

  // Listen for Firebase auth state (Google + Firebase Email accounts on Netlify)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && isOnline) {
        try {
          const isGoogleProvider = fbUser.providerData.some((p) => p.providerId === 'google.com');
          let loaded = await loadOrCreateGoogleProfile(
            fbUser.uid,
            fbUser.displayName || fbUser.email?.split('@')[0] || 'Player',
            fbUser.email,
            user.authProvider === 'guest' && user.gamesPlayed > 0 ? user : null,
            fbUser.photoURL,
            isGoogleProvider ? 'google' : 'backend',
          );
          loaded = await maybeClaimTierAndAdminRewards(loaded);
          setUser(loaded);
          setBackendToken(null);
          if (loggedSessionUidRef.current !== fbUser.uid) {
            loggedSessionUidRef.current = fbUser.uid;
            logFirestoreActivity(loaded, {
              actionType: 'login',
              detail: isGoogleProvider ? 'Signed in with Google' : 'Signed in with Email (Cloud)',
              coinsDelta: 0,
              gemsDelta: 0,
            });
          }
        } catch (err) {
          console.error('Failed to load cloud profile:', err);
        }
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  useEffect(() => {
    if (!isOnline) return;
    fetch('/api/daily')
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        if (data && Array.isArray(data.challenges)) {
          setDailyChallenges(data.challenges);
        }
      })
      .catch(() => {});
  }, [isOnline]);

  const refreshLeaderboard = useCallback(async () => {
    if (!isOnline) return;
    try {
      const merged = new Map<string, LeaderboardEntry>();
      const res = await fetch('/api/leaderboard').catch(() => null);
      if (res && res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = (await res.json()) as { entries?: LeaderboardEntry[] };
        for (const e of data.entries || []) {
          merged.set(e.uid, e);
        }
      }
      if (auth.currentUser) {
        try {
          const fbList = await fetchGoogleLeaderboard();
          for (const e of fbList) {
            merged.set(e.uid, e);
          }
        } catch {
          // Ignore if Firestore rules reject
        }
      }
      if (user.xp > 0 && !user.accountStopped && !merged.has(user.uid)) {
        merged.set(user.uid, {
          uid: user.uid,
          displayName: user.displayName,
          profilePicture: user.profilePicture,
          xp: user.xp,
          coins: user.coins,
          gems: user.gems,
          frostCoins: user.frostCoins,
          gamesWon: user.gamesWon,
          tier: user.tier,
          isPro: user.isPro,
        });
      }
      setLeaderboard(Array.from(merged.values()).sort((a, b) => b.xp - a.xp).slice(0, 20));
    } catch {
      // Ignore network errors
    }
  }, [
    isOnline,
    user.accountStopped,
    user.coins,
    user.displayName,
    user.frostCoins,
    user.gamesWon,
    user.gems,
    user.isPro,
    user.profilePicture,
    user.tier,
    user.uid,
    user.xp,
  ]);

  useEffect(() => {
    refreshLeaderboard();
  }, [refreshLeaderboard]);

  const launchGame = useCallback((mode: GameModeId, dailyId: string | null = null) => {
    setActiveGameMode(mode);
    setActiveDailyId(dailyId);
    setActiveTab('games');
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signUpWithBackend = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      if (!isOnline) {
        setAuthError('You are offline. Reconnect to create an online account.');
        return false;
      }
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName, email, password }),
        }).catch(() => null);

        const isJson = res && (res.headers.get('content-type') || '').includes('application/json');
        if (res && isJson) {
          const data = await res.json();
          if (!res.ok) {
            setAuthError(data.error || 'Could not create account.');
            return false;
          }
          if (auth.currentUser) {
            await signOut(auth).catch(() => {});
          }
          setBackendToken(data.token);
          setUser(data.user);
          if (data.dailyNotice) setAdminDailyClaimNotice(data.dailyNotice);
          setActiveTab('home');
          return true;
        }

        // Static host (e.g., Netlify) fallback: direct Firebase Email/Password Auth
        let loaded = await firebaseSignUpWithEmail(displayName, email, password);
        loaded = await maybeClaimTierAndAdminRewards(loaded);
        setBackendToken(null);
        setUser(loaded);
        setActiveTab('home');
        return true;
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [isOnline, maybeClaimTierAndAdminRewards],
  );

  const logInWithBackend = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!isOnline) {
        setAuthError('You are offline. Reconnect to log in.');
        return false;
      }
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }).catch(() => null);

        const isJson = res && (res.headers.get('content-type') || '').includes('application/json');
        if (res && isJson) {
          const data = await res.json();
          if (!res.ok) {
            setAuthError(data.error || 'Invalid email or password.');
            return false;
          }
          if (auth.currentUser) {
            await signOut(auth).catch(() => {});
          }
          setBackendToken(data.token);
          setUser(data.user);
          if (data.dailyNotice) setAdminDailyClaimNotice(data.dailyNotice);
          setActiveTab('home');
          return true;
        }

        // Static host (e.g., Netlify) fallback: direct Firebase Email/Password Auth
        let loaded = await firebaseLogInWithEmail(email, password);
        loaded = await maybeClaimTierAndAdminRewards(loaded);
        setBackendToken(null);
        setUser(loaded);
        setActiveTab('home');
        return true;
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [isOnline, maybeClaimTierAndAdminRewards],
  );

  const logInWithGoogle = useCallback(async (): Promise<boolean> => {
    if (!isOnline) {
      setAuthError('You are offline. Reconnect to sign in with Google.');
      return false;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      let loaded = await loadOrCreateGoogleProfile(
        cred.user.uid,
        cred.user.displayName || cred.user.email?.split('@')[0] || 'Player',
        cred.user.email,
        user.authProvider === 'guest' && user.gamesPlayed > 0 ? user : null,
        cred.user.photoURL,
        'google',
      );
      loaded = await maybeClaimTierAndAdminRewards(loaded);
      setBackendToken(null);
      setUser(loaded);
      loggedSessionUidRef.current = cred.user.uid;
      logFirestoreActivity(loaded, {
        actionType: 'login',
        detail: 'Logged in with Google',
        coinsDelta: 0,
        gemsDelta: 0,
      });
      setActiveTab('home');
      return true;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/popup-blocked') || raw.includes('auth/operation-not-supported-in-this-environment')) {
        await signInWithRedirect(auth, googleProvider);
        return true;
      }
      setAuthError(formatFirebaseAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [isOnline, maybeClaimTierAndAdminRewards, user]);

  const logOut = useCallback(async () => {
    if (auth.currentUser && isOnline) {
      await signOut(auth).catch(() => {});
    }
    loggedSessionUidRef.current = null;
    claimedRewardKeyRef.current = null;
    setBackendToken(null);
    setUser(DEFAULT_GUEST);
    setActiveTab('home');
  }, [isOnline]);

  const isFirebaseBackedUser =
    auth.currentUser !== null && auth.currentUser.uid === user.uid && !backendToken;

  const updateDisplayName = useCallback(
    async (name: string) => {
      const clean = name.trim().slice(0, 40);
      if (clean.length < 2 || user.accountStopped) return;
      setUser((prev) => ({ ...prev, displayName: clean }));

      if (!isOnline) return;
      if (isFirebaseBackedUser) {
        await updateGoogleCustomization(user.uid, {
          displayName: clean,
          activeTheme: user.activeTheme,
          colorMode: user.colorMode,
          activeBackground: user.activeBackground,
          activeRunner: user.activeRunner,
        });
        syncPublicLeaderboard({ ...user, displayName: clean }).catch(() => {});
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ displayName: clean }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
    },
    [backendToken, isFirebaseBackedUser, isOnline, user],
  );

  const updateProfilePicture = useCallback(
    async (pic: string): Promise<{ ok: boolean; error?: string }> => {
      if (user.accountStopped) {
        return { ok: false, error: 'Account is currently stopped.' };
      }
      const safePic = sanitizeProfilePicture(pic);
      if (!safePic) {
        return { ok: false, error: 'Unsupported profile picture format.' };
      }
      const nextUser = { ...user, profilePicture: safePic };
      setUser(nextUser);

      if (!isOnline) return { ok: true };
      if (isFirebaseBackedUser) {
        await updateGoogleCustomization(user.uid, {
          profilePicture: safePic,
          activeTheme: user.activeTheme,
          colorMode: user.colorMode,
          activeBackground: user.activeBackground,
          activeRunner: user.activeRunner,
        });
        syncPublicLeaderboard(nextUser).catch(() => {});
        refreshLeaderboard();
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ profilePicture: safePic }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
          refreshLeaderboard();
        }
      }
      return { ok: true };
    },
    [backendToken, isFirebaseBackedUser, isOnline, refreshLeaderboard, user],
  );

  const uploadAvatarDataUrl = useCallback(
    async (dataUrl: string): Promise<{ ok: boolean; error?: string }> => {
      if (!isOnline) {
        return { ok: false, error: 'Custom photo upload requires an internet connection.' };
      }
      if (user.accountStopped) {
        return { ok: false, error: 'Account is currently stopped.' };
      }
      let token: string | null = backendToken;
      if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
      }
      if (!token) {
        return {
          ok: false,
          error: 'Sign in with Google or an email account to upload a custom photo.',
        };
      }
      try {
        const res = await fetch('/api/avatar', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl }),
        });
        const isJson = (res.headers.get('content-type') || '').includes('application/json');
        const data = isJson ? await res.json().catch(() => ({})) : {};
        if (!res.ok || !data.url) {
          return {
            ok: false,
            error:
              data.error ||
              'Custom photo uploads require the Express server; please pick one of the preset avatars instead!',
          };
        }
        return await updateProfilePicture(data.url);
      } catch {
        return { ok: false, error: 'Network error while uploading image.' };
      }
    },
    [backendToken, isOnline, updateProfilePicture, user.accountStopped],
  );

  const toggleColorMode = useCallback(
    async (mode?: ColorMode) => {
      if (user.accountStopped) return;
      const nextMode: ColorMode = mode || (user.colorMode === 'light' ? 'dark' : 'light');
      setUser((prev) => ({ ...prev, colorMode: nextMode }));
      if (!isOnline) return;
      if (isFirebaseBackedUser) {
        await updateGoogleCustomization(user.uid, {
          activeTheme: user.activeTheme,
          colorMode: nextMode,
          activeBackground: user.activeBackground,
          activeRunner: user.activeRunner,
        }).catch(() => {});
      } else if (user.authProvider === 'backend' && backendToken) {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ colorMode: nextMode }),
        }).catch(() => {});
      }
    },
    [backendToken, isFirebaseBackedUser, isOnline, user.accountStopped, user.activeBackground, user.activeRunner, user.activeTheme, user.authProvider, user.colorMode, user.uid],
  );

  const selectOrUnlockTheme = useCallback(
    async (themeId: ThemeId, currency: PurchaseCurrency = 'coins') => {
      if (user.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const themeObj = THEME_OPTIONS.find((t) => t.id === themeId);
      if (!themeObj) return { ok: false, error: 'Theme not found.' };

      const alreadyUnlocked = isSuperAdmin || user.unlockedThemes.includes(themeId);
      if (alreadyUnlocked) {
        setUser((prev) => ({
          ...prev,
          activeTheme: themeId,
          unlockedThemes: isSuperAdmin ? ALL_THEME_IDS : prev.unlockedThemes,
        }));
        if (!isOnline) return { ok: true };
        if (isFirebaseBackedUser) {
          await updateGoogleCustomization(user.uid, {
            activeTheme: themeId,
            colorMode: user.colorMode,
            activeBackground: user.activeBackground,
            activeRunner: user.activeRunner,
          });
        } else if (user.authProvider === 'backend' && backendToken) {
          await fetch('/api/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${backendToken}`,
            },
            body: JSON.stringify({ activeTheme: themeId }),
          }).catch(() => {});
        }
        return { ok: true };
      }

      if (currency === 'frostCoins' && user.frostCoins < themeObj.priceFrostCoins) {
        return { ok: false, error: `Need ${themeObj.priceFrostCoins} Frost Coins to unlock.` };
      }
      if (currency === 'gems' && user.gems < themeObj.priceGems) {
        return { ok: false, error: `Need ${themeObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && user.coins < themeObj.priceCoins) {
        return { ok: false, error: `Need ${themeObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - themeObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - themeObj.priceGems : user.gems;
      const nextFrost =
        currency === 'frostCoins' ? user.frostCoins - themeObj.priceFrostCoins : user.frostCoins;
      const nextUnlocked = [...user.unlockedThemes, themeId];

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedThemes: nextUnlocked,
        activeTheme: themeId,
      }));

      if (!isOnline) return { ok: true };
      if (isFirebaseBackedUser) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
          frostCoins: nextFrost,
          unlockedThemes: nextUnlocked,
          unlockedBackgrounds: user.unlockedBackgrounds,
          unlockedRunners: user.unlockedRunners,
          activeTheme: themeId,
          activeBackground: user.activeBackground,
          activeRunner: user.activeRunner,
        });
        logFirestoreActivity(user, {
          actionType: 'unlock',
          detail: `Unlocked theme "${themeObj.name}"`,
          coinsDelta: currency === 'coins' ? -themeObj.priceCoins : 0,
          gemsDelta: currency === 'gems' ? -themeObj.priceGems : 0,
        });
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'theme', itemId: themeId, currency }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isFirebaseBackedUser, isOnline, isSuperAdmin, user],
  );

  const selectOrUnlockBackground = useCallback(
    async (bgId: BackgroundId, currency: PurchaseCurrency = 'coins') => {
      if (user.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const bgObj = BACKGROUND_OPTIONS.find((b) => b.id === bgId);
      if (!bgObj) return { ok: false, error: 'Background not found.' };

      const alreadyUnlocked = isSuperAdmin || user.unlockedBackgrounds.includes(bgId);
      if (alreadyUnlocked) {
        setUser((prev) => ({
          ...prev,
          activeBackground: bgId,
          unlockedBackgrounds: isSuperAdmin ? ALL_BACKGROUND_IDS : prev.unlockedBackgrounds,
        }));
        if (!isOnline) return { ok: true };
        if (isFirebaseBackedUser) {
          await updateGoogleCustomization(user.uid, {
            activeTheme: user.activeTheme,
            colorMode: user.colorMode,
            activeBackground: bgId,
            activeRunner: user.activeRunner,
          });
        } else if (user.authProvider === 'backend' && backendToken) {
          await fetch('/api/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${backendToken}`,
            },
            body: JSON.stringify({ activeBackground: bgId }),
          }).catch(() => {});
        }
        return { ok: true };
      }

      if (currency === 'frostCoins' && user.frostCoins < bgObj.priceFrostCoins) {
        return { ok: false, error: `Need ${bgObj.priceFrostCoins} Frost Coins to unlock.` };
      }
      if (currency === 'gems' && user.gems < bgObj.priceGems) {
        return { ok: false, error: `Need ${bgObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && user.coins < bgObj.priceCoins) {
        return { ok: false, error: `Need ${bgObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - bgObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - bgObj.priceGems : user.gems;
      const nextFrost =
        currency === 'frostCoins' ? user.frostCoins - bgObj.priceFrostCoins : user.frostCoins;
      const nextUnlocked = [...user.unlockedBackgrounds, bgId];

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedBackgrounds: nextUnlocked,
        activeBackground: bgId,
      }));

      if (!isOnline) return { ok: true };
      if (isFirebaseBackedUser) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
          frostCoins: nextFrost,
          unlockedThemes: user.unlockedThemes,
          unlockedBackgrounds: nextUnlocked,
          unlockedRunners: user.unlockedRunners,
          activeTheme: user.activeTheme,
          activeBackground: bgId,
          activeRunner: user.activeRunner,
        });
        logFirestoreActivity(user, {
          actionType: 'unlock',
          detail: `Unlocked background "${bgObj.name}"`,
          coinsDelta: currency === 'coins' ? -bgObj.priceCoins : 0,
          gemsDelta: currency === 'gems' ? -bgObj.priceGems : 0,
        });
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'background', itemId: bgId, currency }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isFirebaseBackedUser, isOnline, isSuperAdmin, user],
  );

  const selectOrUnlockRunner = useCallback(
    async (runnerId: RunnerId, currency: PurchaseCurrency = 'coins') => {
      if (user.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const runnerObj = RUNNER_CHARACTERS.find((r) => r.id === runnerId);
      if (!runnerObj) return { ok: false, error: 'Character not found.' };

      const owned = user.unlockedRunners?.length ? user.unlockedRunners : (['volt-sprinter'] as RunnerId[]);
      const alreadyUnlocked = isSuperAdmin || owned.includes(runnerId);
      if (alreadyUnlocked) {
        setUser((prev) => ({
          ...prev,
          activeRunner: runnerId,
          unlockedRunners: isSuperAdmin ? ALL_RUNNER_IDS : owned,
        }));
        if (!isOnline) return { ok: true };
        if (isFirebaseBackedUser) {
          await updateGoogleCustomization(user.uid, {
            activeTheme: user.activeTheme,
            colorMode: user.colorMode,
            activeBackground: user.activeBackground,
            activeRunner: runnerId,
          });
        } else if (user.authProvider === 'backend' && backendToken) {
          await fetch('/api/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${backendToken}`,
            },
            body: JSON.stringify({ activeRunner: runnerId }),
          }).catch(() => {});
        }
        return { ok: true };
      }

      if (currency === 'frostCoins' && user.frostCoins < runnerObj.priceFrostCoins) {
        return {
          ok: false,
          error: `Need ${runnerObj.priceFrostCoins} Frost Coins to unlock ${runnerObj.name}.`,
        };
      }
      if (currency === 'gems' && user.gems < runnerObj.priceGems) {
        return { ok: false, error: `Need ${runnerObj.priceGems} gems to unlock ${runnerObj.name}.` };
      }
      if (currency === 'coins' && user.coins < runnerObj.priceCoins) {
        return { ok: false, error: `Need ${runnerObj.priceCoins} coins to unlock ${runnerObj.name}.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - runnerObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - runnerObj.priceGems : user.gems;
      const nextFrost =
        currency === 'frostCoins' ? user.frostCoins - runnerObj.priceFrostCoins : user.frostCoins;
      const nextUnlocked = Array.from(new Set<RunnerId>([...owned, runnerId]));

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedRunners: nextUnlocked,
        activeRunner: runnerId,
      }));

      if (!isOnline) return { ok: true };
      if (isFirebaseBackedUser) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
          frostCoins: nextFrost,
          unlockedThemes: user.unlockedThemes,
          unlockedBackgrounds: user.unlockedBackgrounds,
          unlockedRunners: nextUnlocked,
          activeTheme: user.activeTheme,
          activeBackground: user.activeBackground,
          activeRunner: runnerId,
        });
        logFirestoreActivity(user, {
          actionType: 'unlock',
          detail: `Unlocked runner "${runnerObj.name}"`,
          coinsDelta: currency === 'coins' ? -runnerObj.priceCoins : 0,
          gemsDelta: currency === 'gems' ? -runnerObj.priceGems : 0,
        });
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'runner', itemId: runnerId, currency }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isFirebaseBackedUser, isOnline, isSuperAdmin, user],
  );

  const adminSetUserTier = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
      nextTier: SubscriptionTier,
      proCoinsClaimed = false,
    ): Promise<{ ok: boolean; error?: string; coinsAdded?: number }> => {
      if (!isOnline) {
        return { ok: false, error: 'You are offline. Reconnect to manage accounts.' };
      }
      if (!isSuperAdmin || !auth.currentUser) {
        return { ok: false, error: 'Only the Super Admin can assign Plus, Pro, or Ultra tiers.' };
      }
      try {
        if (provider === 'google') {
          const res = await setGoogleUserTierStatus(uid, nextTier);
          const coinsAdded = res.coinsAdded;
          await logFirestoreActivity(user, {
            actionType: 'admin',
            detail: `Assigned ${nextTier.toUpperCase()} tier to Google account ${uid.slice(0, 8)}${coinsAdded ? ' (+10,000 Coins)' : ''}`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          if (uid === user.uid) {
            setUser((prev) => ({
              ...prev,
              tier: res.tier,
              isPro: res.isPro,
              proCoinsClaimed: res.proCoinsClaimed,
              coins: res.coins,
              unlockedThemes: res.unlockedThemes,
            }));
          }
          return { ok: true, coinsAdded };
        }
        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/tier`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ tier: nextTier }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Failed to update account tier.' };
        }
        const coinsAdded = (nextTier === 'pro' || nextTier === 'ultra') && !proCoinsClaimed ? 10000 : 0;
        refreshLeaderboard();
        return { ok: true, coinsAdded };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to update tier.' };
      }
    },
    [isOnline, isSuperAdmin, refreshLeaderboard, user],
  );

  const adminSetUserPro = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
      nextIsPro: boolean,
      _currentCoins = 0,
      proCoinsClaimed = false,
    ) => {
      return adminSetUserTier(provider, uid, nextIsPro ? 'pro' : 'free', proCoinsClaimed);
    },
    [adminSetUserTier],
  );

  const adminSetUserStopped = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
      stopped: boolean,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isOnline) {
        return { ok: false, error: 'You are offline. Reconnect to manage accounts.' };
      }
      if (!isAdmin || !auth.currentUser) {
        return { ok: false, error: 'Admin verification required.' };
      }
      try {
        if (provider === 'google') {
          await setGoogleUserStoppedStatus(uid, stopped);
          await logFirestoreActivity(user, {
            actionType: 'admin',
            detail: `${stopped ? 'Stopped' : 'Reactivated'} Google account ${uid.slice(0, 8)}`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          return { ok: true };
        }
        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/stop`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ stopped }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Failed to update account status.' };
        }
        refreshLeaderboard();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to update account status.',
        };
      }
    },
    [isAdmin, isOnline, refreshLeaderboard, user],
  );

  const spendCoinsForHint = useCallback(
    (cost: number): boolean => {
      if (user.coins < cost || user.accountStopped) return false;
      setUser((prev) => ({ ...prev, coins: Math.max(0, prev.coins - cost) }));
      return true;
    },
    [user.accountStopped, user.coins],
  );

  const recordGameCompletion = useCallback(
    async (params: {
      gameType: string;
      score: number;
      won: boolean;
      coinsEarned: number;
      gemsEarned: number;
      xpEarned: number;
      dailyChallengeId?: string | null;
      completedLevel?: number;
    }) => {
      if (user.accountStopped) return;
      const today = new Date().toISOString().slice(0, 10);
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

      let nextDaily = user.lastDailyDate && user.lastDailyDate !== today ? [] : [...user.dailyCompleted];
      let nextStreak = user.streakDays;
      let nextLastDaily = user.lastDailyDate || '';

      if (params.dailyChallengeId && !nextDaily.includes(params.dailyChallengeId)) {
        nextDaily = [...nextDaily, params.dailyChallengeId].slice(0, 10);
        if (nextLastDaily !== today) {
          nextStreak = nextLastDaily === yesterday ? nextStreak + 1 : Math.max(1, nextStreak);
          nextLastDaily = today;
        }
      }

      const nextLevels = { ...user.gameLevels };
      const modeKey = params.gameType as GameModeId;
      if (params.won && modeKey in nextLevels) {
        const cur = nextLevels[modeKey] ?? 1;
        const playedLv = Math.min(1000, Math.max(1, params.completedLevel ?? cur));
        if (playedLv >= cur && cur < 1000) {
          nextLevels[modeKey] = Math.min(1000, playedLv + 1);
        }
      }

      const updatedProfile: UserProfile = {
        ...user,
        coins: user.coins + params.coinsEarned,
        gems: user.gems + params.gemsEarned,
        xp: user.xp + params.xpEarned,
        gamesPlayed: user.gamesPlayed + 1,
        gamesWon: user.gamesWon + (params.won ? 1 : 0),
        gameLevels: nextLevels,
        dailyCompleted: nextDaily,
        streakDays: nextStreak,
        lastDailyDate: nextLastDaily,
      };
      setUser(updatedProfile);

      if (!isOnline) return;
      if (isFirebaseBackedUser) {
        await recordGoogleProgress(
          updatedProfile,
          params.gameType,
          params.score,
          params.coinsEarned,
          params.gemsEarned,
        ).catch(() => {});
        logFirestoreActivity(updatedProfile, {
          actionType: params.dailyChallengeId ? 'daily' : 'game',
          detail: `Completed ${params.gameType}${params.completedLevel ? ` Lv.${params.completedLevel}` : ''} (${params.won ? 'Won' : 'Played'})`,
          coinsDelta: params.coinsEarned,
          gemsDelta: params.gemsEarned,
        });
        refreshLeaderboard();
      } else if (user.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/complete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify(params),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setUser(data.user);
          refreshLeaderboard();
        }
      }
    },
    [backendToken, isFirebaseBackedUser, isOnline, refreshLeaderboard, user],
  );

  // Also ensure PLUS_DEFAULT_THEMES imported cleanly for type safety if needed
  void PLUS_DEFAULT_THEMES;

  return (
    <AppContext.Provider
      value={{
        user,
        isOnline,
        hasPro4KVisuals,
        visualResolutionTier,
        isAdmin,
        isSuperAdmin,
        isExecutiveAdmin,
        adminRole,
        adminDailyClaimNotice,
        dismissAdminDailyNotice,
        authReady,
        authBusy,
        authError,
        activeTab,
        setActiveTab,
        activeGameMode,
        activeDailyId,
        launchGame,
        dailyChallenges,
        leaderboard,
        refreshLeaderboard,
        signUpWithBackend,
        logInWithBackend,
        logInWithGoogle,
        logOut,
        clearAuthError,
        updateDisplayName,
        updateProfilePicture,
        uploadAvatarDataUrl,
        toggleColorMode,
        selectOrUnlockTheme,
        selectOrUnlockBackground,
        selectOrUnlockRunner,
        adminSetUserTier,
        adminSetUserPro,
        adminSetUserStopped,
        spendCoinsForHint,
        recordGameCompletion,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
