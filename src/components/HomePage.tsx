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
    meta: '1,200 Levels · Flip Board · +Coins & XP',
    icon: Grid2x2,
  },
  {
    id: 'runner',
    title: 'BrightRun Dash 3D',
    subtitle: 'Endless Christmas 3D run past festive holiday houses with Magnets, Shields, 2 Hearts & Mid-Run Auto-Save.',
    meta: 'Endless 3D · Magnet & Shield · Resume Run',
    icon: Footprints,
  },
  {
    id: 'water-sort',
    title: 'Water Sort 1000',
    subtitle: 'Realistic glass flasks with flowing water across 100 Easy, 200 Medium, 300 Hard & 400 Trifficult levels.',
    meta: '1,000 Levels · Free on Pro & Ultra',
    icon: Droplets,
  },
  {
    id: 'ludo',
    title: 'Ludo Arena',
    subtitle: 'Red, Green, Yellow & Blue race — play 1H+3B, 2H+2B, 3H+1B, 4H+0B or online.',
    meta: '200 Coins · Free on Pro & Ultra',
    icon: Dices,
  },
  {
    id: 'chess',
    title: 'Chess 3D',
    subtitle: 'Interactive Three.js chess board with bot AI, offline move replay, pass-and-play & 2P online Arena.',
    meta: '3D Board · Offline Replay · Tier Styles',
    icon: Crown,
  },
  {
    id: 'scrabble',
    title: 'Scrabble 3D',
    subtitle: '4-player 3D crossword board with live English validation vs bots or online rivals.',
    meta: '4 Players · Tier Board Styles',
    icon: BookOpen,
  },
  {
    id: 'monopoly',
    title: 'Monopoly 3D',
    subtitle: '4–5 player 3D property empire with bots or mobile/tablet pass-and-play & online.',
    meta: '5,000 Coins · Free on Ultra',
    icon: Building2,
  },
  {
    id: 'color-check',
    title: 'Color Check',
    subtitle: 'Dynamic timed Stroop & shade-hue puzzles scaling from 3×3 to 5×5 as levels get tougher.',
    meta: 'Dynamic Timer · 1,000 Levels · +Coins',
    icon: Eye,
  },
  {
    id: 'puzzles',
    title: 'Sliding Puzzles',
    subtitle: 'Arrange numbered tiles into perfect order with fewest moves.',
    meta: 'Logic · Untimed · +45 Coins',
    icon: Puzzle,
  },
  {
    id: 'unscramble',
    title: 'Unscramble Words',
    subtitle: 'Reorder scrambled letter tiles using category clues and hints.',
    meta: 'Wordplay · 5 Rounds · +45 Coins',
    icon: Shuffle,
  },
  {
    id: 'math',
    title: 'Math Sprint',
    subtitle: 'Fast mental arithmetic across addition, multiplication, and division.',
    meta: 'Numbers · 8 Rounds · +50 Coins',
    icon: Calculator,
  },
  {
    id: 'riddles',
    title: 'Riddles',
    subtitle: 'Classic lateral-thinking riddles with optional coin hints.',
    meta: 'Brain Teaser · 6 Riddles · +45 Coins',
    icon: HelpCircle,
  },
  {
    id: 'science',
    title: 'Science Lab',
    subtitle: 'Explore physics, biology, chemistry, and astronomy questions.',
    meta: 'STEM · 6 Questions · +50 Coins',
    icon: FlaskConical,
  },
  {
    id: 'vocabulary',
    title: 'Vocabulary',
    subtitle: '6,200-question bank spanning academic definitions, synonyms, antonyms, classical roots & domain terms.',
    meta: '6,200 Questions · 1,000 Levels · +45 Coins',
    icon: Sparkles,
  },
  {
    id: 'quizzes',
    title: 'Grand Quiz Mix',
    subtitle: 'World geography, history, logic sequences, and general trivia.',
    meta: 'Trivia · 6 Questions · +50 Coins',
    icon: Brain,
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
  const unlockedThemes = isSuperAdmin
    ? THEME_OPTIONS
    : THEME_OPTIONS.filter(
        (themeOpt) =>
          user.unlockedThemes.includes(themeOpt.id) || FREE_DEFAULT_THEMES.includes(themeOpt.id),
      );
  const activeThemeName =
    THEME_OPTIONS.find((themeOpt) => themeOpt.id === user.activeTheme)?.name || 'Royal Purple & Yellow';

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
  const christmasXp = user.christmasXp ?? 0;
  const nextMilestone =
    CHRISTMAS_MILESTONES.find((m) => christmasXp < m.xpTarget) ||
    CHRISTMAS_MILESTONES[CHRISTMAS_MILESTONES.length - 1];

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bm-card rounded-3xl p-6 sm:p-9 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs font-medium tracking-wide opacity-85">
                {user.authProvider !== 'guest' && (
                  <PlayerAvatar
                    profilePicture={user.profilePicture}
                    displayName={user.displayName}
                    size="sm"
                  />
                )}
                <span>
                  {user.authProvider === 'guest'
                    ? 'Guest Mode · Sign in with Google to save progress'
                    : `Signed in as ${user.displayName} · Level ${level}`}
                  {effectiveTier !== 'free' ? ` · ${tierInfo.label}` : ''}
                  {!isOnline ? ' · Offline Ready' : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Language Switcher */}
                <label className="bm-well px-2.5 py-1 rounded-xl inline-flex items-center gap-1.5 text-xs">
                  <Globe className="w-3.5 h-3.5 opacity-80" />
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

                <div
                  className="bm-well p-1 rounded-xl inline-flex items-center gap-1"
                  role="group"
                  aria-label="Dark or Light Mode"
                >
                  <button
                    type="button"
                    onClick={() => toggleColorMode('light')}
                    aria-label="Switch to Light Mode"
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                      user.colorMode === 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleColorMode('dark')}
                    aria-label="Switch to Dark Mode"
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                      user.colorMode !== 'light' ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
            </div>

            <h1
              className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {t('heroTitle')}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed opacity-85 max-w-xl">
              {t('heroSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => launchGame('word-swipe')}
              className="bm-btn-accent min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 hover:brightness-105 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              <span>{t('playWordSwipe')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="bm-control min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('openShop')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className="bm-control min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4" />
              <span>{t('navFriends')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="bm-control min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>{t('enterArena')}</span>
            </button>
            <button
              type="button"
              onClick={openTutorial}
              className="bm-control min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
              <span>First-Timer Tutorial</span>
            </button>
            <PWAInstallButton />
            {user.authProvider === 'guest' && isOnline && (
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                className="min-h-[48px] px-3 py-3 rounded-xl font-medium text-sm opacity-90 hover:opacity-100 underline underline-offset-4 transition cursor-pointer whitespace-nowrap"
              >
                Save Track with Google
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bm-card rounded-3xl overflow-hidden min-h-[240px] relative">
          {!heroImgFailed ? (
            <img
              src={HERO_ARTWORK_PATH}
              alt="Golden puzzle cubes, letter tiles, brass compass, and gems on a royal purple table"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className={`w-full h-full lg:h-full object-cover ${heroBackdropClass}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-purple-900/60 to-amber-500/20">
              <Puzzle className="w-16 h-16 opacity-80" />
            </div>
          )}
          <div
            className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4 text-white"
            style={{
              background: 'linear-gradient(180deg, transparent 0%, rgba(10, 6, 22, 0.88) 100%)',
            }}
          >
            <div>
              <p className="text-xs opacity-80">Today’s Streak</p>
              <p className="font-display text-lg font-bold">
                {completedCount} of {totalDaily} Daily Quests
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className="bm-btn-accent px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              View Daily
            </button>
          </div>
        </div>
      </section>

      {/* Gameplay Audio & Music Bar */}
      <MusicBar />

      {/* Dynamic Quick Theme Bar */}
      <section className="bm-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Palette className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
          <span className="text-xs sm:text-sm font-bold truncate">
            Live Theme: {activeThemeName}
          </span>
          {themeFeedback && (
            <span className="text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
              · {themeFeedback}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {unlockedThemes.slice(0, 10).map((themeOpt) => {
            const active = user.activeTheme === themeOpt.id;
            return (
              <button
                key={`top-${themeOpt.id}`}
                type="button"
                title={themeOpt.name}
                aria-label={`Switch theme to ${themeOpt.name}`}
                onClick={async () => {
                  const res = await selectOrUnlockTheme(themeOpt.id);
                  if (res.ok) {
                    setThemeFeedback(themeOpt.name);
                    setTimeout(() => setThemeFeedback(null), 2200);
                  } else {
                    setThemeFeedback(res.error || 'Could not switch theme.');
                    setTimeout(() => setThemeFeedback(null), 2600);
                  }
                }}
                className={`w-8 h-8 rounded-lg border-2 shrink-0 transition cursor-pointer inline-flex items-center justify-center ${
                  active ? 'scale-105 shadow-md' : 'opacity-80 hover:opacity-100'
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
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="bm-control min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            All {THEME_OPTIONS.length}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="bm-control min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Scenes ({BACKGROUND_OPTIONS.length})
          </button>
        </div>
      </section>

      {/* 4-Column Stat Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bm-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs opacity-75">Coins</p>
            <p className="font-mono-num text-2xl font-bold mt-0.5">{user.coins}</p>
          </div>
          <Coins className="w-6 h-6 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
        </div>
        <div className="bm-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs opacity-75">Gems · Frost</p>
            <p className="font-mono-num text-2xl font-bold mt-0.5 flex items-center gap-2">
              <span>{user.gems}</span>
              <span className="text-sm font-semibold opacity-80 inline-flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--bm-frost-color)' }} />
                {user.frostCoins ?? 0}
              </span>
            </p>
          </div>
          <Gem className="w-6 h-6 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
        </div>
        <div className="bm-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs opacity-75">Daily Streak</p>
            <p className="font-mono-num text-2xl font-bold mt-0.5">{user.streakDays}d</p>
          </div>
          <Flame className="w-6 h-6 shrink-0 text-orange-500" />
        </div>
        <div className="bm-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs opacity-75">Total XP · Wins</p>
            <p className="font-mono-num text-2xl font-bold mt-0.5">
              {user.xp} <span className="text-sm font-normal opacity-75">/ {user.gamesWon}W</span>
            </p>
          </div>
          <Trophy className="w-6 h-6 shrink-0" style={{ color: 'var(--bm-accent)' }} />
        </div>
      </section>

      {/* Weekly XP & Christmas Season XP Quick Strip */}
      <section className="bm-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Award className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
            <span>
              {t('weeklyXpTitle')}: <strong className="font-mono-num">{weeklyXp}/300 XP</strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-2 font-semibold">
            <Snowflake className="w-4 h-4" style={{ color: 'var(--bm-frost-color)' }} />
            <span>
              {t('christmasXpTitle')}:{' '}
              <strong className="font-mono-num">
                {christmasXp}/{nextMilestone.xpTarget} XP
              </strong>{' '}
              ({nextMilestone.title})
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
        >
          View Seasonal Rewards
        </button>
      </section>

      {/* Game Modes Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Play Any Category (15 Modes)</h2>
            <p className="text-sm opacity-80 mt-1">
              Earn coins, gems, and Frost Coins across 1,000 sequential levels — plus 3D Chess, Scrabble, Ludo, Water Sort, and Monopoly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className="text-sm font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer min-h-[40px] px-2"
          >
            Open Game Arcade
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {GAME_CARDS.map((card) => {
            const Icon = card.icon;
            const currentLv = user.gameLevels?.[card.id] ?? 1;
            const unlocked = canUseGame(card.id);
            const purchaseRule = PURCHASABLE_GAMES.find((g) => g.id === card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => launchGame(card.id)}
                className="bm-card rounded-2xl p-5 text-left flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition duration-200 cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="bm-control w-10 h-10 rounded-xl flex items-center justify-center">
                      <Icon className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
                    </div>
                    {!unlocked && purchaseRule ? (
                      <span className="font-mono-num text-xs font-bold inline-flex items-center gap-1 text-amber-300">
                        <Lock className="w-3.5 h-3.5" />
                        {purchaseRule.priceCoins.toLocaleString()}c
                      </span>
                    ) : card.id === 'runner' ? (
                      <span className="font-mono-num text-xs opacity-75">
                        Endless · 2 Hearts
                      </span>
                    ) : (
                      <span className="font-mono-num text-xs opacity-75">
                        Lv.{currentLv} / {card.id === 'word-swipe' ? '1,200' : '1,000'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold">{card.title}</h3>
                  <p className="text-xs sm:text-sm opacity-80 leading-relaxed">{card.subtitle}</p>
                </div>
                <p className="text-xs opacity-70 pt-2 border-t bm-border-hairline">{card.meta}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* World Tourist Attractions · Kampala & Landmarks Showcase */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold opacity-80">
              <MapPin className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
              <span>Featured Tourist Attractions · Kampala Free Starter</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Kampala &amp; World Landmarks
            </h2>
            <p className="text-xs sm:text-sm opacity-80">
              Preview or equip famous destinations including Kampala Hills &amp; Mosque (Uganda), Taj Mahal, Paris, Giza, Venice &amp; Victoria Falls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="bm-control min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>Explore All {BACKGROUND_OPTIONS.length} Scenes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {bgFeedback && (
          <div role="status" className="bm-card-solid rounded-xl px-4 py-2.5 text-xs font-semibold">
            {bgFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_ATTRACTIONS.map((bgId) => {
            const bg = BACKGROUND_OPTIONS.find((item) => item.id === bgId);
            if (!bg) return null;
            const isFree = bg.priceCoins <= 0 && bg.priceGems <= 0 && bg.priceFrostCoins <= 0;
            const unlocked = isSuperAdmin || isFree || user.unlockedBackgrounds.includes(bg.id);
            const active = user.activeBackground === bg.id;
            const previewing = previewBackgroundId === bg.id;
            return (
              <div
                key={`featured-${bg.id}`}
                className="bm-card rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div
                  className="h-32 relative overflow-hidden"
                  style={{ background: bg.fallbackGradient }}
                >
                  {bg.imagePath && !failedAttractions[bg.id] ? (
                    <img
                      src={bg.imagePath}
                      alt={bg.name}
                      onError={() =>
                        setFailedAttractions((prev) => ({ ...prev, [bg.id]: true }))
                      }
                      className={`w-full h-full object-cover ${heroBackdropClass}`}
                    />
                  ) : (
                    <ScenicArtwork bgId={bg.id} />
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-950/80 text-white text-[11px] font-semibold">
                    {isFree ? 'Free Starter' : `${bg.priceCoins}c`}
                  </span>
                  {active && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-slate-950/85 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>

                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold leading-snug">{bg.name}</h3>
                    <p className="text-[11px] opacity-75 mt-0.5 line-clamp-2">{bg.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewBackgroundId(previewing ? null : bg.id)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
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
                      className={`min-h-[38px] flex-1 px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                        active ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                      }`}
                    >
                      {active ? 'Equipped' : unlocked ? 'Equip' : `Unlock ${bg.priceCoins}c`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Challenges & Online Arena Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bm-card rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">{t('dailyQuests')}</h2>
              <p className="text-xs sm:text-sm opacity-80 mt-0.5">
                Complete today’s quests for bonus coins, gems, and streak progress.
              </p>
            </div>
            <span className="font-mono-num text-sm font-bold">
              {completedCount}/{totalDaily}
            </span>
          </div>

          <div className="bm-divide-hairline">
            {dailyChallenges.map((ch) => {
              const done = user.dailyCompleted.includes(ch.id);
              return (
                <div key={ch.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {done && (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--bm-success-color)' }}
                        />
                      )}
                      <p className="font-semibold text-sm truncate">{ch.title}</p>
                    </div>
                    <p className="text-xs opacity-75 mt-0.5 truncate">
                      {ch.previewHint} · +{ch.rewardCoins} Coins · +{ch.rewardGems} Gems
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchGame(ch.gameType, ch.id)}
                    className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                      done ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                    }`}
                  >
                    {done ? 'Replay' : 'Play'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bm-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="bm-control w-11 h-11 rounded-2xl flex items-center justify-center">
                <Users className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              </div>
              {isOnline && (
                <span className="bm-well px-3 py-1.5 rounded-xl text-xs font-mono-num font-bold inline-flex items-center gap-1.5">
                  <span style={{ color: 'var(--bm-success-color)' }}>●</span>
                  <span>{onlinePlayers.length} Online</span>
                </span>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              Connect Online & 3D Board Arena
            </h2>
            <p className="text-sm opacity-80 leading-relaxed">
              {isOnline
                ? `Join 2-player Chess 3D, 4-player Scrabble 3D & Ludo, 4–5 player Monopoly 3D, or speed duels — backed by ${BACKGROUND_OPTIONS.length} scenic backdrops.`
                : 'Live multiplayer pauses automatically when offline — play Practice vs Bot or solo modes anytime.'}
            </p>
            {isOnline && onlinePlayers.length > 0 && (
              <p className="text-xs opacity-75 truncate">
                Active now:{' '}
                {onlinePlayers
                  .slice(0, 3)
                  .map((p) => p.displayName)
                  .join(', ')}
                {onlinePlayers.length > 3 ? ` +${onlinePlayers.length - 3} more` : ''}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t bm-border-hairline">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs opacity-85">
                <span className="inline-flex items-center gap-1.5 font-semibold min-w-0">
                  <Palette className="w-4 h-4 shrink-0" />
                  <span className="truncate">Theme: {activeThemeName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="text-xs font-semibold underline underline-offset-4 cursor-pointer hover:opacity-100 shrink-0"
                >
                  All {THEME_OPTIONS.length} Themes
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {unlockedThemes.map((themeOpt) => {
                  const active = user.activeTheme === themeOpt.id;
                  return (
                    <button
                      key={themeOpt.id}
                      type="button"
                      title={themeOpt.name}
                      aria-label={`Switch theme to ${themeOpt.name}`}
                      onClick={async () => {
                        const res = await selectOrUnlockTheme(themeOpt.id);
                        if (res.ok) {
                          setThemeFeedback(`Theme: ${themeOpt.name}`);
                          setTimeout(() => setThemeFeedback(null), 2200);
                        } else {
                          setThemeFeedback(res.error || 'Could not switch theme.');
                          setTimeout(() => setThemeFeedback(null), 2600);
                        }
                      }}
                      className={`w-9 h-9 rounded-lg border-2 transition cursor-pointer inline-flex items-center justify-center ${
                        active ? 'scale-105 shadow-sm' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: active ? 'var(--bm-text)' : 'var(--bm-hairline)',
                        background: `linear-gradient(135deg, ${themeOpt.swatches[1]}, ${themeOpt.swatches[2]})`,
                      }}
                    >
                      {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
              {themeFeedback && (
                <p className="text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
                  {themeFeedback}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="bm-btn-accent w-full min-h-[46px] px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isOnline ? t('enterArena') : 'Arena (Practice Offline)'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
