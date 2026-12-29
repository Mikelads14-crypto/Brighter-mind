import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ALL_BACKGROUND_IDS,
  ALL_BOARD_STYLE_IDS,
  ALL_RUNNER_IDS,
  ALL_THEME_IDS,
  auth,
  claimFrostCoinGift,
  claimTierAndAdminRewardsFirestore,
  createUserNotification,
  CURRENT_PROGRESS_EPOCH,
  deleteGoogleUserAccount,
  deleteNotification,
  fetchGoogleLeaderboard,
  firebaseLogInWithEmail,
  firebaseSignUpWithEmail,
  freezeUserForModeration,
  getRedirectResult,
  getVerifiedAdminRole,
  googleProvider,
  loadOrCreateGoogleProfile,
  logFirestoreActivity,
  markAllNotificationsRead,
  markNotificationRead,
  recordGoogleProgress,
  removeArenaPresence,
  removeFriendship,
  resetAllFirestoreAccountsProgress,
  respondToFriendRequest,
  sanitizeProfilePicture,
  sendFriendMessage,
  sendFriendRequest,
  sendFrostCoinsToFriend,
  setGoogleUserStoppedStatus,
  setGoogleUserTierStatus,
  signInWithRedirect,
  subscribeToArenaPresence,
  subscribeToFriendships,
  subscribeToFrostTransfers,
  subscribeToNotifications,
  subscribeToUserProfile,
  syncPublicLeaderboard,
  updateGoogleCustomization,
  updateGoogleUnlock,
  upsertArenaPresence,
  type ProgressDeltaInput,
} from '../firebase';
import { translate } from '../data/i18n';
import { checkMessageModeration } from '../data/moderation';
import {
  BACKGROUND_OPTIONS,
  BOARD_STYLE_OPTIONS,
  CHRISTMAS_MILESTONES,
  FREE_DEFAULT_THEMES,
  PLUS_DEFAULT_THEMES,
  PRO_DEFAULT_THEMES,
  PURCHASABLE_GAMES,
  RUNNER_CHARACTERS,
  THEME_OPTIONS,
} from '../data/themes';
import { useOnlineStatus } from '../hooks/usePWA';
import type {
  AdminRole,
  BackgroundId,
  BoardStyleId,
  ColorMode,
  DailyChallengeItem,
  FriendshipRecord,
  FrostTransferRecord,
  GameLevels,
  GameModeId,
  LanguageCode,
  LeaderboardEntry,
  NavTab,
  NotificationType,
  OnlinePlayerPresence,
  PurchasableGameId,
  RunnerId,
  SubscriptionTier,
  ThemeId,
  UserNotification,
  UserProfile,
} from '../types/app';

const OFFLINE_CACHE_KEY = 'brightmind_offline_profile_v1';
const ACTIVE_UID_KEY = 'brightmind_active_uid_v2';
const ACCOUNT_PROFILE_PREFIX = 'brightmind_profile_v2_';
const PENDING_SYNC_PREFIX = 'brightmind_pending_v2_';
const BACKEND_TOKEN_KEY = 'brightmind_backend_token_v2';
const LOCAL_EPOCH_KEY = 'brightmind_progress_epoch_v1';
const SUPERADMIN_SWEEP_EPOCH_KEY = 'brightmind_admin_sweep_epoch_v1';

function purgeLocalProgressCaches(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k === OFFLINE_CACHE_KEY ||
        k.startsWith(ACCOUNT_PROFILE_PREFIX) ||
        k.startsWith(PENDING_SYNC_PREFIX) ||
        k.startsWith('brightmind_runner_save')
      ) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      localStorage.removeItem(k);
    }
    localStorage.setItem(LOCAL_EPOCH_KEY, CURRENT_PROGRESS_EPOCH);
  } catch {
    // Ignore storage quota issues
  }
}

function ensureProgressEpochLocalReset(): void {
  try {
    if (localStorage.getItem(LOCAL_EPOCH_KEY) !== CURRENT_PROGRESS_EPOCH) {
      purgeLocalProgressCaches();
    }
  } catch {
    // Ignore storage errors
  }
}

export function getCurrentWeekKey(): string {
  const d = new Date();
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

const DEFAULT_GUEST: UserProfile = {
  uid: 'guest-local',
  displayName: 'Explorer',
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
    'water-sort': 1,
    ludo: 1,
    chess: 1,
    scrabble: 1,
    monopoly: 1,
    'memory-matrix': 1,
    'word-search': 1,
  },
  activeTheme: 'blue-gold',
  colorMode: 'dark',
  activeBackground: 'new-year-2027-gold-blue',
  activeRunner: 'volt-sprinter',
  activeBoardStyle: 'classic-wood',
  language: 'en',
  slideshowEnabled: false,
  slideshowIntervalSec: 20,
    unlockedThemes: [...FREE_DEFAULT_THEMES],
    unlockedBackgrounds: ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'],
    unlockedRunners: ['volt-sprinter'],
    unlockedGames: [],
    unlockedBoardStyles: ['classic-wood'],
    tier: 'free',
    isPro: false,
    proCoinsClaimed: false,
    accountStopped: false,
    freezeReason: '',
    lastAdminBonusDate: '',
    lastDailyTierDate: '',
    lastMonthlyFrostDate: '',
    lastChristmasGiftDate: '',
    lastClaimedGiftId: '',
    progressEpoch: CURRENT_PROGRESS_EPOCH,
    authProvider: 'guest',
};

interface PendingSyncPayload {
  coinsDelta: number;
  gemsDelta: number;
  frostCoinsDelta: number;
  xpDelta: number;
  weeklyXpDelta: number;
  christmasXpDelta: number;
  gamesPlayedDelta: number;
  gamesWonDelta: number;
  streakDays?: number;
  lastDailyDate?: string;
  dailyCompleted?: string[];
  lastWeeklyClaimKey?: string;
  claimedChristmasMilestones?: number[];
  gameLevels?: GameLevels;
  updatedAt: number;
}

function normalizeCachedProfile(parsed: Partial<UserProfile>): UserProfile {
  return {
    ...DEFAULT_GUEST,
    ...parsed,
    uid: typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : DEFAULT_GUEST.uid,
    coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : DEFAULT_GUEST.coins,
    gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.floor(parsed.gems)) : DEFAULT_GUEST.gems,
    frostCoins:
      typeof parsed.frostCoins === 'number' && Number.isFinite(parsed.frostCoins)
        ? Math.max(0, Math.floor(parsed.frostCoins))
        : 0,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
    weeklyXp:
      typeof parsed.weeklyXp === 'number' && Number.isFinite(parsed.weeklyXp)
        ? Math.max(0, Math.floor(parsed.weeklyXp))
        : 0,
    christmasXp:
      typeof parsed.christmasXp === 'number' && Number.isFinite(parsed.christmasXp)
        ? Math.max(0, Math.floor(parsed.christmasXp))
        : 0,
    gamesPlayed:
      typeof parsed.gamesPlayed === 'number' && Number.isFinite(parsed.gamesPlayed)
        ? Math.max(0, Math.floor(parsed.gamesPlayed))
        : 0,
    gamesWon:
      typeof parsed.gamesWon === 'number' && Number.isFinite(parsed.gamesWon)
        ? Math.max(0, Math.floor(parsed.gamesWon))
        : 0,
    streakDays:
      typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays)
        ? Math.max(1, Math.floor(parsed.streakDays))
        : 1,
    claimedChristmasMilestones: Array.isArray(parsed.claimedChristmasMilestones)
      ? parsed.claimedChristmasMilestones.filter((m): m is number => typeof m === 'number' && Number.isInteger(m))
      : [],
    dailyCompleted: Array.isArray(parsed.dailyCompleted)
      ? parsed.dailyCompleted.filter((d): d is string => typeof d === 'string')
      : [],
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
        ? Array.from(new Set<ThemeId>([...FREE_DEFAULT_THEMES, ...parsed.unlockedThemes]))
        : DEFAULT_GUEST.unlockedThemes,
    unlockedBackgrounds:
      Array.isArray(parsed.unlockedBackgrounds) && parsed.unlockedBackgrounds.length > 0
        ? Array.from(
            new Set<BackgroundId>(['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda', ...parsed.unlockedBackgrounds]),
          )
        : DEFAULT_GUEST.unlockedBackgrounds,
    unlockedRunners:
      Array.isArray(parsed.unlockedRunners) && parsed.unlockedRunners.length > 0
        ? parsed.unlockedRunners
        : DEFAULT_GUEST.unlockedRunners,
    unlockedGames: Array.isArray(parsed.unlockedGames) ? parsed.unlockedGames : [],
    unlockedBoardStyles:
      Array.isArray(parsed.unlockedBoardStyles) && parsed.unlockedBoardStyles.length > 0
        ? parsed.unlockedBoardStyles
        : DEFAULT_GUEST.unlockedBoardStyles,
  };
}

