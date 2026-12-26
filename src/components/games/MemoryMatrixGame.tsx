import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Check, Heart, Lightbulb, Play, RotateCcw, Sparkles, Timer } from 'lucide-react';
import { playSound } from '../../data/gamesContent';
import { generateMemoryMatrixLevel } from '../../data/levelGenerator';

interface MemoryMatrixGameProps {
  level: number;
  onComplete: (
    gameType: string,
    score: number,
    won: boolean,
    coins: number,
    gems: number,
    xp: number,
    label: string,
  ) => void;
  onSpendHint: () => boolean;
}

type Phase = 'memorize' | 'recall' | 'round-clear' | 'round-fail';

export function MemoryMatrixGame({ level, onComplete, onSpendHint }: MemoryMatrixGameProps) {
  const levelData = useMemo(() => generateMemoryMatrixLevel(level), [level]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('memorize');
  const [score, setScore] = useState(0);
  const [passedRounds, setPassedRounds] = useState(0);
  const [foundOrder, setFoundOrder] = useState<number[]>([]);
  const [mistakesLeft, setMistakesLeft] = useState(2);
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [hintNotice, setHintNotice] = useState<string | null>(null);
  const [seqLitCount, setSeqLitCount] = useState(0);
  const [memorizeMsLeft, setMemorizeMsLeft] = useState(levelData.rounds[0].memorizeMs);

  const timersRef = useRef<number[]>([]);
  const round = levelData.rounds[roundIdx];

  const clearPendingTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  // Reset entire level when `level` changes
  useEffect(() => {
    clearPendingTimers();
    setRoundIdx(0);
    setPhase('memorize');
    setScore(0);
    setPassedRounds(0);
    setFoundOrder([]);
    setMistakesLeft(2);
    setWrongCell(null);
    setHintCell(null);
    setHintNotice(null);
    setMemorizeMsLeft(levelData.rounds[0].memorizeMs);
    return clearPendingTimers;
  }, [levelData, level]);

  // Configure memorize animation & countdown per round
  useEffect(() => {
    clearPendingTimers();
    setFoundOrder([]);
    setMistakesLeft(2);
    setWrongCell(null);
    setHintCell(null);
    setHintNotice(null);
    setMemorizeMsLeft(round.memorizeMs);

    if (phase !== 'memorize') return;

    if (round.kind === 'sequence') {
      setSeqLitCount(1);
      const stepDelay = Math.min(220, Math.floor((round.memorizeMs * 0.52) / Math.max(1, round.targets.length)));
      for (let step = 2; step <= round.targets.length; step++) {
        const t = window.setTimeout(() => {
          setSeqLitCount(step);
          playSound('tap');
        }, (step - 1) * stepDelay);
        timersRef.current.push(t);
      }
    } else {
      setSeqLitCount(round.targets.length);
    }

    const startedAt = performance.now();
    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, round.memorizeMs - elapsed);
      setMemorizeMsLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setPhase('recall');
      }
    }, 50);

    return () => {
      window.clearInterval(intervalId);
      clearPendingTimers();
    };
  }, [roundIdx, phase, round]);

  const finishRound = (cleared: boolean, nextScore: number) => {
    clearPendingTimers();
    const nextPassed = passedRounds + (cleared ? 1 : 0);
    setPassedRounds(nextPassed);
    setPhase(cleared ? 'round-clear' : 'round-fail');
    playSound(cleared ? 'success' : 'error');

    const t = window.setTimeout(() => {
      if (roundIdx + 1 >= levelData.rounds.length) {
        const won = nextPassed >= levelData.passTarget;
        onComplete(
          'memory-matrix',
          nextScore,
          won,
          won ? levelData.tier.coinReward : 15,
          won ? levelData.tier.gemReward : 0,
          won ? levelData.tier.xpReward : 35,
          won
            ? `Level ${level} Pattern Matrix Cleared (${nextPassed}/${levelData.rounds.length})!`
            : `Cleared ${nextPassed}/${levelData.rounds.length} — Need ${levelData.passTarget} to Pass`,
        );
      } else {
        setRoundIdx((i) => i + 1);
        setPhase('memorize');
      }
    }, 820);
    timersRef.current.push(t);
  };

  const handleCellTap = (cellIdx: number) => {
    if (phase !== 'recall') return;
    if (foundOrder.includes(cellIdx)) return;

    if (round.kind === 'sequence') {
      const expectedTarget = round.targets[foundOrder.length];
      if (cellIdx === expectedTarget) {
        playSound('tap');
        const nextFound = [...foundOrder, cellIdx];
        const nextScore = score + 40;
        setFoundOrder(nextFound);
        setScore(nextScore);
        setHintCell(null);
        setHintNotice(null);

        if (nextFound.length === round.targets.length) {
          const roundBonus = 120 + mistakesLeft * 25;
          const totalScore = nextScore + roundBonus;
          setScore(totalScore);
          finishRound(true, totalScore);
        }
        return;
      }
    } else if (round.targets.includes(cellIdx)) {
      playSound('tap');
      const nextFound = [...foundOrder, cellIdx];
      const nextScore = score + 35;
      setFoundOrder(nextFound);
      setScore(nextScore);
      setHintCell(null);
      setHintNotice(null);

      if (nextFound.length === round.targets.length) {
        const roundBonus = 110 + mistakesLeft * 25;
        const totalScore = nextScore + roundBonus;
        setScore(totalScore);
        finishRound(true, totalScore);
      }
      return;
    }

    // Wrong cell picked
    playSound('error');
    setWrongCell(cellIdx);
    const wrongTimer = window.setTimeout(() => setWrongCell(null), 420);
    timersRef.current.push(wrongTimer);

    if (mistakesLeft <= 0) {
      finishRound(false, score);
    } else {
      setMistakesLeft((m) => m - 1);
    }
  };

  const handleHint = () => {
    if (phase !== 'recall') return;
    const targetToFlash =
      round.kind === 'sequence'
        ? round.targets[foundOrder.length]
        : round.targets.find((cell) => !foundOrder.includes(cell));
    if (targetToFlash === undefined) return;

    if (!onSpendHint()) {
      setHintNotice('Need 10 Coins for a tile hint.');
      return;
    }
    playSound('tap');
    setHintNotice(null);
    setHintCell(targetToFlash);
    const t = window.setTimeout(() => setHintCell(null), 950);
    timersRef.current.push(t);
  };

  const handleRestartLevel = () => {
    clearPendingTimers();
    setRoundIdx(0);
    setPhase('memorize');
    setScore(0);
    setPassedRounds(0);
    setFoundOrder([]);
    setMistakesLeft(2);
    setWrongCell(null);
    setHintCell(null);
    setHintNotice(null);
    setMemorizeMsLeft(levelData.rounds[0].memorizeMs);
  };

  const gridWidthClass =
    round.gridSize === 3
      ? 'max-w-[290px] grid-cols-3 gap-2.5'
      : round.gridSize === 4
        ? 'max-w-[340px] grid-cols-4 gap-2'
        : round.gridSize === 5
          ? 'max-w-[380px] grid-cols-5 gap-1.5 sm:gap-2'
          : 'max-w-[404px] grid-cols-6 gap-1.5';

  const memorizePct = Math.max(0, Math.min(100, (memorizeMsLeft / round.memorizeMs) * 100));
  const totalCells = round.gridSize * round.gridSize;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-xl mx-auto text-center">
      {/* Round, Difficulty & Score Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-85 border-b bm-border-hairline pb-2.5">
        <span className="font-mono-num">
          Round {roundIdx + 1} / {levelData.rounds.length} · Pass {levelData.passTarget}
        </span>
        <span className="font-semibold" style={{ color: 'var(--bm-accent)' }}>
          {levelData.difficultyLabel} · {round.gridSize}×{round.gridSize}
        </span>
        <span className="font-mono-num font-bold">{score} pts</span>
      </div>

      {/* Mode Title & Live Instruction */}
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold opacity-80">
          <Brain className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
          <span>{round.kind === 'sequence' ? 'Sequence Trail Mode' : 'Pattern Recall Mode'}</span>
        </div>
        <h2 className="font-display text-lg sm:text-xl font-extrabold">
          {phase === 'memorize'
            ? round.kind === 'sequence'
              ? `Watch the ${round.targets.length}-step order`
              : `Memorize the ${round.targets.length} glowing tiles`
            : phase === 'recall'
              ? round.kind === 'sequence'
                ? `Tap step ${foundOrder.length + 1} of ${round.targets.length}`
                : `Found ${foundOrder.length} of ${round.targets.length} tiles`
              : phase === 'round-clear'
                ? 'Round Cleared!'
                : 'Pattern Missed'}
        </h2>
      </div>

      {/* Memorize Countdown Bar or Recall Mistakes Bar */}
      <div className="max-w-sm mx-auto space-y-1.5">
        {phase === 'memorize' ? (
          <>
            <div className="flex items-center justify-between text-xs font-mono-num">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Timer className="w-3.5 h-3.5" style={{ color: 'var(--bm-accent)' }} />
                <span>Memorize: {(memorizeMsLeft / 1000).toFixed(1)}s</span>
              </span>
              <button
                type="button"
                onClick={() => setPhase('recall')}
                className="inline-flex items-center gap-1 font-bold cursor-pointer hover:opacity-80"
                style={{ color: 'var(--bm-accent)' }}
              >
                <Play className="w-3 h-3" />
                <span>Ready Now</span>
              </button>
            </div>
            <div className="bm-well h-2 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{ width: `${memorizePct}%`, backgroundColor: 'var(--bm-accent)' }}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between text-xs font-mono-num px-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="opacity-75">Tries Left:</span>
              {Array.from({ length: 3 }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    idx <= mistakesLeft ? 'text-amber-400 fill-amber-400' : 'opacity-25'
                  }`}
                />
              ))}
            </span>
            <span className="opacity-75">
              Cleared: {passedRounds}/{levelData.rounds.length}
            </span>
          </div>
        )}
      </div>

      {/* Matrix Grid Board */}
      <div className="rounded-2xl bg-slate-950/92 border border-blue-400/25 p-3 sm:p-4 shadow-xl mx-auto inline-block w-full max-w-[436px]">
        <div className={`grid ${gridWidthClass} mx-auto`}>
          {Array.from({ length: totalCells }).map((_, cellIdx) => {
            const targetOrderIdx = round.targets.indexOf(cellIdx);
            const isTarget = targetOrderIdx !== -1;
            const isMemorizeVisible =
              phase === 'memorize' &&
              isTarget &&
              (round.kind === 'pattern' || targetOrderIdx < seqLitCount);
            const foundIdx = foundOrder.indexOf(cellIdx);
            const isFound = foundIdx !== -1;
            const isWrong = wrongCell === cellIdx;
            const isHint = hintCell === cellIdx;
            const isMissedReveal = phase === 'round-fail' && isTarget && !isFound;

            let cellClass =
              'bg-blue-950/80 border-blue-400/25 text-blue-100 hover:border-amber-400/60 hover:bg-blue-900/75';
            if (isMemorizeVisible) {
              cellClass =
                'bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 border-amber-100 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.55)] scale-[1.02]';
            } else if (isFound) {
              cellClass =
                'bg-gradient-to-br from-sky-400 to-blue-600 border-sky-200 text-white shadow-[0_0_14px_rgba(56,189,248,0.45)]';
            } else if (isHint) {
              cellClass =
                'bg-amber-400 border-amber-100 text-slate-950 ring-2 ring-amber-300 animate-pulse';
            } else if (isWrong) {
              cellClass = 'bg-rose-600 border-rose-300 text-white';
            } else if (isMissedReveal) {
              cellClass = 'bg-amber-500/35 border-amber-300/70 text-amber-200';
            }

            return (
              <button
                key={cellIdx}
                type="button"
                disabled={phase !== 'recall' || isFound}
                onClick={() => handleCellTap(cellIdx)}
                aria-label={`Grid cell ${cellIdx + 1}`}
                className={`aspect-square min-h-[44px] w-full rounded-xl border-2 flex items-center justify-center font-mono-num font-extrabold text-sm sm:text-base transition-all duration-150 select-none ${
                  phase === 'recall' && !isFound ? 'cursor-pointer active:scale-95' : 'cursor-default'
                } ${cellClass}`}
              >
                {isMemorizeVisible ? (
                  round.kind === 'sequence' ? (
                    targetOrderIdx + 1
                  ) : (
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                  )
                ) : isFound ? (
                  round.kind === 'sequence' ? (
                    foundIdx + 1
                  ) : (
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.75]" />
                  )
                ) : isHint || isMissedReveal ? (
                  round.kind === 'sequence' ? (
                    targetOrderIdx + 1
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {hintNotice && (
        <p className="text-xs font-semibold" style={{ color: 'var(--bm-accent)' }}>
          {hintNotice}
        </p>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          disabled={phase !== 'recall'}
          onClick={handleHint}
          className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
        >
          <Lightbulb className="w-4 h-4 text-amber-400" />
          <span>Hint Tile (10 Coins)</span>
        </button>
        <button
          type="button"
          onClick={handleRestartLevel}
          className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart</span>
        </button>
      </div>
    </div>
  );
}
