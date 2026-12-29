import {
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Dices,
  Droplets,
  Eye,
  Flame,
  FlaskConical,
  Footprints,
  Gem,
  Globe,
  Grid2x2,
  HelpCircle,
  Lock,
  MapPin,
  Moon,
  Palette,
  Puzzle,
  Search,
  ShoppingBag,
  Shuffle,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { MusicBar } from './MusicBar';
import { PlayerAvatar } from './PlayerAvatar';
import { PWAInstallButton } from './PWAControls';
import { ScenicArtwork } from './ScenicArtwork';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../data/i18n';
import {
  BACKGROUND_OPTIONS,
  CHRISTMAS_MILESTONES,
  FREE_DEFAULT_THEMES,
  HERO_ARTWORK_PATH,
  PLUS_DEFAULT_THEMES,
  PRO_DEFAULT_THEMES,
  PURCHASABLE_GAMES,
  THEME_OPTIONS,
  TIER_META,
} from '../data/themes';
import type { BackgroundId, GameModeId, LanguageCode } from '../types/app';

const FEATURED_ATTRACTIONS: BackgroundId[] = [
  'kampala-uganda',
  'taj-mahal',
  'paris-eiffel',
  'pyramids-giza',
  'london-big-ben',
  'venice-canals',
  'victoria-falls',
  'machu-picchu',
];

const GAME_CARDS: Array<{
  id: GameModeId;
  title: string;
  subtitle: string;
  meta: string;
  icon: typeof Puzzle;
}> = [
  {
    id: 'word-swipe',
    title: 'Word Swipe',
    subtitle: 'Letter grids scaling 5×5 (Lv.1–50) up to 15×15 Tetraficult (Lv.1200) with Flip Board & Bonus Word Basket.',
    meta: '1,200 Levels · Flip Board',
    icon: Grid2x2,
  },
  {
    id: 'word-search',
    title: 'Word Search Crossword',
    subtitle: 'Crossword boxes filled from a circular letter wheel across 1,000 progressive levels.',
    meta: '1,000 Levels · Crossword Wheel',
    icon: Search,
  },
  {
    id: 'runner',
    title: 'BrightRun Dash 3D',
    subtitle: 'Realistic 3D city run across illuminated avenues with fireworks, Magnets, Shields, 2 Hearts & Auto-Save.',
    meta: 'Endless 3D · Resume Run',
    icon: Footprints,
  },
  {
    id: 'water-sort',
    title: 'Water Sort 1000',
    subtitle: 'Glass flasks with flowing water across Easy, Medium, Hard & Trifficult levels.',
    meta: '1,000 Levels · Pro & Ultra',
    icon: Droplets,
  },
  {
    id: 'ludo',
    title: 'Ludo Arena',
    subtitle: 'Red, Green, Yellow & Blue race — 1–4 humans vs bots or live multiplayer.',
    meta: '200 Coins · Pro & Ultra',
    icon: Dices,
  },
  {
    id: 'chess',
    title: 'Chess 3D',
    subtitle: 'Interactive Three.js chess with bot AI, offline replay & 2P Arena.',
    meta: '3D Board · Tier Styles',
    icon: Crown,
  },
  {
    id: 'scrabble',
    title: 'Scrabble 3D',
    subtitle: '4-player 3D crossword board with live English validation vs bots or online.',
    meta: '4 Players · 3D Board',
    icon: BookOpen,
  },
  {
    id: 'monopoly',
    title: 'Monopoly 3D',
    subtitle: '4–5 player 3D property empire with bots or pass-and-play.',
    meta: '5,000 Coins · Ultra Free',
    icon: Building2,
  },
  {
    id: 'color-check',
    title: 'Color Check',
    subtitle: 'Dynamic timed Stroop & odd-shade hue grids scaling from 3×3 to 5×5.',
    meta: '1,000 Levels · Timed',
    icon: Eye,
  },
  {
    id: 'memory-matrix',
    title: 'Pattern Matrix',
    subtitle: 'Memorize gold tile patterns & step sequences from 3×3 up to 6×6 grids.',
    meta: '1,000 Levels · Memory',
    icon: Brain,
  },
  {
    id: 'puzzles',
    title: 'Sliding Puzzles',
    subtitle: 'Arrange numbered tiles into sequential order in fewest moves.',
    meta: 'Logic · Untimed',
    icon: Puzzle,
  },
  {
    id: 'unscramble',
    title: 'Unscramble Words',
    subtitle: 'Reorder scrambled letter tiles using category clues and hints.',
    meta: '6,000-Word Bank',
    icon: Shuffle,
  },
  {
    id: 'math',
    title: 'Math Sprint',
    subtitle: 'Mental arithmetic, percentages, and algebra sprint rounds.',
    meta: '6,000 Questions',
    icon: Calculator,
  },
  {
    id: 'riddles',
    title: 'Riddles',
    subtitle: 'Lateral-thinking riddles with optional coin hints.',
    meta: '1,000 Levels',
    icon: HelpCircle,
  },
  {
    id: 'science',
    title: 'Science Lab',
    subtitle: 'Physics, biology, chemistry, and astronomy challenges.',
    meta: '6,200 Questions',
    icon: FlaskConical,
  },
  {
    id: 'vocabulary',
    title: 'Vocabulary',
    subtitle: 'Definitions, synonyms, antonyms, Greek/Latin roots & domain pairs.',
    meta: '6,200 Questions',
    icon: Sparkles,
  },
  {
    id: 'quizzes',
    title: 'Grand Quiz Mix',
    subtitle: 'World geography, history, sequences, and geometry trivia.',
    meta: 'Trivia · 6 Rounds',
    icon: Trophy,
  },
];

export function HomePage() {
  const {
    user,
    isOnline,
    isSuperAdmin,
    effectiveTier,
    visualResolutionTier,
    language,
    setLanguage,
    t,
    canUseGame,
    dailyChallenges,
    onlinePlayers,
    launchGame,
    setActiveTab,
    openTutorial,
    toggleColorMode,
    selectOrUnlockTheme,
    selectOrUnlockBackground,
    previewBackgroundId,
    setPreviewBackgroundId,
  } = useApp();

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedAttractions, setFailedAttractions] = useState<Record<string, boolean>>({});
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [bgFeedback, setBgFeedback] = useState<string | null>(null);

  const unlockedThemes =
    isSuperAdmin || effectiveTier === 'ultra'
      ? THEME_OPTIONS
      : THEME_OPTIONS.filter(
          (themeOpt) =>
            user.unlockedThemes.includes(themeOpt.id) ||
            FREE_DEFAULT_THEMES.includes(themeOpt.id) ||
            (effectiveTier === 'plus' && PLUS_DEFAULT_THEMES.includes(themeOpt.id)) ||
            (effectiveTier === 'pro' && PRO_DEFAULT_THEMES.includes(themeOpt.id)),
        );

  const activeThemeName =
    THEME_OPTIONS.find((themeOpt) => themeOpt.id === user.activeTheme)?.name || 'Royal Blue & Gold (2027)';

  const completedCount = user.dailyCompleted.length;
  const totalDaily = dailyChallenges.length;
  const level = Math.floor(user.xp / 250) + 1;
  const tierInfo = TIER_META[effectiveTier] || TIER_META.free;
  const heroBackdropClass =
    visualResolutionTier === '5K'
      ? 'bm-5k-backdrop'
      : visualResolutionTier === '4K'
        ? 'bm-4k-backdrop'
        : visualResolutionTier === '1K'
          ? 'bm-1k-backdrop'
          : '';

  const weeklyXp = user.weeklyXp ?? 0;
  const weeklyPct = Math.min(100, Math.round((weeklyXp / 300) * 100));
  const christmasXp = user.christmasXp ?? 0;
  const nextMilestone =
    CHRISTMAS_MILESTONES.find((m) => christmasXp < m.xpTarget) ||
    CHRISTMAS_MILESTONES[CHRISTMAS_MILESTONES.length - 1];
  const seasonPct = Math.min(100, Math.round((christmasXp / Math.max(1, nextMilestone.xpTarget)) * 100));

  const spotlightCards = GAME_CARDS.slice(0, 2);
  const indexCards = GAME_CARDS.slice(2);

  return (
    <div className="space-y-8 pb-8">
      {/* 1. Slim Unboxed Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 opacity-85">
          {user.authProvider !== 'guest' && (
            <PlayerAvatar
              profilePicture={user.profilePicture}
              displayName={user.displayName}
              size="xs"
            />
          )}
          <span className="truncate font-medium">
            {user.authProvider === 'guest'
              ? 'Guest Mode · Sign in to save across devices'
              : `${user.displayName} · Level ${level}`}
            {effectiveTier !== 'free' ? ` · ${tierInfo.label}` : ''}
            {!isOnline ? ' · Offline Ready' : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="bm-well px-2.5 h-8 inline-flex items-center gap-1.5 text-xs">
            <Globe className="w-3.5 h-3.5 opacity-75" />
            <select
              aria-label={t('languageLabel')}
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="bg-transparent font-semibold outline-none cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-slate-900 text-white">
                  {opt.nativeName}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => toggleColorMode(user.colorMode === 'light' ? 'dark' : 'light')}
            className="bm-control h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer lg:hidden"
            aria-label="Toggle Light or Dark Mode"
          >
            {user.colorMode === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{user.colorMode === 'light' ? 'Dark' : 'Light'}</span>
          </button>

          <button
            type="button"
            onClick={openTutorial}
            className="bm-control h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--bm-accent)' }} />
            <span>Tutorial</span>
          </button>

          <PWAInstallButton />
        </div>
      </div>

      {/* 2. Full-Bleed Panoramic 2027 Feature Stage + Integrated Bottom Ledger */}
      <section className="bm-card-solid overflow-hidden relative">
        <div className="relative min-h-[290px] sm:min-h-[340px] flex flex-col justify-end">
          {!heroImgFailed ? (
            <img
              src={HERO_ARTWORK_PATH}
              alt="Modern royal blue glass skyline reflected over calm twilight water with golden horizon lights"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className={`absolute inset-0 w-full h-full object-cover object-right ${heroBackdropClass}`}
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, #040d1f 0%, #0f2e6e 60%, #1d4ed8 100%)' }}
            />
          )}
          {/* Measured left-to-right + bottom contrast scrim so the right skyline shines clearly */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(96deg, rgba(4, 13, 31, 0.90) 0%, rgba(5, 19, 46, 0.68) 44%, rgba(4, 13, 31, 0.14) 100%), linear-gradient(180deg, rgba(4, 13, 31, 0.06) 0%, rgba(4, 13, 31, 0.78) 100%)',
            }}
          />

          <div className="relative z-10 p-6 sm:p-9 lg:p-11 max-w-2xl space-y-4 text-white">
            <p className="text-xs font-mono-num tracking-wide text-amber-300 font-semibold">
              Brighter Mind 2027 · {completedCount} of {totalDaily} daily quests done
            </p>
            <h1
              className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.04] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {t('heroTitle')}
            </h1>
            <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed max-w-xl">
              {t('heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => launchGame('word-swipe')}
                className="bm-btn-accent min-h-[44px] px-6 text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>{t('playWordSwipe')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('games')}
                className="min-h-[44px] px-5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <span>Open Arcade</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('arena')}
                className="min-h-[44px] px-3 text-sm font-semibold text-white/90 hover:text-amber-300 underline underline-offset-4 transition cursor-pointer whitespace-nowrap"
              >
                {t('enterArena')}
              </button>
              {user.authProvider === 'guest' && isOnline && (
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="min-h-[44px] px-3 text-sm font-medium text-amber-200 hover:text-white underline underline-offset-4 transition cursor-pointer whitespace-nowrap"
                >
                  Sign In to Sync
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Integrated Single-Row Architectural Ledger (replaces 2026's 4 floating stat cards) */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 border-t bm-border-hairline"
          style={{ backgroundColor: 'var(--bm-surface-alt)' }}
        >
          <div className="px-5 py-4 border-r border-b md:border-b-0 bm-border-hairline flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] opacity-65">Coins</p>
              <p className="font-mono-num text-xl font-bold mt-0.5">{user.coins.toLocaleString()}</p>
            </div>
            <Coins className="w-5 h-5 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
          </div>
          <div className="px-5 py-4 md:border-r border-b md:border-b-0 bm-border-hairline flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] opacity-65">Gems · Frost</p>
              <p className="font-mono-num text-xl font-bold mt-0.5 flex items-center gap-2">
                <span>{user.gems}</span>
                <span className="text-xs font-semibold opacity-80 inline-flex items-center gap-1">
                  <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--bm-frost-color)' }} />
                  {user.frostCoins ?? 0}
                </span>
              </p>
            </div>
            <Gem className="w-5 h-5 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
          </div>
          <div className="px-5 py-4 border-r bm-border-hairline flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] opacity-65">Daily Streak</p>
              <p className="font-mono-num text-xl font-bold mt-0.5">{user.streakDays}d</p>
            </div>
            <Flame className="w-5 h-5 shrink-0 text-orange-500" />
          </div>
          <div className="px-5 py-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] opacity-65">XP · Wins</p>
              <p className="font-mono-num text-xl font-bold mt-0.5">
                {user.xp} <span className="text-xs font-normal opacity-65">/ {user.gamesWon}W</span>
              </p>
            </div>
            <Trophy className="w-5 h-5 shrink-0" style={{ color: 'var(--bm-accent)' }} />
          </div>
        </div>
      </section>

      {/* 3. Asymmetric 8 : 4 Editorial Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (8 cols): 2-Up Flagships + Architectural Ruled 01–13 Game Index */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b bm-border-hairline">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold">Game Library</h2>
              <p className="text-xs sm:text-sm opacity-70 mt-0.5">
                16 full-screen modes spanning word grids, memory matrices, 3D boards, endless city run, and STEM banks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('games')}
              className="text-xs font-bold underline underline-offset-4 cursor-pointer hover:opacity-80"
              style={{ color: 'var(--bm-accent)' }}
            >
              Open Directory
            </button>
          </div>

          {/* 2-Up Flagship Launch Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {spotlightCards.map((card, idx) => {
              const Icon = card.icon;
              const currentLv = user.gameLevels?.[card.id] ?? 1;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => launchGame(card.id)}
                  className="bm-card bm-rule-gold p-5 text-left flex flex-col justify-between gap-4 cursor-pointer group hover:bg-[var(--bm-control-bg)] transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-mono-num opacity-65">
                        Spotlight 0{idx + 1} · {card.id === 'runner' ? 'Endless 3D' : `Lv.${currentLv}/1,200`}
                      </p>
                      <h3 className="font-display text-xl font-extrabold">{card.title}</h3>
                    </div>
                    <Icon className="w-5 h-5 shrink-0 mt-1" style={{ color: 'var(--bm-accent)' }} />
                  </div>
                  <p className="text-xs opacity-75 leading-relaxed">{card.subtitle}</p>
                  <span
                    className="text-xs font-bold inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform"
                    style={{ color: 'var(--bm-accent)' }}
                  >
                    <span>{card.id === 'runner' ? 'Start 3D Run' : `Play Lv.${currentLv}`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Architectural Ruled Game Directory Index (replaces 2026's 4×4 puffy card grid) */}
          <div className="bm-card overflow-hidden">
            <div className="divide-y bm-border-hairline">
              {indexCards.map((card, idx) => {
                const Icon = card.icon;
                const currentLv = user.gameLevels?.[card.id] ?? 1;
                const unlocked = canUseGame(card.id);
                const purchaseRule = PURCHASABLE_GAMES.find((g) => g.id === card.id);
                const num = String(idx + 3).padStart(2, '0');
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => launchGame(card.id)}
                    className="w-full px-4 sm:px-5 py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer transition hover:bg-[var(--bm-control-bg)] group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-mono-num text-xs opacity-45 w-5 shrink-0">{num}</span>
                      <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm sm:text-[15px] font-bold truncate">
                            {card.title}
                          </span>
                          <span className="hidden sm:inline text-[11px] opacity-55">· {card.meta}</span>
                        </div>
                        <p className="text-xs opacity-65 truncate mt-0.5">{card.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {!unlocked && purchaseRule ? (
                        <span className="font-mono-num text-xs font-bold inline-flex items-center gap-1" style={{ color: 'var(--bm-coin-color)' }}>
                          <Lock className="w-3.5 h-3.5" />
                          {purchaseRule.priceCoins.toLocaleString()}c
                        </span>
                      ) : (
                        <span className="font-mono-num text-xs opacity-70 hidden sm:inline">
                          Lv.{currentLv}
                        </span>
                      )}
                      <ArrowRight
                        className="w-4 h-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-transform"
                        style={{ color: 'var(--bm-accent)' }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Whitespace-separated Architectural Side Modules */}
        <aside className="lg:col-span-4 space-y-7">
          {/* Daily Quests Compact List */}
          <section className="pt-4 bm-rule-top space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">{t('dailyQuests')}</h2>
              <span className="font-mono-num text-xs font-bold opacity-75">
                {completedCount}/{totalDaily}
              </span>
            </div>
            <div className="divide-y bm-border-hairline border-t bm-border-hairline">
              {dailyChallenges.map((ch) => {
                const done = user.dailyCompleted.includes(ch.id);
                return (
                  <div key={ch.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate flex items-center gap-1.5">
                        {done && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: 'var(--bm-success-color)' }}
                          />
                        )}
                        <span className="truncate">{ch.title}</span>
                      </p>
                      <p className="text-[11px] opacity-65 mt-0.5 truncate">
                        +{ch.rewardCoins}c · +{ch.rewardGems}g
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => launchGame(ch.gameType, ch.id)}
                      className={`h-8 px-3 text-xs font-bold shrink-0 cursor-pointer transition ${
                        done ? 'bm-control' : 'bm-btn-accent'
                      }`}
                    >
                      {done ? 'Replay' : 'Play'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* New Year 2027 Missions Progress */}
          <section className="pt-4 bm-rule-top space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">2027 Missions</h2>
              <button
                type="button"
                onClick={() => setActiveTab('daily')}
                className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--bm-accent)' }}
              >
                View All
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Award className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />
                    {t('weeklyXpTitle')}
                  </span>
                  <span className="font-mono-num font-bold">{weeklyXp}/300</span>
                </div>
                <div className="h-1.5 w-full rounded-sm overflow-hidden" style={{ backgroundColor: 'var(--bm-control-bg)' }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${weeklyPct}%`, backgroundColor: 'var(--bm-coin-color)' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--bm-frost-color)' }} />
                    {t('christmasXpTitle')}
                  </span>
                  <span className="font-mono-num font-bold">
                    {christmasXp}/{nextMilestone.xpTarget}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-sm overflow-hidden" style={{ backgroundColor: 'var(--bm-control-bg)' }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${seasonPct}%`, backgroundColor: 'var(--bm-frost-color)' }}
                  />
                </div>
                <p className="text-[11px] opacity-65">Next milestone: {nextMilestone.title}</p>
              </div>
            </div>
          </section>

          {/* Soundtrack Tracklist Module */}
          <section className="pt-4 bm-rule-top">
            <MusicBar />
          </section>

          {/* Quick Theme Switcher */}
          <section className="pt-4 bm-rule-top space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-1.5">
                <Palette className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
                <span>Theme</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--bm-accent)' }}
              >
                All {THEME_OPTIONS.length}
              </button>
            </div>
            <p className="text-xs opacity-70 truncate">Active: {activeThemeName}</p>
            <div className="grid grid-cols-6 gap-2">
              {unlockedThemes.slice(0, 12).map((themeOpt) => {
                const active = user.activeTheme === themeOpt.id;
                return (
                  <button
                    key={`rail-${themeOpt.id}`}
                    type="button"
                    title={themeOpt.name}
                    aria-label={`Switch theme to ${themeOpt.name}`}
                    onClick={async () => {
                      const res = await selectOrUnlockTheme(themeOpt.id);
                      setThemeFeedback(res.ok ? themeOpt.name : res.error || 'Could not switch theme.');
                      setTimeout(() => setThemeFeedback(null), 2200);
                    }}
                    className={`aspect-square rounded-md border-2 transition cursor-pointer inline-flex items-center justify-center ${
                      active ? 'scale-105' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: active ? 'var(--bm-text)' : 'var(--bm-hairline)',
                      background: `linear-gradient(135deg, ${themeOpt.swatches[0]}, ${themeOpt.swatches[1]}, ${themeOpt.swatches[2]})`,
                    }}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
            {themeFeedback && (
              <p className="text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
                {themeFeedback}
              </p>
            )}
          </section>

          {/* Compact Arena Callout */}
          <section className="pt-4 bm-rule-top space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">Live Arena</h2>
              {isOnline && (
                <span className="font-mono-num text-[11px] font-semibold opacity-80">
                  {onlinePlayers.length} online
                </span>
              )}
            </div>
            <p className="text-xs opacity-70 leading-relaxed">
              {isOnline
                ? `Challenge friends in 2P Chess 3D, 4P Scrabble 3D & Ludo, or 4–5P Monopoly 3D.`
                : 'Offline mode active — challenge bots anytime across every board mode.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('arena')}
                className="bm-btn-accent flex-1 h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>{t('enterArena')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="bm-control h-9 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Shop</span>
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* 4. Wide Architectural Filmstrip — Kampala & World Landmarks */}
      <section className="space-y-4 pt-6 bm-rule-top">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium opacity-70 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--bm-accent)' }} />
              <span>Tourist Attractions · Kampala Free Starter</span>
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              Kampala &amp; World Landmarks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="text-xs font-bold underline underline-offset-4 cursor-pointer hover:opacity-80 inline-flex items-center gap-1"
            style={{ color: 'var(--bm-accent)' }}
          >
            <span>Explore All {BACKGROUND_OPTIONS.length} Scenes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {bgFeedback && (
          <div role="status" className="bm-card-solid px-4 py-2.5 text-xs font-semibold">
            {bgFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_ATTRACTIONS.map((bgId) => {
            const bg = BACKGROUND_OPTIONS.find((item) => item.id === bgId);
            if (!bg) return null;
            const isFree = bg.priceCoins <= 0 && bg.priceGems <= 0 && bg.priceFrostCoins <= 0;
            const unlocked = isSuperAdmin || isFree || user.unlockedBackgrounds.includes(bg.id);
            const active = user.activeBackground === bg.id;
            const previewing = previewBackgroundId === bg.id;
            return (
              <div key={`featured-${bg.id}`} className="flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div
                    className="aspect-[16/10] relative overflow-hidden rounded-lg border bm-border-hairline group"
                    style={{ background: bg.fallbackGradient }}
                  >
                    {bg.imagePath && !failedAttractions[bg.id] ? (
                      <img
                        src={bg.imagePath}
                        alt={bg.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedAttractions((prev) => ({ ...prev, [bg.id]: true }))
                        }
                        className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${heroBackdropClass}`}
                      />
                    ) : (
                      <ScenicArtwork bgId={bg.id} />
                    )}
                    <div
                      className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-white"
                      style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(4, 13, 31, 0.85) 100%)' }}
                    >
                      <span>{isFree ? 'Free Starter' : `${bg.priceCoins}c`}</span>
                      {active && (
                        <span className="text-emerald-300 inline-flex items-center gap-1">
                          <Check className="w-3 h-3" /> Active
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-bold leading-snug">{bg.name}</h3>
                    <p className="text-xs opacity-65 mt-0.5 line-clamp-1">{bg.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewBackgroundId(previewing ? null : bg.id)}
                    className={`h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                      previewing ? 'bm-btn-accent' : 'bm-control'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{previewing ? 'Stop' : 'Preview'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await selectOrUnlockBackground(bg.id, 'coins');
                      setBgFeedback(
                        res.ok
                          ? `Scene equipped: ${bg.name}`
                          : res.error || 'Could not apply scene.',
                      );
                      setTimeout(() => setBgFeedback(null), 2600);
                    }}
                    className={`h-8 flex-1 px-3 text-xs font-bold cursor-pointer transition ${
                      active ? 'bm-control' : 'bm-btn-accent'
                    }`}
                  >
                    {active ? 'Equipped' : unlocked ? 'Equip' : `Unlock ${bg.priceCoins}c`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
