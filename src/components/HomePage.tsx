import {
  ArrowRight,
  BookOpen,
  Brain,
  Calculator,
  CheckCircle2,
  Coins,
  Eye,
  Flame,
  FlaskConical,
  Footprints,
  Gem,
  Grid2x2,
  HelpCircle,
  Moon,
  Palette,
  Puzzle,
  ShoppingBag,
  Shuffle,
  Snowflake,
  Sun,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { PlayerAvatar } from './PlayerAvatar';
import { PWAInstallButton } from './PWAControls';
import { useApp } from '../context/AppContext';
import { HERO_ARTWORK_PATH, THEME_OPTIONS, TIER_META } from '../data/themes';
import type { GameModeId } from '../types/app';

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
    subtitle: 'Boxless letter sheets scaling 5×5 to 9×9 across horizontal, vertical & diagonal lines.',
    meta: '5×5 to 9×9 · No Timer · +40 Coins',
    icon: Grid2x2,
  },
  {
    id: 'color-check',
    title: 'Color Check',
    subtitle: 'Spot true ink colors under Stroop traps and pick the odd color tile.',
    meta: 'Perception · 1,000 Levels · +45 Coins',
    icon: Eye,
  },
  {
    id: 'runner',
    title: 'BrightRun Dash 3D',
    subtitle: 'Sprint across 3D lanes, double-jump hurdles, and unleash 10 runner superpowers.',
    meta: '3D Endless Runner · 1,000 Levels · +50 Coins',
    icon: Footprints,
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
    subtitle: 'Master nuanced words, synonyms, and clear usage definitions.',
    meta: 'Language · 6 Questions · +45 Coins',
    icon: BookOpen,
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
    visualResolutionTier,
    dailyChallenges,
    launchGame,
    setActiveTab,
    toggleColorMode,
    selectOrUnlockTheme,
  } = useApp();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const completedCount = user.dailyCompleted.length;
  const totalDaily = dailyChallenges.length;
  const level = Math.floor(user.xp / 250) + 1;
  const tierInfo = TIER_META[user.tier] || TIER_META.free;
  const heroBackdropClass =
    visualResolutionTier === '5K'
      ? 'bm-5k-backdrop'
      : visualResolutionTier === '4K'
        ? 'bm-4k-backdrop'
        : visualResolutionTier === '1K'
          ? 'bm-1k-backdrop'
          : '';

  return (
    <div className="space-y-10 pb-8">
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
                  {user.tier !== 'free' ? ` · ${tierInfo.label}` : ''}
                  {!isOnline ? ' · Offline Ready' : ''}
                </span>
              </div>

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

            <h1
              className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Play sharp puzzles, word duels, and daily brain quests.
            </h1>
            <p className="text-sm sm:text-base leading-relaxed opacity-85 max-w-xl">
              Challenge yourself across ten solo modes — including Word Swipe, Color Check, and BrightRun Dash 3D — unlock {THEME_OPTIONS.length} themes and powered 3D runners, or duel live online.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => launchGame('word-swipe')}
              className="bm-btn-accent min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 hover:brightness-105 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              <span>Play Word Swipe</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="bm-control min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Open Shop</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="bm-control min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>2-Player Arena</span>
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

      {/* Game Modes Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Play Any Category</h2>
            <p className="text-sm opacity-80 mt-1">
              Earn coins and gems across 1,000 sequential levels per mode — playable offline too.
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
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => launchGame(card.id)}
                className="bm-card rounded-2xl p-5 text-left flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition duration-200 cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="bm-control w-10 h-10 rounded-xl flex items-center justify-center">
                      <Icon className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
                    </div>
                    <span className="font-mono-num text-xs opacity-75">
                      Lv.{currentLv} / 1,000
                    </span>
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

      {/* Daily Challenges & Online Arena Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bm-card rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Daily Challenges</h2>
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
            <div className="bm-control w-11 h-11 rounded-2xl flex items-center justify-center">
              <Users className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              Connect Online & Two-Player Games
            </h2>
            <p className="text-sm opacity-80 leading-relaxed">
              {isOnline
                ? 'See who is online right now, chat in the live lobby, send instant room invites, and duel in Word Scramble, Math Sprint, Trivia, or Word Swipe.'
                : 'Live multiplayer pauses automatically when offline — play Practice vs Bot or any of the 10 solo modes anytime.'}
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t bm-border-hairline">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs opacity-85">
                <Palette className="w-4 h-4" />
                <span>Quick Theme</span>
              </div>
              <div className="flex items-center gap-2">
                {THEME_OPTIONS.slice(0, 5).map((t) => {
                  const unlocked = isSuperAdmin || user.unlockedThemes.includes(t.id);
                  const active = user.activeTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={unlocked ? t.name : `${t.name} (Unlock in Shop)`}
                      onClick={() => {
                        if (unlocked) {
                          selectOrUnlockTheme(t.id);
                        } else {
                          setActiveTab('shop');
                        }
                      }}
                      className={`w-8 h-8 rounded-lg border-2 transition cursor-pointer ${
                        active ? 'scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: active ? 'var(--bm-text)' : 'var(--bm-hairline)',
                        background: `linear-gradient(135deg, ${t.swatches[1]}, ${t.swatches[2]})`,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="bm-btn-accent w-full min-h-[46px] px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isOnline ? 'Enter Online Arena' : 'Arena (Practice Offline)'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
