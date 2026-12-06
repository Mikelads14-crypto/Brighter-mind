import { CheckCircle2, Coins, Flame, Gem, Play, Trophy } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';

export function DailyPage() {
  const { user, dailyChallenges, launchGame, leaderboard, refreshLeaderboard } = useApp();

  const completedCount = user.dailyCompleted.length;
  const pct = dailyChallenges.length > 0 ? Math.round((completedCount / dailyChallenges.length) * 100) : 0;

  return (
    <div className="space-y-8 pb-8">
      <div className="bm-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-medium opacity-80">
            Daily Progress Tracker · {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Daily Challenges & Streak
          </h1>
          <p className="text-sm opacity-85 max-w-xl">
            Finish daily challenges to build your streak and claim extra Coins and Gems.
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
