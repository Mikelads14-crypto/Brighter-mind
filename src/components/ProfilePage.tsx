import {
  Camera,
  Check,
  Coins,
  Crown,
  Footprints,
  Gem,
  Image as ImageIcon,
  LogOut,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { AVATAR_PRESETS, PlayerAvatar } from './PlayerAvatar';
import { PWAInstallButton } from './PWAControls';
import { RunnerCharacterPreview } from './RunnerCharacterPreview';
import { useApp } from '../context/AppContext';
import { BACKGROUND_OPTIONS, RUNNER_CHARACTERS, THEME_OPTIONS } from '../data/themes';
import type { BackgroundId, ThemeId } from '../types/app';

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
    hasPro4KVisuals,
    toggleColorMode,
    updateDisplayName,
    updateProfilePicture,
    uploadAvatarDataUrl,
    selectOrUnlockTheme,
    selectOrUnlockBackground,
    logInWithGoogle,
    logOut,
    setActiveTab,
  } = useApp();

  const [nameDraft, setNameDraft] = useState(user.displayName);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [failedBg, setFailedBg] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const level = Math.floor(user.xp / 250) + 1;
  const winRate =
    user.gamesPlayed > 0 ? Math.round((user.gamesWon / user.gamesPlayed) * 100) : 0;
  const activeRunnerObj =
    RUNNER_CHARACTERS.find((r) => r.id === (user.activeRunner || 'volt-sprinter')) ||
    RUNNER_CHARACTERS[0];

  const showNotice = (msg: string, ms = 2800) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), ms);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameDraft.trim().length < 2) return;
    await updateDisplayName(nameDraft);
    showNotice('Display name updated.', 2400);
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

  const handleThemeAction = async (id: ThemeId, currency: 'coins' | 'gems') => {
    const res = await selectOrUnlockTheme(id, currency);
    if (!res.ok && res.error) {
      showNotice(res.error, 3000);
    }
  };

  const handleBgAction = async (id: BackgroundId, currency: 'coins' | 'gems') => {
    const res = await selectOrUnlockBackground(id, currency);
    if (!res.ok && res.error) {
      showNotice(res.error, 3000);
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
                      ? 'BrightMind Account · Server Track Active'
                      : 'Guest Session · Local Offline Track'}
                  {hasPro4KVisuals ? ' · Pro 4K' : ''}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold truncate">
                  {user.displayName}
                </h1>
                {user.email && <p className="text-xs opacity-75 truncate">{user.email}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                <button
                  type="button"
                  onClick={() => logOut()}
                  className="bm-control min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              )}
            </div>
          </div>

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

          {/* Display Mode & Pro Status Bar */}
          <div className="bm-well rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              {hasPro4KVisuals ? (
                <>
                  <Crown className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                  <span className="font-semibold">
                    Pro Account Active · 4K Ultra Crisp Background Enhancement
                  </span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                  <span>Display Appearance · Switch between Light & Dark mode anytime</span>
                </>
              )}
            </div>

            <div
              className="bm-card-solid p-1 rounded-xl inline-flex items-center gap-1"
              role="group"
              aria-label="Display Mode"
            >
              <button
                type="button"
                onClick={() => toggleColorMode('light')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  user.colorMode === 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => toggleColorMode('dark')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  user.colorMode !== 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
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
                    ? 'Super Admin active — all 11 themes, 16 backgrounds, 10 runners, +1,000 daily coins & Pro grant powers.'
                    : isExecutiveAdmin
                      ? 'Executive Admin active — all user oversight, Stop Account control, +1,000 daily coins & 4K Pro visuals.'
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
                    ? 'Connect Google to back up your coins, gems, and daily streak permanently.'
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
          <div className="grid grid-cols-2 gap-4">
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
              <p className="text-xs opacity-75">Level · XP</p>
              <p className="font-mono-num text-xl font-bold mt-1">
                Lv.{level} <span className="text-xs font-normal opacity-75">({user.xp})</span>
              </p>
            </div>
            <div className="bm-well p-4 rounded-2xl">
              <p className="text-xs opacity-75">Games · Win Rate</p>
              <p className="font-mono-num text-xl font-bold mt-1">
                {user.gamesPlayed} <span className="text-xs font-normal opacity-75">({winRate}%)</span>
              </p>
            </div>
          </div>

          <div className="bm-well p-4 rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-16 shrink-0">
                <RunnerCharacterPreview runnerId={activeRunnerObj.id} width={64} height={54} />
              </div>
              <div className="min-w-0">
                <p className="text-xs opacity-75 flex items-center gap-1">
                  <Footprints className="w-3.5 h-3.5" /> Equipped Runner
                </p>
                <p className="font-display text-base font-bold truncate">{activeRunnerObj.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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
              <h2 className="font-display text-2xl font-bold">Variable Themes ({THEME_OPTIONS.length})</h2>
              <p className="text-xs sm:text-sm opacity-80">
                Switch across 11 rich color themes — all compatible with Dark & Light mode.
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {THEME_OPTIONS.map((t) => {
            const unlocked = isSuperAdmin || user.unlockedThemes.includes(t.id);
            const active = user.activeTheme === t.id;
            return (
              <div key={t.id} className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {t.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-6 h-6 rounded-md border bm-border-hairline"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {active && (
                      <span
                        className="text-xs font-semibold inline-flex items-center gap-1"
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
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleThemeAction(t.id, 'coins')}
                      className="bm-control min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                      <span>{t.priceCoins}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeAction(t.id, 'gems')}
                      className="bm-control min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
                      <span>{t.priceGems}</span>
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
              {hasPro4KVisuals
                ? '4K Ultra clarity mode is active on every scenic backdrop.'
                : 'Equip tourist attractions, seasonal scenes, and cosmic skylines.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BACKGROUND_OPTIONS.map((bg) => {
            const unlocked = isSuperAdmin || user.unlockedBackgrounds.includes(bg.id);
            const active = user.activeBackground === bg.id;
            return (
              <div key={bg.id} className="bm-card rounded-2xl overflow-hidden flex flex-col justify-between">
                <div
                  className="h-36 relative overflow-hidden"
                  style={{ background: bg.fallbackGradient }}
                >
                  {bg.imagePath && !failedBg[bg.id] && (
                    <img
                      src={bg.imagePath}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedBg((prev) => ({ ...prev, [bg.id]: true }))}
                      className={`w-full h-full object-cover ${hasPro4KVisuals ? 'bm-4k-backdrop' : ''}`}
                    />
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-[11px] font-semibold">
                    {bg.category}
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

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleBgAction(bg.id, 'coins')}
                      className={`min-h-[42px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                        active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                      }`}
                    >
                      {active ? 'Equipped' : 'Use Background'}
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleBgAction(bg.id, 'coins')}
                        className="bm-control min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                        <span>{bg.priceCoins}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBgAction(bg.id, 'gems')}
                        className="bm-control min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
                        <span>{bg.priceGems}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
