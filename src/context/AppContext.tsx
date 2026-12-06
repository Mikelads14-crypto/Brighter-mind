import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ALL_BACKGROUND_IDS,
  ALL_RUNNER_IDS,
  ALL_THEME_IDS,
  auth,
  claimDailyAdminBonusFirestore,
  fetchGoogleLeaderboard,
  getVerifiedAdminRole,
  googleProvider,
  loadOrCreateGoogleProfile,
  logFirestoreActivity,
  recordGoogleProgress,
  sanitizeProfilePicture,
  setGoogleUserProStatus,
  setGoogleUserStoppedStatus,
  syncPublicLeaderboard,
  updateGoogleCustomization,
  updateGoogleUnlock,
} from '../firebase';
import { BACKGROUND_OPTIONS, RUNNER_CHARACTERS, THEME_OPTIONS } from '../data/themes';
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
  ThemeId,
  UserProfile,
} from '../types/app';

const OFFLINE_CACHE_KEY = 'brightmind_offline_profile_v1';

const DEFAULT_GUEST: UserProfile = {
  uid: 'guest-local',
  displayName: 'Explorer',
  coins: 200,
  gems: 20,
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
  isPro: false,
  proCoinsClaimed: false,
  accountStopped: false,
  lastAdminBonusDate: '',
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

interface AppContextValue {
  user: UserProfile;
  isOnline: boolean;
  hasPro4KVisuals: boolean;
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
    currency?: 'coins' | 'gems',
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockBackground: (
    bgId: BackgroundId,
    currency?: 'coins' | 'gems',
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockRunner: (
    runnerId: RunnerId,
    currency?: 'coins' | 'gems',
  ) => Promise<{ ok: boolean; error?: string }>;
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
  const claimedAdminDateRef = useRef<string | null>(null);

  const adminRole: AdminRole =
    user.authProvider === 'google'
      ? getVerifiedAdminRole(user.email, auth.currentUser?.emailVerified)
      : null;
  const isAdmin = adminRole !== null;
  const isSuperAdmin = adminRole === 'super-admin';
  const isExecutiveAdmin = adminRole === 'executive-admin';
  const hasPro4KVisuals = Boolean(user.isPro || isAdmin);

  const dismissAdminDailyNotice = useCallback(() => setAdminDailyClaimNotice(null), []);

  // Persist user profile locally for offline PWA playback
  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage quota issues
    }
  }, [user]);

  // Apply theme and Dark/Light mode attributes to document root
  useEffect(() => {
    const root = document.documentElement;
    const mode: ColorMode = user.colorMode === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', user.activeTheme);
    root.setAttribute('data-mode', mode);
    root.classList.toggle('dark', mode === 'dark');
  }, [user.activeTheme, user.colorMode]);

  // Helper to apply daily +1,000 Coins admin stipend once per day
  const maybeClaimDailyAdminBonus = useCallback(
    async (profile: UserProfile, emailVerified: boolean | undefined): Promise<UserProfile> => {
      const role = getVerifiedAdminRole(profile.email, emailVerified);
      if (!role || !isOnline || !auth.currentUser) return profile;
      const today = new Date().toISOString().slice(0, 10);
      const claimKey = `${profile.uid}:${today}`;
      if (profile.lastAdminBonusDate === today || claimedAdminDateRef.current === claimKey) {
        return profile;
      }
      claimedAdminDateRef.current = claimKey;
      try {
        const result = await claimDailyAdminBonusFirestore(profile.uid, today, profile.coins);
        const updated: UserProfile = {
          ...profile,
          coins: result.coins,
          lastAdminBonusDate: today,
        };
        if (result.awarded) {
          logFirestoreActivity(updated, {
            actionType: 'admin',
            detail: 'Claimed daily admin coin refresh (+1,000 Coins)',
            coinsDelta: 1000,
            gemsDelta: 0,
          });
          setAdminDailyClaimNotice(
            'Daily Admin Stipend: +1,000 Coins added to your balance for today!',
          );
        }
        return updated;
      } catch {
        return profile;
      }
    },
    [isOnline],
  );

  // Listen for Firebase Google auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && isOnline) {
        try {
          let loaded = await loadOrCreateGoogleProfile(
            fbUser.uid,
            fbUser.displayName || fbUser.email?.split('@')[0] || 'Player',
            fbUser.email,
            user.authProvider === 'guest' && user.gamesPlayed > 0 ? user : null,
            fbUser.photoURL,
          );
          loaded = await maybeClaimDailyAdminBonus(loaded, fbUser.emailVerified);
          setUser(loaded);
          setBackendToken(null);
          if (loggedSessionUidRef.current !== fbUser.uid) {
            loggedSessionUidRef.current = fbUser.uid;
            logFirestoreActivity(loaded, {
              actionType: 'login',
              detail: 'Signed in with Google',
              coinsDelta: 0,
              gemsDelta: 0,
            });
          }
        } catch (err) {
          console.error('Failed to load Google profile:', err);
        }
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Load daily challenges from backend (falls back seamlessly offline)
  useEffect(() => {
    if (!isOnline) return;
    fetch('/api/daily')
      .then((res) => (res.ok ? res.json() : null))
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
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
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
          // Ignore if Firestore rules reject unverified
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
          gamesWon: user.gamesWon,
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
    user.gamesWon,
    user.gems,
    user.isPro,
    user.profilePicture,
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
        });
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
        setActiveTab('home');
        return true;
      } catch {
        setAuthError('Network error while creating account.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [isOnline],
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
        });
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
        setActiveTab('home');
        return true;
      } catch {
        setAuthError('Network error while signing in.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [isOnline],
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
        user.authProvider !== 'google' && user.gamesPlayed > 0 ? user : null,
        cred.user.photoURL,
      );
      loaded = await maybeClaimDailyAdminBonus(loaded, cred.user.emailVerified);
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
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      setAuthError(msg.includes('popup-closed') ? 'Google sign-in popup was closed.' : msg);
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [isOnline, maybeClaimDailyAdminBonus, user]);

  const logOut = useCallback(async () => {
    if (auth.currentUser && isOnline) {
      await signOut(auth).catch(() => {});
    }
    loggedSessionUidRef.current = null;
    claimedAdminDateRef.current = null;
    setBackendToken(null);
    setUser(DEFAULT_GUEST);
    setActiveTab('home');
  }, [isOnline]);

  const updateDisplayName = useCallback(
    async (name: string) => {
      const clean = name.trim().slice(0, 40);
      if (clean.length < 2 || user.accountStopped) return;
      setUser((prev) => ({ ...prev, displayName: clean }));

      if (!isOnline) return;
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
    },
    [backendToken, isOnline, user],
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
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          refreshLeaderboard();
        }
      }
      return { ok: true };
    },
    [backendToken, isOnline, refreshLeaderboard, user],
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
      if (user.authProvider === 'google' && auth.currentUser) {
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
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) {
          return { ok: false, error: data.error || 'Failed to upload image.' };
        }
        return await updateProfilePicture(data.url);
      } catch {
        return { ok: false, error: 'Network error while uploading image.' };
      }
    },
    [backendToken, isOnline, updateProfilePicture, user.accountStopped, user.authProvider],
  );

  const toggleColorMode = useCallback(
    async (mode?: ColorMode) => {
      if (user.accountStopped) return;
      const nextMode: ColorMode = mode || (user.colorMode === 'light' ? 'dark' : 'light');
      setUser((prev) => ({ ...prev, colorMode: nextMode }));
      if (!isOnline) return;
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
    [backendToken, isOnline, user.accountStopped, user.activeBackground, user.activeRunner, user.activeTheme, user.authProvider, user.colorMode, user.uid],
  );

  const selectOrUnlockTheme = useCallback(
    async (themeId: ThemeId, currency: 'coins' | 'gems' = 'coins') => {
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
        if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
          });
        }
        return { ok: true };
      }

      if (currency === 'gems' && user.gems < themeObj.priceGems) {
        return { ok: false, error: `Need ${themeObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && user.coins < themeObj.priceCoins) {
        return { ok: false, error: `Need ${themeObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - themeObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - themeObj.priceGems : user.gems;
      const nextUnlocked = [...user.unlockedThemes, themeId];

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        unlockedThemes: nextUnlocked,
        activeTheme: themeId,
      }));

      if (!isOnline) return { ok: true };
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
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
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isOnline, isSuperAdmin, user],
  );

  const selectOrUnlockBackground = useCallback(
    async (bgId: BackgroundId, currency: 'coins' | 'gems' = 'coins') => {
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
        if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
          });
        }
        return { ok: true };
      }

      if (currency === 'gems' && user.gems < bgObj.priceGems) {
        return { ok: false, error: `Need ${bgObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && user.coins < bgObj.priceCoins) {
        return { ok: false, error: `Need ${bgObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - bgObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - bgObj.priceGems : user.gems;
      const nextUnlocked = [...user.unlockedBackgrounds, bgId];

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        unlockedBackgrounds: nextUnlocked,
        activeBackground: bgId,
      }));

      if (!isOnline) return { ok: true };
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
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
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isOnline, isSuperAdmin, user],
  );

  const selectOrUnlockRunner = useCallback(
    async (runnerId: RunnerId, currency: 'coins' | 'gems' = 'coins') => {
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
        if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
          });
        }
        return { ok: true };
      }

      if (currency === 'gems' && user.gems < runnerObj.priceGems) {
        return { ok: false, error: `Need ${runnerObj.priceGems} gems to unlock ${runnerObj.name}.` };
      }
      if (currency === 'coins' && user.coins < runnerObj.priceCoins) {
        return { ok: false, error: `Need ${runnerObj.priceCoins} coins to unlock ${runnerObj.name}.` };
      }

      const nextCoins = currency === 'coins' ? user.coins - runnerObj.priceCoins : user.coins;
      const nextGems = currency === 'gems' ? user.gems - runnerObj.priceGems : user.gems;
      const nextUnlocked = Array.from(new Set<RunnerId>([...owned, runnerId]));

      setUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        unlockedRunners: nextUnlocked,
        activeRunner: runnerId,
      }));

      if (!isOnline) return { ok: true };
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
        await updateGoogleUnlock(user.uid, {
          coins: nextCoins,
          gems: nextGems,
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
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, isOnline, isSuperAdmin, user],
  );

  const adminSetUserPro = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
      nextIsPro: boolean,
      currentCoins = 0,
      proCoinsClaimed = false,
    ): Promise<{ ok: boolean; error?: string; coinsAdded?: number }> => {
      if (!isOnline) {
        return { ok: false, error: 'You are offline. Reconnect to manage accounts.' };
      }
      if (!isSuperAdmin || !auth.currentUser) {
        return { ok: false, error: 'Only the Super Admin can assign Pro status.' };
      }
      try {
        if (provider === 'google') {
          const res = await setGoogleUserProStatus(uid, nextIsPro, currentCoins, proCoinsClaimed);
          const coinsAdded = res.coinsAdded;
          await logFirestoreActivity(user, {
            actionType: 'admin',
            detail: `${nextIsPro ? 'Granted Pro status' : 'Updated Pro status'} for Google account ${uid.slice(0, 8)}${coinsAdded ? ' (+10,000 Coins)' : ''}`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          if (uid === user.uid) {
            setUser((prev) => ({
              ...prev,
              isPro: res.isPro,
              proCoinsClaimed: res.proCoinsClaimed,
              coins: res.coins,
            }));
          }
          return { ok: true, coinsAdded };
        }
        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/pro`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ isPro: nextIsPro }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Failed to update Pro status.' };
        }
        const coinsAdded = nextIsPro && !proCoinsClaimed ? 10000 : 0;
        refreshLeaderboard();
        return { ok: true, coinsAdded };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to update Pro status.' };
      }
    },
    [isOnline, isSuperAdmin, refreshLeaderboard, user],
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
      if (user.authProvider === 'google' && auth.currentUser && auth.currentUser.uid === user.uid) {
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
    [backendToken, isOnline, refreshLeaderboard, user],
  );

  return (
    <AppContext.Provider
      value={{
        user,
        isOnline,
        hasPro4KVisuals,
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
