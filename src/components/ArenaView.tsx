import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Wifi,
  WifiOff,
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
import { generateWordSwipeLevel } from '../data/levelGenerator';
import { checkMessageModeration } from '../data/moderation';
import {
  MATH_BANK_SIZE,
  SCIENCE_BANK_SIZE,
  UNSCRAMBLE_BANK_SIZE,
  getMathQuestionAt,
  getScienceQuestionAt,
  getUnscrambleWordAt,
} from '../data/questionBanks';
import {
  auth,
  createFirestoreArenaRoom,
  formatFirestoreErrorMessage,
  joinFirestoreArenaRoom,
  leaveFirestoreArenaRoom,
  sendLobbyMessage,
  sendRoomMessage,
  subscribeToFirestoreArenaRoom,
  subscribeToLobbyMessages,
  subscribeToRoomMessages,
  subscribeToWaitingArenaRooms,
  updateFirestoreArenaRoom,
  upsertArenaPresence,
} from '../firebase';
import type { ArenaMode, FirestoreArenaPlayer, FirestoreArenaRoom } from '../types/app';

interface OnlinePlayer {
  uid?: string;
  clientId: string;
  displayName: string;
  profilePicture?: string;
  theme: string;
  xp: number;
  inRoom: boolean;
  source: 'ws' | 'cloud';
}

interface OpenRoomSummary {
  code: string;
  mode: ArenaMode;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  source: 'ws' | 'cloud';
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
  uid?: string;
  displayName: string;
  score: number;
  foundWordsCount: number;
  foundWords: string[];
  answeredRound?: number;
}

interface RoundView {
  kind: ArenaMode;
  scrambled?: string;
  answer?: string;
  hint?: string;
  length?: number;
  prompt?: string;
  numAnswer?: number;
  options?: Array<string | number>;
  question?: string;
  answerIndex?: number;
  category?: string;
}