function readAccountCachedProfile(uid: string): UserProfile | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(`${ACCOUNT_PROFILE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed.displayName !== 'string') return null;
    return normalizeCachedProfile({ ...parsed, uid });
  } catch {
    return null;
  }
}

function writeAccountCachedProfile(profile: UserProfile): void {
  if (!profile?.uid) return;
  try {
    const serialized = JSON.stringify(profile);
    localStorage.setItem(`${ACCOUNT_PROFILE_PREFIX}${profile.uid}`, serialized);
    localStorage.setItem(ACTIVE_UID_KEY, profile.uid);
    localStorage.setItem(OFFLINE_CACHE_KEY, serialized);
  } catch {
    // Ignore storage quota issues
  }
}

function readInitialCachedProfile(): UserProfile {
  ensureProgressEpochLocalReset();
  try {
    const activeUid = localStorage.getItem(ACTIVE_UID_KEY);
    if (activeUid) {
      const byUid = readAccountCachedProfile(activeUid);
      if (byUid && byUid.progressEpoch === CURRENT_PROGRESS_EPOCH) return byUid;
    }
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return DEFAULT_GUEST;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed.displayName !== 'string') return DEFAULT_GUEST;
    if (parsed.progressEpoch !== CURRENT_PROGRESS_EPOCH) return DEFAULT_GUEST;
    const migrated = normalizeCachedProfile(parsed);
    writeAccountCachedProfile(migrated);
    return migrated;
  } catch {
    return DEFAULT_GUEST;
  }
}

function readStoredBackendToken(uid: string): string | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(BACKEND_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { uid?: string; token?: string };
    if (parsed && parsed.uid === uid && typeof parsed.token === 'string' && parsed.token.trim()) {
      return parsed.token;
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredBackendToken(uid: string | null, token: string | null): void {
  try {
    if (uid && token) {
      localStorage.setItem(BACKEND_TOKEN_KEY, JSON.stringify({ uid, token }));
    } else {
      localStorage.removeItem(BACKEND_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

function readPendingSync(uid: string): PendingSyncPayload | null {
  if (!uid || uid === 'guest-local') return null;
  try {
    const raw = localStorage.getItem(`${PENDING_SYNC_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSyncPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      coinsDelta: Math.trunc(Number(parsed.coinsDelta) || 0),
      gemsDelta: Math.trunc(Number(parsed.gemsDelta) || 0),
      frostCoinsDelta: Math.trunc(Number(parsed.frostCoinsDelta) || 0),
      xpDelta: Math.max(0, Math.trunc(Number(parsed.xpDelta) || 0)),
      weeklyXpDelta: Math.max(0, Math.trunc(Number(parsed.weeklyXpDelta) || 0)),
      christmasXpDelta: Math.max(0, Math.trunc(Number(parsed.christmasXpDelta) || 0)),
      gamesPlayedDelta: Math.max(0, Math.trunc(Number(parsed.gamesPlayedDelta) || 0)),
      gamesWonDelta: Math.max(0, Math.trunc(Number(parsed.gamesWonDelta) || 0)),
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : undefined,
      lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : undefined,
      dailyCompleted: Array.isArray(parsed.dailyCompleted) ? parsed.dailyCompleted : undefined,
      lastWeeklyClaimKey:
        typeof parsed.lastWeeklyClaimKey === 'string' ? parsed.lastWeeklyClaimKey : undefined,
      claimedChristmasMilestones: Array.isArray(parsed.claimedChristmasMilestones)
        ? parsed.claimedChristmasMilestones
        : undefined,
      gameLevels: parsed.gameLevels,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writePendingSync(uid: string, payload: PendingSyncPayload | null): void {
  if (!uid || uid === 'guest-local') return;
  try {
    if (!payload || !hasPendingProgressChanges(payload)) {
      localStorage.removeItem(`${PENDING_SYNC_PREFIX}${uid}`);
      return;
    }
    localStorage.setItem(`${PENDING_SYNC_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

function hasPendingProgressChanges(p: PendingSyncPayload | null): boolean {
  if (!p) return false;
  return (
    p.coinsDelta !== 0 ||
    p.gemsDelta !== 0 ||
    p.frostCoinsDelta !== 0 ||
    p.xpDelta > 0 ||
    p.weeklyXpDelta > 0 ||
    p.christmasXpDelta > 0 ||
    p.gamesPlayedDelta > 0 ||
    p.gamesWonDelta > 0 ||
    typeof p.streakDays === 'number' ||
    Boolean(p.lastDailyDate) ||
    Boolean(p.dailyCompleted && p.dailyCompleted.length > 0) ||
    Boolean(p.lastWeeklyClaimKey) ||
    Boolean(p.claimedChristmasMilestones && p.claimedChristmasMilestones.length > 0) ||
    Boolean(p.gameLevels)
  );
}

function enqueuePendingSync(uid: string, patch: Partial<PendingSyncPayload>): PendingSyncPayload | null {
  if (!uid || uid === 'guest-local') return null;
  const prev = readPendingSync(uid);
  const today = new Date().toISOString().slice(0, 10);

  let mergedLevels = prev?.gameLevels ? { ...prev.gameLevels } : undefined;
  if (patch.gameLevels) {
    mergedLevels = { ...DEFAULT_GUEST.gameLevels, ...(mergedLevels || {}) };
    for (const k of Object.keys(patch.gameLevels) as Array<keyof GameLevels>) {
      mergedLevels[k] = Math.max(mergedLevels[k] ?? 1, patch.gameLevels[k] ?? 1);
    }
  }

  const prevDaily = prev?.lastDailyDate === today && Array.isArray(prev.dailyCompleted) ? prev.dailyCompleted : [];
  const nextDailyInput =
    patch.lastDailyDate === today && Array.isArray(patch.dailyCompleted) ? patch.dailyCompleted : [];
  const mergedDaily = Array.from(new Set([...prevDaily, ...nextDailyInput])).slice(0, 10);

  const mergedMilestones = Array.from(
    new Set([...(prev?.claimedChristmasMilestones || []), ...(patch.claimedChristmasMilestones || [])]),
  ).slice(0, 10);

  const next: PendingSyncPayload = {
    coinsDelta: (prev?.coinsDelta ?? 0) + Math.trunc(patch.coinsDelta || 0),
    gemsDelta: (prev?.gemsDelta ?? 0) + Math.trunc(patch.gemsDelta || 0),
    frostCoinsDelta: (prev?.frostCoinsDelta ?? 0) + Math.trunc(patch.frostCoinsDelta || 0),
    xpDelta: (prev?.xpDelta ?? 0) + Math.max(0, Math.trunc(patch.xpDelta || 0)),
    weeklyXpDelta: (prev?.weeklyXpDelta ?? 0) + Math.max(0, Math.trunc(patch.weeklyXpDelta || 0)),
    christmasXpDelta: (prev?.christmasXpDelta ?? 0) + Math.max(0, Math.trunc(patch.christmasXpDelta || 0)),
    gamesPlayedDelta: (prev?.gamesPlayedDelta ?? 0) + Math.max(0, Math.trunc(patch.gamesPlayedDelta || 0)),
    gamesWonDelta: (prev?.gamesWonDelta ?? 0) + Math.max(0, Math.trunc(patch.gamesWonDelta || 0)),
    streakDays:
      typeof patch.streakDays === 'number' || typeof prev?.streakDays === 'number'
        ? Math.max(prev?.streakDays ?? 1, patch.streakDays ?? 1)
        : undefined,
    lastDailyDate: patch.lastDailyDate || prev?.lastDailyDate,
    dailyCompleted: mergedDaily.length > 0 ? mergedDaily : undefined,
    lastWeeklyClaimKey: patch.lastWeeklyClaimKey || prev?.lastWeeklyClaimKey,
    claimedChristmasMilestones: mergedMilestones.length > 0 ? mergedMilestones : undefined,
    gameLevels: mergedLevels,
    updatedAt: Date.now(),
  };

  writePendingSync(uid, next);
  return next;
}

function subtractFlushedPendingSync(uid: string, flushed: PendingSyncPayload): void {
  const current = readPendingSync(uid);
  if (!current) return;
  if (current.updatedAt <= flushed.updatedAt) {
    writePendingSync(uid, null);
    return;
  }
  const remaining: PendingSyncPayload = {
    coinsDelta: current.coinsDelta - flushed.coinsDelta,
    gemsDelta: current.gemsDelta - flushed.gemsDelta,
    frostCoinsDelta: current.frostCoinsDelta - flushed.frostCoinsDelta,
    xpDelta: Math.max(0, current.xpDelta - flushed.xpDelta),
    weeklyXpDelta: Math.max(0, current.weeklyXpDelta - flushed.weeklyXpDelta),
    christmasXpDelta: Math.max(0, current.christmasXpDelta - flushed.christmasXpDelta),
    gamesPlayedDelta: Math.max(0, current.gamesPlayedDelta - flushed.gamesPlayedDelta),
    gamesWonDelta: Math.max(0, current.gamesWonDelta - flushed.gamesWonDelta),
    gameLevels: current.gameLevels,
    streakDays: current.streakDays,
    lastDailyDate: current.lastDailyDate,
    dailyCompleted: current.dailyCompleted,
    lastWeeklyClaimKey: current.lastWeeklyClaimKey,
    claimedChristmasMilestones: current.claimedChristmasMilestones,
    updatedAt: current.updatedAt,
  };
  writePendingSync(uid, remaining);
}

function applyPendingToProfile(profile: UserProfile, pending: PendingSyncPayload | null): UserProfile {
  if (!pending || !hasPendingProgressChanges(pending)) return profile;
  const today = new Date().toISOString().slice(0, 10);
  const mergedLevels = { ...profile.gameLevels };
  if (pending.gameLevels) {
    for (const k of Object.keys(pending.gameLevels) as Array<keyof GameLevels>) {
      mergedLevels[k] = Math.max(mergedLevels[k] ?? 1, pending.gameLevels[k] ?? 1);
    }
  }
  const mergedMilestones = Array.from(
    new Set([...(profile.claimedChristmasMilestones || []), ...(pending.claimedChristmasMilestones || [])]),
  ).slice(0, 10);
  const existingDaily =
    profile.lastDailyDate === today && Array.isArray(profile.dailyCompleted) ? profile.dailyCompleted : [];
  const pendingDaily =
    pending.lastDailyDate === today && Array.isArray(pending.dailyCompleted) ? pending.dailyCompleted : [];
  const mergedDaily = Array.from(new Set([...existingDaily, ...pendingDaily])).slice(0, 10);

  return {
    ...profile,
    coins: Math.max(0, Math.min(10000000, profile.coins + pending.coinsDelta)),
    gems: Math.max(0, Math.min(1000000, profile.gems + pending.gemsDelta)),
    frostCoins: Math.max(0, Math.min(1000000, profile.frostCoins + pending.frostCoinsDelta)),
    xp: Math.min(10000000, profile.xp + pending.xpDelta),
    weeklyXp: Math.min(10000000, (profile.weeklyXp ?? 0) + pending.weeklyXpDelta),
    christmasXp: Math.min(10000000, (profile.christmasXp ?? 0) + pending.christmasXpDelta),
    gamesPlayed: Math.min(1000000, profile.gamesPlayed + pending.gamesPlayedDelta),
    gamesWon: Math.min(1000000, profile.gamesWon + pending.gamesWonDelta),
    streakDays: Math.max(profile.streakDays, pending.streakDays ?? profile.streakDays),
    lastDailyDate: pending.lastDailyDate || profile.lastDailyDate,
    dailyCompleted: mergedDaily,
    lastWeeklyClaimKey: pending.lastWeeklyClaimKey || profile.lastWeeklyClaimKey,
    claimedChristmasMilestones: mergedMilestones,
    gameLevels: mergedLevels,
  };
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
  effectiveTier: SubscriptionTier;
  language: LanguageCode;
  t: (key: string) => string;
  currentWeekKey: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isExecutiveAdmin: boolean;
  adminRole: AdminRole;
  adminDailyClaimNotice: string | null;
  dismissAdminDailyNotice: () => void;
  authReady: boolean;
  authBusy: boolean;
  cloudSyncing: boolean;
  authError: string | null;
  syncCloudProfile: () => Promise<boolean>;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeGameMode: GameModeId | null;
  activeDailyId: string | null;
  isGameFullscreen: boolean;
  launchGame: (mode: GameModeId, dailyId?: string | null) => void;
  exitGame: () => void;
  dailyChallenges: DailyChallengeItem[];
  leaderboard: LeaderboardEntry[];
  refreshLeaderboard: () => Promise<void>;
  notifications: UserNotification[];
  unreadNotificationCount: number;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  pushNotification: (params: {
    type: NotificationType;
    title: string;
    body: string;
    roomCode?: string;
  }) => Promise<void>;
  onlinePlayers: OnlinePlayerPresence[];
  friendships: FriendshipRecord[];
  incomingFrostGifts: FrostTransferRecord[];
  sentFrostGifts: FrostTransferRecord[];
  sendFriendRequestAction: (target: {
    uid: string;
    displayName: string;
    profilePicture?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  respondFriendRequestAction: (
    pairId: string,
    accept: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  removeFriendshipAction: (pairId: string) => Promise<{ ok: boolean; error?: string }>;
  sendFriendMessageAction: (
    pairId: string,
    recipientUid: string,
    text: string,
  ) => Promise<{ ok: boolean; error?: string; frozeAccount?: boolean }>;
  sendFrostGiftAction: (
    target: { uid: string; displayName: string },
    amount: number,
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  claimFrostGiftAction: (
    transferId: string,
  ) => Promise<{ ok: boolean; error?: string; amount?: number; fromName?: string }>;
  sendArenaInvite: (targetUid: string, roomCode: string, modeLabel?: string) => Promise<boolean>;
  signUpWithBackend: (displayName: string, email: string, password: string) => Promise<boolean>;
  logInWithBackend: (email: string, password: string) => Promise<boolean>;
  logInWithGoogle: () => Promise<boolean>;
  logOut: () => Promise<void>;
  clearAuthError: () => void;
  updateDisplayName: (name: string) => Promise<{ ok: boolean; error?: string }>;
  updateProfilePicture: (pic: string) => Promise<{ ok: boolean; error?: string }>;
  uploadAvatarDataUrl: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  toggleColorMode: (mode?: ColorMode) => Promise<{ ok: boolean; error?: string }>;
  setLanguage: (lang: LanguageCode) => Promise<{ ok: boolean; error?: string }>;
  updateSlideshowSettings: (
    enabled: boolean,
    intervalSec: number,
  ) => Promise<{ ok: boolean; error?: string }>;
  canUseGame: (gameId: GameModeId) => boolean;
  unlockGame: (gameId: PurchasableGameId) => Promise<{ ok: boolean; error?: string }>;
  canUseBoardStyle: (styleId: BoardStyleId) => boolean;
  selectOrUnlockBoardStyle: (
    styleId: BoardStyleId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockTheme: (
    themeId: ThemeId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  selectOrUnlockBackground: (
    bgId: BackgroundId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  previewBackgroundId: BackgroundId | null;
  setPreviewBackgroundId: (bgId: BackgroundId | null) => void;
  tutorialOpen: boolean;
  openTutorial: () => void;
  closeTutorial: () => void;
  selectOrUnlockRunner: (
    runnerId: RunnerId,
    currency?: PurchaseCurrency,
  ) => Promise<{ ok: boolean; error?: string }>;
  claimWeeklyXpAward: () => Promise<{ ok: boolean; error?: string }>;
  claimChristmasMilestone: (xpTarget: number) => Promise<{ ok: boolean; error?: string }>;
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
    reason?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  adminDeleteUser: (
    provider: 'google' | 'backend',
    uid: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  adminResetAllProgress: () => Promise<{
    ok: boolean;
    error?: string;
    resetCount?: number;
    leaderboardCleared?: number;
  }>;
  freezeForModeration: (reason: string) => Promise<void>;
  spendCoinsForHint: (cost: number) => boolean;
  recordGameCompletion: (params: {
    gameType: string;
    score: number;
    won: boolean;
    coinsEarned: number;
    gemsEarned: number;
    frostCoinsEarned?: number;
    xpEarned: number;
    dailyChallengeId?: string | null;
    completedLevel?: number;
  }) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
          return 'Could not sync your cloud profile right now. Please sign out and sign in again, or try Continue with Google.';
        }
        return parsed.error;
      }
    } catch {
      // Fall through to standard Firebase auth code matching
    }
  }
  if (raw.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized yet in Firebase Auth. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try logging in instead.';
  }
  if (raw.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using another sign-in method. Try Continue with Google or your existing password.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (raw.includes('auth/user-disabled')) {
    return 'This account has been disabled by an administrator.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many sign-in attempts. Please wait a moment and try again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error during sign-in. Check your connection and try again.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is disabled in Firebase Console. Click Continue with Google above for instant sign-in, or enable Email/Password in Firebase Auth.';
  }
  return raw;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<UserProfile>(() => readInitialCachedProfile());
  const [backendToken, setBackendTokenState] = useState<string | null>(() =>
    readStoredBackendToken(user.uid),
  );
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [previewBackgroundId, setPreviewBackgroundId] = useState<BackgroundId | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('brightmind_first_timer_tutorial_v1') !== 'seen';
    } catch {
      return false;
    }
  });
  const openTutorial = useCallback(() => setTutorialOpen(true), []);
  const closeTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      localStorage.setItem('brightmind_first_timer_tutorial_v1', 'seen');
    } catch {
      // Ignore storage failures
    }
  }, []);
  const [activeGameMode, setActiveGameMode] = useState<GameModeId | null>(null);
  const [activeDailyId, setActiveDailyId] = useState<string | null>(null);
  const previousTabRef = useRef<NavTab>('home');
  const activeTabRef = useRef<NavTab>(activeTab);
  activeTabRef.current = activeTab;
  const activeGameModeRef = useRef<GameModeId | null>(activeGameMode);
  activeGameModeRef.current = activeGameMode;
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallengeItem[]>(FALLBACK_DAILY);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerPresence[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [incomingFrostGifts, setIncomingFrostGifts] = useState<FrostTransferRecord[]>([]);
  const [sentFrostGifts, setSentFrostGifts] = useState<FrostTransferRecord[]>([]);
  const [adminDailyClaimNotice, setAdminDailyClaimNotice] = useState<string | null>(null);
  const loggedSessionUidRef = useRef<string | null>(null);
  const resolvedRewardKeysRef = useRef<Set<string>>(new Set());
  const claimedRewardPromisesRef = useRef<Map<string, Promise<UserProfile>>>(new Map());
  const lastPresenceKeyRef = useRef<string>('');
  const explicitAuthInFlightRef = useRef<boolean>(false);
  const lastLocalCustomizationAtRef = useRef<number>(0);
  const lastLocalProgressAtRef = useRef<number>(0);
  const syncFlushInFlightRef = useRef<Map<string, Promise<{ ok: boolean; syncedProfile?: UserProfile }>>>(
    new Map(),
  );
  const hintFlushTimerRef = useRef<number | null>(null);
  const userRef = useRef<UserProfile>(user);
  userRef.current = user;
  const backendTokenRef = useRef<string | null>(backendToken);
  backendTokenRef.current = backendToken;

  const setBackendToken = useCallback((token: string | null, ownerUid?: string | null) => {
    backendTokenRef.current = token;
    setBackendTokenState(token);
    saveStoredBackendToken(ownerUid ?? null, token);
  }, []);

  const commitUser = useCallback((updater: UserProfile | ((prev: UserProfile) => UserProfile)) => {
    setUser((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      userRef.current = next;
      writeAccountCachedProfile(next);
      return next;
    });
  }, []);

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
  const language: LanguageCode = user.language || 'en';
  const currentWeekKey = getCurrentWeekKey();
  const t = useCallback((key: string) => translate(language, key), [language]);

  const dismissAdminDailyNotice = useCallback(() => setAdminDailyClaimNotice(null), []);

  const pushNotification = useCallback(
    async (params: {
      type: NotificationType;
      title: string;
      body: string;
      roomCode?: string;
    }) => {
      const curUser = userRef.current;
      if (isOnline && auth.currentUser && auth.currentUser.uid === curUser.uid && !backendToken) {
        await createUserNotification(curUser.uid, params);
        return;
      }
      const localItem: UserNotification = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uid: curUser.uid,
        type: params.type,
        title: params.title,
        body: params.body,
        read: false,
        roomCode: params.roomCode,
        timestamp: Date.now(),
      };
      setNotifications((prev) => [localItem, ...prev].slice(0, 40));
    },
    [backendToken, isOnline],
  );

  const markNotificationAsRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      const curUser = userRef.current;
      if (isOnline && auth.currentUser && auth.currentUser.uid === curUser.uid && !id.startsWith('local-')) {
        await markNotificationRead(curUser.uid, id).catch(() => {});
      }
    },
    [isOnline],
  );

  const markAllNotificationsAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.read && !n.id.startsWith('local-')).map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    const curUser = userRef.current;
    if (isOnline && auth.currentUser && auth.currentUser.uid === curUser.uid && unreadIds.length > 0) {
      await markAllNotificationsRead(curUser.uid, unreadIds).catch(() => {});
    }
  }, [isOnline, notifications]);

  const dismissNotification = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      const curUser = userRef.current;
      if (isOnline && auth.currentUser && auth.currentUser.uid === curUser.uid && !id.startsWith('local-')) {
        await deleteNotification(curUser.uid, id).catch(() => {});
      }
    },
    [isOnline],
  );

  const sendArenaInvite = useCallback(
    async (targetUid: string, roomCode: string, modeLabel = 'Arena Match'): Promise<boolean> => {
      const curUser = userRef.current;
      if (!isOnline || !auth.currentUser || !targetUid || !roomCode) return false;
      try {
        await createUserNotification(targetUid, {
          type: 'arena_invite',
          title: `Invite from ${curUser.displayName}`,
          body: `${curUser.displayName} invited you to ${modeLabel} (Room ${roomCode}).`,
          senderUid: curUser.uid,
          senderName: curUser.displayName,
          roomCode,
        });
        return true;
      } catch {
        return false;
      }
    },
    [isOnline],
  );

  useEffect(() => {
    writeAccountCachedProfile(user);
  }, [user]);

  useEffect(() => {
    const root = document.documentElement;
    const mode: ColorMode = user.colorMode === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', user.activeTheme);
    root.setAttribute('data-mode', mode);
    root.setAttribute('lang', language);
    root.setAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    root.classList.toggle('dark', mode === 'dark');
  }, [language, user.activeTheme, user.colorMode]);

  // Complete any redirect sign-in returned from mobile / Netlify popup fallback
  useEffect(() => {
    if (!isOnline) return;
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setAuthError(null);
          setActiveTab((prev) => (prev === 'login' || prev === 'signup' ? 'home' : prev));
        }
      })
      .catch((err) => {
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
      if (resolvedRewardKeysRef.current.has(claimKey)) {
        return profile;
      }
      const inFlight = claimedRewardPromisesRef.current.get(claimKey);
      if (inFlight) {
        return inFlight;
      }

      const task = (async (): Promise<UserProfile> => {
        try {
          const res = await claimTierAndAdminRewardsFirestore(profile.uid, today, profile);
          resolvedRewardKeysRef.current.add(claimKey);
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
            lastChristmasGiftDate: res.lastChristmasGiftDate,
          };
          if (res.christmasGiftAdded > 0) {
            createUserNotification(profile.uid, {
              type: 'frost_gift',
              title: 'Christmas Day Gift (Dec 25)!',
              body: `Happy Christmas! You received +${res.christmasGiftAdded} Frost Coins for being online on Dec 25.`,
            }).catch(() => {});
          }
          if (res.notice) {
            setAdminDailyClaimNotice(res.notice);
            if (res.christmasGiftAdded === 0 || res.coinsAdded > 0 || res.frostAdded > res.christmasGiftAdded) {
              createUserNotification(profile.uid, {
                type: 'reward',
                title: 'Tier Reward Claimed',
                body: res.notice,
              }).catch(() => {});
            }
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
        } finally {
          claimedRewardPromisesRef.current.delete(claimKey);
        }
      })();

      claimedRewardPromisesRef.current.set(claimKey, task);
      return task;
    },
    [isOnline],
  );

  const loadCloudSessionWithRetries = useCallback(
    async (
      fbUser: NonNullable<typeof auth.currentUser>,
      providerLabel: 'google' | 'backend',
      guestSeed: UserProfile | null,
    ): Promise<UserProfile> => {
      const fallbackName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Player';
      const retryDelays = [250, 650];
      let lastErr: unknown = null;

      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
          await fbUser.getIdToken(attempt > 0).catch(() => {});
          const loaded = await loadOrCreateGoogleProfile(
            fbUser.uid,
            fallbackName,
            fbUser.email,
            guestSeed,
            fbUser.photoURL,
            providerLabel,
          );
          return loaded;
        } catch (err) {
          lastErr = err;
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          const isRetryable =
            msg.includes('permission-denied') ||
            msg.includes('missing or insufficient permissions') ||
            msg.includes('unavailable') ||
            msg.includes('network');
          if (!isRetryable || attempt >= retryDelays.length) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, retryDelays[attempt]));
        }
      }
      throw lastErr;
    },
    [],
  );

  const flushPendingSyncForAccount = useCallback(
    async (
      profile: UserProfile,
      triggerGame?: {
        gameType: string;
        score: number;
        coinsEarned: number;
        gemsEarned: number;
      },
      explicitToken?: string | null,
      profileIncludesPending = false,
    ): Promise<{ ok: boolean; syncedProfile?: UserProfile }> => {
      if (!isOnline || !profile?.uid || profile.uid === 'guest-local' || profile.authProvider === 'guest') {
        return { ok: false };
      }

      const existingFlight = syncFlushInFlightRef.current.get(profile.uid);
      if (existingFlight) {
        await existingFlight.catch(() => {});
      }

      const runFlush = async (): Promise<{ ok: boolean; syncedProfile?: UserProfile }> => {
        const pending = readPendingSync(profile.uid);
        if (!pending && !triggerGame) {
          return { ok: true, syncedProfile: profile };
        }

        const activeToken =
          explicitToken !== undefined ? explicitToken : backendTokenRef.current;

        const fbBacked =
          auth.currentUser !== null && auth.currentUser.uid === profile.uid && !activeToken;
        if (fbBacked) {
          const mergedProfile =
            pending && !profileIncludesPending ? applyPendingToProfile(profile, pending) : profile;
          const deltas: ProgressDeltaInput = {
            coinsDelta: pending?.coinsDelta ?? 0,
            gemsDelta: pending?.gemsDelta ?? 0,
            frostCoinsDelta: pending?.frostCoinsDelta ?? 0,
            xpDelta: pending?.xpDelta ?? 0,
            weeklyXpDelta: pending?.weeklyXpDelta ?? 0,
            christmasXpDelta: pending?.christmasXpDelta ?? 0,
            gamesPlayedDelta: pending?.gamesPlayedDelta ?? 0,
            gamesWonDelta: pending?.gamesWonDelta ?? 0,
          };

          try {
            const synced = await recordGoogleProgress(
              mergedProfile,
              triggerGame?.gameType || 'offline-sync',
              triggerGame?.score ?? 0,
              triggerGame?.coinsEarned ?? Math.max(0, deltas.coinsDelta || 0),
              triggerGame?.gemsEarned ?? Math.max(0, deltas.gemsDelta || 0),
              pending ? deltas : undefined,
            );
            if (!synced) {
              return { ok: false };
            }
            if (pending) {
              subtractFlushedPendingSync(profile.uid, pending);
            }
            const remaining = readPendingSync(profile.uid);
            const finalProfile = remaining ? applyPendingToProfile(synced, remaining) : synced;
            return { ok: true, syncedProfile: finalProfile };
          } catch (err) {
            console.warn('Firestore progress sync deferred to offline queue:', err);
            return { ok: false };
          }
        }

        if (profile.authProvider === 'backend' && activeToken) {
          if (!pending) {
            return { ok: true, syncedProfile: profile };
          }
          try {
            const res = await fetch('/api/profile/sync-progress', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${activeToken}`,
              },
              body: JSON.stringify(pending),
            });
            if (!res.ok) {
              return { ok: false };
            }
            const data = (await res.json()) as { user?: UserProfile };
            subtractFlushedPendingSync(profile.uid, pending);
            if (data.user) {
              const remaining = readPendingSync(profile.uid);
              const finalProfile = remaining ? applyPendingToProfile(data.user, remaining) : data.user;
              return { ok: true, syncedProfile: finalProfile };
            }
            return { ok: true };
          } catch {
            return { ok: false };
          }
        }

        return { ok: false };
      };

      const promise = runFlush().finally(() => {
        if (syncFlushInFlightRef.current.get(profile.uid) === promise) {
          syncFlushInFlightRef.current.delete(profile.uid);
        }
      });
      syncFlushInFlightRef.current.set(profile.uid, promise);
      return promise;
    },
    [isOnline],
  );

  const syncCloudProfile = useCallback(async (): Promise<boolean> => {
    const curUser = userRef.current;
    const fbUser = auth.currentUser;
    const activeToken = backendTokenRef.current;

    if (!isOnline) return false;

    if (curUser.authProvider === 'backend' && activeToken && (!fbUser || fbUser.uid !== curUser.uid)) {
      setCloudSyncing(true);
      setAuthError(null);
      try {
        const flushRes = await flushPendingSyncForAccount(curUser, undefined, activeToken, true);
        const res = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${activeToken}` },
        }).catch(() => null);
        if (res && res.ok) {
          const data = (await res.json()) as { user?: UserProfile; dailyNotice?: string | null };
          if (data.user) {
            const remaining = readPendingSync(data.user.uid);
            const finalProfile = remaining ? applyPendingToProfile(data.user, remaining) : data.user;
            commitUser(finalProfile);
            if (data.dailyNotice) setAdminDailyClaimNotice(data.dailyNotice);
            return flushRes.ok || !hasPendingProgressChanges(remaining);
          }
        }
        return flushRes.ok;
      } catch {
        return false;
      } finally {
        setCloudSyncing(false);
      }
    }

    if (!fbUser) return false;
    setCloudSyncing(true);
    setAuthError(null);
    try {
      const isGoogleProvider = fbUser.providerData.some((p) => p.providerId === 'google.com');
      const providerLabel: 'google' | 'backend' = isGoogleProvider ? 'google' : 'backend';
      const liveCurrent = userRef.current;
      const sameAccountCache = readAccountCachedProfile(fbUser.uid);
      const guestSeed =
        sameAccountCache ||
        (liveCurrent.authProvider === 'guest' && liveCurrent.gamesPlayed > 0 ? liveCurrent : null);

      let loaded = await loadCloudSessionWithRetries(fbUser, providerLabel, guestSeed);
      const pendingBeforeFlush = readPendingSync(fbUser.uid);
      const flushRes = await flushPendingSyncForAccount(loaded, undefined, null);
      if (flushRes.syncedProfile) {
        loaded = flushRes.syncedProfile;
      } else if (pendingBeforeFlush) {
        loaded = applyPendingToProfile(loaded, pendingBeforeFlush);
      }

      loaded = await maybeClaimTierAndAdminRewards(loaded);
      const remaining = readPendingSync(fbUser.uid);
      if (remaining) {
        loaded = applyPendingToProfile(loaded, remaining);
      }
      setBackendToken(null);
      commitUser(loaded);
      setAuthError(null);
      return flushRes.ok;
    } catch (err) {
      console.warn('Sync cloud profile warning:', err);
      setAuthError(null);
      return false;
    } finally {
      setCloudSyncing(false);
    }
  }, [
    commitUser,
    flushPendingSyncForAccount,
    isOnline,
    loadCloudSessionWithRetries,
    maybeClaimTierAndAdminRewards,
    setBackendToken,
  ]);

  // Listen for Firebase auth state (Google + Firebase Email accounts across preview & Netlify)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !isOnline) {
        if (userRef.current.uid !== fbUser.uid) {
          const cached = readAccountCachedProfile(fbUser.uid);
          if (cached) {
            const pending = readPendingSync(fbUser.uid);
            commitUser(pending ? applyPendingToProfile(cached, pending) : cached);
          }
        }
        setAuthReady(true);
        return;
      }
      if (fbUser && isOnline) {
        if (explicitAuthInFlightRef.current) {
          setAuthReady(true);
          return;
        }
        setCloudSyncing(true);
        try {
          const isGoogleProvider = fbUser.providerData.some((p) => p.providerId === 'google.com');
          const providerLabel: 'google' | 'backend' = isGoogleProvider ? 'google' : 'backend';
          const liveCurrent = userRef.current;
          const sameAccountCache = readAccountCachedProfile(fbUser.uid);
          const guestSeed =
            sameAccountCache ||
            (liveCurrent.authProvider === 'guest' && liveCurrent.gamesPlayed > 0
              ? liveCurrent
              : null);
          let loaded = await loadCloudSessionWithRetries(fbUser, providerLabel, guestSeed);
          const pendingBeforeFlush = readPendingSync(fbUser.uid);
          const flushRes = await flushPendingSyncForAccount(loaded, undefined, null);
          if (flushRes.syncedProfile) {
            loaded = flushRes.syncedProfile;
          } else if (pendingBeforeFlush) {
            loaded = applyPendingToProfile(loaded, pendingBeforeFlush);
          }
          loaded = await maybeClaimTierAndAdminRewards(loaded);
          const remaining = readPendingSync(fbUser.uid);
          if (remaining) {
            loaded = applyPendingToProfile(loaded, remaining);
          }
          setBackendToken(null);
          commitUser(loaded);
          setAuthError(null);
          setActiveTab((prev) => (prev === 'login' || prev === 'signup' ? 'home' : prev));
          if (loggedSessionUidRef.current !== fbUser.uid) {
            loggedSessionUidRef.current = fbUser.uid;
            logFirestoreActivity(loaded, {
              actionType: 'login',
              detail: isGoogleProvider ? 'Signed in with Google' : 'Signed in with Email (Cloud)',
              coinsDelta: 0,
              gemsDelta: 0,
            });
          }
          const verifiedRole = getVerifiedAdminRole(fbUser.email, fbUser.emailVerified);
          if (verifiedRole === 'super-admin') {
            try {
              if (localStorage.getItem(SUPERADMIN_SWEEP_EPOCH_KEY) !== CURRENT_PROGRESS_EPOCH) {
                await resetAllFirestoreAccountsProgress(false).catch(() => {});
                localStorage.setItem(SUPERADMIN_SWEEP_EPOCH_KEY, CURRENT_PROGRESS_EPOCH);
              }
            } catch {
              // Ignore storage quota errors
            }
          }
        } catch (err) {
          console.warn('Failed to load cloud profile, proceeding with local session:', err);
          setAuthError(null);
        } finally {
          setCloudSyncing(false);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [
    commitUser,
    flushPendingSyncForAccount,
    isOnline,
    loadCloudSessionWithRetries,
    maybeClaimTierAndAdminRewards,
    setBackendToken,
  ]);

  // Automatically flush queued offline/pending progress when reconnecting or restoring backend session
  useEffect(() => {
    if (!authReady || !isOnline) return;
    const cur = userRef.current;
    if (cur.authProvider === 'guest' || cur.uid === 'guest-local') return;
    const pending = readPendingSync(cur.uid);
    const hasBackendSession = cur.authProvider === 'backend' && Boolean(backendToken);
    if (hasPendingProgressChanges(pending) || hasBackendSession) {
      syncCloudProfile().catch(() => {});
    }
  }, [authReady, backendToken, isOnline, syncCloudProfile]);

  // Real-time Firestore profile sync, notifications, friendships, Frost gifts, and live online presence listeners
  const activeFbUid = authReady && isOnline && auth.currentUser?.uid === user.uid && !backendToken ? user.uid : null;
  const activeFbProvider: 'google' | 'backend' = user.authProvider === 'google' ? 'google' : 'backend';

  useEffect(() => {
    if (!activeFbUid) {
      setFriendships([]);
      setIncomingFrostGifts([]);
      setSentFrostGifts([]);
      return;
    }
    const unsubProfile = subscribeToUserProfile(activeFbUid, activeFbProvider, (fresh) => {
      const prevTier = userRef.current.tier;
      const recentlyEditedCustomizations = Date.now() - lastLocalCustomizationAtRef.current < 4000;
      const recentLocalProgress = Date.now() - lastLocalProgressAtRef.current < 8000;
      const pending = readPendingSync(fresh.uid);
      const hasPending = hasPendingProgressChanges(pending);

      commitUser((prev) => {
        const isSameUser = prev.uid === fresh.uid;
        let nextProfile: UserProfile = fresh;

        if (isSameUser && (hasPending || recentLocalProgress)) {
          const mergedLevels = { ...fresh.gameLevels };
          for (const key of Object.keys(prev.gameLevels) as Array<keyof GameLevels>) {
            mergedLevels[key] = Math.max(fresh.gameLevels[key] ?? 1, prev.gameLevels[key] ?? 1);
          }
          const today = new Date().toISOString().slice(0, 10);
          const mergedDaily =
            prev.lastDailyDate === today || fresh.lastDailyDate === today
              ? Array.from(
                  new Set([
                    ...(fresh.lastDailyDate === today ? fresh.dailyCompleted : []),
                    ...(prev.lastDailyDate === today ? prev.dailyCompleted : []),
                  ]),
                ).slice(0, 10)
              : fresh.dailyCompleted;

          nextProfile = {
            ...fresh,
            coins: prev.coins,
            gems: prev.gems,
            frostCoins: prev.frostCoins,
            xp: Math.max(fresh.xp, prev.xp),
            weeklyXp: Math.max(fresh.weeklyXp ?? 0, prev.weeklyXp ?? 0),
            christmasXp: Math.max(fresh.christmasXp ?? 0, prev.christmasXp ?? 0),
            lastWeeklyClaimKey: prev.lastWeeklyClaimKey || fresh.lastWeeklyClaimKey,
            claimedChristmasMilestones: Array.from(
              new Set([...(fresh.claimedChristmasMilestones || []), ...(prev.claimedChristmasMilestones || [])]),
            ).slice(0, 10),
            streakDays: Math.max(fresh.streakDays, prev.streakDays),
            lastDailyDate: prev.lastDailyDate || fresh.lastDailyDate,
            dailyCompleted: mergedDaily,
            gamesPlayed: Math.max(fresh.gamesPlayed, prev.gamesPlayed),
            gamesWon: Math.max(fresh.gamesWon, prev.gamesWon),
            gameLevels: mergedLevels,
          };
        }

        if (recentlyEditedCustomizations) {
          nextProfile = {
            ...nextProfile,
            activeTheme: prev.activeTheme,
            colorMode: prev.colorMode,
            activeBackground: prev.activeBackground,
            activeRunner: prev.activeRunner,
            activeBoardStyle: prev.activeBoardStyle,
            language: prev.language,
            slideshowEnabled: prev.slideshowEnabled,
            slideshowIntervalSec: prev.slideshowIntervalSec,
          };
        }

        return nextProfile;
      });
      if (fresh.tier !== prevTier && prevTier === 'free' && fresh.tier !== 'free') {
        createUserNotification(fresh.uid, {
          type: 'tier',
          title: `Upgraded to ${fresh.tier.toUpperCase()}!`,
          body: `Your BrightMind account now includes ${fresh.tier.toUpperCase()} perks and themes.`,
        }).catch(() => {});
      }
    }, (err) => {
      console.warn('Profile real-time sync warning:', err.message);
    });
    const unsubNotifs = subscribeToNotifications(activeFbUid, (items) => {
      setNotifications(items);
    });
    const unsubFriends = subscribeToFriendships(activeFbUid, (items) => {
      setFriendships(items);
    });
    const unsubGifts = subscribeToFrostTransfers(activeFbUid, (incoming, sent) => {
      setIncomingFrostGifts(incoming);
      setSentFrostGifts(sent);
    });
    return () => {
      unsubProfile();
      unsubNotifs();
      unsubFriends();
      unsubGifts();
    };
  }, [activeFbProvider, activeFbUid, commitUser]);

  // Global Firestore online player presence listener (when signed into Firebase Auth)
  const hasFirebaseSession = Boolean(authReady && isOnline && auth.currentUser?.uid);
  useEffect(() => {
    if (!hasFirebaseSession) {
      setOnlinePlayers([]);
      return;
    }
    const unsubPresence = subscribeToArenaPresence((players) => {
      setOnlinePlayers(players);
    });
    return () => unsubPresence();
  }, [hasFirebaseSession]);

  // Keep current signed-in user published in arenaPresence (debounced/deduped, removed on pagehide/logout)
  useEffect(() => {
    if (!activeFbUid) return;
    const key = `${user.uid}|${user.displayName}|${user.profilePicture || ''}|${user.activeTheme}|${user.xp}|${user.tier}|${Boolean(user.accountStopped)}`;
    if (lastPresenceKeyRef.current === key) return;
    const timer = window.setTimeout(() => {
      lastPresenceKeyRef.current = key;
      upsertArenaPresence(userRef.current, false, null).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    activeFbUid,
    user.accountStopped,
    user.activeTheme,
    user.displayName,
    user.profilePicture,
    user.tier,
    user.uid,
    user.xp,
  ]);

  useEffect(() => {
    if (!activeFbUid) return;
    const handleLeave = () => {
      removeArenaPresence(activeFbUid).catch(() => {});
    };
    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('beforeunload', handleLeave);
    return () => {
      window.removeEventListener('pagehide', handleLeave);
      window.removeEventListener('beforeunload', handleLeave);
    };
  }, [activeFbUid]);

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

  const navigateTab = useCallback((tab: NavTab) => {
    if (tab !== 'games' || activeTabRef.current !== 'games') {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      setActiveGameMode(null);
      setActiveDailyId(null);
    }
    setActiveTab(tab);
  }, []);

  const launchGame = useCallback((mode: GameModeId, dailyId: string | null = null) => {
    if (activeTabRef.current !== 'games') {
      previousTabRef.current = activeTabRef.current;
    } else if (activeGameModeRef.current === null) {
      previousTabRef.current = 'games';
    }
    setActiveGameMode(mode);
    setActiveDailyId(dailyId);
    setActiveTab('games');
  }, []);

  const exitGame = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setActiveGameMode(null);
    setActiveDailyId(null);
    const backTo = previousTabRef.current;
    previousTabRef.current = 'games';
    setActiveTab(backTo || 'games');
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signUpWithBackend = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      if (!isOnline) {
        setAuthError('You are offline. Reconnect to create an online account.');
        return false;
      }
      explicitAuthInFlightRef.current = true;
      setAuthBusy(true);
      setAuthError(null);
      try {
        const liveCurrent = userRef.current;
        const guestSeed =
          liveCurrent.authProvider === 'guest' && liveCurrent.gamesPlayed > 0
            ? liveCurrent
            : null;
        try {
          let loaded = await firebaseSignUpWithEmail(displayName, email, password, guestSeed);
          const flushRes = await flushPendingSyncForAccount(loaded, undefined, null);
          if (flushRes.syncedProfile) loaded = flushRes.syncedProfile;
          loaded = await maybeClaimTierAndAdminRewards(loaded);
          setBackendToken(null);
          commitUser(loaded);
          loggedSessionUidRef.current = loaded.uid;
          logFirestoreActivity(loaded, {
            actionType: 'signup',
            detail: `Created account (${loaded.tier})`,
            coinsDelta: 200,
            gemsDelta: 20,
          });
          createUserNotification(loaded.uid, {
            type: 'system',
            title: 'Welcome to Brighter Mind 2027!',
            body: 'Your account is active with 200 Coins, 20 Gems, and Level 1 unlocked across every game.',
          }).catch(() => {});
          setActiveTab('home');
          return true;
        } catch (fbErr) {
          const rawFb = fbErr instanceof Error ? fbErr.message : String(fbErr);
          if (
            !rawFb.includes('auth/operation-not-allowed') &&
            !rawFb.includes('auth/admin-restricted-operation')
          ) {
            throw fbErr;
          }
        }

        // Express fallback when Firebase Email/Password sign-in is disabled in Console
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
          setBackendToken(data.token, data.user?.uid);
          let nextUser: UserProfile = data.user;
          const flushRes = await flushPendingSyncForAccount(nextUser, undefined, data.token);
          if (flushRes.syncedProfile) nextUser = flushRes.syncedProfile;
          commitUser(nextUser);
          if (data.dailyNotice) setAdminDailyClaimNotice(data.dailyNotice);
          setActiveTab('home');
          return true;
        }

        setAuthError(formatFirebaseAuthError('auth/operation-not-allowed'));
        return false;
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
        return false;
      } finally {
        explicitAuthInFlightRef.current = false;
        setAuthBusy(false);
      }
    },
    [commitUser, flushPendingSyncForAccount, isOnline, maybeClaimTierAndAdminRewards, setBackendToken],
  );

  const logInWithBackend = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!isOnline) {
        setAuthError('You are offline. Reconnect to log in.');
        return false;
      }
      explicitAuthInFlightRef.current = true;
      setAuthBusy(true);
      setAuthError(null);
      try {
        let fbErrToReport: unknown = null;
        try {
          let loaded = await firebaseLogInWithEmail(email, password);
          const sameAccountCache = readAccountCachedProfile(loaded.uid);
          if (sameAccountCache && sameAccountCache.xp > loaded.xp) {
            loaded = { ...loaded, gameLevels: { ...sameAccountCache.gameLevels, ...loaded.gameLevels } };
          }
          const pendingBeforeFlush = readPendingSync(loaded.uid);
          const flushRes = await flushPendingSyncForAccount(loaded, undefined, null);
          if (flushRes.syncedProfile) {
            loaded = flushRes.syncedProfile;
          } else if (pendingBeforeFlush) {
            loaded = applyPendingToProfile(loaded, pendingBeforeFlush);
          }
          loaded = await maybeClaimTierAndAdminRewards(loaded);
          const remaining = readPendingSync(loaded.uid);
          if (remaining) loaded = applyPendingToProfile(loaded, remaining);
          setBackendToken(null);
          commitUser(loaded);
          loggedSessionUidRef.current = loaded.uid;
          setActiveTab('home');
          return true;
        } catch (fbErr) {
          fbErrToReport = fbErr;
          const rawFb = fbErr instanceof Error ? fbErr.message : String(fbErr);
          const allowServerFallback =
            rawFb.includes('auth/operation-not-allowed') ||
            rawFb.includes('auth/invalid-credential') ||
            rawFb.includes('auth/user-not-found') ||
            rawFb.includes('auth/wrong-password');
          if (!allowServerFallback) {
            throw fbErr;
          }
        }

        // Check Express backend account fallback (supports legacy server-registered accounts)
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }).catch(() => null);

        const isJson = res && (res.headers.get('content-type') || '').includes('application/json');
        if (res && isJson) {
          const data = await res.json();
          if (res.ok) {
            if (auth.currentUser) {
              await signOut(auth).catch(() => {});
            }
            setBackendToken(data.token, data.user?.uid);
            let nextUser: UserProfile = data.user;
            const pendingBeforeFlush = readPendingSync(nextUser.uid);
            const flushRes = await flushPendingSyncForAccount(nextUser, undefined, data.token);
            if (flushRes.syncedProfile) {
              nextUser = flushRes.syncedProfile;
            } else if (pendingBeforeFlush) {
              nextUser = applyPendingToProfile(nextUser, pendingBeforeFlush);
            }
            commitUser(nextUser);
            if (data.dailyNotice) setAdminDailyClaimNotice(data.dailyNotice);
            setActiveTab('home');
            return true;
          }
          setAuthError(data.error || formatFirebaseAuthError(fbErrToReport));
          return false;
        }

        setAuthError(formatFirebaseAuthError(fbErrToReport));
        return false;
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
        return false;
      } finally {
        explicitAuthInFlightRef.current = false;
        setAuthBusy(false);
      }
    },
    [commitUser, flushPendingSyncForAccount, isOnline, maybeClaimTierAndAdminRewards, setBackendToken],
  );

  const logInWithGoogle = useCallback(async (): Promise<boolean> => {
    if (!isOnline) {
      setAuthError('You are offline. Reconnect to sign in with Google.');
      return false;
    }
    explicitAuthInFlightRef.current = true;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await cred.user.getIdToken().catch(() => {});
      const liveCurrent = userRef.current;
      const sameAccountCache = readAccountCachedProfile(cred.user.uid);
      const guestSeed =
        sameAccountCache ||
        (liveCurrent.authProvider === 'guest' && liveCurrent.gamesPlayed > 0
          ? liveCurrent
          : null);
      let loaded = await loadOrCreateGoogleProfile(
        cred.user.uid,
        cred.user.displayName || cred.user.email?.split('@')[0] || 'Player',
        cred.user.email,
        guestSeed,
        cred.user.photoURL,
        'google',
      );
      const pendingBeforeFlush = readPendingSync(cred.user.uid);
      const flushRes = await flushPendingSyncForAccount(loaded, undefined, null);
      if (flushRes.syncedProfile) {
        loaded = flushRes.syncedProfile;
      } else if (pendingBeforeFlush) {
        loaded = applyPendingToProfile(loaded, pendingBeforeFlush);
      }
      loaded = await maybeClaimTierAndAdminRewards(loaded);
      const remaining = readPendingSync(cred.user.uid);
      if (remaining) loaded = applyPendingToProfile(loaded, remaining);
      setBackendToken(null);
      commitUser(loaded);
      loggedSessionUidRef.current = cred.user.uid;
      logFirestoreActivity(loaded, {
        actionType: 'login',
        detail: 'Logged in with Google',
        coinsDelta: 0,
        gemsDelta: 0,
      });
      if (loaded.gamesPlayed === 0 && loaded.xp === 0) {
        createUserNotification(loaded.uid, {
          type: 'system',
          title: 'Welcome to Brighter Mind 2027!',
          body: 'Your account is synced with 200 Coins, 20 Gems, and Level 1 unlocked across every game.',
        }).catch(() => {});
      }
      setActiveTab('home');
      return true;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/cancelled-popup-request')) {
        return false;
      }
      if (raw.includes('auth/popup-blocked') || raw.includes('auth/operation-not-supported-in-this-environment')) {
        await signInWithRedirect(auth, googleProvider);
        return true;
      }
      setAuthError(formatFirebaseAuthError(err));
      return false;
    } finally {
      explicitAuthInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [commitUser, flushPendingSyncForAccount, isOnline, maybeClaimTierAndAdminRewards, setBackendToken]);

  const logOut = useCallback(async () => {
    if (hintFlushTimerRef.current !== null) {
      window.clearTimeout(hintFlushTimerRef.current);
      hintFlushTimerRef.current = null;
    }
    const curUser = userRef.current;
    if (isOnline && curUser.authProvider !== 'guest') {
      await flushPendingSyncForAccount(curUser, undefined, undefined, true).catch(() => {});
    }
    const prevUid = auth.currentUser?.uid;
    if (prevUid && isOnline) {
      await removeArenaPresence(prevUid).catch(() => {});
      await signOut(auth).catch(() => {});
    }
    loggedSessionUidRef.current = null;
    resolvedRewardKeysRef.current.clear();
    claimedRewardPromisesRef.current.clear();
    lastPresenceKeyRef.current = '';
    setBackendToken(null);
    setNotifications([]);
    setFriendships([]);
    setIncomingFrostGifts([]);
    setSentFrostGifts([]);
    setActiveGameMode(null);
    setActiveDailyId(null);
    const guestCached = readAccountCachedProfile(DEFAULT_GUEST.uid) || DEFAULT_GUEST;
    commitUser(guestCached);
    setActiveTab('home');
  }, [commitUser, flushPendingSyncForAccount, isOnline, setBackendToken]);

  const isFirebaseBackedUser =
    auth.currentUser !== null && auth.currentUser.uid === user.uid && !backendToken;

  const updateDisplayName = useCallback(
    async (name: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      const clean = name.trim().slice(0, 40);
      if (clean.length < 2) return { ok: false, error: 'Name must be at least 2 characters.' };
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const nextUser = { ...curUser, displayName: clean };
      commitUser(nextUser);

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          await updateGoogleCustomization(curUser.uid, {
            displayName: clean,
            activeTheme: curUser.activeTheme,
            colorMode: curUser.colorMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
          });
          syncPublicLeaderboard(nextUser).catch(() => {});
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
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
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline],
  );

  const updateProfilePicture = useCallback(
    async (pic: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) {
        return { ok: false, error: 'Account is currently stopped.' };
      }
      const safePic = sanitizeProfilePicture(pic);
      if (!safePic) {
        return { ok: false, error: 'Unsupported profile picture format.' };
      }
      const nextUser = { ...curUser, profilePicture: safePic };
      commitUser(nextUser);

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          await updateGoogleCustomization(curUser.uid, {
            profilePicture: safePic,
            activeTheme: curUser.activeTheme,
            colorMode: curUser.colorMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
          });
          syncPublicLeaderboard(nextUser).catch(() => {});
          refreshLeaderboard();
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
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
          commitUser(data.user);
          refreshLeaderboard();
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline, refreshLeaderboard],
  );

  const uploadAvatarDataUrl = useCallback(
    async (dataUrl: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (!isOnline) {
        return { ok: false, error: 'Custom photo upload requires an internet connection.' };
      }
      if (curUser.accountStopped) {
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
    [backendToken, isOnline, updateProfilePicture],
  );

  const toggleColorMode = useCallback(
    async (mode?: ColorMode): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const nextMode: ColorMode = mode || (curUser.colorMode === 'light' ? 'dark' : 'light');
      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({ ...prev, colorMode: nextMode }));
      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          await updateGoogleCustomization(curUser.uid, {
            activeTheme: curUser.activeTheme,
            colorMode: nextMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ colorMode: nextMode }),
        }).catch(() => {});
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline],
  );

  const selectOrUnlockTheme = useCallback(
    async (themeId: ThemeId, currency: PurchaseCurrency = 'coins') => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const themeObj = THEME_OPTIONS.find((t) => t.id === themeId);
      if (!themeObj) return { ok: false, error: 'Theme not found.' };

      // Preserve user's chosen Light/Dark mode so mode toggling works independently across all 42 themes
      const nextColorMode: ColorMode = curUser.colorMode === 'light' ? 'light' : 'dark';
      const tierEntitled =
        effectiveTier === 'ultra' ||
        (effectiveTier === 'pro' && PRO_DEFAULT_THEMES.includes(themeId)) ||
        (effectiveTier === 'plus' && PLUS_DEFAULT_THEMES.includes(themeId));
      const alreadyUnlocked = isSuperAdmin || tierEntitled || curUser.unlockedThemes.includes(themeId);
      if (alreadyUnlocked) {
        lastLocalCustomizationAtRef.current = Date.now();
        commitUser((prev) => ({
          ...prev,
          activeTheme: themeId,
          colorMode: nextColorMode,
          unlockedThemes:
            isSuperAdmin || effectiveTier === 'ultra'
              ? ALL_THEME_IDS
              : tierEntitled
                ? Array.from(new Set<ThemeId>([...prev.unlockedThemes, themeId]))
                : prev.unlockedThemes,
        }));
        if (!isOnline) return { ok: true };
        const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
        if (fbBacked) {
          try {
            await updateGoogleCustomization(curUser.uid, {
              activeTheme: themeId,
              colorMode: nextColorMode,
              activeBackground: curUser.activeBackground,
              activeRunner: curUser.activeRunner,
              activeBoardStyle: curUser.activeBoardStyle,
            });
          } catch (err) {
            return { ok: false, error: formatFirebaseAuthError(err) };
          }
        } else if (curUser.authProvider === 'backend' && backendToken) {
          await fetch('/api/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${backendToken}`,
            },
            body: JSON.stringify({ activeTheme: themeId, colorMode: nextColorMode }),
          }).catch(() => {});
        }
        return { ok: true };
      }

      const isZeroCostTheme =
        themeObj.priceCoins <= 0 && themeObj.priceGems <= 0 && themeObj.priceFrostCoins <= 0;
      const effectiveCurrency: PurchaseCurrency = isZeroCostTheme ? 'coins' : currency;

      if (effectiveCurrency === 'frostCoins' && curUser.frostCoins < themeObj.priceFrostCoins) {
        return { ok: false, error: `Need ${themeObj.priceFrostCoins} Frost Coins to unlock.` };
      }
      if (effectiveCurrency === 'gems' && curUser.gems < themeObj.priceGems) {
        return { ok: false, error: `Need ${themeObj.priceGems} gems to unlock.` };
      }
      if (effectiveCurrency === 'coins' && curUser.coins < themeObj.priceCoins) {
        return { ok: false, error: `Need ${themeObj.priceCoins} coins to unlock.` };
      }

      const nextCoins =
        effectiveCurrency === 'coins' ? curUser.coins - themeObj.priceCoins : curUser.coins;
      const nextGems =
        effectiveCurrency === 'gems' ? curUser.gems - themeObj.priceGems : curUser.gems;
      const nextFrost =
        effectiveCurrency === 'frostCoins'
          ? curUser.frostCoins - themeObj.priceFrostCoins
          : curUser.frostCoins;
      const nextUnlocked = Array.from(new Set<ThemeId>([...curUser.unlockedThemes, themeId]));

      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedThemes: nextUnlocked,
        activeTheme: themeId,
        colorMode: nextColorMode,
      }));

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          const synced = await updateGoogleUnlock(curUser.uid, {
            coins: nextCoins,
            gems: nextGems,
            frostCoins: nextFrost,
            spentCoins: effectiveCurrency === 'coins' ? themeObj.priceCoins : 0,
            spentGems: effectiveCurrency === 'gems' ? themeObj.priceGems : 0,
            spentFrostCoins: effectiveCurrency === 'frostCoins' ? themeObj.priceFrostCoins : 0,
            unlockedThemes: nextUnlocked,
            unlockedBackgrounds: curUser.unlockedBackgrounds,
            unlockedRunners: curUser.unlockedRunners,
            unlockedGames: curUser.unlockedGames,
            unlockedBoardStyles: curUser.unlockedBoardStyles,
            activeTheme: themeId,
            colorMode: nextColorMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
            activeBoardStyle: curUser.activeBoardStyle,
          });
          commitUser((prev) => ({
            ...prev,
            coins: synced.coins,
            gems: synced.gems,
            frostCoins: synced.frostCoins,
            unlockedThemes: synced.unlockedThemes,
            unlockedBackgrounds: synced.unlockedBackgrounds,
            unlockedRunners: synced.unlockedRunners,
            unlockedGames: synced.unlockedGames,
            unlockedBoardStyles: synced.unlockedBoardStyles,
          }));
          logFirestoreActivity(curUser, {
            actionType: 'unlock',
            detail: `${isZeroCostTheme ? 'Equipped starter theme' : 'Unlocked theme'} "${themeObj.name}"`,
            coinsDelta: effectiveCurrency === 'coins' ? -themeObj.priceCoins : 0,
            gemsDelta: effectiveCurrency === 'gems' ? -themeObj.priceGems : 0,
          });
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'theme', itemId: themeId, currency: effectiveCurrency }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          commitUser({ ...data.user, colorMode: nextColorMode });
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, effectiveTier, isOnline, isSuperAdmin],
  );

  const selectOrUnlockBackground = useCallback(
    async (bgId: BackgroundId, currency: PurchaseCurrency = 'coins') => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const bgObj = BACKGROUND_OPTIONS.find((b) => b.id === bgId);
      if (!bgObj) return { ok: false, error: 'Background not found.' };

      const isZeroCostBg =
        bgObj.priceCoins <= 0 && bgObj.priceGems <= 0 && bgObj.priceFrostCoins <= 0;
      const alreadyUnlocked =
        isSuperAdmin || isZeroCostBg || curUser.unlockedBackgrounds.includes(bgId);
      setPreviewBackgroundId(null);
      if (alreadyUnlocked) {
        lastLocalCustomizationAtRef.current = Date.now();
        commitUser((prev) => ({
          ...prev,
          activeBackground: bgId,
          unlockedBackgrounds: isSuperAdmin
            ? ALL_BACKGROUND_IDS
            : Array.from(new Set<BackgroundId>([...prev.unlockedBackgrounds, bgId])),
        }));
        if (!isOnline) return { ok: true };
        const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
        if (fbBacked) {
          try {
            await updateGoogleCustomization(curUser.uid, {
              activeTheme: curUser.activeTheme,
              colorMode: curUser.colorMode,
              activeBackground: bgId,
              activeRunner: curUser.activeRunner,
            });
          } catch (err) {
            return { ok: false, error: formatFirebaseAuthError(err) };
          }
        } else if (curUser.authProvider === 'backend' && backendToken) {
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

      if (currency === 'frostCoins' && curUser.frostCoins < bgObj.priceFrostCoins) {
        return { ok: false, error: `Need ${bgObj.priceFrostCoins} Frost Coins to unlock.` };
      }
      if (currency === 'gems' && curUser.gems < bgObj.priceGems) {
        return { ok: false, error: `Need ${bgObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && curUser.coins < bgObj.priceCoins) {
        return { ok: false, error: `Need ${bgObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? curUser.coins - bgObj.priceCoins : curUser.coins;
      const nextGems = currency === 'gems' ? curUser.gems - bgObj.priceGems : curUser.gems;
      const nextFrost =
        currency === 'frostCoins' ? curUser.frostCoins - bgObj.priceFrostCoins : curUser.frostCoins;
      const nextUnlocked = Array.from(new Set<BackgroundId>([...curUser.unlockedBackgrounds, bgId]));

      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedBackgrounds: nextUnlocked,
        activeBackground: bgId,
      }));

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          const synced = await updateGoogleUnlock(curUser.uid, {
            coins: nextCoins,
            gems: nextGems,
            frostCoins: nextFrost,
            spentCoins: currency === 'coins' ? bgObj.priceCoins : 0,
            spentGems: currency === 'gems' ? bgObj.priceGems : 0,
            spentFrostCoins: currency === 'frostCoins' ? bgObj.priceFrostCoins : 0,
            unlockedThemes: curUser.unlockedThemes,
            unlockedBackgrounds: nextUnlocked,
            unlockedRunners: curUser.unlockedRunners,
            unlockedGames: curUser.unlockedGames,
            unlockedBoardStyles: curUser.unlockedBoardStyles,
            activeTheme: curUser.activeTheme,
            activeBackground: bgId,
            activeRunner: curUser.activeRunner,
            activeBoardStyle: curUser.activeBoardStyle,
          });
          commitUser((prev) => ({
            ...prev,
            coins: synced.coins,
            gems: synced.gems,
            frostCoins: synced.frostCoins,
            unlockedThemes: synced.unlockedThemes,
            unlockedBackgrounds: synced.unlockedBackgrounds,
            unlockedRunners: synced.unlockedRunners,
            unlockedGames: synced.unlockedGames,
            unlockedBoardStyles: synced.unlockedBoardStyles,
          }));
          logFirestoreActivity(curUser, {
            actionType: 'unlock',
            detail: `Unlocked background "${bgObj.name}"`,
            coinsDelta: currency === 'coins' ? -bgObj.priceCoins : 0,
            gemsDelta: currency === 'gems' ? -bgObj.priceGems : 0,
          });
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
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
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline, isSuperAdmin],
  );

  const selectOrUnlockRunner = useCallback(
    async (runnerId: RunnerId, currency: PurchaseCurrency = 'coins') => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const runnerObj = RUNNER_CHARACTERS.find((r) => r.id === runnerId);
      if (!runnerObj) return { ok: false, error: 'Character not found.' };

      const owned = curUser.unlockedRunners?.length ? curUser.unlockedRunners : (['volt-sprinter'] as RunnerId[]);
      const alreadyUnlocked = isSuperAdmin || owned.includes(runnerId);
      if (alreadyUnlocked) {
        lastLocalCustomizationAtRef.current = Date.now();
        commitUser((prev) => ({
          ...prev,
          activeRunner: runnerId,
          unlockedRunners: isSuperAdmin ? ALL_RUNNER_IDS : owned,
        }));
        if (!isOnline) return { ok: true };
        const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
        if (fbBacked) {
          try {
            await updateGoogleCustomization(curUser.uid, {
              activeTheme: curUser.activeTheme,
              colorMode: curUser.colorMode,
              activeBackground: curUser.activeBackground,
              activeRunner: runnerId,
            });
          } catch (err) {
            return { ok: false, error: formatFirebaseAuthError(err) };
          }
        } else if (curUser.authProvider === 'backend' && backendToken) {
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

      if (currency === 'frostCoins' && curUser.frostCoins < runnerObj.priceFrostCoins) {
        return {
          ok: false,
          error: `Need ${runnerObj.priceFrostCoins} Frost Coins to unlock ${runnerObj.name}.`,
        };
      }
      if (currency === 'gems' && curUser.gems < runnerObj.priceGems) {
        return { ok: false, error: `Need ${runnerObj.priceGems} gems to unlock ${runnerObj.name}.` };
      }
      if (currency === 'coins' && curUser.coins < runnerObj.priceCoins) {
        return { ok: false, error: `Need ${runnerObj.priceCoins} coins to unlock ${runnerObj.name}.` };
      }

      const nextCoins = currency === 'coins' ? curUser.coins - runnerObj.priceCoins : curUser.coins;
      const nextGems = currency === 'gems' ? curUser.gems - runnerObj.priceGems : curUser.gems;
      const nextFrost =
        currency === 'frostCoins' ? curUser.frostCoins - runnerObj.priceFrostCoins : curUser.frostCoins;
      const nextUnlocked = Array.from(new Set<RunnerId>([...owned, runnerId]));

      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedRunners: nextUnlocked,
        activeRunner: runnerId,
      }));

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          const synced = await updateGoogleUnlock(curUser.uid, {
            coins: nextCoins,
            gems: nextGems,
            frostCoins: nextFrost,
            spentCoins: currency === 'coins' ? runnerObj.priceCoins : 0,
            spentGems: currency === 'gems' ? runnerObj.priceGems : 0,
            spentFrostCoins: currency === 'frostCoins' ? runnerObj.priceFrostCoins : 0,
            unlockedThemes: curUser.unlockedThemes,
            unlockedBackgrounds: curUser.unlockedBackgrounds,
            unlockedRunners: nextUnlocked,
            unlockedGames: curUser.unlockedGames,
            unlockedBoardStyles: curUser.unlockedBoardStyles,
            activeTheme: curUser.activeTheme,
            activeBackground: curUser.activeBackground,
            activeRunner: runnerId,
            activeBoardStyle: curUser.activeBoardStyle,
          });
          commitUser((prev) => ({
            ...prev,
            coins: synced.coins,
            gems: synced.gems,
            frostCoins: synced.frostCoins,
            unlockedThemes: synced.unlockedThemes,
            unlockedBackgrounds: synced.unlockedBackgrounds,
            unlockedRunners: synced.unlockedRunners,
            unlockedGames: synced.unlockedGames,
            unlockedBoardStyles: synced.unlockedBoardStyles,
          }));
          logFirestoreActivity(curUser, {
            actionType: 'unlock',
            detail: `Unlocked runner "${runnerObj.name}"`,
            coinsDelta: currency === 'coins' ? -runnerObj.priceCoins : 0,
            gemsDelta: currency === 'gems' ? -runnerObj.priceGems : 0,
          });
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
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
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline, isSuperAdmin],
  );

  const setLanguage = useCallback(
    async (nextLang: LanguageCode): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({ ...prev, language: nextLang }));
      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          await updateGoogleCustomization(curUser.uid, {
            activeTheme: curUser.activeTheme,
            colorMode: curUser.colorMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
            language: nextLang,
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ language: nextLang }),
        }).catch(() => {});
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline],
  );

  const updateSlideshowSettings = useCallback(
    async (enabled: boolean, intervalSec: number): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently stopped.' };
      const safeSec = Math.min(300, Math.max(5, Math.floor(intervalSec)));
      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({
        ...prev,
        slideshowEnabled: enabled,
        slideshowIntervalSec: safeSec,
      }));
      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          await updateGoogleCustomization(curUser.uid, {
            activeTheme: curUser.activeTheme,
            colorMode: curUser.colorMode,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
            slideshowEnabled: enabled,
            slideshowIntervalSec: safeSec,
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ slideshowEnabled: enabled, slideshowIntervalSec: safeSec }),
        }).catch(() => {});
      }
      return { ok: true };
    },
    [backendToken, commitUser, isOnline],
  );

  const canUseGame = useCallback(
    (gameId: GameModeId): boolean => {
      if (isSuperAdmin) return true;
      const rule = PURCHASABLE_GAMES.find((g) => g.id === gameId);
      if (!rule) return true;
      if (rule.freeOnTiers.includes(effectiveTier)) return true;
      return Boolean(user.unlockedGames?.includes(rule.id));
    },
    [effectiveTier, isSuperAdmin, user.unlockedGames],
  );

  const unlockGame = useCallback(
    async (gameId: PurchasableGameId): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      const rule = PURCHASABLE_GAMES.find((g) => g.id === gameId);
      if (!rule) return { ok: false, error: 'Game not found.' };
      if (isSuperAdmin || rule.freeOnTiers.includes(effectiveTier) || curUser.unlockedGames?.includes(gameId)) {
        return { ok: true };
      }
      if (curUser.coins < rule.priceCoins) {
        return { ok: false, error: `Need ${rule.priceCoins.toLocaleString()} Coins to unlock ${rule.title}.` };
      }

      const nextCoins = curUser.coins - rule.priceCoins;
      const nextGames = Array.from(new Set<PurchasableGameId>([...(curUser.unlockedGames || []), gameId]));
      commitUser((prev) => ({
        ...prev,
        coins: nextCoins,
        unlockedGames: nextGames,
      }));

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          const synced = await updateGoogleUnlock(curUser.uid, {
            coins: nextCoins,
            gems: curUser.gems,
            frostCoins: curUser.frostCoins,
            spentCoins: rule.priceCoins,
            unlockedThemes: curUser.unlockedThemes,
            unlockedBackgrounds: curUser.unlockedBackgrounds,
            unlockedRunners: curUser.unlockedRunners,
            unlockedGames: nextGames,
            unlockedBoardStyles: curUser.unlockedBoardStyles,
            activeTheme: curUser.activeTheme,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
            activeBoardStyle: curUser.activeBoardStyle,
          });
          commitUser((prev) => ({
            ...prev,
            coins: synced.coins,
            gems: synced.gems,
            frostCoins: synced.frostCoins,
            unlockedThemes: synced.unlockedThemes,
            unlockedBackgrounds: synced.unlockedBackgrounds,
            unlockedRunners: synced.unlockedRunners,
            unlockedGames: synced.unlockedGames,
            unlockedBoardStyles: synced.unlockedBoardStyles,
          }));
          logFirestoreActivity(curUser, {
            actionType: 'unlock',
            detail: `Unlocked game "${rule.title}"`,
            coinsDelta: -rule.priceCoins,
            gemsDelta: 0,
          });
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'game', itemId: gameId }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, effectiveTier, isOnline, isSuperAdmin],
  );

  const canUseBoardStyle = useCallback(
    (styleId: BoardStyleId): boolean => {
      if (isSuperAdmin) return true;
      const opt = BOARD_STYLE_OPTIONS.find((s) => s.id === styleId);
      if (!opt) return false;
      if (opt.freeOnTiers.includes(effectiveTier)) return true;
      return Boolean(user.unlockedBoardStyles?.includes(styleId));
    },
    [effectiveTier, isSuperAdmin, user.unlockedBoardStyles],
  );

  const selectOrUnlockBoardStyle = useCallback(
    async (
      styleId: BoardStyleId,
      currency: PurchaseCurrency = 'coins',
    ): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      const styleObj = BOARD_STYLE_OPTIONS.find((s) => s.id === styleId);
      if (!styleObj) return { ok: false, error: 'Board style not found.' };

      const owned = curUser.unlockedBoardStyles || ['classic-wood'];
      const alreadyAvailable = isSuperAdmin || styleObj.freeOnTiers.includes(effectiveTier) || owned.includes(styleId);
      if (alreadyAvailable) {
        lastLocalCustomizationAtRef.current = Date.now();
        commitUser((prev) => ({
          ...prev,
          activeBoardStyle: styleId,
          unlockedBoardStyles: isSuperAdmin ? ALL_BOARD_STYLE_IDS : owned,
        }));
        if (!isOnline) return { ok: true };
        const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
        if (fbBacked) {
          try {
            await updateGoogleCustomization(curUser.uid, {
              activeTheme: curUser.activeTheme,
              colorMode: curUser.colorMode,
              activeBackground: curUser.activeBackground,
              activeRunner: curUser.activeRunner,
              activeBoardStyle: styleId,
            });
          } catch (err) {
            return { ok: false, error: formatFirebaseAuthError(err) };
          }
        } else if (curUser.authProvider === 'backend' && backendToken) {
          await fetch('/api/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${backendToken}`,
            },
            body: JSON.stringify({ activeBoardStyle: styleId }),
          }).catch(() => {});
        }
        return { ok: true };
      }

      if (currency === 'frostCoins' && curUser.frostCoins < styleObj.priceFrostCoins) {
        return { ok: false, error: `Need ${styleObj.priceFrostCoins} Frost Coins to unlock.` };
      }
      if (currency === 'gems' && curUser.gems < styleObj.priceGems) {
        return { ok: false, error: `Need ${styleObj.priceGems} gems to unlock.` };
      }
      if (currency === 'coins' && curUser.coins < styleObj.priceCoins) {
        return { ok: false, error: `Need ${styleObj.priceCoins} coins to unlock.` };
      }

      const nextCoins = currency === 'coins' ? curUser.coins - styleObj.priceCoins : curUser.coins;
      const nextGems = currency === 'gems' ? curUser.gems - styleObj.priceGems : curUser.gems;
      const nextFrost =
        currency === 'frostCoins' ? curUser.frostCoins - styleObj.priceFrostCoins : curUser.frostCoins;
      const nextStyles = Array.from(new Set<BoardStyleId>([...owned, styleId]));

      lastLocalCustomizationAtRef.current = Date.now();
      commitUser((prev) => ({
        ...prev,
        coins: nextCoins,
        gems: nextGems,
        frostCoins: nextFrost,
        unlockedBoardStyles: nextStyles,
        activeBoardStyle: styleId,
      }));

      if (!isOnline) return { ok: true };
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        try {
          const synced = await updateGoogleUnlock(curUser.uid, {
            coins: nextCoins,
            gems: nextGems,
            frostCoins: nextFrost,
            spentCoins: currency === 'coins' ? styleObj.priceCoins : 0,
            spentGems: currency === 'gems' ? styleObj.priceGems : 0,
            spentFrostCoins: currency === 'frostCoins' ? styleObj.priceFrostCoins : 0,
            unlockedThemes: curUser.unlockedThemes,
            unlockedBackgrounds: curUser.unlockedBackgrounds,
            unlockedRunners: curUser.unlockedRunners,
            unlockedGames: curUser.unlockedGames,
            unlockedBoardStyles: nextStyles,
            activeTheme: curUser.activeTheme,
            activeBackground: curUser.activeBackground,
            activeRunner: curUser.activeRunner,
            activeBoardStyle: styleId,
          });
          commitUser((prev) => ({
            ...prev,
            coins: synced.coins,
            gems: synced.gems,
            frostCoins: synced.frostCoins,
            unlockedThemes: synced.unlockedThemes,
            unlockedBackgrounds: synced.unlockedBackgrounds,
            unlockedRunners: synced.unlockedRunners,
            unlockedGames: synced.unlockedGames,
            unlockedBoardStyles: synced.unlockedBoardStyles,
          }));
          logFirestoreActivity(curUser, {
            actionType: 'unlock',
            detail: `Unlocked 3D board style "${styleObj.name}"`,
            coinsDelta: currency === 'coins' ? -styleObj.priceCoins : 0,
            gemsDelta: currency === 'gems' ? -styleObj.priceGems : 0,
          });
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      } else if (curUser.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/unlock', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ itemType: 'boardStyle', itemId: styleId, currency }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, effectiveTier, isOnline, isSuperAdmin],
  );

  const claimWeeklyXpAward = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const curUser = userRef.current;
    if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
    if ((curUser.weeklyXp ?? 0) < 300) {
      return { ok: false, error: 'Earn at least 300 Weekly XP to claim this award.' };
    }
    if (curUser.lastWeeklyClaimKey === currentWeekKey) {
      return { ok: false, error: 'Weekly XP Award already claimed this week.' };
    }
    const updated: UserProfile = {
      ...curUser,
      coins: curUser.coins + 250,
      gems: curUser.gems + 15,
      frostCoins: curUser.frostCoins + 1,
      lastWeeklyClaimKey: currentWeekKey,
    };
    lastLocalProgressAtRef.current = Date.now();
    commitUser(updated);

    const rewardNotif = {
      type: 'reward' as const,
      title: 'Weekly XP Award Claimed',
      body: '+250 Coins, +15 Gems, and +1 rare Frost Coin added!',
    };

    if (curUser.authProvider !== 'guest') {
      enqueuePendingSync(curUser.uid, {
        coinsDelta: 250,
        gemsDelta: 15,
        frostCoinsDelta: 1,
        lastWeeklyClaimKey: currentWeekKey,
      });
    }

    if (!isOnline) {
      pushNotification(rewardNotif).catch(() => {});
      return { ok: true };
    }

    const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
    if (fbBacked) {
      const flushRes = await flushPendingSyncForAccount(
        updated,
        {
          gameType: 'xp-claim',
          score: 300,
          coinsEarned: 250,
          gemsEarned: 15,
        },
        undefined,
        true,
      );
      if (flushRes.syncedProfile) {
        commitUser((prev) => ({
          ...flushRes.syncedProfile!,
          activeTheme: prev.activeTheme,
          colorMode: prev.colorMode,
          activeBackground: prev.activeBackground,
          activeRunner: prev.activeRunner,
          activeBoardStyle: prev.activeBoardStyle,
        }));
      }
      pushNotification(rewardNotif).catch(() => {});
      logFirestoreActivity(updated, {
        actionType: 'daily',
        detail: `Claimed Weekly XP Award (${currentWeekKey})`,
        coinsDelta: 250,
        gemsDelta: 15,
      });
    } else if (curUser.authProvider === 'backend' && backendToken) {
      const res = await fetch('/api/profile/claim-weekly-xp', {
        method: 'POST',
        headers: { Authorization: `Bearer ${backendToken}` },
      }).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        writePendingSync(curUser.uid, null);
        commitUser(data.user);
      }
    }
    return { ok: true };
  }, [backendToken, commitUser, currentWeekKey, flushPendingSyncForAccount, isOnline, pushNotification]);

  const claimChristmasMilestone = useCallback(
    async (xpTarget: number): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      const milestone = CHRISTMAS_MILESTONES.find((m) => m.xpTarget === xpTarget);
      if (!milestone) return { ok: false, error: 'Milestone not found.' };
      if ((curUser.christmasXp ?? 0) < milestone.xpTarget) {
        return { ok: false, error: `Earn ${milestone.xpTarget} Christmas Season XP to unlock.` };
      }
      const claimed = curUser.claimedChristmasMilestones || [];
      if (claimed.includes(xpTarget)) {
        return { ok: false, error: 'Milestone already claimed.' };
      }

      const nextMilestones = [...claimed, xpTarget];
      const updated: UserProfile = {
        ...curUser,
        coins: curUser.coins + milestone.rewardCoins,
        gems: curUser.gems + milestone.rewardGems,
        frostCoins: curUser.frostCoins + milestone.rewardFrostCoins,
        claimedChristmasMilestones: nextMilestones,
      };
      lastLocalProgressAtRef.current = Date.now();
      commitUser(updated);

      if (curUser.authProvider !== 'guest') {
        enqueuePendingSync(curUser.uid, {
          coinsDelta: milestone.rewardCoins,
          gemsDelta: milestone.rewardGems,
          frostCoinsDelta: milestone.rewardFrostCoins,
          claimedChristmasMilestones: nextMilestones,
        });
      }

      const summary = `+${milestone.rewardCoins} Coins · +${milestone.rewardGems} Gems${milestone.rewardFrostCoins > 0 ? ` · +${milestone.rewardFrostCoins} Frost` : ''}`;
      if (!isOnline) {
        pushNotification({
          type: 'milestone',
          title: `Seasonal Milestone: ${milestone.title}`,
          body: summary,
        }).catch(() => {});
        return { ok: true };
      }
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        const flushRes = await flushPendingSyncForAccount(
          updated,
          {
            gameType: 'xp-claim',
            score: xpTarget,
            coinsEarned: milestone.rewardCoins,
            gemsEarned: milestone.rewardGems,
          },
          undefined,
          true,
        );
        if (flushRes.syncedProfile) {
          commitUser((prev) => ({
            ...flushRes.syncedProfile!,
            activeTheme: prev.activeTheme,
            colorMode: prev.colorMode,
            activeBackground: prev.activeBackground,
            activeRunner: prev.activeRunner,
            activeBoardStyle: prev.activeBoardStyle,
          }));
        }
        pushNotification({
          type: 'milestone',
          title: `Seasonal Milestone: ${milestone.title}`,
          body: summary,
        }).catch(() => {});
        logFirestoreActivity(updated, {
          actionType: 'daily',
          detail: `Claimed Christmas Season "${milestone.title}" (${xpTarget} XP)`,
          coinsDelta: milestone.rewardCoins,
          gemsDelta: milestone.rewardGems,
        });
      } else if (curUser.authProvider === 'backend' && backendToken) {
        const res = await fetch('/api/profile/claim-christmas-milestone', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ xpTarget }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          writePendingSync(curUser.uid, null);
          commitUser(data.user);
        }
      }
      return { ok: true };
    },
    [backendToken, commitUser, flushPendingSyncForAccount, isOnline, pushNotification],
  );

  const adminSetUserTier = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
      nextTier: SubscriptionTier,
      proCoinsClaimed = false,
    ): Promise<{ ok: boolean; error?: string; coinsAdded?: number }> => {
      const curUser = userRef.current;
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
          await createUserNotification(uid, {
            type: 'tier',
            title: `Account Set to ${nextTier.toUpperCase()}`,
            body: coinsAdded
              ? `Super Admin updated your tier to ${nextTier.toUpperCase()} (+${coinsAdded.toLocaleString()} Coins)!`
              : `Super Admin updated your tier to ${nextTier.toUpperCase()}.`,
          }).catch(() => {});
          await logFirestoreActivity(curUser, {
            actionType: 'admin',
            detail: `Assigned ${nextTier.toUpperCase()} tier to Google account ${uid.slice(0, 8)}${coinsAdded ? ' (+10,000 Coins)' : ''}`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          if (uid === curUser.uid) {
            commitUser((prev) => ({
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
    [commitUser, isOnline, isSuperAdmin, refreshLeaderboard],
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
      reason?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (!isOnline) {
        return { ok: false, error: 'You are offline. Reconnect to manage accounts.' };
      }
      if (!isAdmin || !auth.currentUser) {
        return { ok: false, error: 'Admin verification required.' };
      }
      try {
        if (provider === 'google') {
          await setGoogleUserStoppedStatus(uid, stopped, reason);
          await logFirestoreActivity(curUser, {
            actionType: 'admin',
            detail: `${stopped ? 'Froze' : 'Reactivated'} Google account ${uid.slice(0, 8)}`,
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
          body: JSON.stringify({ stopped, freezeReason: reason }),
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
    [isAdmin, isOnline, refreshLeaderboard],
  );

  const adminDeleteUser = useCallback(
    async (
      provider: 'google' | 'backend',
      uid: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (!isOnline) {
        return { ok: false, error: 'You are offline. Reconnect to manage accounts.' };
      }
      if (!isSuperAdmin || !auth.currentUser) {
        return { ok: false, error: 'Only the Super Admin can delete accounts.' };
      }
      if (uid === curUser.uid) {
        return { ok: false, error: 'You cannot delete your active Super Admin account.' };
      }
      try {
        if (provider === 'google') {
          await deleteGoogleUserAccount(uid);
          await logFirestoreActivity(curUser, {
            actionType: 'admin',
            detail: `Deleted Google account ${uid.slice(0, 8)}`,
            coinsDelta: 0,
            gemsDelta: 0,
          });
          refreshLeaderboard();
          return { ok: true };
        }
        const idToken = await auth.currentUser.getIdToken();
        const resp = await fetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, error: data.error || 'Failed to delete account.' };
        }
        refreshLeaderboard();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to delete account.',
        };
      }
    },
    [isOnline, isSuperAdmin, refreshLeaderboard],
  );

  const adminResetAllProgress = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    resetCount?: number;
    leaderboardCleared?: number;
  }> => {
    if (!isOnline) {
      return { ok: false, error: 'You are offline. Reconnect to reset all accounts.' };
    }
    if (!isSuperAdmin || !auth.currentUser) {
      return { ok: false, error: 'Only the Super Admin can reset all accounts.' };
    }
    try {
      let totalReset = 0;
      let leaderboardCleared = 0;

      const fsRes = await resetAllFirestoreAccountsProgress(true);
      totalReset += fsRes.resetCount;
      leaderboardCleared += fsRes.leaderboardCleared;

      const idToken = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/admin/reset-all-progress', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => null);
      if (resp && resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
        const body = (await resp.json().catch(() => ({}))) as { resetCount?: number };
        totalReset += Number(body.resetCount || 0);
      }

      purgeLocalProgressCaches();
      try {
        localStorage.setItem(SUPERADMIN_SWEEP_EPOCH_KEY, CURRENT_PROGRESS_EPOCH);
      } catch {
        // Ignore storage errors
      }
      lastLocalProgressAtRef.current = Date.now();
      setLeaderboard([]);
      commitUser((prev) => {
        const nextRole = getVerifiedAdminRole(prev.email, auth.currentUser?.emailVerified);
        const isSup = nextRole === 'super-admin';
        const isExec = nextRole === 'executive-admin';
        return {
          ...prev,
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
          gameLevels: { ...DEFAULT_GUEST.gameLevels },
          activeTheme: 'blue-gold',
          activeBackground: 'new-year-2027-gold-blue',
          activeRunner: 'volt-sprinter',
          activeBoardStyle: 'classic-wood',
          unlockedThemes: isSup || prev.tier === 'ultra' ? ALL_THEME_IDS : isExec || prev.tier === 'pro' ? [...PRO_DEFAULT_THEMES] : [...FREE_DEFAULT_THEMES],
          unlockedBackgrounds: isSup
            ? ALL_BACKGROUND_IDS
            : ['new-year-2027-gold-blue', 'purple-gold-geo', 'clean-surface', 'kampala-uganda'],
          unlockedRunners: isSup ? ALL_RUNNER_IDS : ['volt-sprinter'],
          unlockedGames: [],
          unlockedBoardStyles: ['classic-wood'],
          proCoinsClaimed: false,
          lastAdminBonusDate: '',
          lastDailyTierDate: '',
          lastMonthlyFrostDate: '',
          lastChristmasGiftDate: '',
          lastClaimedGiftId: '',
          progressEpoch: CURRENT_PROGRESS_EPOCH,
        };
      });

      return { ok: true, resetCount: totalReset, leaderboardCleared };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to reset all account progress.',
      };
    }
  }, [commitUser, isOnline, isSuperAdmin]);

  const freezeForModeration = useCallback(
    async (reason: string) => {
      const curUser = userRef.current;
      if (isAdmin) return;
      const cleanReason = reason.slice(0, 200);
      commitUser((prev) => ({
        ...prev,
        accountStopped: true,
        freezeReason: cleanReason,
      }));
      if (!isOnline) return;
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        await freezeUserForModeration(curUser.uid, cleanReason).catch(() => {});
        logFirestoreActivity(curUser, {
          actionType: 'admin',
          detail: `Auto-froze account (${cleanReason})`,
          coinsDelta: 0,
          gemsDelta: 0,
        });
      } else if (curUser.authProvider === 'backend' && backendToken) {
        await fetch('/api/moderation/freeze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify({ reason: cleanReason }),
        }).catch(() => {});
      }
    },
    [backendToken, commitUser, isAdmin, isOnline],
  );

  const sendFriendRequestAction = useCallback(
    async (target: {
      uid: string;
      displayName: string;
      profilePicture?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Sign in with a cloud account while online to add friends.' };
      }
      try {
        await sendFriendRequest(curUser, target);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [isOnline],
  );

  const respondFriendRequestAction = useCallback(
    async (pairId: string, accept: boolean): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Online cloud account required.' };
      }
      try {
        await respondToFriendRequest(pairId, accept, curUser);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [isOnline],
  );

  const removeFriendshipAction = useCallback(
    async (pairId: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Online cloud account required.' };
      }
      try {
        await removeFriendship(pairId);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [isOnline],
  );

  const sendFriendMessageAction = useCallback(
    async (
      pairId: string,
      recipientUid: string,
      text: string,
    ): Promise<{ ok: boolean; error?: string; frozeAccount?: boolean }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) {
        return { ok: false, error: curUser.freezeReason || 'Account is currently frozen.' };
      }
      const mod = checkMessageModeration(text);
      if (!mod.ok) {
        if (mod.reason === 'explicit') {
          const reason = 'Automatic moderation freeze: explicit chat language';
          if (!isAdmin) {
            await freezeForModeration(reason);
            return { ok: false, error: reason, frozeAccount: true };
          }
          return { ok: false, error: 'Explicit language is not allowed in chat.' };
        }
        return { ok: false, error: 'Emojis are not allowed in chat. Use text only.' };
      }
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Online cloud account required.' };
      }
      try {
        await sendFriendMessage(pairId, curUser, recipientUid, text);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [freezeForModeration, isAdmin, isOnline],
  );

  const sendFrostGiftAction = useCallback(
    async (
      target: { uid: string; displayName: string },
      amount: number,
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Sign in online with a cloud account to send Frost Coins.' };
      }
      if (note) {
        const mod = checkMessageModeration(note);
        if (!mod.ok) {
          if (mod.reason === 'explicit') {
            const reason = 'Automatic moderation freeze: explicit gift note language';
            if (!isAdmin) {
              await freezeForModeration(reason);
              return { ok: false, error: reason };
            }
            return { ok: false, error: 'Explicit language is not allowed in gift notes.' };
          }
          return { ok: false, error: 'Emojis are not allowed in gift notes. Use text only.' };
        }
      }
      try {
        const res = await sendFrostCoinsToFriend(curUser, target, amount, note);
        commitUser((prev) => ({ ...prev, frostCoins: res.newFrostCoins }));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [commitUser, freezeForModeration, isAdmin, isOnline],
  );

  const claimFrostGiftAction = useCallback(
    async (
      transferId: string,
    ): Promise<{ ok: boolean; error?: string; amount?: number; fromName?: string }> => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return { ok: false, error: 'Account is currently frozen.' };
      if (!isOnline || !auth.currentUser || auth.currentUser.uid !== curUser.uid) {
        return { ok: false, error: 'Online cloud account required.' };
      }
      try {
        const res = await claimFrostCoinGift(curUser.uid, transferId);
        commitUser((prev) => ({
          ...prev,
          frostCoins: res.newFrostCoins,
          lastClaimedGiftId: transferId,
        }));
        pushNotification({
          type: 'frost_gift',
          title: `Claimed +${res.amount} Frost Coins!`,
          body: `You claimed ${res.amount} Frost Coins gifted by ${res.fromName}.`,
        }).catch(() => {});
        return { ok: true, amount: res.amount, fromName: res.fromName };
      } catch (err) {
        return { ok: false, error: formatFirebaseAuthError(err) };
      }
    },
    [commitUser, isOnline, pushNotification],
  );

  const spendCoinsForHint = useCallback(
    (cost: number): boolean => {
      const curUser = userRef.current;
      if (curUser.coins < cost || curUser.accountStopped) return false;
      const updatedUser: UserProfile = {
        ...curUser,
        coins: Math.max(0, curUser.coins - cost),
      };
      lastLocalProgressAtRef.current = Date.now();
      commitUser(updatedUser);

      if (curUser.authProvider !== 'guest') {
        enqueuePendingSync(curUser.uid, { coinsDelta: -cost });
        if (isOnline) {
          if (hintFlushTimerRef.current !== null) {
            window.clearTimeout(hintFlushTimerRef.current);
          }
          hintFlushTimerRef.current = window.setTimeout(() => {
            hintFlushTimerRef.current = null;
            flushPendingSyncForAccount(
              userRef.current,
              {
                gameType: 'hint-spend',
                score: 0,
                coinsEarned: 0,
                gemsEarned: 0,
              },
              undefined,
              true,
            ).catch(() => {});
          }, 450);
        }
      }
      return true;
    },
    [commitUser, flushPendingSyncForAccount, isOnline],
  );

  const recordGameCompletion = useCallback(
    async (params: {
      gameType: string;
      score: number;
      won: boolean;
      coinsEarned: number;
      gemsEarned: number;
      frostCoinsEarned?: number;
      xpEarned: number;
      dailyChallengeId?: string | null;
      completedLevel?: number;
    }) => {
      const curUser = userRef.current;
      if (curUser.accountStopped) return;
      const today = new Date().toISOString().slice(0, 10);
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

      let nextDaily = curUser.lastDailyDate && curUser.lastDailyDate !== today ? [] : [...curUser.dailyCompleted];
      let nextStreak = curUser.streakDays;
      let nextLastDaily = curUser.lastDailyDate || '';

      if (params.dailyChallengeId && !nextDaily.includes(params.dailyChallengeId)) {
        nextDaily = [...nextDaily, params.dailyChallengeId].slice(0, 10);
        if (nextLastDaily !== today) {
          nextStreak = nextLastDaily === yesterday ? nextStreak + 1 : Math.max(1, nextStreak);
          nextLastDaily = today;
        }
      }

      const nextLevels = { ...curUser.gameLevels };
      const modeKey = params.gameType as GameModeId;
      const validLevelModes: GameModeId[] = [
        'puzzles',
        'riddles',
        'math',
        'science',
        'word-swipe',
        'vocabulary',
        'quizzes',
        'unscramble',
        'color-check',
        'water-sort',
        'ludo',
        'chess',
        'scrabble',
        'monopoly',
        'memory-matrix',
        'word-search',
      ];
      const maxLevelForMode = modeKey === 'word-swipe' ? 1200 : 1000;
      if (params.won && validLevelModes.includes(modeKey)) {
        const cur = nextLevels[modeKey] ?? 1;
        const playedLv = Math.min(maxLevelForMode, Math.max(1, params.completedLevel ?? cur));
        if (playedLv >= cur && cur < maxLevelForMode) {
          nextLevels[modeKey] = Math.min(maxLevelForMode, playedLv + 1);
        }
      }

      const frostEarned = Math.max(0, Math.floor(params.frostCoinsEarned || 0));
      const christmasEarned = Math.ceil(params.xpEarned * 0.5);
      const prevLevel = Math.floor(curUser.xp / 250) + 1;
      const nextXp = curUser.xp + params.xpEarned;
      const newLevel = Math.floor(nextXp / 250) + 1;

      const updatedProfile: UserProfile = {
        ...curUser,
        coins: curUser.coins + params.coinsEarned,
        gems: curUser.gems + params.gemsEarned,
        frostCoins: curUser.frostCoins + frostEarned,
        xp: nextXp,
        weeklyXp: (curUser.weeklyXp ?? 0) + params.xpEarned,
        christmasXp: (curUser.christmasXp ?? 0) + christmasEarned,
        gamesPlayed: curUser.gamesPlayed + 1,
        gamesWon: curUser.gamesWon + (params.won ? 1 : 0),
        gameLevels: nextLevels,
        dailyCompleted: nextDaily,
        streakDays: nextStreak,
        lastDailyDate: nextLastDaily,
      };
      lastLocalProgressAtRef.current = Date.now();
      commitUser(updatedProfile);

      if (curUser.authProvider !== 'guest') {
        enqueuePendingSync(curUser.uid, {
          coinsDelta: params.coinsEarned,
          gemsDelta: params.gemsEarned,
          frostCoinsDelta: frostEarned,
          xpDelta: params.xpEarned,
          weeklyXpDelta: params.xpEarned,
          christmasXpDelta: christmasEarned,
          gamesPlayedDelta: 1,
          gamesWonDelta: params.won ? 1 : 0,
          streakDays: nextStreak,
          lastDailyDate: nextLastDaily || undefined,
          dailyCompleted: nextDaily.length > 0 ? nextDaily : undefined,
          gameLevels: nextLevels,
        });
      }

      if (newLevel > prevLevel) {
        pushNotification({
          type: 'milestone',
          title: `Level ${newLevel} Reached!`,
          body: `You leveled up to BrightMind Lv.${newLevel} (${nextXp.toLocaleString()} XP).`,
        }).catch(() => {});
      }

      if (!isOnline) return;
      const fbBacked = auth.currentUser !== null && auth.currentUser.uid === curUser.uid && !backendToken;
      if (fbBacked) {
        const flushRes = await flushPendingSyncForAccount(
          updatedProfile,
          {
            gameType: params.gameType,
            score: params.score,
            coinsEarned: params.coinsEarned,
            gemsEarned: params.gemsEarned,
          },
          undefined,
          true,
        );
        if (flushRes.syncedProfile) {
          commitUser((prev) => ({
            ...flushRes.syncedProfile!,
            activeTheme: prev.activeTheme,
            colorMode: prev.colorMode,
            activeBackground: prev.activeBackground,
            activeRunner: prev.activeRunner,
            activeBoardStyle: prev.activeBoardStyle,
          }));
        }
        fetch('/api/play-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: params.gameType }),
        }).catch(() => {});
        logFirestoreActivity(updatedProfile, {
          actionType: params.dailyChallengeId ? 'daily' : 'game',
          detail: `Completed ${params.gameType}${params.completedLevel ? ` Lv.${params.completedLevel}` : ''} (${params.won ? 'Won' : 'Played'})`,
          coinsDelta: params.coinsEarned,
          gemsDelta: params.gemsEarned,
        });
        refreshLeaderboard();
      } else if (curUser.authProvider === 'backend' && backendToken) {
        const pendingBeforeFlush = readPendingSync(curUser.uid);
        const flushRes = await flushPendingSyncForAccount(updatedProfile, undefined, backendToken);
        if (flushRes.syncedProfile) {
          commitUser((prev) => ({
            ...flushRes.syncedProfile!,
            activeTheme: prev.activeTheme,
            colorMode: prev.colorMode,
            activeBackground: prev.activeBackground,
            activeRunner: prev.activeRunner,
            activeBoardStyle: prev.activeBoardStyle,
          }));
          fetch('/api/play-event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: params.gameType }),
          }).catch(() => {});
          refreshLeaderboard();
        } else if (!pendingBeforeFlush) {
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
            commitUser(data.user);
            refreshLeaderboard();
          }
        }
      }
    },
    [backendToken, commitUser, flushPendingSyncForAccount, isOnline, pushNotification, refreshLeaderboard],
  );

  // Also ensure PLUS_DEFAULT_THEMES imported cleanly for type safety if needed
  void PLUS_DEFAULT_THEMES;
  void isFirebaseBackedUser;

  const unreadNotificationCount = notifications.filter((n) => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        user,
        isOnline,
        hasPro4KVisuals,
        visualResolutionTier,
        effectiveTier,
        language,
        t,
        currentWeekKey,
        isAdmin,
        isSuperAdmin,
        isExecutiveAdmin,
        adminRole,
        adminDailyClaimNotice,
        dismissAdminDailyNotice,
        authReady,
        authBusy,
        cloudSyncing,
        authError,
        syncCloudProfile,
        activeTab,
        setActiveTab: navigateTab,
        activeGameMode,
        activeDailyId,
        isGameFullscreen: activeTab === 'games' && activeGameMode !== null,
        launchGame,
        exitGame,
        dailyChallenges,
        leaderboard,
        refreshLeaderboard,
        notifications,
        unreadNotificationCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        dismissNotification,
        pushNotification,
        onlinePlayers,
        friendships,
        incomingFrostGifts,
        sentFrostGifts,
        sendFriendRequestAction,
        respondFriendRequestAction,
        removeFriendshipAction,
        sendFriendMessageAction,
        sendFrostGiftAction,
        claimFrostGiftAction,
        sendArenaInvite,
        signUpWithBackend,
        logInWithBackend,
        logInWithGoogle,
        logOut,
        clearAuthError,
        updateDisplayName,
        updateProfilePicture,
        uploadAvatarDataUrl,
        toggleColorMode,
        setLanguage,
        updateSlideshowSettings,
        canUseGame,
        unlockGame,
        canUseBoardStyle,
        selectOrUnlockBoardStyle,
        selectOrUnlockTheme,
        selectOrUnlockBackground,
        previewBackgroundId,
        setPreviewBackgroundId,
        tutorialOpen,
        openTutorial,
        closeTutorial,
        selectOrUnlockRunner,
        claimWeeklyXpAward,
        claimChristmasMilestone,
        adminSetUserTier,
        adminSetUserPro,
        adminSetUserStopped,
        adminDeleteUser,
        adminResetAllProgress,
        freezeForModeration,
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
