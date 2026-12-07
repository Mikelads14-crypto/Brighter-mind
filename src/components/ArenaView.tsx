import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Coins,
  Copy,
  Gem,
  MessageSquare,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar';
import { MusicBar } from './MusicBar';
import { Chess3DGame, type ChessSyncedState, type PieceColor } from './games/Chess3DGame';
import { LudoGame, type LudoColor, type LudoSyncedState } from './games/LudoGame';
import { Monopoly3DGame, type MonopolySyncedState } from './games/Monopoly3DGame';
import { Scrabble3DGame, type ScrabbleSyncedState } from './games/Scrabble3DGame';
import { useApp } from '../context/AppContext';
import { playSound } from '../data/gamesContent';
import type { ArenaMode } from '../types/app';

interface OnlinePlayer {
  clientId: string;
  displayName: string;
  profilePicture?: string;
  theme: string;
  xp: number;
  inRoom: boolean;
}

interface OpenRoomSummary {
  code: string;
  mode: ArenaMode;
  hostName: string;
  playerCount: number;
  maxPlayers?: number;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

interface RoomPlayerState {
  clientId: string;
  displayName: string;
  score: number;
  foundWordsCount: number;
  foundWords: string[];
}

interface ActiveRoomState {
  code: string;
  mode: ArenaMode;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  hostClientId?: string;
  minPlayers?: number;
  maxPlayers?: number;
  players: RoomPlayerState[];
  roundIndex: number;
  totalRounds: number;
  currentRound: {
    kind: ArenaMode;
    scrambled?: string;
    hint?: string;
    length?: number;
    prompt?: string;
    options?: Array<string | number>;
    question?: string;
    category?: string;
  } | null;
  roundWinnerId: string | null;
  swipeGrid: string[];
  swipeEndsAt: number;
  boardState?: unknown;
  winnerId: string | null;
}

interface IncomingInvite {
  roomCode: string;
  fromName: string;
  mode: ArenaMode;
}

const MODE_NAMES: Record<ArenaMode, string> = {
  'word-scramble': 'Word Unscramble Duel (2P)',
  'math-sprint': 'Math Sprint Duel (2P)',
  'trivia-duel': 'Science & Riddle Showdown (2P)',
  'word-swipe': 'Word Swipe Battle (2P)',
  chess: 'Chess 3D Arena (2P)',
  ludo: 'Ludo Arena (2–4P)',
  scrabble: 'Scrabble 3D (2–4P)',
  monopoly: 'Monopoly 3D (2–5P)',
};

const LUDO_SEAT_COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\uFE0F|\u200D/u;

export function ArenaView() {
  const { user, isOnline, recordGameCompletion, freezeForModeration, t } = useApp();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rewardedRoomRef = useRef<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [myClientId, setMyClientId] = useState<string | null>(null);
  const [players, setPlayers] = useState<OnlinePlayer[]>([]);
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [frozenBanner, setFrozenBanner] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<ArenaMode>('word-scramble');
  const [matchmakingMode, setMatchmakingMode] = useState<ArenaMode | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState<ActiveRoomState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [invite, setInvite] = useState<IncomingInvite | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Active match input states
  const [scrambleInput, setScrambleInput] = useState('');
  const [swipePath, setSwipePath] = useState<number[]>([]);
  const [swipeSecondsLeft, setSwipeSecondsLeft] = useState(45);
  const [practiceBotActive, setPracticeBotActive] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setConnected(false);
      return;
    }
    let closedByUnmount = false;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        socket.send(
          JSON.stringify({
            event: 'auth:identify',
            payload: {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              profilePicture: user.profilePicture,
              theme: user.activeTheme,
              xp: user.xp,
            },
          }),
        );
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { event: string; payload: Record<string, unknown> };
          if (msg.event === 'auth:ack') {
            setMyClientId(String(msg.payload.clientId || ''));
          } else if (msg.event === 'lobby:state') {
            setPlayers((msg.payload.players as OnlinePlayer[]) || []);
            setOpenRooms((msg.payload.openRooms as OpenRoomSummary[]) || []);
            if (Array.isArray(msg.payload.chat)) {
              setChat(msg.payload.chat as ChatMessage[]);
            }
          } else if (msg.event === 'chat:message') {
            setChat((prev) => [...prev.slice(-39), msg.payload as unknown as ChatMessage]);
          } else if (msg.event === 'chat:warning') {
            playSound('error');
            setChatNotice(String(msg.payload.message || 'Emojis are not permitted in chat.'));
          } else if (msg.event === 'moderation:frozen') {
            const reason = String(msg.payload.reason || 'Automatic moderation freeze.');
            setFrozenBanner(reason);
            setRoom(null);
            setMatchmakingMode(null);
            freezeForModeration(reason);
          } else if (msg.event === 'matchmaking:waiting') {
            setMatchmakingMode((msg.payload.mode as ArenaMode) || null);
          } else if (msg.event === 'room:state') {
            setRoom(msg.payload as unknown as ActiveRoomState);
            setMatchmakingMode(null);
            setRoomError(null);
            setScrambleInput('');
          } else if (msg.event === 'room:error') {
            setRoomError(String(msg.payload.message || 'Room error'));
          } else if (msg.event === 'room:feedback') {
            if (msg.payload.correct === false) {
              playSound('error');
            }
          } else if (msg.event === 'invite:received') {
            setInvite(msg.payload as unknown as IncomingInvite);
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (!closedByUnmount) {
          reconnectTimerRef.current = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Re-identify when user name/avatar/theme/xp changes
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          event: 'auth:identify',
          payload: {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            profilePicture: user.profilePicture,
            theme: user.activeTheme,
            xp: user.xp,
          },
        }),
      );
    }
  }, [user.activeTheme, user.displayName, user.email, user.profilePicture, user.uid, user.xp]);

  // Countdown for Word Swipe multiplayer
  useEffect(() => {
    if (!room || room.mode !== 'word-swipe' || room.status !== 'PLAYING') return;
    const t = setInterval(() => {
      const rem = Math.max(0, Math.ceil((room.swipeEndsAt - Date.now()) / 1000));
      setSwipeSecondsLeft(rem);
    }, 300);
    return () => clearInterval(t);
  }, [room]);

  // Award coins & gems when multiplayer match finishes
  useEffect(() => {
    if (!room || room.status !== 'FINISHED' || !myClientId) return;
    const matchKey = `${room.code}-${room.winnerId}`;
    if (rewardedRoomRef.current === matchKey) return;
    rewardedRoomRef.current = matchKey;

    const me = room.players.find((p) => p.clientId === myClientId);
    const won = room.winnerId === myClientId;
    playSound(won ? 'win' : 'success');
    recordGameCompletion({
      gameType: `arena-${room.mode}`,
      score: me?.score ?? 0,
      won,
      coinsEarned: won ? 80 : 35,
      gemsEarned: won ? 6 : 2,
      xpEarned: won ? 160 : 70,
    });
  }, [myClientId, recordGameCompletion, room]);

  const emit = (event: string, payload: Record<string, unknown> = {}) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, payload }));
    }
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    if (EMOJI_PATTERN.test(text)) {
      playSound('error');
      setChatNotice('Emojis are not allowed in Brighter Mind 2026 chat. Text only please.');
      return;
    }
    setChatNotice(null);
    emit('chat:send', { text });
    setChatDraft('');
  };

  if (practiceBotActive) {
    return (
      <PracticeBotMatch
        onExit={() => setPracticeBotActive(false)}
        onComplete={(score, won) =>
          recordGameCompletion({
            gameType: 'arena-practice',
            score,
            won,
            coinsEarned: won ? 45 : 20,
            gemsEarned: won ? 3 : 1,
            xpEarned: won ? 95 : 45,
          })
        }
      />
    );
  }

  // Active Multiplayer Room View
  if (room) {
    const mySeatIdx = Math.max(
      0,
      room.players.findIndex((p) => p.clientId === myClientId),
    );
    const me = room.players.find((p) => p.clientId === myClientId);
    const maxP = room.maxPlayers ?? 2;
    const minP = room.minPlayers ?? 2;
    const isHost = room.hostClientId ? room.hostClientId === myClientId : mySeatIdx === 0;

    const isAdjacent = (a: number, b: number) => {
      const r1 = Math.floor(a / 4);
      const c1 = a % 4;
      const r2 = Math.floor(b / 4);
      const c2 = b % 4;
      return Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1 && a !== b;
    };

    const toggleSwipeTile = (idx: number) => {
      setSwipePath((prev) => {
        if (prev.includes(idx)) return prev;
        if (prev.length === 0 || isAdjacent(prev[prev.length - 1], idx)) {
          playSound('tap');
          return [...prev, idx];
        }
        return prev;
      });
    };

    const submitSwipeWord = () => {
      const word = swipePath.map((i) => room.swipeGrid[i]).join('');
      setSwipePath([]);
      if (word.length >= 3) {
        emit('room:answer', { word });
      }
    };

    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        <div className="bm-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b bm-border-hairline pb-4">
            <div>
              <p className="text-xs opacity-75">
                Room Code: <span className="font-mono-num font-bold">{room.code}</span> ·{' '}
                {MODE_NAMES[room.mode]} · {room.players.length}/{maxP} Players
              </p>
              <h1 className="font-display text-2xl font-extrabold">
                {room.status === 'WAITING'
                  ? `Waiting for Players (${room.players.length}/${maxP})...`
                  : room.status === 'PLAYING'
                    ? room.mode === 'word-swipe'
                      ? `Live Battle · ${swipeSecondsLeft}s left`
                      : room.totalRounds > 0
                        ? `Round ${room.roundIndex + 1} of ${room.totalRounds}`
                        : `Live ${MODE_NAMES[room.mode]}`
                    : 'Match Finished'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MusicBar compact />
              {room.status === 'WAITING' && isHost && room.players.length >= minP && (
                <button
                  type="button"
                  onClick={() => emit('room:start')}
                  className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Match</span>
                </button>
              )}
              {room.status === 'WAITING' && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(room.code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="bm-control min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  emit('room:leave');
                  setRoom(null);
                }}
                className="bm-control min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>

          {/* Scoreboard */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {room.players.map((pl, idx) => (
              <div key={pl.clientId} className="bm-well rounded-2xl p-3.5">
                <p className="text-[11px] opacity-75">
                  {pl.clientId === myClientId ? 'You' : `Seat ${idx + 1}`}
                </p>
                <p className="font-display text-base font-bold truncate">{pl.displayName}</p>
                <p
                  className="font-mono-num text-xl font-bold mt-1"
                  style={pl.clientId === myClientId ? { color: 'var(--bm-accent)' } : undefined}
                >
                  {pl.score} pts
                </p>
              </div>
            ))}
            {room.players.length < maxP &&
              Array.from({ length: maxP - room.players.length }).map((_, emptyIdx) => (
                <div key={`empty-${emptyIdx}`} className="bm-well rounded-2xl p-3.5 opacity-60">
                  <p className="text-[11px] opacity-75">Open Seat</p>
                  <p className="font-display text-base font-bold">Waiting...</p>
                  <p className="font-mono-num text-xl font-bold mt-1">—</p>
                </div>
              ))}
          </div>

          {room.status === 'WAITING' && (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm opacity-85">
                Share room code <strong className="font-mono-num text-lg">{room.code}</strong> with players, or invite someone from the online lobby.
              </p>
              {maxP > 2 && (
                <p className="text-xs opacity-75">
                  {room.players.length < minP
                    ? `Need at least ${minP} players to start.`
                    : isHost
                      ? 'Minimum player count reached — click Start Match anytime or wait for more players.'
                      : 'Minimum player count reached — waiting for room host to start.'}
                </p>
              )}
            </div>
          )}

          {room.status === 'PLAYING' && room.mode === 'word-swipe' && (
            <div className="rounded-3xl bg-slate-50 text-slate-900 border border-slate-200 p-5 flex flex-col items-center space-y-4">
              <div className="w-full max-w-xs min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-sm">
                <span className="font-display text-lg font-bold tracking-widest text-violet-700">
                  {swipePath.map((i) => room.swipeGrid[i]).join('') || '---'}
                </span>
                <span className="font-mono-num text-xs text-slate-500">
                  {me?.foundWordsCount ?? 0} words
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2.5 w-full max-w-xs p-3 rounded-2xl bg-white border border-slate-200 shadow-sm">
                {room.swipeGrid.map((letter, idx) => {
                  const selected = swipePath.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleSwipeTile(idx)}
                      className={`aspect-square rounded-full font-display text-2xl font-extrabold flex items-center justify-center transition cursor-pointer ${
                        selected
                          ? 'bg-violet-600 text-white scale-105 shadow-md'
                          : 'hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 w-full max-w-xs">
                <button
                  type="button"
                  onClick={submitSwipeWord}
                  disabled={swipePath.length < 3}
                  className="flex-1 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm cursor-pointer disabled:opacity-45"
                >
                  Submit Word
                </button>
                <button
                  type="button"
                  onClick={() => setSwipePath([])}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {room.status === 'PLAYING' && room.mode === 'chess' && (
            <Chess3DGame
              onlineColor={(mySeatIdx === 0 ? 'w' : 'b') as PieceColor}
              externalState={(room.boardState as ChessSyncedState | null) || null}
              onSyncState={(next) => {
                const winnerName =
                  next.winner === 'w'
                    ? room.players[0]?.displayName
                    : next.winner === 'b'
                      ? room.players[1]?.displayName
                      : undefined;
                emit('room:board_sync', { boardState: next, winnerName });
              }}
            />
          )}

          {room.status === 'PLAYING' && room.mode === 'ludo' && (
            <LudoGame
              onlineSeatColor={LUDO_SEAT_COLORS[mySeatIdx] || 'red'}
              externalState={(room.boardState as LudoSyncedState | null) || null}
              onSyncState={(next) => {
                const winIdx = next.winner ? LUDO_SEAT_COLORS.indexOf(next.winner) : -1;
                const winnerName = winIdx >= 0 ? room.players[winIdx]?.displayName : undefined;
                emit('room:board_sync', { boardState: next, winnerName });
              }}
            />
          )}

          {room.status === 'PLAYING' && room.mode === 'scrabble' && (
            <Scrabble3DGame
              onlineSeatIdx={mySeatIdx}
              externalState={(room.boardState as ScrabbleSyncedState | null) || null}
              onSyncState={(next) => {
                const winnerName =
                  next.winnerIdx !== null
                    ? room.players[next.winnerIdx]?.displayName
                    : undefined;
                emit('room:board_sync', { boardState: next, winnerName });
              }}
            />
          )}

          {room.status === 'PLAYING' && room.mode === 'monopoly' && (
            <Monopoly3DGame
              onlineSeatIdx={mySeatIdx}
              externalState={(room.boardState as MonopolySyncedState | null) || null}
              onSyncState={(next) => {
                const winnerName =
                  next.winnerId !== null
                    ? room.players[next.winnerId]?.displayName
                    : undefined;
                emit('room:board_sync', { boardState: next, winnerName });
              }}
            />
          )}

          {room.status === 'PLAYING' && room.currentRound && (
            <div className="space-y-5 py-2">
              {room.currentRound.kind === 'word-scramble' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    emit('room:answer', { answer: scrambleInput });
                  }}
                  className="max-w-md mx-auto text-center space-y-4"
                >
                  <p className="text-xs opacity-80">Hint: {room.currentRound.hint}</p>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.25em]">
                    {room.currentRound.scrambled}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={scrambleInput}
                      onChange={(e) => setScrambleInput(e.target.value.toUpperCase())}
                      placeholder="Type unscrambled word..."
                      className="bm-input flex-1 min-h-[46px] px-4 rounded-xl text-center font-display text-lg uppercase tracking-wider focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="bm-btn-accent min-h-[46px] px-5 rounded-xl font-bold text-sm cursor-pointer"
                    >
                      Send
                    </button>
                  </div>
                </form>
              )}

              {room.currentRound.kind === 'math-sprint' && (
                <div className="max-w-md mx-auto text-center space-y-4">
                  <div className="bm-well py-6 rounded-2xl">
                    <p className="font-mono-num text-3xl font-bold">{room.currentRound.prompt}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(room.currentRound.options || []).map((opt, idx) => (
                      <button
                        key={`math-${room.roundIndex}-${idx}-${String(opt)}`}
                        type="button"
                        onClick={() => emit('room:answer', { answer: opt })}
                        className="bm-control min-h-[54px] rounded-xl font-mono-num text-xl font-bold cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {room.currentRound.kind === 'trivia-duel' && (
                <div className="max-w-xl mx-auto space-y-4">
                  <h2 className="font-display text-xl font-bold">{room.currentRound.question}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(room.currentRound.options || []).map((opt, idx) => (
                      <button
                        key={`trivia-${room.roundIndex}-${idx}`}
                        type="button"
                        onClick={() => emit('room:answer', { answer: idx })}
                        className="bm-control min-h-[52px] px-4 py-3 rounded-xl text-left text-sm font-medium cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {room.status === 'FINISHED' && (
            <div className="py-8 text-center space-y-4">
              <h2 className="font-display text-3xl font-extrabold">
                {room.winnerId === 'TIE'
                  ? 'It is a Draw!'
                  : room.winnerId === myClientId
                    ? 'You Won the Duel!'
                    : 'Match Complete'}
              </h2>
              <div className="flex items-center justify-center gap-6 text-sm font-mono-num">
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
                  +{room.winnerId === myClientId ? 80 : 35} Coins
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />
                  +{room.winnerId === myClientId ? 6 : 2} Gems
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  emit('room:leave');
                  setRoom(null);
                }}
                className="bm-btn-accent min-h-[46px] px-6 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Live Invite Banner */}
      {invite && (
        <div
          className="bm-card-solid rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 border-2"
          style={{ borderColor: 'var(--bm-accent)' }}
        >
          <p className="text-sm font-semibold">
            <strong>{invite.fromName}</strong> invited you to a{' '}
            <strong>{MODE_NAMES[invite.mode]}</strong> (Room {invite.roomCode}).
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                emit('room:join', { roomCode: invite.roomCode });
                setInvite(null);
              }}
              className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              Accept & Join
            </button>
            <button
              type="button"
              onClick={() => setInvite(null)}
              aria-label="Dismiss invite"
              className="bm-control min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Arena Header */}
      <div className="bm-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs opacity-85">
            <span
              className={`w-2 h-2 rounded-full ${
                !isOnline ? 'bg-red-500' : connected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>
              {!isOnline
                ? 'Offline Mode — Online Arena Unavailable'
                : connected
                  ? 'Live Server Connected'
                  : 'Reconnecting...'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{isOnline ? `${players.length} Online` : 'Offline'}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Multiplayer Arena & Online Lobby
          </h1>
          <p className="text-sm opacity-85 max-w-2xl">
            {isOnline
              ? 'Create a room, Quick Auto-Match, join by code, or challenge players in 2P–5P live Chess 3D, Ludo, Scrabble 3D, Monopoly 3D & rapid duels.'
              : 'You are currently offline. Live multiplayer rooms and chat are paused, while Practice Match vs Bot and solo games remain playable.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <MusicBar compact />
          <button
            type="button"
            onClick={() => setPracticeBotActive(true)}
            className="bm-btn-accent min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-4 h-4" />
            <span>Practice Match vs Bot</span>
          </button>
        </div>
      </div>

      {/* Matchmaking & Chat Rules Banner */}
      <div className="bm-card rounded-2xl p-4 sm:p-5 space-y-2">
        <div className="flex items-center gap-2 font-display text-sm font-bold">
          <ShieldAlert className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />
          <span>{t('matchmakingRulesTitle')}</span>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs opacity-85">
          <li>1. Quick Auto-Match pairs open lobbies or queues automatically (Chess 2P · Ludo/Scrabble 2–4P · Monopoly 2–5P).</li>
          <li>2. Text-only chat: emojis are blocked automatically in all lobby conversations.</li>
          <li>3. Explicit or abusive language triggers an automatic account freeze for safety.</li>
        </ul>
      </div>

      {frozenBanner && (
        <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{frozenBanner}</span>
        </div>
      )}

      {roomError && (
        <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-sm">
          {roomError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Create / Join Room + Open Rooms */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bm-card rounded-3xl p-6 space-y-5">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Swords className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <span>Create, Auto-Match, or Join</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(MODE_NAMES) as ArenaMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMode(m)}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    selectedMode === m ? 'bm-btn-accent' : 'bm-control'
                  }`}
                >
                  {MODE_NAMES[m]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={!connected}
                onClick={() => emit('room:create', { mode: selectedMode })}
                className="bm-btn-accent min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Create Room
              </button>

              {matchmakingMode ? (
                <button
                  type="button"
                  onClick={() => {
                    emit('matchmaking:leave');
                    setMatchmakingMode(null);
                  }}
                  className="bm-control min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>Searching ({MODE_NAMES[matchmakingMode]}) · Cancel</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => emit('matchmaking:join', { mode: selectedMode })}
                  className="bm-control min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Quick Auto-Match</span>
                </button>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim()) emit('room:join', { roomCode: joinCode.trim() });
                }}
                className="flex-1 min-w-[200px] flex gap-2"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="Enter room code..."
                  className="bm-input flex-1 min-h-[46px] px-3.5 rounded-xl text-sm font-mono-num uppercase focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!connected || !joinCode.trim()}
                  className="bm-control min-h-[46px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Join
                </button>
              </form>
            </div>
          </div>

          <div className="bm-card rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Open Rooms</h2>
            {openRooms.length === 0 ? (
              <p className="text-sm opacity-75">
                No waiting rooms right now. Create one above, click Quick Auto-Match, or invite a player on the right.
              </p>
            ) : (
              <div className="bm-divide-hairline">
                {openRooms.map((r) => (
                  <div key={r.code} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm">
                        {r.hostName} · {MODE_NAMES[r.mode]}
                      </p>
                      <p className="text-xs opacity-75 font-mono-num">
                        Code: {r.code} · {r.playerCount}/{r.maxPlayers ?? 2} Players
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => emit('room:join', { roomCode: r.code })}
                      className="bm-btn-accent min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Join Match
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Online Players & Lobby Chat */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bm-card rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <span>Players Online ({players.length})</span>
            </h2>

            <div className="bm-divide-hairline max-h-56 overflow-y-auto pr-1">
              {players.map((p) => {
                const isMe = p.clientId === myClientId;
                return (
                  <div key={p.clientId} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        profilePicture={p.profilePicture}
                        displayName={p.displayName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {p.displayName} {isMe ? '(You)' : ''}
                        </p>
                        <p className="text-xs opacity-70 font-mono-num">
                          {p.xp} XP · {p.inRoom ? 'In Match' : 'In Lobby'}
                        </p>
                      </div>
                    </div>
                    {!isMe && !p.inRoom && (
                      <button
                        type="button"
                        onClick={() =>
                          emit('room:invite', { targetClientId: p.clientId, mode: selectedMode })
                        }
                        className="bm-control min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer shrink-0"
                      >
                        Invite
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bm-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <MessageSquare className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
                <span>Online Lobby Chat</span>
              </h2>
              <span className="text-[11px] opacity-70">No emojis · Moderated</span>
            </div>

            {chatNotice && (
              <div role="alert" className="bm-error-box rounded-xl px-3 py-2 text-xs">
                {chatNotice}
              </div>
            )}

            <div className="bm-well h-52 overflow-y-auto space-y-2.5 pr-1 rounded-2xl p-3">
              {chat.length === 0 ? (
                <p className="text-xs opacity-65 text-center py-8">
                  Say hello or share a room code to find a match partner (text only).
                </p>
              ) : (
                chat.map((c) => (
                  <div key={c.id} className="text-xs sm:text-sm">
                    <span className="font-bold" style={{ color: 'var(--bm-accent)' }}>
                      {c.senderName}:{' '}
                    </span>
                    <span className="opacity-90 break-words">{c.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendChat} className="flex gap-2">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                maxLength={220}
                placeholder="Write a text-only message..."
                className="bm-input flex-1 min-h-[44px] px-3.5 rounded-xl text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={!connected || !chatDraft.trim()}
                aria-label="Send message"
                className="bm-btn-accent min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Practice Match vs Bot (for solo practice inside 2-Player Arena)
// ---------------------------------------------------------------------------
function PracticeBotMatch({
  onExit,
  onComplete,
}: {
  onExit: () => void;
  onComplete: (score: number, won: boolean) => void;
}) {
  const [round, setRound] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const createRound = () => {
    const a = 6 + Math.floor(Math.random() * 14);
    const b = 3 + Math.floor(Math.random() * 11);
    const ans = a * b;
    const opts = new Set([ans]);
    while (opts.size < 4) {
      opts.add(Math.max(4, ans + (Math.floor(Math.random() * 9) - 4)));
    }
    return {
      prompt: `${a} × ${b} = ?`,
      answer: ans,
      options: Array.from(opts).sort(() => Math.random() - 0.5),
    };
  };

  const [q, setQ] = useState(createRound);

  // Bot answers after 2.6s if user hasn't answered
  useEffect(() => {
    if (finished) return;
    const t = setTimeout(() => {
      setBotScore((s) => s + 100);
      if (round + 1 >= 5) {
        setFinished(true);
      } else {
        setRound((r) => r + 1);
        setQ(createRound());
      }
    }, 2600);
    return () => clearTimeout(t);
  }, [finished, round]);

  useEffect(() => {
    if (finished) {
      onComplete(myScore, myScore >= botScore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const answer = (val: number) => {
    if (finished) return;
    if (val === q.answer) {
      playSound('success');
      setMyScore((s) => s + 140);
    } else {
      playSound('error');
      setBotScore((s) => s + 80);
    }
    if (round + 1 >= 5) {
      setFinished(true);
    } else {
      setRound((r) => r + 1);
      setQ(createRound());
    }
  };

  return (
    <div className="max-w-xl mx-auto bm-card rounded-3xl p-6 sm:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs opacity-75">Practice Match vs Bot · Round {Math.min(5, round + 1)}/5</p>
          <h2 className="font-display text-2xl font-extrabold">Speed Multiplication Duel</h2>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="bm-control min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Exit
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bm-well rounded-2xl p-4">
          <p className="text-xs opacity-75">You</p>
          <p className="font-mono-num text-2xl font-bold" style={{ color: 'var(--bm-accent)' }}>
            {myScore} pts
          </p>
        </div>
        <div className="bm-well rounded-2xl p-4">
          <p className="text-xs opacity-75">Practice Bot</p>
          <p className="font-mono-num text-2xl font-bold">{botScore} pts</p>
        </div>
      </div>

      {finished ? (
        <div className="py-6 text-center space-y-4">
          <h3 className="font-display text-3xl font-extrabold">
            {myScore >= botScore ? 'You Beat the Bot!' : 'Bot Took This Round'}
          </h3>
          <button
            type="button"
            onClick={onExit}
            className="bm-btn-accent min-h-[46px] px-6 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
          >
            Back to Online Lobby
          </button>
        </div>
      ) : (
        <>
          <div className="bm-well py-8 rounded-2xl text-center">
            <p className="font-mono-num text-4xl font-bold">{q.prompt}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {q.options.map((opt, idx) => (
              <button
                key={`bot-${round}-${idx}-${String(opt)}`}
                type="button"
                onClick={() => answer(opt)}
                className="bm-control min-h-[54px] rounded-xl font-mono-num text-xl font-bold cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
