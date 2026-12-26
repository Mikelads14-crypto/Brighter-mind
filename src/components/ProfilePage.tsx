import {
  Camera,
  Check,
  Coins,
  Crown,
  Eye,
  Footprints,
  Gem,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LogOut,
  Moon,
  Palette,
  PlayCircle,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Sun,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_PRESETS, PlayerAvatar } from './PlayerAvatar';
import { PWAInstallButton } from './PWAControls';
import { RunnerCharacterPreview } from './RunnerCharacterPreview';
import { ScenicArtwork } from './ScenicArtwork';
import { useApp, type PurchaseCurrency } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../data/i18n';
import {
  BACKGROUND_OPTIONS,
  PLUS_DEFAULT_THEMES,
  PRO_DEFAULT_THEMES,
  RUNNER_CHARACTERS,
  THEME_OPTIONS,
  TIER_META,
  type ThemeCategory,
} from '../data/themes';
import type { BackgroundId, LanguageCode, ThemeId } from '../types/app';

const THEME_CATEGORIES: Array<'All' | ThemeCategory> = [
  'All',
  'Frost & Winter',
  'Space & Neon',
  'Nature & Earth',
  'Royal & Classic',
];

async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image canvas unsupported.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image file.'));
    };
    img.src = objectUrl;
  });
}

