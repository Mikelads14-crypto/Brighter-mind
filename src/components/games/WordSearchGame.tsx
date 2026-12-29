import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { isRealEnglishWord } from '../../data/englishWords';
import { playSound } from '../../data/gamesContent';
import { generateWordSearchLevel } from '../../data/levelGenerator';

interface WordSearchGameProps {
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

function getWheelNodePos(idx: number, total: number): { x: number; y: number } {
  const angle = (idx / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
  const radius = total >= 7 ? 36.5 : 34.5;
  return {
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius,
  };
}

export function WordSearchGame({ level, onComplete, onSpendHint }: WordSearchGameProps) {
  const levelData = useMemo(() => generateWordSearchLevel(level), [level]);

  const [wheelOrder, setWheelOrder] = useState<string[]>(levelData.wheelLetters);
  const [selectedSlots, setSelectedSlots] = useState<number[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [hintedKeys, setHintedKeys] = useState<string[]>([]);
  const [selectedHintTarget, setSelectedHintTarget] = useState<string | null>(null);
  const [bonusWords, setBonusWords] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pointerPct, setPointerPct] = useState<{ x: number; y: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState('Connect letters in the circle to fill the crossword boxes.');
  const [boxPx, setBoxPx] = useState(42);
  const [shakeWord, setShakeWord] = useState(false);

  const boardStageRef = useRef<HTMLDivElement | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const selectedSlotsRef = useRef<number[]>([]);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const completedRef = useRef(false);

  const setSlots = useCallback((next: number[]) => {
    selectedSlotsRef.current = next;
    setSelectedSlots(next);
  }, []);

  const resetPuzzle = useCallback(() => {
    setWheelOrder([...levelData.wheelLetters]);
    setSlots([]);
    setFoundWords([]);
    setHintedKeys([]);
    setSelectedHintTarget(null);
    setBonusWords([]);
    draggingRef.current = false;
    setDragging(false);
    setPointerPct(null);
    dragMovedRef.current = false;
    completedRef.current = false;
    setShakeWord(false);
    setStatusMsg('Connect letters in the circle to fill the crossword boxes.');
  }, [levelData, setSlots]);

  useEffect(() => {
    resetPuzzle();
  }, [resetPuzzle]);

  // Measure crossword board stage so boxes ALWAYS fit inside viewport with zero scrolling
  useEffect(() => {
    const el = boardStageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const gap = levelData.cols >= 9 || levelData.rows >= 8 ? 4 : 6;
      const availW = Math.max(120, rect.width - 12);
      const availH = Math.max(120, rect.height - 12);
      const rawW = (availW - gap * Math.max(0, levelData.cols - 1)) / Math.max(1, levelData.cols);
      const rawH = (availH - gap * Math.max(0, levelData.rows - 1)) / Math.max(1, levelData.rows);
      const side = Math.floor(Math.min(54, Math.max(24, Math.min(rawW, rawH))));
      setBoxPx(side);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [levelData.cols, levelData.rows]);

  // Map every crossword box coordinate to quick lookup
  const cellMap = useMemo(() => {
    const map = new Map<string, (typeof levelData.cells)[number]>();
    for (const c of levelData.cells) {
      map.set(c.key, c);
    }
    return map;
  }, [levelData.cells]);

  // Any cell belonging to a found word OR explicitly hinted is revealed
  const solvedCellKeys = useMemo(() => {
    const set = new Set<string>();
    for (const entry of levelData.entries) {
      if (foundWords.includes(entry.word)) {
        for (const k of entry.cellKeys) set.add(k);
      }
    }
    return set;
  }, [foundWords, levelData.entries]);

  const revealedCellKeys = useMemo(() => {
    const set = new Set<string>(solvedCellKeys);
    for (const k of hintedKeys) set.add(k);
    return set;
  }, [hintedKeys, solvedCellKeys]);

  const score = useMemo(
    () =>
      foundWords.reduce((sum, w) => sum + w.length * 50, 0) + bonusWords.length * 30,
    [bonusWords.length, foundWords],
  );

  const checkCompletion = useCallback(
    (nextFound: string[], nextBonus: string[]) => {
      if (nextFound.length === levelData.targetWords.length && !completedRef.current) {
        completedRef.current = true;
        const bonusCoins = nextBonus.length * 5;
        const bonusXp = nextBonus.length * 15;
        const finalScore =
          nextFound.reduce((sum, w) => sum + w.length * 50, 0) +
          nextBonus.length * 30 +
          level * 6;
        window.setTimeout(() => {
          onComplete(
            'word-search',
            finalScore,
            true,
            levelData.tier.coinReward + bonusCoins,
            levelData.tier.gemReward,
            levelData.tier.xpReward + bonusXp,
            nextBonus.length > 0
              ? `Crossword Lv.${level} Cleared! (+${nextBonus.length} Bonus)`
              : `Crossword Lv.${level} Cleared!`,
          );
        }, 560);
      }
    },
    [level, levelData.targetWords.length, levelData.tier, onComplete],
  );

  const submitSlots = useCallback(
    (slotsToCheck: number[]) => {
      if (slotsToCheck.length < 2) {
        setSlots([]);
        return;
      }
      const formed = slotsToCheck.map((idx) => wheelOrder[idx]).join('');
      setSlots([]);

      if (formed.length < 3) {
        setStatusMsg('Connect at least 3 letters from the circle.');
        return;
      }

      if (levelData.targetWords.includes(formed)) {
        if (foundWords.includes(formed)) {
          playSound('tap');
          setStatusMsg(`"${formed}" is already in the crossword!`);
          return;
        }
        playSound('success');
        const nextFound = [...foundWords, formed];
        // Also see if hints completed any additional word automatically
        const autoCompleted = [...nextFound];
        const nextFoundSet = new Set(autoCompleted);
        for (const entry of levelData.entries) {
          if (nextFoundSet.has(entry.word)) continue;
          const allShown = entry.cellKeys.every(
            (k) =>
              hintedKeys.includes(k) ||
              levelData.entries.some((e) => nextFoundSet.has(e.word) && e.cellKeys.includes(k)),
          );
          if (allShown) {
            autoCompleted.push(entry.word);
            nextFoundSet.add(entry.word);
          }
        }
        setFoundWords(autoCompleted);
        setStatusMsg(
          `Filled "${formed}"! (${autoCompleted.length}/${levelData.targetWords.length} words)`,
        );
        checkCompletion(autoCompleted, bonusWords);
        return;
      }

      const isBonus =
        levelData.bonusCandidates.includes(formed) || isRealEnglishWord(formed);
      if (isBonus) {
        if (bonusWords.includes(formed)) {
          playSound('tap');
          setStatusMsg(`"${formed}" is already in your Bonus Words!`);
          return;
        }
        playSound('success');
        const nextBonus = [...bonusWords, formed];
        setBonusWords(nextBonus);
        setStatusMsg(`Bonus Word "${formed}"! (+5 Coins · +15 XP)`);
        return;
      }

      playSound('error');
      setShakeWord(true);
      window.setTimeout(() => setShakeWord(false), 320);
      setStatusMsg(`"${formed}" is not one of this puzzle's words.`);
    },
    [
      bonusWords,
      checkCompletion,
      foundWords,
      hintedKeys,
      levelData.bonusCandidates,
      levelData.entries,
      levelData.targetWords,
      setSlots,
      wheelOrder,
    ],
  );

  const shuffleWheel = useCallback(() => {
    playSound('tap');
    setSlots([]);
    setWheelOrder((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }, [setSlots]);

  const handleHint = () => {
    const unrevealed = levelData.cells.filter((c) => !revealedCellKeys.has(c.key));
    if (unrevealed.length === 0) return;

    if (!onSpendHint()) {
      setStatusMsg('Need 10 Coins to reveal a crossword box.');
      return;
    }

    const chosenCell =
      (selectedHintTarget && !revealedCellKeys.has(selectedHintTarget)
        ? unrevealed.find((c) => c.key === selectedHintTarget)
        : undefined) || unrevealed[0];

    playSound('success');
    const nextHinted = [...hintedKeys, chosenCell.key];
    setHintedKeys(nextHinted);
    setSelectedHintTarget(null);

    // Check if revealing this letter completes a word
    const nextRevealedSet = new Set([...solvedCellKeys, ...nextHinted]);
    const nextFound = [...foundWords];
    for (const entry of levelData.entries) {
      if (!nextFound.includes(entry.word) && entry.cellKeys.every((k) => nextRevealedSet.has(k))) {
        nextFound.push(entry.word);
      }
    }
    if (nextFound.length > foundWords.length) {
      setFoundWords(nextFound);
      setStatusMsg(`Hint completed a crossword word! (${nextFound.length}/${levelData.targetWords.length})`);
      checkCompletion(nextFound, bonusWords);
    } else {
      setStatusMsg(`Revealed letter "${chosenCell.letter}" in the crossword!`);
    }
  };

  // Desktop keyboard typing support (A-Z, Backspace, Enter, Space=Shuffle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (selectedSlotsRef.current.length > 0) {
          setSlots(selectedSlotsRef.current.slice(0, -1));
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedSlotsRef.current.length >= 2) {
          submitSlots(selectedSlotsRef.current);
        }
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        shuffleWheel();
        return;
      }
      if (e.key === 'Escape') {
        if (selectedSlotsRef.current.length > 0) {
          e.stopPropagation();
          setSlots([]);
        }
        return;
      }
      const ch = e.key.toUpperCase();
      if (/^[A-Z]$/.test(ch)) {
        const idx = wheelOrder.findIndex(
          (l, i) => l === ch && !selectedSlotsRef.current.includes(i),
        );
        if (idx !== -1) {
          playSound('tap');
          setSlots([...selectedSlotsRef.current, idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSlots, shuffleWheel, submitSlots, wheelOrder]);

  // Safety blur handler
  useEffect(() => {
    if (!dragging) return;
    const onBlur = () => {
      draggingRef.current = false;
      setDragging(false);
      setPointerPct(null);
      dragMovedRef.current = false;
      setSlots([]);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [dragging, setSlots]);

  const getWheelPct = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = wheelRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const findHitSlot = (px: number, py: number): number | null => {
    let bestIdx: number | null = null;
    let bestDist = 14.5;
    for (let i = 0; i < wheelOrder.length; i++) {
      const pos = getWheelNodePos(i, wheelOrder.length);
      const d = Math.hypot(px - pos.x, py - pos.y);
      if (d <= bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const pt = getWheelPct(e.clientX, e.clientY);
    if (!pt) return;
    setPointerPct(pt);

    const hitIdx = findHitSlot(pt.x, pt.y);
    if (hitIdx === null) return;

    const cur = selectedSlotsRef.current;
    if (cur.length >= 2 && hitIdx === cur[cur.length - 2]) {
      // Allow backtracking smoothly onto previous letter
      dragMovedRef.current = true;
      setSlots(cur.slice(0, -1));
      playSound('tap');
      return;
    }

    if (!cur.includes(hitIdx)) {
      dragMovedRef.current = true;
      setSlots([...cur, hitIdx]);
      playSound('tap');
    }
  };

  const finishWheelDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e && wheelRef.current?.hasPointerCapture?.(e.pointerId)) {
      try {
        wheelRef.current.releasePointerCapture(e.pointerId);
      } catch {
        // ignore release error
      }
    }
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    setPointerPct(null);

    if (dragMovedRef.current && selectedSlotsRef.current.length >= 2) {
      submitSlots(selectedSlotsRef.current);
    }
    dragMovedRef.current = false;
  };

  const currentWord = selectedSlots.map((idx) => wheelOrder[idx]).join('');
  const gapPx = levelData.cols >= 9 || levelData.rows >= 8 ? 4 : 6;
  const letterTextClass =
    boxPx >= 44
      ? 'text-xl sm:text-2xl'
      : boxPx >= 34
        ? 'text-base sm:text-lg'
        : 'text-xs sm:text-sm';

  const polylinePoints = selectedSlots
    .map((idx) => {
      const p = getWheelNodePos(idx, wheelOrder.length);
      return `${p.x},${p.y}`;
    })
    .join(' ');
  const lastSlotPos =
    selectedSlots.length > 0
      ? getWheelNodePos(selectedSlots[selectedSlots.length - 1], wheelOrder.length)
      : null;

  const remainingWordLengths = useMemo(
    () =>
      levelData.entries
        .filter((e) => !foundWords.includes(e.word))
        .map((e) => e.word.length)
        .sort((a, b) => a - b),
    [foundWords, levelData.entries],
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-2 sm:gap-3 lg:gap-5 overflow-hidden">
      {/* Crossword Boxes Stage */}
      <section className="flex-1 min-h-0 lg:col-span-7 flex flex-col gap-1.5 sm:gap-2 overflow-hidden">
        {/* Compact Top Metrics Row */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b bm-border-hairline pb-1.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display font-extrabold text-sm sm:text-base truncate">
              Crossword Grid
            </span>
            <span className="font-mono-num font-bold opacity-80">
              {foundWords.length}/{levelData.targetWords.length} Words
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono-num shrink-0">
            {bonusWords.length > 0 && (
              <span className="font-bold text-amber-400 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Bonus {bonusWords.length}
              </span>
            )}
            <span className="font-bold" style={{ color: 'var(--bm-accent)' }}>
              {score} pts
            </span>
          </div>
        </div>

        {/* Measured Crossword Grid Container — guarantees boxes fit viewport cleanly */}
        <div
          ref={boardStageRef}
          className="flex-1 min-h-0 w-full bm-well rounded-2xl border bm-border-hairline flex items-center justify-center p-2 overflow-hidden"
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${levelData.cols}, ${boxPx}px)`,
              gridTemplateRows: `repeat(${levelData.rows}, ${boxPx}px)`,
              gap: `${gapPx}px`,
            }}
          >
            {Array.from({ length: levelData.rows * levelData.cols }, (_, idx) => {
              const r = Math.floor(idx / levelData.cols);
              const c = idx % levelData.cols;
              const key = `${r},${c}`;
              const cell = cellMap.get(key);

              if (!cell) {
                return <div key={key} aria-hidden="true" />;
              }

              const isSolved = solvedCellKeys.has(key);
              const isRevealed = revealedCellKeys.has(key);
              const isHintSelected = selectedHintTarget === key && !isRevealed;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isRevealed}
                  onClick={() => {
                    if (isRevealed) return;
                    setSelectedHintTarget((prev) => (prev === key ? null : key));
                    setStatusMsg('Box selected — tap Hint (10c) to reveal this letter.');
                  }}
                  aria-label={isRevealed ? `Letter ${cell.letter}` : 'Blank crossword box'}
                  className={`w-full h-full rounded-lg sm:rounded-xl font-display font-extrabold flex items-center justify-center transition-all duration-150 select-none ${letterTextClass} ${
                    isSolved
                      ? 'bg-[var(--bm-accent)] text-[var(--bm-accent-fg)] shadow-md scale-100'
                      : isRevealed
                        ? 'bg-amber-400/20 border-2 border-amber-400 text-amber-300 font-black'
                        : isHintSelected
                          ? 'bg-[var(--bm-surface-alt)] border-2 border-amber-400 ring-2 ring-amber-400/40 cursor-pointer'
                          : 'bg-[var(--bm-surface-alt)] border border-[var(--bm-border)] hover:border-[var(--bm-accent)] cursor-pointer'
                  }`}
                >
                  {isRevealed ? cell.letter : ''}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Circular Letter Wheel & Controls Stage */}
      <section className="shrink-0 lg:h-full lg:col-span-5 flex flex-col items-center justify-between gap-2 sm:gap-3 lg:py-2 overflow-hidden">
        {/* Live Word Preview & Tap Submit Row */}
        <div className="w-full max-w-[340px] shrink-0 flex flex-col items-center gap-1">
          <div className="w-full min-h-[40px] flex items-center justify-center gap-2">
            <div
              className={`min-h-[38px] min-w-[136px] px-4 rounded-xl bm-well border bm-border-hairline flex items-center justify-center font-display text-lg sm:text-xl font-extrabold tracking-[0.2em] transition-transform ${
                shakeWord ? 'translate-x-1 text-rose-400' : ''
              }`}
              style={!shakeWord ? { color: 'var(--bm-accent)' } : undefined}
            >
              {currentWord || 'TRACE WORD'}
            </div>

            {selectedSlots.length >= 2 && (
              <button
                type="button"
                onClick={() => submitSlots(selectedSlots)}
                aria-label="Submit formed word"
                className="bm-btn-accent min-h-[38px] min-w-[38px] px-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline">Go</span>
              </button>
            )}
            {selectedSlots.length >= 1 && (
              <button
                type="button"
                onClick={() => setSlots([])}
                aria-label="Clear traced letters"
                className="bm-control min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-[11px] sm:text-xs opacity-80 truncate max-w-full text-center">
            {statusMsg}
          </p>
        </div>

        {/* Circular Letter Wheel */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 w-full shrink-0">
          {/* Hint Button */}
          <button
            type="button"
            onClick={handleHint}
            title="Reveal a letter box (10 Coins)"
            className="bm-control min-h-[46px] px-3 py-2 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
          >
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span className="font-mono-num text-[10px]">Hint 10c</span>
          </button>

          {/* Main Interactive Letter Circle */}
          <div
            ref={wheelRef}
            onPointerMove={handleWheelPointerMove}
            onPointerUp={finishWheelDrag}
            onPointerCancel={finishWheelDrag}
            className="relative w-[192px] h-[192px] sm:w-[228px] sm:h-[228px] lg:w-[264px] lg:h-[264px] rounded-full bm-well border-2 border-[var(--bm-border)] shadow-2xl touch-none select-none shrink-0"
          >
            {/* Glowing Smooth Connector Path strictly behind nodes */}
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
            >
              {selectedSlots.length >= 2 && (
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="var(--bm-accent)"
                  strokeOpacity="0.85"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {dragging && lastSlotPos && pointerPct && (
                <line
                  x1={lastSlotPos.x}
                  y1={lastSlotPos.y}
                  x2={pointerPct.x}
                  y2={pointerPct.y}
                  stroke="var(--bm-accent)"
                  strokeOpacity="0.65"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              )}
            </svg>

            {/* Center Shuffle Button inside the Circle */}
            <button
              type="button"
              onClick={shuffleWheel}
              aria-label="Shuffle wheel letters"
              title="Shuffle letters (Space)"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bm-control border bm-border-hairline flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition"
            >
              <Shuffle className="w-4 h-4 opacity-85" />
            </button>

            {/* Letter Nodes around Circle Perimeter */}
            {wheelOrder.map((letter, idx) => {
              const pos = getWheelNodePos(idx, wheelOrder.length);
              const isSelected = selectedSlots.includes(idx);

              return (
                <button
                  key={`${idx}-${letter}`}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    try {
                      wheelRef.current?.setPointerCapture?.(e.pointerId);
                    } catch {
                      // ignore capture failure
                    }
                    const pt = getWheelPct(e.clientX, e.clientY);
                    if (pt) setPointerPct(pt);

                    const cur = selectedSlotsRef.current;
                    draggingRef.current = true;
                    setDragging(true);

                    if (!cur.includes(idx)) {
                      dragMovedRef.current = false;
                      setSlots([...cur, idx]);
                      playSound('tap');
                    } else if (cur.length >= 3 && idx === cur[cur.length - 1]) {
                      // Tapping final letter submits in tap mode
                      dragMovedRef.current = true;
                    }
                  }}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  aria-label={`Letter ${letter}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 sm:w-13 sm:h-13 lg:w-14 lg:h-14 rounded-full font-display text-lg sm:text-xl lg:text-2xl font-extrabold flex items-center justify-center transition-transform duration-100 cursor-pointer select-none shadow-md ${
                    isSelected
                      ? 'bg-[var(--bm-accent)] text-[var(--bm-accent-fg)] scale-110 ring-2 ring-white/50'
                      : 'bg-[var(--bm-surface-alt)] text-[var(--bm-text)] border border-[var(--bm-border)] hover:scale-105'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          {/* Reset Level Button */}
          <button
            type="button"
            onClick={resetPuzzle}
            title="Reset puzzle"
            className="bm-control min-h-[46px] px-3 py-2 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="font-mono-num text-[10px]">Reset</span>
          </button>
        </div>

        {/* Desktop Compact Word Hints & Bonus Summary */}
        <div className="hidden lg:flex w-full max-w-[340px] flex-col gap-2 bm-well rounded-2xl p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold opacity-75">Remaining Word Lengths</span>
            <span className="font-mono-num font-bold">
              {remainingWordLengths.length > 0
                ? remainingWordLengths.map((len) => `${len}L`).join(' · ')
                : 'All Solved!'}
            </span>
          </div>
          {bonusWords.length > 0 && (
            <div className="border-t bm-border-hairline pt-2 flex items-center justify-between gap-2">
              <span className="font-semibold text-amber-400 shrink-0">
                Bonus ({bonusWords.length})
              </span>
              <span className="font-mono-num opacity-85 truncate">
                {bonusWords.join(' · ')}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