interface ActiveRoomState {
  code: string;
  mode: ArenaMode;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  transport: 'ws' | 'cloud';
  hostClientId?: string;
  minPlayers?: number;
  maxPlayers?: number;
  players: RoomPlayerState[];
  roundIndex: number;
  totalRounds: number;
  currentRound: RoundView | null;
  rounds?: RoundView[];
  roundWinnerId: string | null;
  swipeGrid: string[];
  swipeValidWords?: string[];
  swipeEndsAt: number;
  boardState?: unknown;
  chat?: ChatMessage[];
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

function shuffleLetters(word: string): string {
  const letters = word.split('');
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  const joined = letters.join('');
  return joined === word && word.length > 1 ? letters.slice(1).concat(letters[0]).join('') : joined;
}

function buildCloudStartPayload(mode: ArenaMode): {
  rounds: Array<Record<string, unknown>>;
  boardState?: Record<string, unknown>;
} {
  if (mode === 'word-scramble') {
    const picked: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();
    while (picked.length < 5) {
      const idx = Math.floor(Math.random() * UNSCRAMBLE_BANK_SIZE);
      const item = getUnscrambleWordAt(idx);
      if (!seen.has(item.word)) {
        seen.add(item.word);
        picked.push({
          kind: 'word-scramble',
          scrambled: shuffleLetters(item.word),
          answer: item.word,
          hint: item.hint,
          length: item.word.length,
        });
      }
    }
    return { rounds: picked };
  }
  if (mode === 'math-sprint') {
    const picked: Array<Record<string, unknown>> = [];
    const used = new Set<number>();
    while (picked.length < 5) {
      const idx = Math.floor(Math.random() * MATH_BANK_SIZE);
      if (!used.has(idx)) {
        used.add(idx);
        const q = getMathQuestionAt(idx, Math.random);
        picked.push({
          kind: 'math-sprint',
          prompt: q.prompt,
          numAnswer: q.answer,
          options: q.options,
        });
      }
    }
    return { rounds: picked };
  }
  if (mode === 'trivia-duel') {
    const picked: Array<Record<string, unknown>> = [];
    const used = new Set<number>();
    while (picked.length < 5) {
      const idx = Math.floor(Math.random() * SCIENCE_BANK_SIZE);
      if (!used.has(idx)) {
        used.add(idx);
        const q = getScienceQuestionAt(idx, Math.random);
        picked.push({
          kind: 'trivia-duel',
          question: q.prompt,
          options: q.options,
          answerIndex: q.answerIndex,
          category: 'science',
        });
      }
    }
    return { rounds: picked };
  }
  if (mode === 'word-swipe') {
    const levelSeed = 1 + Math.floor(Math.random() * 45);
    const swipe = generateWordSwipeLevel(levelSeed);
    return {
      rounds: [],
      boardState: {
        swipeGrid: swipe.grid,
        swipeValidWords: swipe.targetWords,
        swipeEndsAt: Date.now() + 45000,
      },
    };
  }
  return { rounds: [] };
}

function mapCloudRoomToActive(cr: FirestoreArenaRoom): ActiveRoomState {
  const statusMap: Record<FirestoreArenaRoom['status'], ActiveRoomState['status']> = {
    waiting: 'WAITING',
    playing: 'PLAYING',
    finished: 'FINISHED',
  };
  const rounds = Array.isArray(cr.rounds) ? (cr.rounds as unknown as RoundView[]) : [];
  const bs = (cr.boardState || {}) as Record<string, unknown>;
  const swipeGrid = Array.isArray(bs.swipeGrid) ? (bs.swipeGrid as string[]) : [];
  const swipeValidWords = Array.isArray(bs.swipeValidWords) ? (bs.swipeValidWords as string[]) : [];
  const swipeEndsAt = typeof bs.swipeEndsAt === 'number' ? bs.swipeEndsAt : 0;

  return {
    code: cr.roomCode,
    mode: cr.mode,
    status: statusMap[cr.status],
    transport: 'cloud',
    hostClientId: cr.hostUid,
    minPlayers: 2,
    maxPlayers: cr.maxPlayers,
    players: cr.players.map((p) => {
      const extra = p as FirestoreArenaPlayer & { foundWords?: string[]; answeredRound?: number };
      const found = Array.isArray(extra.foundWords) ? extra.foundWords : [];
      return {
        clientId: p.uid,
        uid: p.uid,
        displayName: p.name,
        score: p.score,
        foundWordsCount: found.length,
        foundWords: found,
        answeredRound: typeof extra.answeredRound === 'number' ? extra.answeredRound : -1,
      };
    }),
    roundIndex: cr.roundIdx,
    totalRounds: rounds.length,
    currentRound: rounds[cr.roundIdx] || null,
    rounds,
    roundWinnerId: null,
    swipeGrid,
    swipeValidWords,
    swipeEndsAt,
    boardState: cr.mode === 'word-swipe' ? undefined : cr.boardState,
    winnerId: cr.winnerUid ?? null,
  };
}

export function ArenaView() {
  const {
    user,
    isOnline,
    onlinePlayers: fbOnlinePlayers,
    sendArenaInvite,
    recordGameCompletion,
    freezeForModeration,
    t,
  } = useApp();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rewardedRoomRef = useRef<string | null>(null);
  const swipeFinishSentRef = useRef<string | null>(null);

  const [wsConnected, setWsConnected] = useState(false);
  const [myWsClientId, setMyWsClientId] = useState<string | null>(null);
  const [wsPlayers, setWsPlayers] = useState<OnlinePlayer[]>([]);
  const [wsOpenRooms, setWsOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [fbOpenRooms, setFbOpenRooms] = useState<FirestoreArenaRoom[]>([]);
  const [wsChat, setWsChat] = useState<ChatMessage[]>([]);
  const [fbLobbyChat, setFbLobbyChat] = useState<ChatMessage[]>([]);
  const [wsRoomChat, setWsRoomChat] = useState<ChatMessage[]>([]);
  const [fbRoomChat, setFbRoomChat] = useState<ChatMessage[]>([]);

  const [chatDraft, setChatDraft] = useState('');
  const [roomChatDraft, setRoomChatDraft] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [roomChatNotice, setRoomChatNotice] = useState<string | null>(null);
  const [frozenBanner, setFrozenBanner] = useState<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<ArenaMode>('word-scramble');
  const [matchmakingMode, setMatchmakingMode] = useState<ArenaMode | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [wsRoom, setWsRoom] = useState<ActiveRoomState | null>(null);
  const [cloudRoomCode, setCloudRoomCode] = useState<string | null>(null);
  const [cloudRoomData, setCloudRoomData] = useState<FirestoreArenaRoom | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [invite, setInvite] = useState<IncomingInvite | null>(null);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Active match input states
  const [scrambleInput, setScrambleInput] = useState('');
  const [swipePath, setSwipePath] = useState<number[]>([]);
  const [swipeSecondsLeft, setSwipeSecondsLeft] = useState(45);
  const [practiceBotActive, setPracticeBotActive] = useState(false);

  const hasCloudAuth = Boolean(isOnline && auth.currentUser && user.authProvider !== 'guest');
  const effectiveConnected = wsConnected || hasCloudAuth;

  const activeRoom = useMemo<ActiveRoomState | null>(() => {
    if (wsRoom) return wsRoom;
    if (cloudRoomData) return mapCloudRoomToActive(cloudRoomData);
    return null;
  }, [cloudRoomData, wsRoom]);

  const myRoomClientId = useMemo(() => {
    if (activeRoom?.transport === 'cloud') return auth.currentUser?.uid || user.uid;
    return myWsClientId;
  }, [activeRoom?.transport, myWsClientId, user.uid]);

  // WebSocket transport connection (Express preview/server)
  useEffect(() => {
    if (!isOnline) {
      setWsConnected(false);
      return;
    }
    let closedByUnmount = false;
    let failedAttempts = 0;

    const connect = () => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = socket;

        socket.onopen = () => {
          failedAttempts = 0;
          setWsConnected(true);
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
              setMyWsClientId(String(msg.payload.clientId || ''));
            } else if (msg.event === 'lobby:state') {
              const incomingPlayers = ((msg.payload.players as Array<Record<string, unknown>>) || []).map(
                (p) => ({
                  uid: typeof p.uid === 'string' ? p.uid : undefined,
                  clientId: String(p.clientId || ''),
                  displayName: String(p.displayName || 'Player'),
                  profilePicture:
                    typeof p.profilePicture === 'string' ? p.profilePicture : undefined,
                  theme: String(p.theme || 'purple-gold'),
                  xp: Number(p.xp) || 0,
                  inRoom: Boolean(p.inRoom),
                  source: 'ws' as const,
                }),
              );
              setWsPlayers(incomingPlayers);
              const incomingRooms = (
                (msg.payload.openRooms as Array<Record<string, unknown>>) || []
              ).map((r) => ({
                code: String(r.code || ''),
                mode: (r.mode as ArenaMode) || 'word-scramble',
                hostName: String(r.hostName || 'Player'),
                playerCount: Number(r.playerCount) || 1,
                maxPlayers: Number(r.maxPlayers) || 2,
                source: 'ws' as const,
              }));
              setWsOpenRooms(incomingRooms);
              if (Array.isArray(msg.payload.chat)) {
                setWsChat(msg.payload.chat as ChatMessage[]);
              }
            } else if (msg.event === 'chat:message') {
              setWsChat((prev) => [...prev.slice(-39), msg.payload as unknown as ChatMessage]);
            } else if (msg.event === 'room:chat_message') {
              setWsRoomChat((prev) => [...prev.slice(-49), msg.payload as unknown as ChatMessage]);
            } else if (msg.event === 'chat:warning') {
              playSound('error');
              const warning = String(msg.payload.message || 'Emojis are not permitted in chat.');
              setChatNotice(warning);
              setRoomChatNotice(warning);
            } else if (msg.event === 'moderation:frozen') {
              const reason = String(msg.payload.reason || 'Automatic moderation freeze.');
              setFrozenBanner(reason);
              setWsRoom(null);
              setCloudRoomCode(null);
              setCloudRoomData(null);
              setMatchmakingMode(null);
              freezeForModeration(reason);
            } else if (msg.event === 'matchmaking:waiting') {
              setMatchmakingMode((msg.payload.mode as ArenaMode) || null);
            } else if (msg.event === 'room:state') {
              const roomState = msg.payload as unknown as ActiveRoomState;
              roomState.transport = 'ws';
              setWsRoom(roomState);
              if (Array.isArray(roomState.chat)) {
                setWsRoomChat(roomState.chat);
              }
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
          setWsConnected(false);
          if (!closedByUnmount) {
            failedAttempts += 1;
            const delay = Math.min(15000, 2000 * Math.pow(1.4, Math.min(5, failedAttempts)));
            reconnectTimerRef.current = setTimeout(connect, delay);
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Firestore real-time lobby rooms & lobby chat (works on Netlify and cross-device)
  useEffect(() => {
    if (!hasCloudAuth) {
      setFbOpenRooms([]);
      setFbLobbyChat([]);
      return;
    }
    const unsubRooms = subscribeToWaitingArenaRooms(setFbOpenRooms);
    const unsubLobbyChat = subscribeToLobbyMessages((msgs) => {
      setFbLobbyChat(
        msgs.map((m) => ({
          id: m.id,
          senderId: m.senderUid,
          senderName: m.senderName,
          text: m.text,
          timestamp: m.timestamp,
        })),
      );
    });
    return () => {
      unsubRooms();
      unsubLobbyChat();
    };
  }, [hasCloudAuth]);

  // Subscribe to active Cloud Room & Cloud Room Chat
  useEffect(() => {
    if (!cloudRoomCode || !hasCloudAuth) {
      setCloudRoomData(null);
      setFbRoomChat([]);
      return;
    }
    const unsubRoom = subscribeToFirestoreArenaRoom(cloudRoomCode, (roomSnap) => {
      if (!roomSnap) {
        setCloudRoomCode(null);
        setCloudRoomData(null);
        setRoomError('This room was closed by the host.');
        return;
      }
      setCloudRoomData(roomSnap);
      setScrambleInput('');
    });
    const unsubMsgs = subscribeToRoomMessages(cloudRoomCode, (msgs) => {
      setFbRoomChat(
        msgs.map((m) => ({
          id: m.id,
          senderId: m.senderUid,
          senderName: m.senderName,
          text: m.text,
          timestamp: m.timestamp,
        })),
      );
    });
    return () => {
      unsubRoom();
      unsubMsgs();
    };
  }, [cloudRoomCode, hasCloudAuth]);

  // Sync user's room presence to Firestore arenaPresence
  useEffect(() => {
    if (!hasCloudAuth || user.accountStopped) return;
    const activeCode = activeRoom?.code || null;
    void upsertArenaPresence(user, Boolean(activeCode), activeCode);
  }, [activeRoom?.code, hasCloudAuth, user]);

  // Re-identify WS when user profile updates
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

  // Merged Players Online (WS + Firestore)
  const mergedPlayers = useMemo<OnlinePlayer[]>(() => {
    const byKey = new Map<string, OnlinePlayer>();
    for (const fp of fbOnlinePlayers) {
      byKey.set(fp.uid, {
        uid: fp.uid,
        clientId: fp.uid,
        displayName: fp.displayName,
        profilePicture: fp.profilePicture,
        theme: fp.theme,
        xp: fp.xp,
        inRoom: fp.inRoom,
        source: 'cloud',
      });
    }
    for (const wp of wsPlayers) {
      const key = wp.uid && !wp.uid.startsWith('guest-') ? wp.uid : wp.clientId;
      byKey.set(key, wp);
    }
    return Array.from(byKey.values());
  }, [fbOnlinePlayers, wsPlayers]);

  // Merged Open Rooms (WS + Firestore)
  const mergedOpenRooms = useMemo<OpenRoomSummary[]>(() => {
    const byCode = new Map<string, OpenRoomSummary>();
    for (const fr of fbOpenRooms) {
      byCode.set(fr.roomCode, {
        code: fr.roomCode,
        mode: fr.mode,
        hostName: fr.players[0]?.name || 'Player',
        playerCount: fr.players.length,
        maxPlayers: fr.maxPlayers,
        source: 'cloud',
      });
    }
    for (const wr of wsOpenRooms) {
      byCode.set(wr.code, wr);
    }
    return Array.from(byCode.values());
  }, [fbOpenRooms, wsOpenRooms]);

  // Merged Lobby Chat (WS + Firestore deduplicated)
  const mergedLobbyChat = useMemo<ChatMessage[]>(() => {
    const combined = [...fbLobbyChat, ...wsChat].sort((a, b) => a.timestamp - b.timestamp);
    const deduped: ChatMessage[] = [];
    for (const item of combined) {
      const dup = deduped.some(
        (existing) =>
          existing.id === item.id ||
          (existing.senderName === item.senderName &&
            existing.text === item.text &&
            Math.abs(existing.timestamp - item.timestamp) < 5000),
      );
      if (!dup) deduped.push(item);
    }
    return deduped.slice(-40);
  }, [fbLobbyChat, wsChat]);

  const activeRoomMessages = useMemo<ChatMessage[]>(() => {
    if (!activeRoom) return [];
    return activeRoom.transport === 'cloud' ? fbRoomChat : wsRoomChat;
  }, [activeRoom, fbRoomChat, wsRoomChat]);

  const emitWs = useCallback((event: string, payload: Record<string, unknown> = {}) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, payload }));
      return true;
    }
    return false;
  }, []);

  const handleJoinRoom = useCallback(
    async (rawCode: string, preferredSource?: 'ws' | 'cloud') => {
      const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode.length < 4) {
        setRoomError('Enter a valid 4+ character room code.');
        return;
      }
      setRoomError(null);
      const isCloudOnly = preferredSource === 'cloud' || !wsConnected;
      if (!isCloudOnly && wsConnected) {
        emitWs('room:join', { roomCode: cleanCode });
        return;
      }
      if (hasCloudAuth) {
        setBusyAction(true);
        try {
          const joined = await joinFirestoreArenaRoom(cleanCode, user);
          setCloudRoomCode(joined.roomCode);
          setCloudRoomData(joined);
          setJoinCode('');
        } catch (err) {
          setRoomError(formatFirestoreErrorMessage(err, 'Unable to join room.'));
        } finally {
          setBusyAction(false);
        }
      } else {
        setRoomError('Sign in with Google or an online account to join cloud rooms.');
      }
    },
    [emitWs, hasCloudAuth, user, wsConnected],
  );