export function ProfilePage() {
  const {
    user,
    isOnline,
    isAdmin,
    isSuperAdmin,
    isExecutiveAdmin,
    effectiveTier,
    visualResolutionTier,
    language,
    setLanguage,
    updateSlideshowSettings,
    t,
    toggleColorMode,
    updateDisplayName,
    updateProfilePicture,
    uploadAvatarDataUrl,
    selectOrUnlockTheme,
    selectOrUnlockBackground,
    previewBackgroundId,
    setPreviewBackgroundId,
    openTutorial,
    logInWithGoogle,
    logOut,
    syncCloudProfile,
    cloudSyncing,
    authError,
    setActiveTab,
  } = useApp();

  const [nameDraft, setNameDraft] = useState(user.displayName);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [failedBg, setFailedBg] = useState<Record<string, boolean>>({});
  const [themeCategory, setThemeCategory] = useState<'All' | ThemeCategory>('All');
  const [themeQuery, setThemeQuery] = useState('');
  const [bgCategory, setBgCategory] = useState<string>('All');
  const [bgQuery, setBgQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const level = Math.floor(user.xp / 250) + 1;
  const winRate =
    user.gamesPlayed > 0 ? Math.round((user.gamesWon / user.gamesPlayed) * 100) : 0;
  const activeRunnerObj =
    RUNNER_CHARACTERS.find((r) => r.id === (user.activeRunner || 'volt-sprinter')) ||
    RUNNER_CHARACTERS[0];
  const tierInfo = TIER_META[user.tier] || TIER_META.free;

  const backdropClass =
    visualResolutionTier === '5K'
      ? 'bm-5k-backdrop'
      : visualResolutionTier === '4K'
        ? 'bm-4k-backdrop'
        : visualResolutionTier === '1K'
          ? 'bm-1k-backdrop'
          : '';

  const visibleThemes = useMemo(() => {
    const q = themeQuery.trim().toLowerCase();
    return THEME_OPTIONS.filter((t) => {
      if (themeCategory !== 'All' && t.category !== themeCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [themeCategory, themeQuery]);

  const visibleBackgrounds = useMemo(() => {
    const q = bgQuery.trim().toLowerCase();
    return BACKGROUND_OPTIONS.filter((bg) => {
      if (bgCategory !== 'All' && bg.category !== bgCategory) return false;
      if (!q) return true;
      return (
        bg.name.toLowerCase().includes(q) ||
        bg.subtitle.toLowerCase().includes(q) ||
        bg.category.toLowerCase().includes(q)
      );
    });
  }, [bgCategory, bgQuery]);

  useEffect(() => {
    setNameDraft(user.displayName);
  }, [user.uid, user.displayName]);

  const unlockedThemesList = useMemo(
    () =>
      isSuperAdmin || effectiveTier === 'ultra'
        ? THEME_OPTIONS
        : THEME_OPTIONS.filter(
            (theme) =>
              user.unlockedThemes.includes(theme.id) ||
              (effectiveTier === 'plus' && PLUS_DEFAULT_THEMES.includes(theme.id)) ||
              (effectiveTier === 'pro' && PRO_DEFAULT_THEMES.includes(theme.id)) ||
              (theme.priceCoins <= 0 && theme.priceGems <= 0 && theme.priceFrostCoins <= 0),
          ),
    [effectiveTier, isSuperAdmin, user.unlockedThemes],
  );

  const showNotice = (msg: string, ms = 2800) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), ms);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameDraft.trim().length < 2) return;
    const res = await updateDisplayName(nameDraft);
    if (res.ok) {
      showNotice('Display name updated.', 2400);
    } else {
      showNotice(res.error || 'Could not update display name.', 3200);
    }
  };

  const handleSelectPresetAvatar = async (presetId: string) => {
    const res = await updateProfilePicture(presetId);
    if (res.ok) {
      showNotice('Profile picture updated.', 2200);
    } else if (res.error) {
      showNotice(res.error);
    }
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      showNotice('Please pick a PNG, JPEG, or WebP photo.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      const res = await uploadAvatarDataUrl(dataUrl);
      if (res.ok) {
        showNotice('Custom profile photo uploaded.', 2400);
      } else {
        showNotice(res.error || 'Could not upload avatar.');
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to process selected photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleThemeAction = async (id: ThemeId, currency: PurchaseCurrency) => {
    const wasUnlocked = isSuperAdmin || user.unlockedThemes.includes(id);
    const res = await selectOrUnlockTheme(id, currency);
    if (!res.ok) {
      showNotice(res.error || 'Unable to change theme.', 3200);
    } else {
      const themeName = THEME_OPTIONS.find((t) => t.id === id)?.name || id;
      showNotice(wasUnlocked ? `Theme switched to ${themeName}.` : `Unlocked & equipped ${themeName}!`, 2200);
    }
  };

  const handleBgAction = async (id: BackgroundId, currency: PurchaseCurrency) => {
    const wasUnlocked = isSuperAdmin || user.unlockedBackgrounds.includes(id);
    const res = await selectOrUnlockBackground(id, currency);
    if (!res.ok) {
      showNotice(res.error || 'Unable to change background.', 3200);
    } else {
      const bgName = BACKGROUND_OPTIONS.find((b) => b.id === id)?.name || id;
      showNotice(wasUnlocked ? `Background set to ${bgName}.` : `Unlocked & equipped ${bgName}!`, 2200);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Account & Wallet Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bm-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <PlayerAvatar
                profilePicture={user.profilePicture}
                displayName={user.displayName}
                size="xl"
              />
              <div className="space-y-1 min-w-0">
                <p className="text-xs opacity-75">
                  {user.authProvider === 'google'
                    ? 'Google Account · Cloud Track Active'
                    : user.authProvider === 'backend'
                      ? 'BrightMind Account · Track Active'
                      : 'Guest Session · Local Offline Track'}
                  {user.tier !== 'free' ? ` · ${tierInfo.label}` : ''}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold truncate">
                  {user.displayName}
                </h1>
                {user.email && <p className="text-xs opacity-75 truncate">{user.email}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openTutorial}
                className="bm-control min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--bm-accent)' }} />
                <span>Replay Tutorial</span>
              </button>
              <PWAInstallButton />
              {user.authProvider === 'guest' ? (
                <>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => logInWithGoogle()}
                    className="bm-btn-accent min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Log in with Google
                  </button>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => setActiveTab('signup')}
                    className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  {user.authProvider === 'google' || user.authProvider === 'backend' ? (
                    <button
                      type="button"
                      disabled={!isOnline || cloudSyncing}
                      onClick={async () => {
                        const ok = await syncCloudProfile();
                        showNotice(ok ? 'Cloud profile synced.' : 'Unable to sync cloud profile right now.', 2800);
                      }}
                      className="bm-control min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      <span>{cloudSyncing ? 'Syncing...' : 'Sync Cloud'}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => logOut()}
                    className="bm-control min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {authError && (
            <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
              <span>{authError}</span>
              <button
                type="button"
                disabled={!isOnline || cloudSyncing}
                onClick={async () => {
                  const ok = await syncCloudProfile();
                  if (ok) showNotice('Cloud profile synced.', 2400);
                }}
                className="bm-control px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {cloudSyncing ? 'Syncing...' : 'Retry Sync'}
              </button>
            </div>
          )}

          <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              minLength={2}
              maxLength={40}
              aria-label="Display Name"
              className="bm-input flex-1 min-h-[44px] px-4 py-2 rounded-xl text-sm focus:outline-none"
            />
            <button
              type="submit"
              className="bm-control min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Name</span>
            </button>
          </form>

          {/* Display Mode & Membership Tier Bar */}
          <div className="bm-well rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm min-w-0 flex-1">
              {user.tier !== 'free' ? (
                <>
                  <Crown className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--bm-coin-color)' }} />
                  <div className="min-w-0">
                    <p className="font-semibold">{tierInfo.label} Membership Active</p>
                    <p className="text-xs opacity-75">{tierInfo.summary}</p>
                  </div>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--bm-accent)' }} />
                  <span>Display Appearance · Switch between Light & Dark mode anytime</span>
                </>
              )}
            </div>

            <div
              className="bm-card-solid p-1 rounded-xl inline-flex items-center gap-1 shrink-0"
              role="group"
              aria-label="Display Mode"
            >
              <button
                type="button"
                onClick={async () => {
                  const res = await toggleColorMode('light');
                  if (!res.ok && res.error) showNotice(res.error, 3200);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  user.colorMode === 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await toggleColorMode('dark');
                  if (!res.ok && res.error) showNotice(res.error, 3200);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  user.colorMode !== 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Language & Background Slideshow Settings */}
          <div className="bm-well rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                <Globe className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                <span>{t('languageLabel')}</span>
              </div>
              <select
                aria-label={t('languageLabel')}
                value={language}
                onChange={async (e) => {
                  const res = await setLanguage(e.target.value as LanguageCode);
                  if (res.ok) showNotice('Language updated!', 2000);
                  else showNotice(res.error || 'Could not update language.', 3000);
                }}
                className="bm-input min-h-[36px] px-3 rounded-xl text-xs font-semibold outline-none cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-slate-900 text-white">
                    {opt.nativeName} ({opt.label})
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t bm-border-hairline pt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                  <span>{t('slideshowTitle')}</span>
                </p>
                <p className="text-[11px] opacity-75 mt-0.5">{t('slideshowDesc')}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const next = !user.slideshowEnabled;
                    const res = await updateSlideshowSettings(next, user.slideshowIntervalSec || 20);
                    if (res.ok) {
                      showNotice(next ? 'Background slideshow enabled!' : 'Background slideshow paused.', 2200);
                    } else {
                      showNotice(res.error || 'Could not update slideshow settings.', 3000);
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                    user.slideshowEnabled ? 'bm-btn-accent' : 'bm-control'
                  }`}
                >
                  {user.slideshowEnabled ? 'Slideshow ON' : 'Slideshow OFF'}
                </button>
                <select
                  aria-label="Slideshow Interval"
                  value={user.slideshowIntervalSec || 20}
                  onChange={async (e) => {
                    const sec = Number(e.target.value);
                    const res = await updateSlideshowSettings(Boolean(user.slideshowEnabled), sec);
                    if (res.ok) {
                      showNotice(`Slideshow interval set to ${sec}s.`, 2000);
                    } else {
                      showNotice(res.error || 'Could not update slideshow interval.', 3000);
                    }
                  }}
                  className="bm-input min-h-[34px] px-2.5 rounded-xl text-xs font-mono-num outline-none cursor-pointer"
                >
                  <option value={10} className="bg-slate-900 text-white">10s</option>
                  <option value={20} className="bg-slate-900 text-white">20s</option>
                  <option value={30} className="bg-slate-900 text-white">30s</option>
                  <option value={60} className="bg-slate-900 text-white">60s</option>
                </select>
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="bm-well rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm opacity-95">
                <ShieldCheck
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--bm-success-color)' }}
                />
                <span>
                  {isSuperAdmin
                    ? `Super Admin (Ultra 5K) active — all ${THEME_OPTIONS.length} themes, ${BACKGROUND_OPTIONS.length} backgrounds, ${RUNNER_CHARACTERS.length} 3D runners, +5,000 Coins & +50 Frost Coins daily, plus Free/Plus/Pro/Ultra tier grants.`
                    : isExecutiveAdmin
                      ? 'Executive Admin (Pro 4K) active — all user oversight, Stop Account control, +1,000 Coins & +25 Frost Coins daily & 4K Pro visuals.'
                      : 'Admin privileges active.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                Open Admin Console
              </button>
            </div>
          )}

          {user.authProvider !== 'google' && (
            <div className="bm-well rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm opacity-90">
                <UserCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                <span>
                  {isOnline
                    ? 'Connect Google to back up your coins, gems, Frost Coins, and daily streak permanently.'
                    : 'Offline Mode — Reconnect to link Google and back up your progress.'}
                </span>
              </div>
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => logInWithGoogle()}
                className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
              >
                Link Google
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bm-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3.5">
            <div className="bm-well p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
                <span>Coins</span>
              </div>
              <p className="font-mono-num text-2xl font-bold mt-1">{user.coins}</p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />
                <span>Gems</span>
              </div>
              <p className="font-mono-num text-2xl font-bold mt-1">{user.gems}</p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <Snowflake className="w-4 h-4" style={{ color: 'var(--bm-frost-color)' }} />
                <span>Frost Coins</span>
              </div>
              <p className="font-mono-num text-2xl font-bold mt-1">{user.frostCoins ?? 0}</p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-xs opacity-75">
                <Crown className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
                <span>Tier</span>
              </div>
              <p className="font-display text-xl font-bold mt-1">{tierInfo.label}</p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <p className="text-xs opacity-75">Level · XP</p>
              <p className="font-mono-num text-lg font-bold mt-1">
                Lv.{level} <span className="text-xs font-normal opacity-75">({user.xp})</span>
              </p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <p className="text-xs opacity-75">Weekly · Xmas XP</p>
              <p className="font-mono-num text-base font-bold mt-1">
                {user.weeklyXp ?? 0}W <span className="text-xs font-normal opacity-75">/ {user.christmasXp ?? 0}S</span>
              </p>
            </div>
            <div className="bm-well p-4 rounded-2xl col-span-2 sm:col-span-3 lg:col-span-2">
              <p className="text-xs opacity-75">Games Played · Win Rate</p>
              <p className="font-mono-num text-lg font-bold mt-1">
                {user.gamesPlayed} <span className="text-xs font-normal opacity-75">({winRate}% wins)</span>
              </p>
            </div>
          </div>

          <div className="bm-well p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-24 shrink-0">
                <RunnerCharacterPreview
                  runnerId={activeRunnerObj.id}
                  width={96}
                  height={88}
                  interactive
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-xs opacity-75 flex items-center gap-1">
                  <Footprints className="w-3.5 h-3.5" /> Equipped 3D Runner
                </p>
                <p className="font-display text-base font-bold truncate">{activeRunnerObj.name}</p>
                <p
                  className="text-[11px] font-semibold inline-flex items-center gap-1"
                  style={{ color: 'var(--bm-accent)' }}
                >
                  <Zap className="w-3 h-3 shrink-0" />
                  <span>{activeRunnerObj.powerName}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Open Shop</span>
            </button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="bm-card-solid rounded-xl px-4 py-3 text-sm font-medium text-center"
        >
          {feedback}
        </div>
      )}

      {/* Profile Picture Studio */}
      <section className="bm-card rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Profile Picture Studio</h2>
              <p className="text-xs sm:text-sm opacity-80">
                Choose an illustrated avatar or upload your own custom photo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar || !isOnline}
              onClick={() => fileInputRef.current?.click()}
              className="bm-btn-accent min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              <span>
                {!isOnline
                  ? 'Upload Requires Internet'
                  : uploadingAvatar
                    ? 'Uploading...'
                    : 'Upload Photo'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3">
          {AVATAR_PRESETS.map((preset) => {
            const active = user.profilePicture === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPresetAvatar(preset.id)}
                className={`p-2.5 rounded-2xl flex flex-col items-center gap-2 transition cursor-pointer ${
                  active ? 'bm-btn-accent shadow-md' : 'bm-well hover:opacity-90'
                }`}
              >
                <PlayerAvatar
                  profilePicture={preset.id}
                  displayName={preset.label}
                  size="md"
                />
                <span className="text-[11px] font-semibold truncate w-full text-center">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Variable Themes */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
            <div>
              <h2 className="font-display text-2xl font-bold">
                Variable Themes ({THEME_OPTIONS.length})
              </h2>
              <p className="text-xs sm:text-sm opacity-80">
                Switch across {THEME_OPTIONS.length} rich color themes — all compatible with Dark & Light mode.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
          >
            Browse Full Shop
          </button>
        </div>

        {/* Unlocked Themes Quick Switch */}
        <div className="bm-well rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold">
              Your Unlocked Themes ({unlockedThemesList.length}/{THEME_OPTIONS.length})
            </span>
            <span className="opacity-70">Tap any theme to switch immediately</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unlockedThemesList.map((themeOpt) => {
              const active = user.activeTheme === themeOpt.id;
              return (
                <button
                  key={`quick-${themeOpt.id}`}
                  type="button"
                  onClick={() => void handleThemeAction(themeOpt.id, 'coins')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition ${
                    active ? 'bm-btn-accent shadow-sm' : 'bm-control hover:opacity-95'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-md border bm-border-hairline shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${themeOpt.swatches[1]}, ${themeOpt.swatches[2]})`,
                    }}
                  />
                  <span>{themeOpt.name}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {THEME_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setThemeCategory(cat)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  themeCategory === cat ? 'bm-btn-accent' : 'bm-control'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={themeQuery}
              onChange={(e) => setThemeQuery(e.target.value)}
              placeholder={`Search ${THEME_OPTIONS.length} themes...`}
              className="bm-input w-full min-h-[36px] pl-9 pr-3 rounded-xl text-xs focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleThemes.map((t) => {
            const isFree = t.priceCoins <= 0 && t.priceGems <= 0 && t.priceFrostCoins <= 0;
            const unlocked = isSuperAdmin || isFree || user.unlockedThemes.includes(t.id);
            const active = user.activeTheme === t.id;
            return (
              <div key={t.id} className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {t.swatches.map((hex, swIdx) => (
                        <span
                          key={`${t.id}-sw-${swIdx}`}
                          className="w-6 h-6 rounded-md border bm-border-hairline"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <span className="text-[11px] opacity-65 ml-1">{t.category}</span>
                    </div>
                    {active && (
                      <span
                        className="text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                        style={{ color: 'var(--bm-success-color)' }}
                      >
                        <Check className="w-3.5 h-3.5" /> Active
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold">{t.name}</h3>
                    <p className="text-xs opacity-75 mt-0.5">{t.subtitle}</p>
                  </div>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => handleThemeAction(t.id, 'coins')}
                    className={`min-h-[42px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                      active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                    }`}
                  >
                    {active ? 'Equipped' : 'Apply Theme'}
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleThemeAction(t.id, 'coins')}
                      className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                      <span>{t.priceCoins}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeAction(t.id, 'gems')}
                      className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                      <span>{t.priceGems}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeAction(t.id, 'frostCoins')}
                      className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Snowflake className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-frost-color)' }} />
                      <span>{t.priceFrostCoins}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Backgrounds Gallery */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <ImageIcon className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
          <div>
            <h2 className="font-display text-2xl font-bold">
              World Landmarks & Scenic Backgrounds ({BACKGROUND_OPTIONS.length})
            </h2>
            <p className="text-xs sm:text-sm opacity-80">
              {visualResolutionTier !== 'HD'
                ? `${visualResolutionTier} crisp clarity mode is active on every scenic backdrop.`
                : 'Equip tourist attractions, seasonal scenes, and cosmic skylines.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Tourist Attraction', 'Seasonal', 'Cosmic', 'Signature'].map((cat) => (
              <button
                key={`profile-bg-${cat}`}
                type="button"
                onClick={() => setBgCategory(cat)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  bgCategory === cat ? 'bm-btn-accent' : 'bm-control'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bgQuery}
              onChange={(e) => setBgQuery(e.target.value)}
              placeholder={`Search Kampala, Giza, Taj Mahal...`}
              className="bm-input w-full min-h-[36px] pl-9 pr-3 rounded-xl text-xs focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBackgrounds.map((bg) => {
            const isFreeBg =
              bg.priceCoins <= 0 && bg.priceGems <= 0 && bg.priceFrostCoins <= 0;
            const unlocked = isSuperAdmin || isFreeBg || user.unlockedBackgrounds.includes(bg.id);
            const active = user.activeBackground === bg.id;
            const isPreviewing = previewBackgroundId === bg.id;
            return (
              <div key={bg.id} className="bm-card rounded-2xl overflow-hidden flex flex-col justify-between">
                <div
                  className="h-36 relative overflow-hidden"
                  style={{ background: bg.fallbackGradient }}
                >
                  {bg.imagePath && !failedBg[bg.id] ? (
                    <img
                      src={bg.imagePath}
                      alt={bg.name}
                      onError={() => setFailedBg((prev) => ({ ...prev, [bg.id]: true }))}
                      className={`w-full h-full object-cover ${backdropClass}`}
                    />
                  ) : bg.id !== 'clean-surface' ? (
                    <ScenicArtwork bgId={bg.id} />
                  ) : null}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-[11px] font-semibold">
                    {bg.category}
                    {bg.imagePath && visualResolutionTier !== 'HD' ? ` · ${visualResolutionTier}` : ''}
                  </span>
                  {active && (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/80 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold">{bg.name}</h3>
                    <p className="text-xs opacity-75 mt-0.5">{bg.subtitle}</p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPreviewBackgroundId(isPreviewing ? null : bg.id)}
                      className={`min-h-[38px] w-full rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        isPreviewing ? 'bm-btn-accent' : 'bm-control'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isPreviewing ? 'Exit Live Preview' : 'Preview Full-Screen'}</span>
                    </button>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleBgAction(bg.id, 'coins')}
                        className={`min-h-[42px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                          active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                        }`}
                      >
                        {active ? 'Equipped' : isFreeBg ? 'Use Free Starter' : 'Use Background'}
                      </button>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => handleBgAction(bg.id, 'coins')}
                          className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                          <span>{bg.priceCoins}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBgAction(bg.id, 'gems')}
                          className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                          <span>{bg.priceGems}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBgAction(bg.id, 'frostCoins')}
                          className="bm-control min-h-[42px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Snowflake className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-frost-color)' }} />
                          <span>{bg.priceFrostCoins}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
