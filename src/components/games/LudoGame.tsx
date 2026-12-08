import { useEffect, useMemo, useState } from 'react';
import { Bot, Dices, RotateCcw, Trophy, Users } from 'lucide-react';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { MusicBar } from '../MusicBar';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';
export type LudoPreset = '1h3b' | '2h2b' | '3h1b' | '4h0b';

export interface LudoSyncedState {
  tokens: Record<LudoColor, number[]>; // -1 yard, 0..50 track steps, 51..55 home stretch, 56 finished
  turnIdx: number;
  dice: number | null;
  hasRolled: boolean;
  winner: LudoColor | null;
  log: string;
}

const LUDO_ORDER: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

const LUDO_META: Record<
  LudoColor,
  { name: string; hex: string; bg: string; startTrack: number }
> = {
  red: { name: 'Red', hex: '#ef4444', bg: 'bg-red-500', startTrack: 0 },
  green: { name: 'Green', hex: '#22c55e', bg: 'bg-emerald-500', startTrack: 13 },
  yellow: { name: 'Yellow', hex: '#eab308', bg: 'bg-amber-400', startTrack: 26 },
  blue: { name: 'Blue', hex: '#3b82f6', bg: 'bg-blue-500', startTrack: 39 },
};

// Outer 52-cell clockwise loop coordinates (row 0..14, col 0..14)
const TRACK_COORDS: Array<[number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const SAFE_GLOBAL_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const HOME_STRETCH_COORDS: Record<LudoColor, Array<[number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const YARD_SLOTS: Record<LudoColor, Array<[number, number]>> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

function getGlobalTrackIndex(color: LudoColor, steps: number): number | null {
  if (steps < 0 || steps > 50) return null;
  return (LUDO_META[color].startTrack + steps) % 52;
}

function getTokenCoord(color: LudoColor, steps: number, tokenIdx: number): [number, number] {
  if (steps < 0) return YARD_SLOTS[color][tokenIdx];
  if (steps <= 50) {
    const g = getGlobalTrackIndex(color, steps)!;
    return TRACK_COORDS[g];
  }
  if (steps <= 55) return HOME_STRETCH_COORDS[color][steps - 51];
  return [7, 7];
}

function createInitialLudoState(): LudoSyncedState {
  return {
    tokens: {
      red: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
      yellow: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
    },
    turnIdx: 0,
    dice: null,
    hasRolled: false,
    winner: null,
    log: 'Red starts! Roll the die to begin.',
  };
}

export function LudoGame({
  level = 1,
  onlineSeatColor,
  externalState,
  onSyncState,
  onComplete,
}: {
  level?: number;
  onlineSeatColor?: LudoColor | null;
  externalState?: LudoSyncedState | null;
  onSyncState?: (next: LudoSyncedState) => void;
  onComplete?: (
    gameType: string,
    score: number,
    won: boolean,
    coins: number,
    gems: number,
    xp: number,
    label: string,
  ) => void;
}) {
  const tier = useMemo(() => getLevelTier(level), [level]);
  const [preset, setPreset] = useState<LudoPreset>('1h3b');
  const [localState, setLocalState] = useState<LudoSyncedState>(createInitialLudoState);
  const [rewarded, setRewarded] = useState(false);

  const state = externalState || localState;
  const isOnline = Boolean(onlineSeatColor && onSyncState);

  const botColors = useMemo(() => {
    if (isOnline) return new Set<LudoColor>();
    if (preset === '1h3b') return new Set<LudoColor>(['green', 'yellow', 'blue']);
    if (preset === '2h2b') return new Set<LudoColor>(['yellow', 'blue']);
    if (preset === '3h1b') return new Set<LudoColor>(['blue']);
    return new Set<LudoColor>();
  }, [isOnline, preset]);

  const activeColor = LUDO_ORDER[state.turnIdx % 4];
  const isMyTurn = !state.winner && (isOnline ? onlineSeatColor === activeColor : !botColors.has(activeColor));

  const commitState = (next: LudoSyncedState) => {
    if (onSyncState) {
      onSyncState(next);
    } else {
      setLocalState(next);
    }
    if (next.winner && !rewarded && onComplete) {
      setRewarded(true);
      const wonByPlayer = isOnline ? next.winner === onlineSeatColor : !botColors.has(next.winner);
      onComplete(
        'ludo',
        wonByPlayer ? 950 : 320,
        wonByPlayer,
        wonByPlayer ? tier.coinReward + 45 : 15,
        wonByPlayer ? tier.gemReward + 2 : 1,
        wonByPlayer ? tier.xpReward + 60 : 30,
        `${LUDO_META[next.winner].name} won the 4-Color Ludo match!`,
      );
    }
  };

  const getMovableTokens = (s: LudoSyncedState, color: LudoColor, roll: number): number[] => {
    const arr = s.tokens[color];
    const indices: number[] = [];
    arr.forEach((pos, idx) => {
      if (pos === -1 && roll === 6) indices.push(idx);
      else if (pos >= 0 && pos + roll <= 56) indices.push(idx);
    });
    return indices;
  };

  const handleRoll = () => {
    if (state.hasRolled || state.winner) return;
    if (!isMyTurn && !botColors.has(activeColor)) return;
    const roll = Math.floor(Math.random() * 6) + 1;
    playSound('tap');
    const movable = getMovableTokens(state, activeColor, roll);
    if (movable.length === 0) {
      const nextTurn = (state.turnIdx + 1) % 4;
      commitState({
        ...state,
        dice: roll,
        hasRolled: false,
        turnIdx: nextTurn,
        log: `${LUDO_META[activeColor].name} rolled ${roll} (no valid moves). ${LUDO_META[LUDO_ORDER[nextTurn]].name}'s turn.`,
      });
    } else {
      commitState({
        ...state,
        dice: roll,
        hasRolled: true,
        log: `${LUDO_META[activeColor].name} rolled ${roll}! Choose a highlighted token.`,
      });
    }
  };

  const handleMoveToken = (color: LudoColor, tokenIdx: number) => {
    if (!state.hasRolled || state.dice === null || color !== activeColor || state.winner) return;
    const movable = getMovableTokens(state, color, state.dice);
    if (!movable.includes(tokenIdx)) return;

    const roll = state.dice;
    const nextTokens: Record<LudoColor, number[]> = {
      red: [...state.tokens.red],
      green: [...state.tokens.green],
      yellow: [...state.tokens.yellow],
      blue: [...state.tokens.blue],
    };

    const curPos = nextTokens[color][tokenIdx];
    const targetPos = curPos === -1 ? 0 : curPos + roll;
    nextTokens[color][tokenIdx] = targetPos;

    let capturedMsg = '';
    let bonusTurn = roll === 6 || targetPos === 56;

    if (targetPos >= 0 && targetPos <= 50) {
      const globalIdx = getGlobalTrackIndex(color, targetPos)!;
      if (!SAFE_GLOBAL_INDICES.has(globalIdx)) {
        for (const opp of LUDO_ORDER) {
          if (opp === color) continue;
          nextTokens[opp] = nextTokens[opp].map((oppPos) => {
            const oppGlobal = getGlobalTrackIndex(opp, oppPos);
            if (oppGlobal === globalIdx) {
              capturedMsg = ` Captured ${LUDO_META[opp].name}!`;
              bonusTurn = true;
              return -1;
            }
            return oppPos;
          });
        }
      }
    }

    const finishedAll = nextTokens[color].every((p) => p === 56);
    if (finishedAll) {
      playSound('success');
      commitState({
        tokens: nextTokens,
        turnIdx: state.turnIdx,
        dice: roll,
        hasRolled: false,
        winner: color,
        log: `${LUDO_META[color].name} got all 4 tokens home and WINS!`,
      });
      return;
    }

    const nextTurnIdx = bonusTurn ? state.turnIdx : (state.turnIdx + 1) % 4;
    playSound(capturedMsg || targetPos === 56 ? 'success' : 'tap');
    commitState({
      tokens: nextTokens,
      turnIdx: nextTurnIdx,
      dice: null,
      hasRolled: false,
      winner: null,
      log: `${LUDO_META[color].name} moved.${capturedMsg} ${
        bonusTurn
          ? `${LUDO_META[color].name} gets a bonus roll!`
          : `${LUDO_META[LUDO_ORDER[nextTurnIdx]].name}'s turn.`
      }`,
    });
  };

  // Bot turn driver
  useEffect(() => {
    if (isOnline || state.winner || !botColors.has(activeColor)) return;
    const timer = setTimeout(() => {
      if (!state.hasRolled) {
        const roll = Math.floor(Math.random() * 6) + 1;
        const movable = getMovableTokens(state, activeColor, roll);
        if (movable.length === 0) {
          const nextTurn = (state.turnIdx + 1) % 4;
          commitState({
            ...state,
            dice: roll,
            hasRolled: false,
            turnIdx: nextTurn,
            log: `${LUDO_META[activeColor].name} (Bot) rolled ${roll} — no moves.`,
          });
        } else {
          commitState({
            ...state,
            dice: roll,
            hasRolled: true,
            log: `${LUDO_META[activeColor].name} (Bot) rolled ${roll}.`,
          });
        }
      } else if (state.dice !== null) {
        const movable = getMovableTokens(state, activeColor, state.dice);
        if (movable.length > 0) {
          // Pick token prioritizing finish, capture, exiting yard, or furthest ahead
          let chosen = movable[0];
          let bestScore = -1;
          for (const idx of movable) {
            const pos = state.tokens[activeColor][idx];
            const nextPos = pos === -1 ? 0 : pos + state.dice;
            let s = nextPos;
            if (nextPos === 56) s += 200;
            if (pos === -1) s += 90;
            const g = getGlobalTrackIndex(activeColor, nextPos);
            if (g !== null && !SAFE_GLOBAL_INDICES.has(g)) {
              for (const opp of LUDO_ORDER) {
                if (opp === activeColor) continue;
                if (state.tokens[opp].some((op) => getGlobalTrackIndex(opp, op) === g)) s += 150;
              }
            }
            if (s > bestScore) {
              bestScore = s;
              chosen = idx;
            }
          }
          handleMoveToken(activeColor, chosen);
        }
      }
    }, 520);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeColor, botColors, isOnline, state.hasRolled, state.turnIdx, state.winner]);

  const movableList =
    state.hasRolled && state.dice !== null && isMyTurn
      ? getMovableTokens(state, activeColor, state.dice)
      : [];

  const handleReset = () => {
    setRewarded(false);
    commitState(createInitialLudoState());
  };

  // Map board cells to tokens for clean rendering
  const tokensByCell = useMemo(() => {
    const map = new Map<string, Array<{ color: LudoColor; idx: number; pos: number }>>();
    for (const c of LUDO_ORDER) {
      state.tokens[c].forEach((pos, idx) => {
        const [r, col] = getTokenCoord(c, pos, idx);
        const key = `${r}-${col}`;
        const list = map.get(key) || [];
        list.push({ color: c, idx, pos });
        map.set(key, list);
      });
    }
    return map;
  }, [state.tokens]);

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-black text-emerald-300">
            Ludo · Red · Green · Yellow · Blue
          </span>
          {!isOnline && (
            <select
              aria-label="Choose Ludo players and bots"
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value as LudoPreset);
                setRewarded(false);
                setLocalState(createInitialLudoState());
              }}
              className="min-h-[42px] rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white outline-none"
            >
              <option value="1h3b" className="bg-slate-900">1 Human + 3 Bots</option>
              <option value="2h2b" className="bg-slate-900">2 Humans + 2 Bots</option>
              <option value="3h1b" className="bg-slate-900">3 Humans + 1 Bot</option>
              <option value="4h0b" className="bg-slate-900">4 Humans + 0 Bots</option>
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3.5 py-2 text-xs font-bold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Board
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px] items-start">
        {/* 15x15 Ludo Board */}
        <div className="bm-card rounded-2xl border border-white/15 p-2 sm:p-4">
          <div
            className="mx-auto grid w-full aspect-square max-w-[460px] rounded-xl overflow-hidden border-2 border-white/30 bg-slate-950"
            style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
          >
            {Array.from({ length: 15 * 15 }, (_, flat) => {
              const r = Math.floor(flat / 15);
              const c = flat % 15;

              let cellBg = 'bg-slate-100 text-slate-900';
              if (r < 6 && c < 6) cellBg = 'bg-red-600/90';
              else if (r < 6 && c > 8) cellBg = 'bg-emerald-600/90';
              else if (r > 8 && c > 8) cellBg = 'bg-amber-400/95';
              else if (r > 8 && c < 6) cellBg = 'bg-blue-600/90';
              else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) cellBg = 'bg-slate-900 text-amber-300';
              else if (r === 7 && c >= 1 && c <= 5) cellBg = 'bg-red-500/80';
              else if (c === 7 && r >= 1 && r <= 5) cellBg = 'bg-emerald-500/80';
              else if (r === 7 && c >= 9 && c <= 13) cellBg = 'bg-amber-400/80';
              else if (c === 7 && r >= 9 && r <= 13) cellBg = 'bg-blue-500/80';
              else if (r === 6 && c === 1) cellBg = 'bg-red-500';
              else if (r === 1 && c === 8) cellBg = 'bg-emerald-500';
              else if (r === 8 && c === 13) cellBg = 'bg-amber-400';
              else if (r === 13 && c === 6) cellBg = 'bg-blue-500';

              const trackIdx = TRACK_COORDS.findIndex(([tr, tc]) => tr === r && tc === c);
              const isSafeStar = trackIdx !== -1 && SAFE_GLOBAL_INDICES.has(trackIdx);
              const occupants = tokensByCell.get(`${r}-${c}`) || [];

              return (
                <div
                  key={flat}
                  className={`relative border border-black/15 flex items-center justify-center ${cellBg}`}
                >
                  {isSafeStar && occupants.length === 0 && (
                    <span className="text-[9px] sm:text-[10px] font-black text-slate-500">★</span>
                  )}
                  {r === 7 && c === 7 && occupants.length === 0 && (
                    <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                  )}
                  {occupants.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-0.5 z-10">
                      {occupants.map((tok) => {
                        const canClick =
                          tok.color === activeColor &&
                          movableList.includes(tok.idx) &&
                          isMyTurn;
                        return (
                          <button
                            key={`${tok.color}-${tok.idx}`}
                            type="button"
                            disabled={!canClick}
                            onClick={() => handleMoveToken(tok.color, tok.idx)}
                            className={`h-3.5 w-3.5 sm:h-5 sm:w-5 rounded-full border-2 border-white shadow-md transition ${
                              LUDO_META[tok.color].bg
                            } ${
                              canClick
                                ? 'ring-2 ring-white scale-115 shadow-[0_0_8px_rgba(255,255,255,0.9)] cursor-pointer'
                                : 'cursor-default'
                            }`}
                            title={`${LUDO_META[tok.color].name} token ${tok.idx + 1}`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Turn & Dice Panel */}
        <div className="bm-card rounded-2xl border border-white/15 p-4 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider opacity-70">
              <span>Current Turn</span>
              <span>{botColors.has(activeColor) ? <Bot className="w-4 h-4 inline" /> : <Users className="w-4 h-4 inline" />}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-black/30 px-3 py-2.5 border border-white/10">
              <span className={`h-4 w-4 rounded-full ${LUDO_META[activeColor].bg}`} />
              <span className="font-black text-sm text-white">
                {LUDO_META[activeColor].name}
                {botColors.has(activeColor) ? ' (Bot)' : isOnline && onlineSeatColor === activeColor ? ' (You)' : ''}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={!isMyTurn || state.hasRolled || Boolean(state.winner)}
            onClick={handleRoll}
            className="w-full bm-btn-accent min-h-[48px] rounded-xl font-black text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
          >
            <Dices className="w-5 h-5" />
            <span>
              {state.dice !== null ? `Rolled: ${state.dice}` : 'Roll Die'}
            </span>
          </button>

          <p className="text-xs leading-relaxed rounded-xl bg-black/25 p-3 text-white/85">
            {state.log}
          </p>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-65">Home Progress</p>
            {LUDO_ORDER.map((c) => {
              const homeCount = state.tokens[c].filter((p) => p === 56).length;
              return (
                <div key={c} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span className={`h-3 w-3 rounded-full ${LUDO_META[c].bg}`} />
                    {LUDO_META[c].name}
                    {botColors.has(c) ? ' · Bot' : ''}
                  </span>
                  <span className="font-mono font-bold">{homeCount}/4 Home</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
