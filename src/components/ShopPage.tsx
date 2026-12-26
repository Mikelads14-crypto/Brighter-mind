import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Eye,
  Footprints,
  Gamepad2,
  Gem,
  Image as ImageIcon,
  LayoutGrid,
  Moon,
  Palette,
  Rotate3d,
  Search,
  Snowflake,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { RunnerCharacterPreview } from './RunnerCharacterPreview';
import { ScenicArtwork } from './ScenicArtwork';
import { useApp, type PurchaseCurrency } from '../context/AppContext';
import {
  BACKGROUND_OPTIONS,
  BOARD_STYLE_OPTIONS,
  PLUS_DEFAULT_THEMES,
  PRO_DEFAULT_THEMES,
  PURCHASABLE_GAMES,
  RUNNER_CHARACTERS,
  THEME_OPTIONS,
  TIER_META,
  type ThemeCategory,
} from '../data/themes';
import type { BackgroundId, BoardStyleId, PurchasableGameId, RunnerId, ThemeId } from '../types/app';

type ShopTab = 'backgrounds' | 'runners' | 'themes' | 'games';
const THEME_CATEGORIES: Array<'All' | ThemeCategory> = [
  'All',
  'Frost & Winter',
  'Space & Neon',
  'Nature & Earth',
  'Royal & Classic',
];

