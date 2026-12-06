import { useState } from 'react';
import {
  Check,
  Coins,
  Footprints,
  Gem,
  Image as ImageIcon,
  Moon,
  Palette,
  Sparkles,
  Sun,
} from 'lucide-react';
import { RunnerCharacterPreview } from './RunnerCharacterPreview';
import { useApp } from '../context/AppContext';
import { BACKGROUND_OPTIONS, RUNNER_CHARACTERS, THEME_OPTIONS } from '../data/themes';
import type { BackgroundId, RunnerId, ThemeId } from '../types/app';

type ShopTab = 'backgrounds' | 'themes' | 'runners';

export function ShopPage() {
  const {
    user,
    isSuperAdmin,
    hasPro4KVisuals,
    toggleColorMode,
    selectOrUnlockTheme,
    selectOrUnlockBackground,
    selectOrUnlockRunner,
    launchGame,
  } = useApp();

  const [tab, setTab] = useState<ShopTab>('backgrounds');
  const [bgCategory, setBgCategory] = useState<string>('All');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [failedBg, setFailedBg] = useState<Record<string, boolean>>({});

  const showNotice = (msg: string, ms = 2600) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), ms);
  };

  const handleTheme = async (id: ThemeId, currency: 'coins' | 'gems') => {
    const res = await selectOrUnlockTheme(id, currency);
    if (res.ok) showNotice('Theme updated!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleBg = async (id: BackgroundId, currency: 'coins' | 'gems') => {
    const res = await selectOrUnlockBackground(id, currency);
    if (res.ok) showNotice('Background updated!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const handleRunner = async (id: RunnerId, currency: 'coins' | 'gems') => {
    const res = await selectOrUnlockRunner(id, currency);
    if (res.ok) showNotice('Runner character equipped for BrightRun Dash!');
    else if (res.error) showNotice(res.error, 3000);
  };

  const visibleBackgrounds =
    bgCategory === 'All'
      ? BACKGROUND_OPTIONS
      : BACKGROUND_OPTIONS.filter((b) => b.category === bgCategory);

  const ownedRunners = user.unlockedRunners?.length ? user.unlockedRunners : ['volt-sprinter'];

  return (
    <div className="space-y-7 pb-10">
      {/* Header & Wallet Strip */}
      <section className="bm-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
            <span>BrightMind Atelier</span>
            {hasPro4KVisuals && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold" style={{ color: 'var(--bm-success-color)' }}>
                  Pro 4K Ultra Visuals Active
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Shop Backgrounds, Themes & Runners
          </h1>
          <p className="text-sm opacity-80 max-w-2xl">
            Spend Coins and Gems you win in games on 16 scenic backdrops, 11 color themes, and 10 animated BrightRun Dash characters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="bm-well rounded-2xl px-4 py-2.5 flex items-center gap-4">
            <span className="font-mono-num text-sm font-bold inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
              {user.coins}
            </span>
            <span className="font-mono-num text-sm font-bold inline-flex items-center gap-1.5">
              <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />
              {user.gems}
            </span>
          </div>

          {/* Dark / Light Mode Segmented Control */}
          <div className="bm-well p-1 rounded-xl inline-flex items-center gap-1" role="group" aria-label="Color Mode">
            <button
              type="button"
              onClick={() => toggleColorMode('light')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                user.colorMode === 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => toggleColorMode('dark')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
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
            <span>Runner Characters ({RUNNER_CHARACTERS.length})</span>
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
        </div>

        {tab === 'runners' && (
          <button
            type="button"
            onClick={() => launchGame('runner')}
            className="bm-control min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Footprints className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
            <span>Play BrightRun Dash</span>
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
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  bgCategory === cat ? 'bm-btn-accent' : 'bm-control'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBackgrounds.map((bg) => {
              const unlocked = isSuperAdmin || user.unlockedBackgrounds.includes(bg.id);
              const active = user.activeBackground === bg.id;
              return (
                <div
                  key={bg.id}
                  className="bm-card rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div
                    className="h-40 relative overflow-hidden"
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
                      {hasPro4KVisuals && bg.imagePath ? ' · 4K' : ''}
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

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleBg(bg.id, 'coins')}
                        className={`min-h-[44px] w-full rounded-xl text-xs font-bold cursor-pointer transition ${
                          active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                        }`}
                      >
                        {active ? 'Equipped' : 'Equip Background'}
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleBg(bg.id, 'coins')}
                          className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                          <span>{bg.priceCoins}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBg(bg.id, 'gems')}
                          className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
      )}

      {/* Runners Tab */}
      {tab === 'runners' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RUNNER_CHARACTERS.map((char) => {
            const unlocked = isSuperAdmin || ownedRunners.includes(char.id);
            const active = (user.activeRunner || 'volt-sprinter') === char.id;
            return (
              <div
                key={char.id}
                className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold opacity-80">{char.rarity} Runner</span>
                    {active && (
                      <span
                        className="font-semibold inline-flex items-center gap-1"
                        style={{ color: 'var(--bm-success-color)' }}
                      >
                        <Check className="w-3.5 h-3.5" /> Equipped
                      </span>
                    )}
                  </div>

                  <div className="bm-well rounded-2xl py-4 px-3">
                    <RunnerCharacterPreview runnerId={char.id} />
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold">{char.name}</h2>
                    <p className="text-xs opacity-75 mt-0.5">{char.subtitle}</p>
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
                    {active ? 'Equipped in BrightRun Dash' : 'Select Runner'}
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunner(char.id, 'coins')}
                      className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                      <span>{char.priceCoins}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunner(char.id, 'gems')}
                      className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
                      <span>{char.priceGems}</span>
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
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {THEME_OPTIONS.map((t) => {
            const unlocked = isSuperAdmin || user.unlockedThemes.includes(t.id);
            const active = user.activeTheme === t.id;
            return (
              <div
                key={t.id}
                className="bm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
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
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleTheme(t.id, 'coins')}
                      className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                      <span>{t.priceCoins}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTheme(t.id, 'gems')}
                      className="bm-control min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />
                      <span>{t.priceGems}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
