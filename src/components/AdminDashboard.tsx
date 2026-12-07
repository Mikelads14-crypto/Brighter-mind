import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  BarChart3,
  CheckCircle2,
  Coins,
  Crown,
  Gamepad2,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  Snowflake,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import { THEME_OPTIONS, TIER_META } from '../data/themes';
import { ADMIN_EMAIL, EXECUTIVE_ADMIN_EMAILS, auth, fetchAdminFirestoreOverview } from '../firebase';
import type { ActivityLogItem, AdminAccountSummary, SubscriptionTier } from '../types/app';

interface PlayRateAnalytics {
  lastMinute: number;
  lastHour: number;
  last24Hours: number;
  perMinuteRate: number;
  perHourRate: number;
  byMode: Record<string, number>;
}

interface OnlinePlayerInfo {
  clientId: string;
  displayName: string;
  profilePicture?: string;
  theme: string;
  xp: number;
  roomCode: string | null;
}

interface ActiveRoomInfo {
  code: string;
  mode: string;
  status: string;
  players: Array<{ displayName: string; score: number }>;
}

const ASSIGNABLE_TIERS: Array<{ id: SubscriptionTier; label: string }> = [
  { id: 'free', label: 'Free' },
  { id: 'plus', label: 'Plus' },
  { id: 'pro', label: 'Pro' },
  { id: 'ultra', label: 'Ultra' },
];

function isProtectedAdminAccount(email?: string): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return clean === ADMIN_EMAIL || EXECUTIVE_ADMIN_EMAILS.includes(clean);
}

function resolveAccountTier(acc: AdminAccountSummary): SubscriptionTier {
  if (acc.tier === 'ultra' || acc.tier === 'pro' || acc.tier === 'plus' || acc.tier === 'free') {
    return acc.tier;
  }
  return acc.isPro ? 'pro' : 'free';
}

