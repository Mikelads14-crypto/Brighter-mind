import { useState } from 'react';
import { Award, CheckCircle2, Coins, Flame, Gem, Play, Snowflake, Sparkles, Trophy } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import { CHRISTMAS_MILESTONES } from '../data/themes';

export function DailyPage() {
  const {
    user,
    dailyChallenges,
    launchGame,
    leaderboard,
    refreshLeaderboard,
    currentWeekKey,
    claimWeeklyXpAward,
    claimChristmasMilestone,
    t,
  } = useApp();
  const [claimNotice, setClaimNotice] = useState<string | null>(null);

  const completedCount = user.dailyCompleted.length;
  const pct = dailyChallenges.length > 0 ? Math.round((completedCount / dailyChallenges.length) * 100) : 0;

  const weeklyXp = user.weeklyXp ?? 0;
  const weeklyClaimed = user.lastWeeklyClaimKey === currentWeekKey;
  const weeklyPct = Math.min(100, Math.round((weeklyXp / 300) * 100));

  const christmasXp = user.christmasXp ?? 0;
  const claimedMilestones = user.claimedChristmasMilestones || [];
  const maxChristmasXp = CHRISTMAS_MILESTONES[CHRISTMAS_MILESTONES.length - 1]?.xpTarget || 3500;
  const christmasPct = Math.min(100, Math.round((christmasXp / maxChristmasXp) * 100));

  const showNotice = (msg: string) => {
    setClaimNotice(msg);
    setTimeout(() => setClaimNotice(null), 3200);
  };

  const handleClaimWeekly = async () => {
    const res = await claimWeeklyXpAward();
    if (res.ok) {
      showNotice('Weekly XP Award claimed! +250 Coins, +15 Gems, +1 Frost Coin added.');
    } else if (res.error) {
      showNotice(res.error);
    }
  };

  const handleClaimChristmas = async (xpTarget: number) => {
    const res = await claimChristmasMilestone(xpTarget);
    if (res.ok) {
      showNotice('New Year 2027 Mission reward claimed!');
    } else if (res.error) {
      showNotice(res.error);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="bm-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-medium opacity-80">
            Daily & New Year 2027 Missions ·{' '}
            {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            {t('dailyQuests')} & New Year 2027
          </h1>
          <p className="text-sm opacity-85 max-w-xl">
            Finish daily quests, earn Weekly XP Awards, and complete New Year 2027 missions for Coins, Gems & Frost Coins.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 text-orange-500">
              <Flame className="w-5 h-5" />
              <span className="font-mono-num text-2xl font-bold">{user.streakDays}</span>
            </div>
            <p className="text-xs opacity-75 mt-0.5">Day Streak</p>
          </div>
          <div className="h-10 w-px" style={{ backgroundColor: 'var(--bm-hairline)' }} />
          <div className="text-center">
            <p className="font-mono-num text-2xl font-bold" style={{ color: 'var(--bm-accent)' }}>
              {pct}%
            </p>
            <p className="text-xs opacity-75 mt-0.5">Today Done</p>
          </div>
        </div>
      </div>

      {claimNotice && (
        <div role="status" className="bm-card-solid rounded-2xl px-4 py-3 text-sm font-semibold text-center">
          {claimNotice}
        </div>
      )}

      {/* Weekly XP Awards & Christmas Season XP Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bm-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Award className="w-5 h-5" style={{ color: 'var(--bm-coin-color)' }} />
              <div>
                <h2 className="font-display text-xl font-bold">{t('weeklyXpTitle')}</h2>
                <p className="text-xs opacity-75">Week {currentWeekKey} · Reach 300 XP to claim</p>
              </div>
            </div>
            <span className="font-mono-num text-sm font-bold">{weeklyXp} / 300 XP</span>
          </div>

          <div className="bm-well h-3 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${weeklyPct}%`, backgroundColor: 'var(--bm-coin-color)' }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
              <span className="inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} /> +250 Coins
              </span>
              <span className="inline-flex items-center gap-1">
                <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} /> +15 Gems
              </span>
              <span className="inline-flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5" style={{ color: 'var(--bm-frost-color)' }} /> +1 Frost
              </span>
            </div>

            <button
              type="button"
              disabled={weeklyClaimed || weeklyXp < 300}
              onClick={handleClaimWeekly}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition disabled:opacity-50 ${
                weeklyClaimed ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
              }`}
            >
              {weeklyClaimed ? 'Claimed This Week' : t('claimWeeklyReward')}
            </button>
          </div>
        </div>

        <div className="bm-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5" style={{ color: 'var(--bm-frost-color)' }} />
              <div>
                <h2 className="font-display text-xl font-bold">{t('christmasXpTitle')}</h2>
                <p className="text-xs opacity-75">Every completed game adds 50% XP toward New Year 2027 rewards</p>
              </div>
            </div>
            <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--bm-frost-color)' }}>
              {christmasXp} / {maxChristmasXp} XP
            </span>
          </div>

          <div className="bm-well h-3 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${christmasPct}%`, backgroundColor: 'var(--bm-frost-color)' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {CHRISTMAS_MILESTONES.map((m) => {
              const unlocked = christmasXp >= m.xpTarget;
              const claimed = claimedMilestones.includes(m.xpTarget);
              return (
                <div
                  key={m.xpTarget}
                  className="bm-well rounded-xl p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{m.title}</p>
                    <p className="text-[11px] opacity-75 font-mono-num">
                      {m.xpTarget} XP · +{m.rewardCoins}c +{m.rewardGems}g
                      {m.rewardFrostCoins > 0 ? ` +${m.rewardFrostCoins}f` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || claimed}
                    onClick={() => handleClaimChristmas(m.xpTarget)}
                    className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-45 ${
                      claimed ? 'bm-control' : unlocked ? 'bm-btn-accent' : 'bm-control'
                    }`}
                  >
                    {claimed ? 'Claimed' : unlocked ? 'Claim' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Progress Bar */}
      <div className="bm-card rounded-2xl p-5 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium">
          <span>Today’s Completion</span>
          <span className="font-mono-num">
            {completedCount} / {dailyChallenges.length} Quests
          </span>
        </div>
        <div className="bm-well h-3 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: 'var(--bm-accent)' }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Quest List */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold">Today’s Quests</h2>
          {dailyChallenges.map((ch) => {
            const done = user.dailyCompleted.includes(ch.id);
            return (
              <div
                key={ch.id}
                className="bm-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {done && (
                      <CheckCircle2
                        className="w-5 h-5 shrink-0"
                        style={{ color: 'var(--bm-success-color)' }}
                      />
                    )}
                    <h3 className="font-display text-lg font-bold">{ch.title}</h3>
                  </div>
                  <p className="text-xs sm:text-sm opacity-80">{ch.previewHint}</p>
                  <div className="flex items-center gap-4 text-xs opacity-90 pt-1">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Coins className="w-3.5 h-3.5" style={{ color: 'var(--bm-coin-color)' }} />+{ch.rewardCoins} Coins
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Gem className="w-3.5 h-3.5" style={{ color: 'var(--bm-gem-color)' }} />+{ch.rewardGems} Gems
                    </span>
                    <span className="font-mono-num opacity-75">+{ch.rewardXp} XP</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => launchGame(ch.gameType, ch.id)}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    done ? 'bm-control' : 'bm-btn-accent hover:brightness-105'
                  }`}
                >
                  <Play className="w-4 h-4" />
                  <span>{done ? 'Play Again' : 'Start Quest'}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Community Leaderboard */}
        <div className="lg:col-span-5 bm-card rounded-3xl p-6 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <h2 className="font-display text-xl font-bold">Leaderboard</h2>
            </div>
            <button
              type="button"
              onClick={() => refreshLeaderboard()}
              className="text-xs font-semibold underline underline-offset-4 opacity-80 hover:opacity-100 cursor-pointer min-h-[36px]"
            >
              Refresh
            </button>
          </div>

          {leaderboard.length === 0 ? (
            <p className="text-sm opacity-75 py-6 text-center">
              Play a game or sign in to appear on the leaderboard.
            </p>
          ) : (
            <div className="bm-divide-hairline">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.uid}
                  className="py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-xs opacity-70 w-5 shrink-0">#{idx + 1}</span>
                    <PlayerAvatar
                      profilePicture={entry.profilePicture}
                      displayName={entry.displayName}
                      size="sm"
                    />
                    <span className="font-semibold truncate">
                      {entry.displayName}
                      {entry.uid === user.uid ? ' (You)' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-num text-xs shrink-0">
                    <span>{entry.xp} XP</span>
                    <span className="opacity-70">{entry.gamesWon}W</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