export function ShopPage() {
  const {
    user,
    isSuperAdmin,
    effectiveTier,
    visualResolutionTier,
    toggleColorMode,
    canUseGame,
    unlockGame,
    canUseBoardStyle,
    selectOrUnlockBoardStyle,
    selectOrUnlockTheme,
    selectOrUnlockBackground,
    previewBackgroundId,
    setPreviewBackgroundId,
    selectOrUnlockRunner,
    launchGame,
  } = useApp();

  const [tab, setTab] = useState<ShopTab>('backgrounds');
  const [bgCategory, setBgCategory] = useState<string>('All');
  const [themeCategory, setThemeCategory] = useState<'All' | ThemeCategory>('All');
  const [themeQuery, setThemeQuery] = useState('');
  const [inspectedRunnerId, setInspectedRunnerId] = useState<RunnerId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [failedBg, setFailedBg] = useState<Record<string, boolean>>({});

  const showNotice = (msg: string, ms = 2600) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), ms);
  };

  const handleTheme = async (id: ThemeId, currency: PurchaseCurrency) => {
    const res = await selectOrUnlockTheme(id, currency);
    if (res.ok) showNotice('Theme updated!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleBg = async (id: BackgroundId, currency: PurchaseCurrency) => {
    const res = await selectOrUnlockBackground(id, currency);
    if (res.ok) showNotice('Background updated!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleRunner = async (id: RunnerId, currency: PurchaseCurrency) => {
    const res = await selectOrUnlockRunner(id, currency);
    if (res.ok) showNotice('3D Runner character equipped for BrightRun Dash!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleUnlockGame = async (id: PurchasableGameId) => {
    const res = await unlockGame(id);
    if (res.ok) showNotice('Game unlocked! Launching ready anytime.');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleBoardStyle = async (id: BoardStyleId, currency: PurchaseCurrency) => {
    const res = await selectOrUnlockBoardStyle(id, currency);
    if (res.ok) showNotice('3D Board style equipped for Chess & Scrabble!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const visibleBackgrounds =
    bgCategory === 'All'
      ? BACKGROUND_OPTIONS
      : BACKGROUND_OPTIONS.filter((b) => b.category === bgCategory);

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

  const ownedRunners = user.unlockedRunners?.length ? user.unlockedRunners : ['volt-sprinter'];
  const backdropClass =
    visualResolutionTier === '5K'
      ? 'bm-5k-backdrop'
      : visualResolutionTier === '4K'
        ? 'bm-4k-backdrop'
        : visualResolutionTier === '1K'
          ? 'bm-1k-backdrop'
          : '';
  const tierInfo = TIER_META[user.tier] || TIER_META.free;

  return (
    <div className="space-y-7 pb-10">
      {/* Header & Wallet Strip */}
      <section className="bm-card rounded-3xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
            <span>BrightMind Atelier</span>
            {visualResolutionTier !== 'HD' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold" style={{ color: 'var(--bm-success-color)' }}>
                  {tierInfo.label} Visuals Active
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Shop Backgrounds, Themes & 3D Runners
          </h1>
          <p className="text-sm opacity-80 max-w-2xl">
            Spend Coins, Gems, or Frost Coins on {BACKGROUND_OPTIONS.length} scenic backdrops,{' '}
            {THEME_OPTIONS.length} color themes, and {RUNNER_CHARACTERS.length} 3D BrightRun Dash characters with superpowers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="bm-well rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-4">
            <span className="font-mono-num text-sm font-bold inline-flex items-center gap-1.5" title="Coins">
              <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
              {user.coins}
            </span>
            <span className="font-mono-num text-sm font-bold inline-flex items-center gap-1.5" title="Gems">
              <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />
              {user.gems}
            </span>
            <span className="font-mono-num text-sm font-bold inline-flex items-center gap-1.5" title="Frost Coins">
              <Snowflake className="w-4 h-4" style={{ color: 'var(--bm-frost-color)' }} />
              {user.frostCoins ?? 0}
            </span>
          </div>

          {/* Dark / Light Mode Segmented Control */}
          <div className="bm-well p-1 rounded-xl inline-flex items-center gap-1" role="group" aria-label="Color Mode">
            <button
              type="button"
              onClick={() => toggleColorMode('light')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                user.colorMode === 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => toggleColorMode('dark')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                user.colorMode !== 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="bm-card-solid rounded-xl px-4 py-3 text-sm font-semibold text-center"
        >
          {feedback}
        </div>
      )}

      {/* Shop Category Tabs */}
      <div className="bm-card rounded-2xl p-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('backgrounds')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              tab === 'backgrounds' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Backgrounds ({BACKGROUND_OPTIONS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('runners')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              tab === 'runners' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            <Footprints className="w-4 h-4" />
            <span>3D Runners ({RUNNER_CHARACTERS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('themes')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              tab === 'themes' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Themes ({THEME_OPTIONS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('games')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              tab === 'games' ? 'bm-btn-accent' : 'bm-control'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>Games & 3D Boards</span>
          </button>
        </div>

        {tab === 'runners' && (
          <button
            type="button"
            onClick={() => launchGame('runner')}
            className="bm-control min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Footprints className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
            <span>Play BrightRun Dash 3D</span>
          </button>
        )}
      </div>

      {/* Backgrounds Tab */}
      {tab === 'backgrounds' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Tourist Attraction', 'Seasonal', 'Cosmic', 'Signature'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setBgCategory(cat)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  bgCategory === cat ? 'bm-btn-accent' : 'bm-control'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBackgrounds.map((bg) => {
              const isFreeBg =
                bg.priceCoins <= 0 && bg.priceGems <= 0 && bg.priceFrostCoins <= 0;
              const unlocked = isSuperAdmin || isFreeBg || user.unlockedBackgrounds.includes(bg.id);
              const active = user.activeBackground === bg.id;
              const isPreviewing = previewBackgroundId === bg.id;
              return (
                <div
                  key={bg.id}
                  className="bm-card rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className="h-40 relative overflow-hidden group"
                    style={{ background: bg.fallbackGradient }}
                  >
                    {bg.imagePath && !failedBg[bg.id] ? (
                      <img
                        src={bg.imagePath}
                        alt={bg.name}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedBg((prev) => ({ ...prev, [bg.id]: true }))}
                        className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${backdropClass}`}
                      />
                    ) : bg.id !== 'clean-surface' ? (
                      <ScenicArtwork bgId={bg.id} />
                    ) : null}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-[11px] font-semibold">
                      {bg.category}
                      {bg.imagePath && visualResolutionTier !== 'HD' ? ` · ${visualResolutionTier}` : ''}
                    </span>
                    {active && (
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/85 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Active
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h2 className="font-display text-base font-bold">{bg.name}</h2>
                      <p className="text-xs opacity-75 mt-0.5">{bg.subtitle}</p>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setPreviewBackgroundId(isPreviewing ? null : bg.id)}
                        className={`min-h-[40px] w-full rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          isPreviewing ? 'bm-btn-accent' : 'bm-control'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isPreviewing ? 'Exit Live Preview' : 'Preview Full-Screen'}</span>
                      </button>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleBg(bg.id, 'coins')}
                          className={`min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                            active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                          }`}
                        >
                          {active ? 'Equipped' : isFreeBg ? 'Equip Free Starter' : 'Equip Background'}
                        </button>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => handleBg(bg.id, 'coins')}
                            className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            title="Unlock with Coins"
                          >
                            <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                            <span>{bg.priceCoins}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBg(bg.id, 'gems')}
                            className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            title="Unlock with Gems"
                          >
                            <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                            <span>{bg.priceGems}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBg(bg.id, 'frostCoins')}
                            className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            title="Unlock with Frost Coins"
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
      )}

      {/* Runners Tab */}
      {tab === 'runners' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RUNNER_CHARACTERS.map((char) => {
            const unlocked = isSuperAdmin || ownedRunners.includes(char.id);
            const active = (user.activeRunner || 'volt-sprinter') === char.id;
            const isInteractive = inspectedRunnerId === char.id;
            return (
              <div
                key={char.id}
                className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold opacity-80">{char.rarity} 3D Runner</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedRunnerId(isInteractive ? null : char.id)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                          isInteractive ? 'bm-btn-accent' : 'bm-control'
                        }`}
                        title="Toggle interactive 3D rotation"
                      >
                        <Rotate3d className="w-3 h-3" />
                        <span>{isInteractive ? '3D Live' : 'Inspect 3D'}</span>
                      </button>
                      {active && (
                        <span
                          className="font-semibold inline-flex items-center gap-1"
                          style={{ color: 'var(--bm-success-color)' }}
                        >
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="bm-well rounded-2xl py-3 px-3 flex items-center justify-center">
                    <RunnerCharacterPreview
                      runnerId={char.id}
                      width={136}
                      height={120}
                      interactive={isInteractive}
                    />
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold">{char.name}</h2>
                    <p className="text-xs opacity-75 mt-0.5">{char.subtitle}</p>
                  </div>

                  <div className="bm-well rounded-xl p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--bm-accent)' }}>
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span>{char.powerName}</span>
                      </span>
                      <span className="font-mono-num opacity-70 text-[11px]">
                        {char.powerDurationSec > 0 ? `${char.powerDurationSec}s · ` : ''}
                        {char.powerCooldownSec}s CD
                      </span>
                    </div>
                    <p className="text-[11px] opacity-80 leading-snug">{char.powerDescription}</p>
                  </div>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => handleRunner(char.id, 'coins')}
                    className={`min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                      active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                    }`}
                  >
                    {active ? 'Equipped in BrightRun Dash 3D' : 'Select 3D Runner'}
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunner(char.id, 'coins')}
                      className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      title="Unlock with Coins"
                    >
                      <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                      <span>{char.priceCoins}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunner(char.id, 'gems')}
                      className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      title="Unlock with Gems"
                    >
                      <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                      <span>{char.priceGems}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunner(char.id, 'frostCoins')}
                      className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      title="Unlock with Frost Coins"
                    >
                      <Snowflake className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-frost-color)' }} />
                      <span>{char.priceFrostCoins}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Themes Tab */}
      {tab === 'themes' && (
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {THEME_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setThemeCategory(cat)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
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
                className="bm-input w-full min-h-[40px] pl-9 pr-3 rounded-xl text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleThemes.map((t) => {
              const isFree = t.priceCoins <= 0 && t.priceGems <= 0 && t.priceFrostCoins <= 0;
              const isTierUnlocked =
                effectiveTier === 'ultra' ||
                (effectiveTier === 'pro' && PRO_DEFAULT_THEMES.includes(t.id)) ||
                (effectiveTier === 'plus' && PLUS_DEFAULT_THEMES.includes(t.id));
              const unlocked = isSuperAdmin || isFree || isTierUnlocked || user.unlockedThemes.includes(t.id);
              const active = user.activeTheme === t.id;
              return (
                <div
                  key={t.id}
                  className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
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
                      <h2 className="font-display text-lg font-bold">{t.name}</h2>
                      <p className="text-xs opacity-75 mt-0.5">{t.subtitle}</p>
                    </div>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleTheme(t.id, 'coins')}
                      className={`min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                        active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                      }`}
                    >
                      {active ? 'Equipped' : 'Apply Theme'}
                    </button>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleTheme(t.id, 'coins')}
                        className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        title="Unlock with Coins"
                      >
                        <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                        <span>{t.priceCoins}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTheme(t.id, 'gems')}
                        className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        title="Unlock with Gems"
                      >
                        <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                        <span>{t.priceGems}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTheme(t.id, 'frostCoins')}
                        className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        title="Unlock with Frost Coins"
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
      )}

      {/* Games & 3D Board Styles Tab */}
      {tab === 'games' && (
        <section className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <div>
                <h2 className="font-display text-2xl font-bold">Premium Board & Puzzle Add-Ons</h2>
                <p className="text-xs sm:text-sm opacity-80">
                  Water Sort & Ludo are FREE on Pro & Ultra; Monopoly 3D is FREE on Ultra! Chess & Scrabble are free for everyone.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PURCHASABLE_GAMES.map((g) => {
                const unlocked = canUseGame(g.id);
                const freeByTier = isSuperAdmin || g.freeOnTiers.includes(effectiveTier);
                return (
                  <div key={g.id} className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold">{g.title}</h3>
                        {freeByTier ? (
                          <span className="text-[11px] font-bold inline-flex items-center gap-1 text-emerald-400">
                            <Crown className="w-3.5 h-3.5" /> Free ({TIER_META[effectiveTier]?.label})
                          </span>
                        ) : unlocked ? (
                          <span className="text-[11px] font-bold inline-flex items-center gap-1 text-emerald-400">
                            <Check className="w-3.5 h-3.5" /> Unlocked
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs opacity-80 leading-relaxed">{g.summary}</p>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => launchGame(g.id)}
                        className="bm-btn-accent min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Play {g.title}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUnlockGame(g.id)}
                        className="bm-btn-accent min-h-[44px] w-full rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Coins className="w-4 h-4" />
                        <span>Unlock for {g.priceCoins.toLocaleString()} Coins</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <LayoutGrid className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <div>
                <h2 className="font-display text-2xl font-bold">
                  3D Chess & Scrabble Board Styles ({BOARD_STYLE_OPTIONS.length})
                </h2>
                <p className="text-xs sm:text-sm opacity-80">
                  Plus gets half free (3 styles), Pro gets 4 free, and Ultra gets all 6 free!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {BOARD_STYLE_OPTIONS.map((st) => {
                const unlocked = canUseBoardStyle(st.id);
                const active = (user.activeBoardStyle || 'classic-wood') === st.id;
                const freeOnTier = isSuperAdmin || st.freeOnTiers.includes(effectiveTier);
                return (
                  <div key={st.id} className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-6 h-6 rounded-md border bm-border-hairline"
                            style={{ backgroundColor: st.lightSquare }}
                          />
                          <span
                            className="w-6 h-6 rounded-md border bm-border-hairline"
                            style={{ backgroundColor: st.darkSquare }}
                          />
                          <span
                            className="w-6 h-6 rounded-md border bm-border-hairline"
                            style={{ backgroundColor: st.accentHex }}
                          />
                        </div>
                        {active ? (
                          <span className="text-xs font-bold inline-flex items-center gap-1 text-emerald-400">
                            <Check className="w-3.5 h-3.5" /> Active
                          </span>
                        ) : freeOnTier ? (
                          <span className="text-[11px] font-semibold opacity-75">Free on Tier</span>
                        ) : null}
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold">{st.name}</h3>
                        <p className="text-xs opacity-75 mt-0.5">{st.subtitle}</p>
                      </div>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleBoardStyle(st.id, 'coins')}
                        className={`min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer ${
                          active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                        }`}
                      >
                        {active ? 'Equipped' : 'Equip 3D Style'}
                      </button>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => handleBoardStyle(st.id, 'coins')}
                          className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
                          <span>{st.priceCoins}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBoardStyle(st.id, 'gems')}
                          className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Gem className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
                          <span>{st.priceGems}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBoardStyle(st.id, 'frostCoins')}
                          className="bm-control min-h-[44px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Snowflake className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--bm-frost-color)' }} />
                          <span>{st.priceFrostCoins}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