export function AdminDashboard() {
  const {
    user,
    isOnline,
    isAdmin,
    isSuperAdmin,
    isExecutiveAdmin,
    setActiveTab,
    launchGame,
    adminSetUserTier,
    adminSetUserStopped,
    adminDeleteUser,
  } = useApp();
  const [accounts, setAccounts] = useState<AdminAccountSummary[]>([]);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerInfo[]>([]);
  const [activeRooms, setActiveRooms] = useState<ActiveRoomInfo[]>([]);
  const [playRate, setPlayRate] = useState<PlayRateAnalytics | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'activity' | 'accounts' | 'online'>('accounts');
  const [queryText, setQueryText] = useState('');

  const showActionMsg = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 3200);
  };

  const loadData = useCallback(async () => {
    if (!isAdmin || !auth.currentUser) return;
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const [fsData, serverResp] = await Promise.all([
        fetchAdminFirestoreOverview(),
        fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${idToken}` },
        }).then(async (r) => {
          if (!r.ok) {
            const body = await r.json().catch(() => ({}));
            throw new Error(body.error || 'Failed to fetch server admin feed.');
          }
          return r.json() as Promise<{
            backendAccounts: AdminAccountSummary[];
            onlinePlayers: OnlinePlayerInfo[];
            activeRooms: ActiveRoomInfo[];
            serverActivity: ActivityLogItem[];
            playRateAnalytics?: PlayRateAnalytics;
          }>;
        }),
      ]);

      const mergedAccounts = new Map<string, AdminAccountSummary>();
      for (const acc of fsData.googleAccounts) {
        mergedAccounts.set(`g:${acc.uid}`, acc);
      }
      for (const acc of serverResp.backendAccounts) {
        mergedAccounts.set(`b:${acc.uid}`, acc);
      }
      setAccounts(Array.from(mergedAccounts.values()).sort((a, b) => b.xp - a.xp));

      const combinedActivity = [...fsData.googleActivity, ...serverResp.serverActivity].sort(
        (a, b) => b.timestamp - a.timestamp,
      );
      setActivities(combinedActivity);
      setOnlinePlayers(serverResp.onlinePlayers || []);
      setActiveRooms(serverResp.activeRooms || []);
      setPlayRate(serverResp.playRateAnalytics || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isOnline]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSetTier = async (acc: AdminAccountSummary, nextTier: SubscriptionTier) => {
    const currentTier = resolveAccountTier(acc);
    if (currentTier === nextTier) return;
    setBusyUid(acc.uid);
    const res = await adminSetUserTier(
      acc.provider,
      acc.uid,
      nextTier,
      Boolean(acc.proCoinsClaimed),
    );
    setBusyUid(null);
    if (!res.ok) {
      showActionMsg(res.error || 'Unable to update tier status.');
      return;
    }
    const grantsPro = nextTier === 'pro' || nextTier === 'ultra';
    setAccounts((prev) =>
      prev.map((item) =>
        item.uid === acc.uid && item.provider === acc.provider
          ? {
              ...item,
              tier: nextTier,
              isPro: grantsPro,
              proCoinsClaimed: item.proCoinsClaimed || grantsPro,
              coins: item.coins + (res.coinsAdded || 0),
            }
          : item,
      ),
    );
    const label = TIER_META[nextTier]?.label || nextTier;
    showActionMsg(
      `${acc.displayName} is now on ${label}${res.coinsAdded ? ` (+${res.coinsAdded.toLocaleString()} Coins granted)` : ''}!`,
    );
  };

  const handleToggleStop = async (acc: AdminAccountSummary) => {
    setBusyUid(acc.uid);
    const nextStopped = !acc.accountStopped;
    const reason = nextStopped ? 'Frozen by administrator' : '';
    const res = await adminSetUserStopped(acc.provider, acc.uid, nextStopped, reason);
    setBusyUid(null);
    if (!res.ok) {
      showActionMsg(res.error || 'Unable to update account status.');
      return;
    }
    setAccounts((prev) =>
      prev.map((item) =>
        item.uid === acc.uid && item.provider === acc.provider
          ? { ...item, accountStopped: nextStopped, freezeReason: reason }
          : item,
      ),
    );
    showActionMsg(
      nextStopped
        ? `Account ${acc.displayName} has been frozen.`
        : `Account ${acc.displayName} has been reactivated.`,
    );
  };

  const handleDeleteAccount = async (acc: AdminAccountSummary) => {
    setBusyUid(acc.uid);
    const res = await adminDeleteUser(acc.provider, acc.uid);
    setBusyUid(null);
    setConfirmDeleteKey(null);
    if (!res.ok) {
      showActionMsg(res.error || 'Unable to delete account.');
      return;
    }
    setAccounts((prev) =>
      prev.filter((item) => !(item.uid === acc.uid && item.provider === acc.provider)),
    );
    showActionMsg(`Deleted account ${acc.displayName}.`);
  };

  const filteredAccounts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.displayName.toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q) ||
        a.provider.toLowerCase().includes(q) ||
        resolveAccountTier(a).includes(q),
    );
  }, [accounts, queryText]);

  const filteredActivities = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return activities;
    return activities.filter(
      (a) =>
        a.actorName.toLowerCase().includes(q) ||
        (a.actorEmail || '').toLowerCase().includes(q) ||
        a.detail.toLowerCase().includes(q) ||
        a.actionType.toLowerCase().includes(q),
    );
  }, [activities, queryText]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bm-card rounded-3xl p-8 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 mx-auto" style={{ color: 'var(--bm-coin-color)' }} />
        <h1 className="font-display text-2xl font-extrabold">Admin Console Restricted</h1>
        <p className="text-sm opacity-80">
          Sign in with an authorized administrator Google account to inspect signed-in players and app-wide activity.
        </p>
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="bm-btn-accent min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <section className="bm-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider opacity-85">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--bm-success-color)' }} />
            <span>
              {isSuperAdmin
                ? `Verified Super Admin · Ultra 5K · ${user.email || 'mikelads14@gmail.com'}`
                : isExecutiveAdmin
                  ? `Verified Executive Admin · Pro 4K · ${user.email || 'amarads13@gmail.com'}`
                  : 'Verified Admin'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--bm-coin-color)' }}>
              <Coins className="w-3.5 h-3.5" />
              {isSuperAdmin ? '+5,000 Coins/d' : '+1,000 Coins/d'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--bm-frost-color)' }}>
              <Snowflake className="w-3.5 h-3.5" />
              {isSuperAdmin ? '+50 Frost/d' : '+25 Frost/d'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            App Operations & Tier Controls
          </h1>
          <p className="text-sm opacity-80">
            {isSuperAdmin
              ? `Full oversight active: put any user on Plus (1K), Pro (4K), or Ultra (5K), stop/reactivate accounts, and access all ${THEME_OPTIONS.length} themes, 16 scenes, 10 3D runners, and 1,000 levels.`
              : 'Executive Admin oversight active: view all signed-in user accounts, stop or reactivate non-admin accounts, inspect app-wide activity, and enjoy 4K Pro visuals.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading || !isOnline}
            className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            onClick={() => launchGame('word-swipe')}
            className="bm-btn-accent min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>Play Games</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Palette className="w-4 h-4" />
            <span>{isSuperAdmin ? 'All Shop Items' : 'Shop & Themes'}</span>
          </button>
        </div>
      </section>

      {!isOnline && (
        <div className="bm-card-solid rounded-2xl px-4 py-3 text-sm font-medium">
          Offline Mode — Reconnect to sync Google/backend user accounts or apply Tier and Stop account actions.
        </div>
      )}

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bm-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs opacity-75">
            <Users className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
            <span>Signed-In Accounts</span>
          </div>
          <p className="font-mono-num text-2xl sm:text-3xl font-extrabold mt-2">{accounts.length}</p>
          <p className="text-xs opacity-70 mt-1">
            {accounts.filter((a) => resolveAccountTier(a) === 'ultra').length} Ultra ·{' '}
            {accounts.filter((a) => resolveAccountTier(a) === 'pro').length} Pro ·{' '}
            {accounts.filter((a) => resolveAccountTier(a) === 'plus').length} Plus ·{' '}
            {accounts.filter((a) => a.accountStopped).length} Stopped
          </p>
        </div>

        <div className="bm-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs opacity-75">
            <Wifi className="w-4 h-4" style={{ color: 'var(--bm-success-color)' }} />
            <span>Live Online Now</span>
          </div>
          <p className="font-mono-num text-2xl sm:text-3xl font-extrabold mt-2">
            {onlinePlayers.length}
          </p>
          <p className="text-xs opacity-70 mt-1">{activeRooms.length} Active Arena Room(s)</p>
        </div>

        <div className="bm-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs opacity-75">
            <Activity className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />
            <span>Logged App Events</span>
          </div>
          <p className="font-mono-num text-2xl sm:text-3xl font-extrabold mt-2">
            {activities.length}
          </p>
          <p className="text-xs opacity-70 mt-1">Logins, games, unlocks & admin</p>
        </div>

        <div className="bm-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs opacity-75">
            <Crown className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
            <span>{isSuperAdmin ? 'Super Admin' : 'Executive Admin'}</span>
          </div>
          <p className="font-display text-lg sm:text-xl font-extrabold mt-2">
            {isSuperAdmin ? '5K Ultra +5,000/d' : '4K Pro +1,000/d'}
          </p>
          <p className="text-xs opacity-70 mt-1">
            {isSuperAdmin
              ? `${THEME_OPTIONS.length}/${THEME_OPTIONS.length} themes · +50 Frost/d · Tiers`
              : `${THEME_OPTIONS.length - 3}/${THEME_OPTIONS.length} themes · +25 Frost/d`}
          </p>
        </div>
      </section>

      {/* Main Admin Game Play Rate Analytics */}
      {isSuperAdmin && playRate && (
        <section className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <span>Game Play Rate Analytics (Live)</span>
            </h2>
            <span className="font-mono-num text-xs opacity-75">
              {playRate.perMinuteRate}/min · {playRate.perHourRate}/hr avg
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bm-well rounded-2xl p-3.5">
              <p className="text-[11px] opacity-70">Last 60 Seconds</p>
              <p className="font-mono-num text-2xl font-extrabold">{playRate.lastMinute}</p>
            </div>
            <div className="bm-well rounded-2xl p-3.5">
              <p className="text-[11px] opacity-70">Last Hour</p>
              <p className="font-mono-num text-2xl font-extrabold">{playRate.lastHour}</p>
            </div>
            <div className="bm-well rounded-2xl p-3.5">
              <p className="text-[11px] opacity-70">Last 24 Hours</p>
              <p className="font-mono-num text-2xl font-extrabold">{playRate.last24Hours}</p>
            </div>
            <div className="bm-well rounded-2xl p-3.5">
              <p className="text-[11px] opacity-70">Modes Tracked</p>
              <p className="font-mono-num text-2xl font-extrabold">
                {Object.keys(playRate.byMode).length}
              </p>
            </div>
          </div>

          {Object.keys(playRate.byMode).length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {Object.entries(playRate.byMode)
                .sort((a, b) => b[1] - a[1])
                .map(([modeKey, count]) => (
                  <span
                    key={modeKey}
                    className="bm-well px-3 py-1.5 rounded-xl text-xs font-mono-num"
                  >
                    {modeKey}: <strong>{count}</strong>
                  </span>
                ))}
            </div>
          )}
        </section>
      )}

      {actionMsg && (
        <div role="status" className="bm-card-solid rounded-xl px-4 py-3 text-sm font-semibold text-center">
          {actionMsg}
        </div>
      )}

      {error && (
        <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bm-card rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView('accounts')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer transition ${
              view === 'accounts' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            All Accounts ({accounts.length})
          </button>
          <button
            type="button"
            onClick={() => setView('activity')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer transition ${
              view === 'activity' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            Whole App Activity ({activities.length})
          </button>
          <button
            type="button"
            onClick={() => setView('online')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-bold cursor-pointer transition ${
              view === 'online' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            Live Online ({onlinePlayers.length})
          </button>
        </div>

        {view !== 'online' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Filter name, email, tier, action..."
              className="bm-input w-full min-h-[40px] pl-9 pr-3 rounded-xl text-xs focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* View Content */}
      {view === 'accounts' && (
        <section className="bm-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b bm-border-hairline text-xs uppercase tracking-wider opacity-70">
                <th className="py-3 pr-4">Player</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Tier / Status</th>
                <th className="py-3 px-3 text-right">Coins</th>
                <th className="py-3 px-3 text-right">Frost</th>
                <th className="py-3 px-3 text-right">XP</th>
                <th className="py-3 px-3 text-right">Games (Won)</th>
                <th className="py-3 pl-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="bm-divide-hairline text-sm">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center opacity-70 text-xs">
                    {loading ? 'Loading signed-in accounts...' : 'No accounts match your filter.'}
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const protectedAdmin = acc.uid === user.uid || isProtectedAdminAccount(acc.email);
                  const isBusy = busyUid === acc.uid;
                  const effectiveTier = resolveAccountTier(acc);
                  const tierLabel = TIER_META[effectiveTier]?.label || 'Standard';

                  return (
                    <tr key={`${acc.provider}-${acc.uid}`} className="transition">
                      <td className="py-3 pr-4 font-semibold">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            profilePicture={acc.profilePicture}
                            displayName={acc.displayName}
                            size="sm"
                          />
                          <div>
                            <p>{acc.displayName}</p>
                            <p className="text-[11px] opacity-65">
                              {acc.provider === 'google' ? 'Google' : 'Email'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs opacity-85">
                        {acc.email || 'Not recorded'}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        {acc.accountStopped ? (
                          <div>
                            <span className="text-red-400">Frozen</span>
                            {acc.freezeReason && (
                              <p className="text-[10px] opacity-75 max-w-[160px] truncate">
                                {acc.freezeReason}
                              </p>
                            )}
                          </div>
                        ) : effectiveTier === 'ultra' ? (
                          <span style={{ color: 'var(--bm-frost-color)' }}>Ultra 5K</span>
                        ) : effectiveTier === 'pro' ? (
                          <span style={{ color: 'var(--bm-coin-color)' }}>Pro 4K</span>
                        ) : effectiveTier === 'plus' ? (
                          <span style={{ color: 'var(--bm-gem-color)' }}>Plus 1K</span>
                        ) : (
                          <span className="opacity-70">{tierLabel}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num">{acc.coins}</td>
                      <td
                        className="py-3 px-3 text-right font-mono-num"
                        style={{ color: 'var(--bm-frost-color)' }}
                      >
                        {acc.frostCoins ?? 0}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-bold">{acc.xp}</td>
                      <td className="py-3 px-3 text-right font-mono-num">
                        {acc.gamesPlayed} ({acc.gamesWon})
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isSuperAdmin && !protectedAdmin && (
                            <div
                              className="bm-well p-1 rounded-xl inline-flex items-center gap-1"
                              role="group"
                              aria-label={`Assign tier for ${acc.displayName}`}
                            >
                              {ASSIGNABLE_TIERS.map((opt) => {
                                const isActiveTier = effectiveTier === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={isBusy || !isOnline || isActiveTier}
                                    onClick={() => handleSetTier(acc, opt.id)}
                                    title={
                                      (opt.id === 'pro' || opt.id === 'ultra') && !acc.proCoinsClaimed
                                        ? `${TIER_META[opt.id].label} (+10,000 welcome coins)`
                                        : TIER_META[opt.id].summary
                                    }
                                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer disabled:cursor-default ${
                                      isActiveTier
                                        ? 'bm-btn-accent'
                                        : 'opacity-75 hover:opacity-100 hover:bg-white/10'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {!protectedAdmin && (
                            <button
                              type="button"
                              disabled={isBusy || !isOnline}
                              onClick={() => handleToggleStop(acc)}
                              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                acc.accountStopped
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                  : 'bg-amber-600/90 text-white hover:bg-amber-500'
                              }`}
                            >
                              {acc.accountStopped ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Reactivate</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Freeze</span>
                                </>
                              )}
                            </button>
                          )}

                          {isSuperAdmin && !protectedAdmin && (
                            confirmDeleteKey === `${acc.provider}-${acc.uid}` ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy || !isOnline}
                                  onClick={() => handleDeleteAccount(acc)}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="min-h-[34px] px-2 rounded-lg bm-control text-[11px] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy || !isOnline}
                                onClick={() => setConfirmDeleteKey(`${acc.provider}-${acc.uid}`)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-red-700/85 text-white hover:bg-red-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                title={`Delete ${acc.displayName}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )
                          )}

                          {protectedAdmin && (
                            <span className="text-xs opacity-60">Protected Admin</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      )}

      {view === 'activity' && (
        <section className="bm-card rounded-3xl p-5 sm:p-6 space-y-3">
          {filteredActivities.length === 0 ? (
            <p className="text-center py-8 text-xs opacity-70">
              {loading ? 'Loading app activity...' : 'No activity recorded yet.'}
            </p>
          ) : (
            <div className="bm-divide-hairline">
              {filteredActivities.map((act) => (
                <div
                  key={`${act.source}-${act.id}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold">{act.actorName}</span>
                      {act.actorEmail && (
                        <span className="text-xs opacity-70">({act.actorEmail})</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="text-xs uppercase tracking-wider opacity-75">
                        {act.actionType}
                      </span>
                    </div>
                    <p className="text-xs opacity-90">{act.detail}</p>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono-num opacity-80 shrink-0">
                    {(act.coinsDelta !== 0 || act.gemsDelta !== 0) && (
                      <span>
                        {act.coinsDelta >= 0 ? `+${act.coinsDelta}` : act.coinsDelta}c ·{' '}
                        {act.gemsDelta >= 0 ? `+${act.gemsDelta}` : act.gemsDelta}g
                      </span>
                    )}
                    <span>{new Date(act.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {view === 'online' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Connected WebSocket Players ({onlinePlayers.length})
            </h2>
            {onlinePlayers.length === 0 ? (
              <p className="text-xs opacity-70">No active WebSocket clients right now.</p>
            ) : (
              <div className="bm-divide-hairline">
                {onlinePlayers.map((p) => (
                  <div key={p.clientId} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        profilePicture={p.profilePicture}
                        displayName={p.displayName}
                        size="sm"
                      />
                      <div>
                        <p className="font-semibold">{p.displayName}</p>
                        <p className="text-xs opacity-70">
                          Theme: {p.theme} · {p.roomCode ? `In Room ${p.roomCode}` : 'Lobby'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold">{p.xp} XP</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Active 2-Player Rooms ({activeRooms.length})
            </h2>
            {activeRooms.length === 0 ? (
              <p className="text-xs opacity-70">No active 2-player rooms open.</p>
            ) : (
              <div className="bm-divide-hairline">
                {activeRooms.map((r) => (
                  <div key={r.code} className="py-3 space-y-1 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num font-bold">Room {r.code}</span>
                      <span className="text-xs uppercase opacity-75">
                        {r.mode} · {r.status}
                      </span>
                    </div>
                    <p className="text-xs opacity-85">
                      {r.players.map((pl) => `${pl.displayName} (${pl.score} pts)`).join(' vs ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