  // Pick up room code invited via NotificationCenter
  useEffect(() => {
    if (!effectiveConnected || activeRoom) return;
    try {
      const pending = sessionStorage.getItem('brightmind_pending_room');
      if (pending) {
        sessionStorage.removeItem('brightmind_pending_room');
        void handleJoinRoom(pending);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeRoom, effectiveConnected, handleJoinRoom]);

  // Countdown for Word Swipe multiplayer (and cloud auto-finish on timer expiry)
  useEffect(() => {
    if (!activeRoom || activeRoom.mode !== 'word-swipe' || activeRoom.status !== 'PLAYING') {
      swipeFinishSentRef.current = null;
      return;
    }
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((activeRoom.swipeEndsAt - Date.now()) / 1000));
      setSwipeSecondsLeft(rem);
      if (
        rem <= 0 &&
        activeRoom.transport === 'cloud' &&
        cloudRoomData &&
        cloudRoomData.status === 'playing' &&
        cloudRoomData.hostUid === user.uid
      ) {
        const finishKey = `${cloudRoomData.roomCode}-${cloudRoomData.rounds?.length ?? 0}`;
        if (swipeFinishSentRef.current === finishKey) return;
        swipeFinishSentRef.current = finishKey;
        const sorted = [...cloudRoomData.players].sort((a, b) => b.score - a.score);
        const tie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
        void updateFirestoreArenaRoom(cloudRoomData.roomCode, {
          status: 'finished',
          winnerUid: tie ? 'TIE' : sorted[0]?.uid || user.uid,
          winnerName: tie ? 'Tie' : sorted[0]?.name || user.displayName,
        }).catch(() => {});
      }
    }, 300);
    return () => clearInterval(timer);
  }, [activeRoom, cloudRoomData, user.displayName, user.uid]);

  // Award coins & gems when multiplayer match finishes
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'FINISHED' || !myRoomClientId) return;
    const matchKey = `${activeRoom.code}-${activeRoom.winnerId}`;
    if (rewardedRoomRef.current === matchKey) return;
    rewardedRoomRef.current = matchKey;

    const me = activeRoom.players.find((p) => p.clientId === myRoomClientId);
    const won = activeRoom.winnerId === myRoomClientId;
    playSound(won ? 'win' : 'success');
    recordGameCompletion({
      gameType: `arena-${activeRoom.mode}`,
      score: me?.score ?? 0,
      won,
      coinsEarned: won ? 130 : 45,
      gemsEarned: won ? 2 : 0,
      xpEarned: won ? 160 : 70,
    });
  }, [activeRoom, myRoomClientId, recordGameCompletion]);

  const handleCreateRoom = async () => {
    setRoomError(null);
    if (wsConnected) {
      emitWs('room:create', { mode: selectedMode });
      return;
    }
    if (!hasCloudAuth) {
      setRoomError('Sign in with Google or an online account to create a room.');
      return;
    }
    setBusyAction(true);
    try {
      const maxP =
        selectedMode === 'ludo' || selectedMode === 'scrabble' || selectedMode === 'monopoly'
          ? 4
          : 2;
      const created = await createFirestoreArenaRoom(user, selectedMode, maxP);
      setCloudRoomCode(created.roomCode);
      setCloudRoomData(created);
    } catch (err) {
      setRoomError(formatFirestoreErrorMessage(err, 'Unable to create room.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleAutoMatch = async () => {
    setRoomError(null);
    if (wsConnected) {
      emitWs('matchmaking:join', { mode: selectedMode });
      return;
    }
    if (!hasCloudAuth) {
      setRoomError('Sign in to use Quick Auto-Match.');
      return;
    }
    const matchingWaiting = fbOpenRooms.find(
      (r) =>
        r.mode === selectedMode &&
        r.status === 'waiting' &&
        r.players.length < r.maxPlayers &&
        !r.memberUids.includes(user.uid),
    );
    if (matchingWaiting) {
      await handleJoinRoom(matchingWaiting.roomCode, 'cloud');
    } else {
      await handleCreateRoom();
    }
  };

  const handleLeaveRoom = async () => {
    if (!activeRoom) return;
    if (activeRoom.transport === 'ws') {
      emitWs('room:leave');
      setWsRoom(null);
      setWsRoomChat([]);
    } else {
      const code = activeRoom.code;
      setCloudRoomCode(null);
      setCloudRoomData(null);
      setFbRoomChat([]);
      await leaveFirestoreArenaRoom(code, user.uid);
    }
  };

  const handleStartCloudRoom = async () => {
    if (!cloudRoomData) return;
    setBusyAction(true);
    try {
      const built = buildCloudStartPayload(cloudRoomData.mode);
      const resetPlayers = cloudRoomData.players.map((p) => ({
        ...p,
        score: 0,
        foundWords: [],
        answeredRound: -1,
      }));
      await updateFirestoreArenaRoom(cloudRoomData.roomCode, {
        status: 'playing',
        roundIdx: 0,
        rounds: built.rounds,
        players: resetPlayers,
        ...(built.boardState ? { boardState: built.boardState } : {}),
      });
    } catch (err) {
      setRoomError(formatFirestoreErrorMessage(err, 'Unable to start match.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleCloudBoardSync = async (
    boardState: Record<string, unknown>,
    winnerSeatIdx?: number,
    winnerName?: string,
  ) => {
    if (!cloudRoomData || cloudRoomData.status === 'finished') return;
    const winPlayer =
      typeof winnerSeatIdx === 'number' && winnerSeatIdx >= 0
        ? cloudRoomData.players[winnerSeatIdx]
        : winnerName
          ? cloudRoomData.players.find((p) => p.name === winnerName)
          : undefined;

    try {
      if (winPlayer) {
        const updatedPlayers = cloudRoomData.players.map((p) =>
          p.uid === winPlayer.uid ? { ...p, score: p.score + 300 } : p,
        );
        await updateFirestoreArenaRoom(cloudRoomData.roomCode, {
          boardState,
          players: updatedPlayers,
          status: 'finished',
          winnerUid: winPlayer.uid,
          winnerName: winPlayer.name,
        });
      } else {
        await updateFirestoreArenaRoom(cloudRoomData.roomCode, { boardState });
      }
    } catch (err) {
      const msg = formatFirestoreErrorMessage(err, 'Unable to sync board state.');
      if (!msg.toLowerCase().includes('permission')) {
        setRoomError(msg);
      }
    }
  };

  const handleCloudAnswer = async (payload: { answer?: string | number; word?: string }) => {
    if (!cloudRoomData || cloudRoomData.status === 'finished' || !activeRoom || activeRoom.status !== 'PLAYING') return;
    const meIdx = cloudRoomData.players.findIndex((p) => p.uid === user.uid);
    if (meIdx < 0) return;

    if (cloudRoomData.mode === 'word-swipe') {
      const word = typeof payload.word === 'string' ? payload.word.trim().toUpperCase() : '';
      const validWords = activeRoom.swipeValidWords || [];
      const mePlayer = activeRoom.players[meIdx];
      if (word.length >= 3 && validWords.includes(word) && !mePlayer.foundWords.includes(word)) {
        const nextPlayers = cloudRoomData.players.map((p, idx) => {
          if (idx !== meIdx) return p;
          const prevWords = Array.isArray((p as FirestoreArenaPlayer & { foundWords?: string[] }).foundWords)
            ? ((p as FirestoreArenaPlayer & { foundWords?: string[] }).foundWords as string[])
            : [];
          return {
            ...p,
            score: p.score + word.length * 25,
            foundWords: [...prevWords, word],
          };
        });
        await updateFirestoreArenaRoom(cloudRoomData.roomCode, { players: nextPlayers }).catch(() => {});
        playSound('success');
      } else {
        playSound('error');
      }
      return;
    }

    const round = activeRoom.currentRound;
    if (!round) return;
    const mePlayer = activeRoom.players[meIdx];
    if (mePlayer.answeredRound === activeRoom.roundIndex) return;

    let isCorrect = false;
    if (round.kind === 'word-scramble') {
      const guess = typeof payload.answer === 'string' ? payload.answer.trim().toUpperCase() : '';
      isCorrect = Boolean(round.answer && guess === round.answer);
      if (!isCorrect) {
        playSound('error');
        return;
      }
    } else if (round.kind === 'math-sprint') {
      const num = Number(payload.answer);
      isCorrect = Number.isFinite(num) && num === round.numAnswer;
    } else if (round.kind === 'trivia-duel') {
      const idx = Number(payload.answer);
      isCorrect = Number.isInteger(idx) && idx === round.answerIndex;
    }

    playSound(isCorrect ? 'success' : 'error');
    const nextPlayers = cloudRoomData.players.map((p, idx) =>
      idx === meIdx
        ? {
            ...p,
            score: p.score + (isCorrect ? 150 : 0),
            answeredRound: activeRoom.roundIndex,
          }
        : p,
    );

    const shouldAdvance =
      round.kind === 'word-scramble' ||
      nextPlayers.every(
        (p) => (p as FirestoreArenaPlayer & { answeredRound?: number }).answeredRound === activeRoom.roundIndex,
      );

    try {
      if (shouldAdvance) {
        if (activeRoom.roundIndex + 1 >= activeRoom.totalRounds) {
          const sorted = [...nextPlayers].sort((a, b) => b.score - a.score);
          const tie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
          await updateFirestoreArenaRoom(cloudRoomData.roomCode, {
            players: nextPlayers,
            status: 'finished',
            winnerUid: tie ? 'TIE' : sorted[0]?.uid || user.uid,
            winnerName: tie ? 'Tie' : sorted[0]?.name || user.displayName,
          });
        } else {
          await updateFirestoreArenaRoom(cloudRoomData.roomCode, {
            players: nextPlayers,
            roundIdx: activeRoom.roundIndex + 1,
          });
        }
      } else {
        await updateFirestoreArenaRoom(cloudRoomData.roomCode, { players: nextPlayers });
      }
    } catch (err) {
      const msg = formatFirestoreErrorMessage(err, 'Unable to update match state.');
      if (!msg.toLowerCase().includes('permission')) {
        setRoomError(msg);
      }
    }
  };

  const handleInvitePlayer = async (target: OnlinePlayer) => {
    setInviteStatus(null);
    if (activeRoom) {
      if (target.uid && hasCloudAuth) {
        const ok = await sendArenaInvite(target.uid, activeRoom.code, MODE_NAMES[activeRoom.mode]);
        setInviteStatus(
          ok
            ? `Invite sent to ${target.displayName} for Room ${activeRoom.code}!`
            : `Could not notify ${target.displayName}.`,
        );
        setTimeout(() => setInviteStatus(null), 3000);
        return;
      }
      setInviteStatus(`Share Room Code ${activeRoom.code} with ${target.displayName}.`);
      setTimeout(() => setInviteStatus(null), 3000);
      return;
    }

    if (wsConnected && target.source === 'ws') {
      emitWs('room:invite', { targetClientId: target.clientId, mode: selectedMode });
      setInviteStatus(`Invited ${target.displayName} to ${MODE_NAMES[selectedMode]}!`);
      setTimeout(() => setInviteStatus(null), 3000);
      return;
    }

    if (hasCloudAuth) {
      setBusyAction(true);
      try {
        const maxP =
          selectedMode === 'ludo' || selectedMode === 'scrabble' || selectedMode === 'monopoly'
            ? 4
            : 2;
        const created = await createFirestoreArenaRoom(user, selectedMode, maxP);
        setCloudRoomCode(created.roomCode);
        setCloudRoomData(created);
        if (target.uid) {
          await sendArenaInvite(target.uid, created.roomCode, MODE_NAMES[selectedMode]);
        }
        setInviteStatus(`Created Room ${created.roomCode} & invited ${target.displayName}!`);
        setTimeout(() => setInviteStatus(null), 3200);
      } catch (err) {
        setRoomError(formatFirestoreErrorMessage(err, 'Unable to send invite.'));
      } finally {
        setBusyAction(false);
      }
    }
  };

  const sendLobbyChatMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    const mod = checkMessageModeration(text);
    if (!mod.ok) {
      playSound('error');
      if (mod.reason === 'explicit') {
        const reason = 'Automatic moderation freeze: explicit chat language';
        setFrozenBanner(reason);
        setChatDraft('');
        await freezeForModeration(reason);
      } else {
        setChatNotice('Emojis are not allowed in chat. Please use text only.');
      }
      return;
    }
    setChatNotice(null);
    setChatDraft('');
    if (wsConnected) {
      emitWs('chat:send', { text });
    }
    if (hasCloudAuth) {
      void sendLobbyMessage(user, text).catch((err) => {
        setChatNotice(formatFirestoreErrorMessage(err, 'Could not send message.'));
      });
    }
  };

  const sendRoomChatMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const text = roomChatDraft.trim();
    if (!text) return;
    const mod = checkMessageModeration(text);
    if (!mod.ok) {
      playSound('error');
      if (mod.reason === 'explicit') {
        const reason = 'Automatic moderation freeze: explicit room chat language';
        setFrozenBanner(reason);
        setRoomChatDraft('');
        await handleLeaveRoom();
        await freezeForModeration(reason);
      } else {
        setRoomChatNotice('Emojis are not allowed in room chat. Please use text only.');
      }
      return;
    }
    setRoomChatNotice(null);
    setRoomChatDraft('');
    if (activeRoom.transport === 'ws') {
      emitWs('room:chat', { text });
    } else if (hasCloudAuth) {
      void sendRoomMessage(activeRoom.code, user, text).catch((err) => {
        setRoomChatNotice(formatFirestoreErrorMessage(err, 'Could not send room message.'));
      });
    }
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
            coinsEarned: won ? 75 : 28,
            gemsEarned: won ? 1 : 0,
            xpEarned: won ? 95 : 45,
          })
        }
      />
    );
  }

  // Active Multiplayer Room View
  if (activeRoom) {
    const mySeatIdx = Math.max(
      0,
      activeRoom.players.findIndex((p) => p.clientId === myRoomClientId),
    );
    const me = activeRoom.players.find((p) => p.clientId === myRoomClientId);
    const maxP = activeRoom.maxPlayers ?? 2;
    const minP = activeRoom.minPlayers ?? 2;
    const isHost = activeRoom.hostClientId
      ? activeRoom.hostClientId === myRoomClientId
      : mySeatIdx === 0;
    const swipeDim = Math.max(4, Math.round(Math.sqrt(activeRoom.swipeGrid.length || 16)));

    const isAdjacent = (a: number, b: number) => {
      const r1 = Math.floor(a / swipeDim);
      const c1 = a % swipeDim;
      const r2 = Math.floor(b / swipeDim);
      const c2 = b % swipeDim;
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
      const word = swipePath.map((i) => activeRoom.swipeGrid[i]).join('');
      setSwipePath([]);
      if (word.length >= 3) {
        if (activeRoom.transport === 'ws') {
          emitWs('room:answer', { word });
        } else {
          void handleCloudAnswer({ word });
        }
      }
    };

    const invitablePlayers = mergedPlayers.filter(
      (p) => p.uid !== user.uid && p.clientId !== myRoomClientId && !p.inRoom,
    );

    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        <div className="bm-card rounded-3xl p-4 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b bm-border-hairline pb-4">
            <div>
              <p className="text-xs opacity-75">
                Room Code: <span className="font-mono-num font-bold">{activeRoom.code}</span> ·{' '}
                {MODE_NAMES[activeRoom.mode]} · {activeRoom.players.length}/{maxP} Players
              </p>
              <h1 className="font-display text-2xl font-extrabold">
                {activeRoom.status === 'WAITING'
                  ? `Waiting for Players (${activeRoom.players.length}/${maxP})...`
                  : activeRoom.status === 'PLAYING'
                    ? activeRoom.mode === 'word-swipe'
                      ? `Live Battle · ${swipeSecondsLeft}s left`
                      : activeRoom.totalRounds > 0
                        ? `Round ${activeRoom.roundIndex + 1} of ${activeRoom.totalRounds}`
                        : `Live ${MODE_NAMES[activeRoom.mode]}`
                    : 'Match Finished'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MusicBar compact />
              {activeRoom.status === 'WAITING' && isHost && activeRoom.players.length >= minP && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => {
                    if (activeRoom.transport === 'ws') emitWs('room:start');
                    else void handleStartCloudRoom();
                  }}
                  className="bm-btn-accent min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Match</span>
                </button>
              )}
              {activeRoom.status === 'WAITING' && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeRoom.code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="bm-control min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>

          {inviteStatus && (
            <div role="status" className="bm-well rounded-xl px-4 py-2.5 text-xs font-semibold text-center">
              {inviteStatus}
            </div>
          )}

          {/* Scoreboard */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {activeRoom.players.map((pl, idx) => (
              <div key={pl.clientId} className="bm-well rounded-2xl p-3.5">
                <p className="text-[11px] opacity-75">
                  {pl.clientId === myRoomClientId ? 'You' : `Seat ${idx + 1}`}
                </p>
                <p className="font-display text-base font-bold truncate">{pl.displayName}</p>
                <p
                  className="font-mono-num text-xl font-bold mt-1"
                  style={pl.clientId === myRoomClientId ? { color: 'var(--bm-accent)' } : undefined}
                >
                  {pl.score} pts
                </p>
              </div>
            ))}
            {activeRoom.players.length < maxP &&
              Array.from({ length: maxP - activeRoom.players.length }).map((_, emptyIdx) => (
                <div key={`empty-${emptyIdx}`} className="bm-well rounded-2xl p-3.5 opacity-60">
                  <p className="text-[11px] opacity-75">Open Seat</p>
                  <p className="font-display text-base font-bold">Waiting...</p>
                  <p className="font-mono-num text-xl font-bold mt-1">—</p>
                </div>
              ))}
          </div>

          {activeRoom.status === 'WAITING' && (
            <div className="py-5 text-center space-y-4">
              <p className="text-sm opacity-85">
                Share room code <strong className="font-mono-num text-lg">{activeRoom.code}</strong>{' '}
                with players, or invite an online player below.
              </p>
              {activeRoom.players.length < minP ? (
                <p className="text-xs opacity-75">Need at least {minP} players to start.</p>
              ) : isHost ? (
                <p className="text-xs opacity-75">
                  Players ready — click Start Match anytime or wait for additional seats.
                </p>
              ) : (
                <p className="text-xs opacity-75">Waiting for the room host to start the match.</p>
              )}

              {invitablePlayers.length > 0 && (
                <div className="bm-well rounded-2xl p-4 text-left space-y-2.5 max-w-xl mx-auto">
                  <p className="text-xs font-bold opacity-85">
                    Invite Online Players ({invitablePlayers.length} available)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {invitablePlayers.slice(0, 8).map((p) => (
                      <button
                        key={p.clientId}
                        type="button"
                        onClick={() => void handleInvitePlayer(p)}
                        className="bm-control min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <PlayerAvatar
                          profilePicture={p.profilePicture}
                          displayName={p.displayName}
                          size="xs"
                        />
                        <span>Invite {p.displayName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeRoom.status === 'PLAYING' && activeRoom.mode === 'word-swipe' && (
            <div className="rounded-3xl bg-slate-50 text-slate-900 border border-slate-200 p-4 sm:p-5 flex flex-col items-center space-y-4">
              <div className="w-full max-w-sm min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between shadow-sm">
                <span className="font-display text-lg font-bold tracking-widest text-violet-700">
                  {swipePath.map((i) => activeRoom.swipeGrid[i]).join('') || '---'}
                </span>
                <span className="font-mono-num text-xs text-slate-500">
                  {me?.foundWordsCount ?? 0} words
                </span>
              </div>

              <div
                className="grid gap-1.5 sm:gap-2 w-full max-w-sm p-3 rounded-2xl bg-white border border-slate-200 shadow-sm"
                style={{ gridTemplateColumns: `repeat(${swipeDim}, minmax(0, 1fr))` }}
              >
                {activeRoom.swipeGrid.map((letter, idx) => {
                  const selected = swipePath.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleSwipeTile(idx)}
                      className={`aspect-square rounded-full font-display font-extrabold flex items-center justify-center transition cursor-pointer ${
                        swipeDim >= 6 ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                      } ${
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

              <div className="flex items-center gap-2 w-full max-w-sm">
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

          {activeRoom.status === 'PLAYING' && activeRoom.mode === 'chess' && (
            <Chess3DGame
              onlineColor={(mySeatIdx === 0 ? 'w' : 'b') as PieceColor}
              externalState={(activeRoom.boardState as ChessSyncedState | null) || null}
              onSyncState={(next) => {
                const winSeat = next.winner === 'w' ? 0 : next.winner === 'b' ? 1 : -1;
                const winPlayer = winSeat >= 0 ? activeRoom.players[winSeat] : undefined;
                if (activeRoom.transport === 'ws') {
                  emitWs('room:board_sync', {
                    boardState: next,
                    winnerClientId: winPlayer?.clientId,
                    winnerSeatIdx: winSeat,
                    winnerName: winPlayer?.displayName,
                  });
                } else {
                  void handleCloudBoardSync(
                    next as unknown as Record<string, unknown>,
                    winSeat,
                    winPlayer?.displayName,
                  );
                }
              }}
            />
          )}

          {activeRoom.status === 'PLAYING' && activeRoom.mode === 'ludo' && (
            <LudoGame
              onlineSeatColor={LUDO_SEAT_COLORS[mySeatIdx] || 'red'}
              externalState={(activeRoom.boardState as LudoSyncedState | null) || null}
              onSyncState={(next) => {
                const winSeat = next.winner ? LUDO_SEAT_COLORS.indexOf(next.winner) : -1;
                const winPlayer = winSeat >= 0 ? activeRoom.players[winSeat] : undefined;
                if (activeRoom.transport === 'ws') {
                  emitWs('room:board_sync', {
                    boardState: next,
                    winnerClientId: winPlayer?.clientId,
                    winnerSeatIdx: winSeat,
                    winnerName: winPlayer?.displayName,
                  });
                } else {
                  void handleCloudBoardSync(
                    next as unknown as Record<string, unknown>,
                    winSeat,
                    winPlayer?.displayName,
                  );
                }
              }}
            />
          )}

          {activeRoom.status === 'PLAYING' && activeRoom.mode === 'scrabble' && (
            <Scrabble3DGame
              onlineSeatIdx={mySeatIdx}
              externalState={(activeRoom.boardState as ScrabbleSyncedState | null) || null}
              onSyncState={(next) => {
                const winSeat = next.winnerIdx !== null ? next.winnerIdx : -1;
                const winPlayer = winSeat >= 0 ? activeRoom.players[winSeat] : undefined;
                if (activeRoom.transport === 'ws') {
                  emitWs('room:board_sync', {
                    boardState: next,
                    winnerClientId: winPlayer?.clientId,
                    winnerSeatIdx: winSeat,
                    winnerName: winPlayer?.displayName,
                  });
                } else {
                  void handleCloudBoardSync(
                    next as unknown as Record<string, unknown>,
                    winSeat,
                    winPlayer?.displayName,
                  );
                }
              }}
            />
          )}

          {activeRoom.status === 'PLAYING' && activeRoom.mode === 'monopoly' && (
            <Monopoly3DGame
              onlineSeatIdx={mySeatIdx}
              externalState={(activeRoom.boardState as MonopolySyncedState | null) || null}
              onSyncState={(next) => {
                const winSeat = next.winnerId !== null ? next.winnerId : -1;
                const winPlayer = winSeat >= 0 ? activeRoom.players[winSeat] : undefined;
                if (activeRoom.transport === 'ws') {
                  emitWs('room:board_sync', {
                    boardState: next,
                    winnerClientId: winPlayer?.clientId,
                    winnerSeatIdx: winSeat,
                    winnerName: winPlayer?.displayName,
                  });
                } else {
                  void handleCloudBoardSync(
                    next as unknown as Record<string, unknown>,
                    winSeat,
                    winPlayer?.displayName,
                  );
                }
              }}
            />
          )}

          {activeRoom.status === 'PLAYING' && activeRoom.currentRound && (
            <div className="space-y-5 py-2">
              {activeRoom.currentRound.kind === 'word-scramble' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (activeRoom.transport === 'ws') {
                      emitWs('room:answer', { answer: scrambleInput });
                    } else {
                      void handleCloudAnswer({ answer: scrambleInput });
                    }
                  }}
                  className="max-w-md mx-auto text-center space-y-4"
                >
                  <p className="text-xs opacity-80">Hint: {activeRoom.currentRound.hint}</p>
                  <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.2em]">
                    {activeRoom.currentRound.scrambled}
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

              {activeRoom.currentRound.kind === 'math-sprint' && (
                <div className="max-w-md mx-auto text-center space-y-4">
                  <div className="bm-well py-6 rounded-2xl">
                    <p className="font-mono-num text-3xl font-bold">
                      {activeRoom.currentRound.prompt}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(activeRoom.currentRound.options || []).map((opt, idx) => (
                      <button
                        key={`math-${activeRoom.roundIndex}-${idx}-${String(opt)}`}
                        type="button"
                        onClick={() => {
                          if (activeRoom.transport === 'ws') {
                            emitWs('room:answer', { answer: opt });
                          } else {
                            void handleCloudAnswer({ answer: opt as number });
                          }
                        }}
                        className="bm-control min-h-[54px] rounded-xl font-mono-num text-xl font-bold cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeRoom.currentRound.kind === 'trivia-duel' && (
                <div className="max-w-xl mx-auto space-y-4">
                  <h2 className="font-display text-xl font-bold">
                    {activeRoom.currentRound.question}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(activeRoom.currentRound.options || []).map((opt, idx) => (
                      <button
                        key={`trivia-${activeRoom.roundIndex}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (activeRoom.transport === 'ws') {
                            emitWs('room:answer', { answer: idx });
                          } else {
                            void handleCloudAnswer({ answer: idx });
                          }
                        }}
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

          {activeRoom.status === 'FINISHED' && (
            <div className="py-8 text-center space-y-4">
              <h2 className="font-display text-3xl font-extrabold">
                {activeRoom.winnerId === 'TIE'
                  ? 'It is a Draw!'
                  : activeRoom.winnerId === myRoomClientId
                    ? 'You Won the Duel!'
                    : 'Match Complete'}
              </h2>
              <div className="flex items-center justify-center gap-6 text-sm font-mono-num">
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />+
                  {activeRoom.winnerId === myRoomClientId ? 80 : 35} Coins
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />+
                  {activeRoom.winnerId === myRoomClientId ? 6 : 2} Gems
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="bm-btn-accent min-h-[46px] px-6 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          )}

          {/* Live In-Room Chat */}
          <div className="border-t bm-border-hairline pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <MessageSquare className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
                <span>Room Chat ({activeRoom.code})</span>
              </h3>
              <span className="text-[11px] opacity-70">Text only · Moderated</span>
            </div>

            {roomChatNotice && (
              <div role="alert" className="bm-error-box rounded-xl px-3 py-2 text-xs">
                {roomChatNotice}
              </div>
            )}

            <div className="bm-well h-36 overflow-y-auto space-y-1.5 rounded-2xl p-3">
              {activeRoomMessages.length === 0 ? (
                <p className="text-xs opacity-65 text-center py-6">
                  Chat with players in this room (text only).
                </p>
              ) : (
                activeRoomMessages.map((c) => (
                  <div key={c.id} className="text-xs sm:text-sm">
                    <span className="font-bold" style={{ color: 'var(--bm-accent)' }}>
                      {c.senderName}:{' '}
                    </span>
                    <span className="opacity-90 break-words">{c.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendRoomChatMsg} className="flex gap-2">
              <input
                type="text"
                value={roomChatDraft}
                onChange={(e) => setRoomChatDraft(e.target.value)}
                maxLength={220}
                placeholder="Send a room message..."
                className="bm-input flex-1 min-h-[44px] px-3.5 rounded-xl text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={!roomChatDraft.trim()}
                aria-label="Send room message"
                className="bm-btn-accent min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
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
                void handleJoinRoom(invite.roomCode);
                setInvite(null);
              }}
              className="bm-btn-accent min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              Accept & Join
            </button>
            <button
              type="button"
              onClick={() => setInvite(null)}
              aria-label="Dismiss invite"
              className="bm-control min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Arena Header */}
      <div className="bm-card rounded-3xl p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs opacity-85">
            {isOnline && effectiveConnected ? (
              <Wifi className="w-4 h-4" style={{ color: 'var(--bm-success-color)' }} />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400" />
            )}
            <span>
              {!isOnline
                ? 'Offline Mode — Online Arena Unavailable'
                : wsConnected && hasCloudAuth
                  ? 'Live WebSocket + Cloud Sync Active'
                  : wsConnected
                    ? 'Live Server Connected'
                    : hasCloudAuth
                      ? 'Cloud Multiplayer Connected'
                      : 'Sign In for Cloud Rooms & Chat'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {isOnline ? `${mergedPlayers.length} Online` : 'Offline'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold">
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
          <li>
            1. Quick Auto-Match pairs open lobbies or queues automatically (Chess 2P · Ludo/Scrabble
            2–4P · Monopoly 2–5P).
          </li>
          <li>2. Text-only chat: emojis are blocked automatically in lobby & room chat.</li>
          <li>3. Explicit or abusive language triggers an automatic account freeze for safety.</li>
        </ul>
      </div>

      {frozenBanner && (
        <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{frozenBanner}</span>
        </div>
      )}

      {inviteStatus && (
        <div role="status" className="bm-card-solid rounded-xl px-4 py-3 text-sm font-semibold text-center">
          {inviteStatus}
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
          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-5">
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
                disabled={!effectiveConnected || busyAction}
                onClick={() => void handleCreateRoom()}
                className="bm-btn-accent min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Create Room
              </button>

              {matchmakingMode ? (
                <button
                  type="button"
                  onClick={() => {
                    emitWs('matchmaking:leave');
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
                  disabled={!effectiveConnected || busyAction}
                  onClick={() => void handleAutoMatch()}
                  className="bm-control min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Quick Auto-Match</span>
                </button>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim()) void handleJoinRoom(joinCode);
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
                  disabled={!effectiveConnected || !joinCode.trim() || busyAction}
                  className="bm-control min-h-[46px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Join
                </button>
              </form>
            </div>
          </div>

          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Open Rooms ({mergedOpenRooms.length})
            </h2>
            {mergedOpenRooms.length === 0 ? (
              <p className="text-sm opacity-75">
                No waiting rooms right now. Create one above, click Quick Auto-Match, or invite a
                player on the right.
              </p>
            ) : (
              <div className="bm-divide-hairline">
                {mergedOpenRooms.map((r) => (
                  <div key={r.code} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {r.hostName} · {MODE_NAMES[r.mode]}
                      </p>
                      <p className="text-xs opacity-75 font-mono-num">
                        Code: {r.code} · {r.playerCount}/{r.maxPlayers} Players
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleJoinRoom(r.code, r.source)}
                      className="bm-btn-accent min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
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
          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5" style={{ color: 'var(--bm-accent)' }} />
              <span>Players Online ({mergedPlayers.length})</span>
            </h2>

            {mergedPlayers.length === 0 ? (
              <p className="text-xs opacity-75 py-4 text-center">
                {isOnline
                  ? 'No other players active at this second — invite friends or start a Practice Match!'
                  : 'Connect to the internet to see live online players.'}
              </p>
            ) : (
              <div className="bm-divide-hairline max-h-56 overflow-y-auto pr-1">
                {mergedPlayers.map((p) => {
                  const isMe =
                    p.clientId === myWsClientId || (Boolean(p.uid) && p.uid === user.uid);
                  return (
                    <div
                      key={`${p.source}-${p.clientId}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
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
                          disabled={!effectiveConnected || busyAction}
                          onClick={() => void handleInvitePlayer(p)}
                          className="bm-control min-h-[40px] px-3 rounded-lg text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Invite
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bm-card rounded-3xl p-5 sm:p-6 space-y-4">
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
              {mergedLobbyChat.length === 0 ? (
                <p className="text-xs opacity-65 text-center py-8">
                  {effectiveConnected
                    ? 'Say hello or share a room code to find a match partner (text only).'
                    : 'Sign in or reconnect to chat in the online lobby.'}
                </p>
              ) : (
                mergedLobbyChat.map((c) => (
                  <div key={c.id} className="text-xs sm:text-sm">
                    <span className="font-bold" style={{ color: 'var(--bm-accent)' }}>
                      {c.senderName}:{' '}
                    </span>
                    <span className="opacity-90 break-words">{c.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendLobbyChatMsg} className="flex gap-2">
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
                disabled={!effectiveConnected || !chatDraft.trim()}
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

  useEffect(() => {
    if (finished) return;
    const timer = setTimeout(() => {
      setBotScore((s) => s + 100);
      if (round + 1 >= 5) {
        setFinished(true);
      } else {
        setRound((r) => r + 1);
        setQ(createRound());
      }
    }, 2600);
    return () => clearTimeout(timer);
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
    <div className="max-w-xl mx-auto bm-card rounded-3xl p-5 sm:p-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs opacity-75">
            Practice Match vs Bot · Round {Math.min(5, round + 1)}/5
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold">
            Speed Multiplication Duel
          </h2>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="bm-control min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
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
            <p className="font-mono-num text-3xl sm:text-4xl font-bold">{q.prompt}</p>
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
