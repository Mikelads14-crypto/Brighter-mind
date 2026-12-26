import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Grid2x2,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { BOARD_STYLE_OPTIONS } from '../../data/themes';
import { detectSoftwareWebGL, disposeObject3D } from '../../three/runnerModels';
import type { BoardStyleId } from '../../types/app';
import { MusicBar } from '../MusicBar';

export type PieceColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
export type ChessViewMode = '3d-angled' | '3d-top' | '2d-clear';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
  moved?: boolean;
}

export type ChessBoard = Array<ChessPiece | null>; // length 64, row 0 = Black back rank (row 0..7)

export interface ChessSyncedState {
  board: ChessBoard;
  turn: PieceColor;
  status: string;
  winner: PieceColor | 'draw' | null;
  lastMove?: [number, number];
}

export interface ChessHistoryEntry extends ChessSyncedState {
  moveLabel: string;
}

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const UNICODE_PIECES: Record<PieceColor, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const SOLID_GLYPHS: Record<PieceType, string> = {
  K: '♚',
  Q: '♛',
  R: '♜',
  B: '♝',
  N: '♞',
  P: '♟',
};

function createInitialBoard(): ChessBoard {
  const board: ChessBoard = Array(64).fill(null);
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    board[c] = { color: 'b', type: back[c], moved: false };
    board[8 + c] = { color: 'b', type: 'P', moved: false };
    board[48 + c] = { color: 'w', type: 'P', moved: false };
    board[56 + c] = { color: 'w', type: back[c], moved: false };
  }
  return board;
}

function cloneBoard(b: ChessBoard): ChessBoard {
  return b.map((p) => (p ? { ...p } : null));
}

function getPseudoMoves(board: ChessBoard, from: number, includeCastle = true): number[] {
  const piece = board[from];
  if (!piece) return [];
  const r = Math.floor(from / 8);
  const c = from % 8;
  const moves: number[] = [];
  const enemy: PieceColor = piece.color === 'w' ? 'b' : 'w';

  const addRay = (dr: number, dc: number) => {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const idx = nr * 8 + nc;
      const target = board[idx];
      if (!target) {
        moves.push(idx);
      } else {
        if (target.color === enemy) moves.push(idx);
        break;
      }
      nr += dr;
      nc += dc;
    }
  };

  if (piece.type === 'P') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const oneR = r + dir;
    if (oneR >= 0 && oneR < 8 && !board[oneR * 8 + c]) {
      moves.push(oneR * 8 + c);
      const twoR = r + dir * 2;
      if (r === startRow && !board[twoR * 8 + c]) {
        moves.push(twoR * 8 + c);
      }
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (oneR >= 0 && oneR < 8 && nc >= 0 && nc < 8) {
        const cap = board[oneR * 8 + nc];
        if (cap && cap.color === enemy) moves.push(oneR * 8 + nc);
      }
    }
  } else if (piece.type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const target = board[nr * 8 + nc];
        if (!target || target.color === enemy) moves.push(nr * 8 + nc);
      }
    }
  } else if (piece.type === 'B') {
    addRay(-1, -1); addRay(-1, 1); addRay(1, -1); addRay(1, 1);
  } else if (piece.type === 'R') {
    addRay(-1, 0); addRay(1, 0); addRay(0, -1); addRay(0, 1);
  } else if (piece.type === 'Q') {
    addRay(-1, -1); addRay(-1, 1); addRay(1, -1); addRay(1, 1);
    addRay(-1, 0); addRay(1, 0); addRay(0, -1); addRay(0, 1);
  } else if (piece.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const target = board[nr * 8 + nc];
          if (!target || target.color === enemy) moves.push(nr * 8 + nc);
        }
      }
    }
    if (includeCastle && !piece.moved && c === 4) {
      const rowStart = r * 8;
      const ksRook = board[rowStart + 7];
      if (ksRook && ksRook.type === 'R' && !ksRook.moved && !board[rowStart + 5] && !board[rowStart + 6]) {
        moves.push(rowStart + 6);
      }
      const qsRook = board[rowStart];
      if (qsRook && qsRook.type === 'R' && !qsRook.moved && !board[rowStart + 1] && !board[rowStart + 2] && !board[rowStart + 3]) {
        moves.push(rowStart + 2);
      }
    }
  }
  return moves;
}

function isKingInCheck(board: ChessBoard, color: PieceColor): boolean {
  const kingIdx = board.findIndex((p) => p && p.color === color && p.type === 'K');
  if (kingIdx < 0) return true;
  const enemy: PieceColor = color === 'w' ? 'b' : 'w';
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === enemy) {
      if (getPseudoMoves(board, i, false).includes(kingIdx)) return true;
    }
  }
  return false;
}

function applyMoveOnBoard(board: ChessBoard, from: number, to: number): ChessBoard {
  const next = cloneBoard(board);
  const moving = next[from];
  if (!moving) return next;
  next[from] = null;
  const movedPiece: ChessPiece = { ...moving, moved: true };
  // Pawn promotion
  const toRow = Math.floor(to / 8);
  if (movedPiece.type === 'P' && (toRow === 0 || toRow === 7)) {
    movedPiece.type = 'Q';
  }
  // Castling rook shift
  if (moving.type === 'K' && Math.abs((to % 8) - (from % 8)) === 2) {
    const rowStart = Math.floor(from / 8) * 8;
    if (to % 8 === 6) {
      const rook = next[rowStart + 7];
      if (rook) {
        next[rowStart + 5] = { ...rook, moved: true };
        next[rowStart + 7] = null;
      }
    } else if (to % 8 === 2) {
      const rook = next[rowStart];
      if (rook) {
        next[rowStart + 3] = { ...rook, moved: true };
        next[rowStart] = null;
      }
    }
  }
  next[to] = movedPiece;
  return next;
}

function getLegalMoves(board: ChessBoard, from: number): number[] {
  const p = board[from];
  if (!p) return [];
  const pseudo = getPseudoMoves(board, from, true);
  return pseudo.filter((to) => {
    if (p.type === 'K' && Math.abs((to % 8) - (from % 8)) === 2) {
      if (isKingInCheck(board, p.color)) return false;
      const mid = (from + to) / 2;
      if (isKingInCheck(applyMoveOnBoard(board, from, mid), p.color)) return false;
    }
    return !isKingInCheck(applyMoveOnBoard(board, from, to), p.color);
  });
}

function getAllLegalMoves(board: ChessBoard, color: PieceColor): Array<[number, number]> {
  const list: Array<[number, number]> = [];
  for (let i = 0; i < 64; i++) {
    if (board[i]?.color === color) {
      for (const to of getLegalMoves(board, i)) {
        list.push([i, to]);
      }
    }
  }
  return list;
}

function evaluateBoardForBlack(board: ChessBoard): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const r = Math.floor(i / 8);
    const c = i % 8;
    const centerBonus = (3.5 - Math.abs(c - 3.5)) * 4 + (3.5 - Math.abs(r - 3.5)) * 4;
    const val = PIECE_VALUES[p.type] + centerBonus;
    score += p.color === 'b' ? val : -val;
  }
  return score;
}

function pickBotMove(board: ChessBoard): [number, number] | null {
  const blackMoves = getAllLegalMoves(board, 'b');
  if (blackMoves.length === 0) return null;
  let bestScore = -Infinity;
  let bestMove = blackMoves[0];

  for (const [from, to] of blackMoves) {
    const afterBlack = applyMoveOnBoard(board, from, to);
    const whiteReplies = getAllLegalMoves(afterBlack, 'w');
    let worstForBlack = Infinity;
    if (whiteReplies.length === 0) {
      worstForBlack = isKingInCheck(afterBlack, 'w') ? 100000 : 0;
    } else {
      for (const [wFrom, wTo] of whiteReplies.slice(0, 28)) {
        const sc = evaluateBoardForBlack(applyMoveOnBoard(afterBlack, wFrom, wTo));
        if (sc < worstForBlack) worstForBlack = sc;
      }
    }
    const noise = (Math.random() - 0.5) * 4;
    if (worstForBlack + noise > bestScore) {
      bestScore = worstForBlack + noise;
      bestMove = [from, to];
    }
  }
  return bestMove;
}

function computeCapturedPieces(board: ChessBoard): { whiteLost: PieceType[]; blackLost: PieceType[] } {
  const startCounts: Record<PieceType, number> = { P: 8, N: 2, B: 2, R: 2, Q: 1, K: 1 };
  const curW: Record<PieceType, number> = { P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 };
  const curB: Record<PieceType, number> = { P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 };
  for (const p of board) {
    if (!p) continue;
    if (p.color === 'w') curW[p.type]++;
    else curB[p.type]++;
  }
  const order: PieceType[] = ['Q', 'R', 'B', 'N', 'P'];
  const whiteLost: PieceType[] = [];
  const blackLost: PieceType[] = [];
  for (const t of order) {
    for (let i = 0; i < Math.max(0, startCounts[t] - curW[t]); i++) whiteLost.push(t);
    for (let i = 0; i < Math.max(0, startCounts[t] - curB[t]); i++) blackLost.push(t);
  }
  return { whiteLost, blackLost };
}

function createCoordinateStripTexture(
  labels: string[],
  bgHex: string,
  textHex: string,
  horizontal: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = horizontal ? 1024 : 96;
  canvas.height = horizontal ? 96 : 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = textHex;
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    labels.forEach((lbl, idx) => {
      if (horizontal) {
        const x = ((idx + 0.5) / labels.length) * canvas.width;
        ctx.fillText(lbl, x, canvas.height / 2);
      } else {
        const y = ((idx + 0.5) / labels.length) * canvas.height;
        ctx.fillText(lbl, canvas.width / 2, y);
      }
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function build3DChessPiece(piece: ChessPiece, isSelected: boolean): THREE.Group {
  const g = new THREE.Group();
  const isWhite = piece.color === 'w';

  // High-contrast materials so White & Black pieces stay clearly readable on every board style
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfffdf5 : 0x262936,
    roughness: isWhite ? 0.24 : 0.28,
    metalness: isWhite ? 0.08 : 0.32,
    emissive: isSelected ? (isWhite ? 0xf59e0b : 0x38bdf8) : isWhite ? 0x000000 : 0x0f172a,
    emissiveIntensity: isSelected ? 0.28 : isWhite ? 0 : 0.35,
  });

  // Bright collar & rim ring ensure dark pieces pop cleanly against dark squares
  const accentMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xd97706 : 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.72,
    emissive: isWhite ? 0x451a03 : 0x334155,
    emissiveIntensity: isWhite ? 0.1 : 0.35,
  });

  const rimRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.032, 10, 24),
    accentMat,
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.04;
  g.add(rimRing);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.38, 0.15, 22), bodyMat);
  base.position.y = 0.075;
  base.castShadow = true;
  g.add(base);

  if (piece.type === 'P') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.44, 18), bodyMat);
    stem.position.y = 0.34;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 18), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), bodyMat);
    head.position.y = 0.68;
    stem.castShadow = true;
    head.castShadow = true;
    g.add(stem, collar, head);
  } else if (piece.type === 'R') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.6, 18), bodyMat);
    tower.position.y = 0.45;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.16, 8), accentMat);
    crown.position.y = 0.8;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), bodyMat);
    cap.position.y = 0.89;
    tower.castShadow = true;
    g.add(tower, crown, cap);
  } else if (piece.type === 'N') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.29, 0.42, 16), bodyMat);
    body.position.y = 0.36;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.3), bodyMat);
    neck.position.set(0, 0.66, isWhite ? -0.02 : 0.02);
    neck.rotation.x = isWhite ? -0.28 : 0.28;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.28), bodyMat);
    snout.position.set(0, 0.84, isWhite ? -0.16 : 0.16);
    snout.rotation.x = isWhite ? 0.22 : -0.22;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.12), accentMat);
    mane.position.set(0, 0.72, isWhite ? 0.14 : -0.14);
    body.castShadow = true;
    neck.castShadow = true;
    g.add(body, neck, snout, mane);
  } else if (piece.type === 'B') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.29, 0.62, 18), bodyMat);
    body.position.y = 0.46;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 18), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.76;
    const mitre = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.36, 16), bodyMat);
    mitre.position.y = 0.94;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), accentMat);
    tip.position.y = 1.15;
    body.castShadow = true;
    mitre.castShadow = true;
    g.add(body, collar, mitre, tip);
  } else if (piece.type === 'Q') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.31, 0.74, 20), bodyMat);
    body.position.y = 0.52;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.045, 10, 20), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.92;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.16, 10), accentMat);
    crown.position.y = 1.02;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), accentMat);
    orb.position.y = 1.16;
    body.castShadow = true;
    g.add(body, ring, crown, orb);
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.32, 0.82, 20), bodyMat);
    body.position.y = 0.56;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 10, 20), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.97;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.09), accentMat);
    crossV.position.y = 1.16;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.09, 0.09), accentMat);
    crossH.position.y = 1.19;
    body.castShadow = true;
    g.add(body, collar, crossV, crossH);
  }

  g.scale.setScalar(1.08);
  return g;
}

export function Chess3DGame({
  level = 1,
  onlineColor,
  externalState,
  onSyncState,
  onComplete,
}: {
  level?: number;
  onlineColor?: PieceColor | null;
  externalState?: ChessSyncedState | null;
  onSyncState?: (next: ChessSyncedState) => void;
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
  const { user, canUseBoardStyle, selectOrUnlockBoardStyle, setActiveTab } = useApp();
  const tier = useMemo(() => getLevelTier(level), [level]);

  const [vsBot, setVsBot] = useState(true);
  const [viewMode, setViewMode] = useState<ChessViewMode>('3d-angled');
  const [localState, setLocalState] = useState<ChessSyncedState>(() => ({
    board: createInitialBoard(),
    turn: 'w',
    status: 'White moves first. Select any White piece to see legal moves.',
    winner: null,
  }));
  const [history, setHistory] = useState<ChessHistoryEntry[]>(() => [
    {
      board: createInitialBoard(),
      turn: 'w',
      status: 'White moves first. Select any White piece to see legal moves.',
      winner: null,
      moveLabel: 'Start Position',
    },
  ]);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<number | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [rewarded, setRewarded] = useState(false);

  const state = externalState || localState;
  const isOnline = Boolean(onlineColor && onSyncState);
  const isReplaying = !isOnline && replayIndex !== null;
  const displayState: ChessSyncedState = useMemo(() => {
    if (isReplaying && history.length > 0) {
      const clampedIdx = Math.max(0, Math.min(history.length - 1, replayIndex));
      return history[clampedIdx];
    }
    return state;
  }, [history, isReplaying, replayIndex, state]);

  const activeStyleId: BoardStyleId = canUseBoardStyle(user.activeBoardStyle || 'classic-wood')
    ? user.activeBoardStyle || 'classic-wood'
    : 'classic-wood';
  const styleMeta =
    BOARD_STYLE_OPTIONS.find((s) => s.id === activeStyleId) || BOARD_STYLE_OPTIONS[0];

  const mountRef = useRef<HTMLDivElement | null>(null);

  const checkedKingIdx = useMemo(() => {
    if (isKingInCheck(displayState.board, displayState.turn)) {
      return displayState.board.findIndex(
        (p) => p && p.color === displayState.turn && p.type === 'K',
      );
    }
    return -1;
  }, [displayState.board, displayState.turn]);

  const captured = useMemo(() => computeCapturedPieces(displayState.board), [displayState.board]);

  const legalTargets = useMemo(() => {
    if (isReplaying || selectedSquare === null || state.winner) return [];
    const p = state.board[selectedSquare];
    if (!p || p.color !== state.turn) return [];
    if (isOnline && onlineColor !== state.turn) return [];
    if (!isOnline && vsBot && state.turn === 'b') return [];
    return getLegalMoves(state.board, selectedSquare);
  }, [isOnline, isReplaying, onlineColor, selectedSquare, state.board, state.turn, state.winner, vsBot]);

  const commitMove = useCallback(
    (from: number, to: number) => {
      const nextBoard = applyMoveOnBoard(state.board, from, to);
      const nextTurn: PieceColor = state.turn === 'w' ? 'b' : 'w';
      const replies = getAllLegalMoves(nextBoard, nextTurn);
      const inCheck = isKingInCheck(nextBoard, nextTurn);

      let winner: PieceColor | 'draw' | null = null;
      let status = `${nextTurn === 'w' ? 'White' : 'Black'}'s turn.${inCheck ? ' CHECK!' : ''}`;

      if (replies.length === 0) {
        if (inCheck) {
          winner = state.turn;
          status = `Checkmate! ${state.turn === 'w' ? 'White' : 'Black'} wins!`;
        } else {
          winner = 'draw';
          status = 'Stalemate! Draw game.';
        }
      }

      const nextState: ChessSyncedState = {
        board: nextBoard,
        turn: nextTurn,
        status,
        winner,
        lastMove: [from, to],
      };

      const movingPiece = state.board[from];
      const fromCoord = `${FILES[from % 8]}${RANKS[Math.floor(from / 8)]}`;
      const toCoord = `${FILES[to % 8]}${RANKS[Math.floor(to / 8)]}`;
      const glyph = movingPiece ? SOLID_GLYPHS[movingPiece.type] : '';
      const moveLabel = `${state.turn === 'w' ? 'White' : 'Black'} ${glyph} ${fromCoord}→${toCoord}`;

      playSound(winner ? 'success' : 'tap');
      if (onSyncState) {
        onSyncState(nextState);
      } else {
        setLocalState(nextState);
        setHistory((prev) => [...prev, { ...nextState, moveLabel }]);
      }

      if (winner && !rewarded && onComplete) {
        setRewarded(true);
        const won =
          winner === 'draw'
            ? false
            : isOnline
              ? winner === onlineColor
              : vsBot
                ? winner === 'w'
                : true;
        onComplete(
          'chess',
          won ? 1050 : 350,
          won,
          won ? tier.coinReward + 65 : 20,
          won ? tier.gemReward + 1 : 0,
          won ? tier.xpReward + 80 : 40,
          status,
        );
      }
    },
    [isOnline, onComplete, onSyncState, onlineColor, rewarded, state.board, state.turn, tier, vsBot],
  );

  // Bot automatic response as Black (paused while replaying offline history)
  useEffect(() => {
    if (isOnline || isReplaying || !vsBot || state.winner || state.turn !== 'b') return;
    const t = setTimeout(() => {
      const mv = pickBotMove(state.board);
      if (mv) commitMove(mv[0], mv[1]);
    }, 450);
    return () => clearTimeout(t);
  }, [commitMove, isOnline, isReplaying, state.board, state.turn, state.winner, vsBot]);

  // Offline Replay Auto-Play timer
  useEffect(() => {
    if (!isReplaying || !isAutoPlaying) return;
    const id = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev === null || prev >= history.length - 1) {
          setIsAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [history.length, isAutoPlaying, isReplaying]);

  const handleSquareClick = useCallback(
    (idx: number) => {
      if (isReplaying || state.winner) return;
      if (isOnline && onlineColor !== state.turn) return;
      if (!isOnline && vsBot && state.turn === 'b') return;

      if (selectedSquare !== null && legalTargets.includes(idx)) {
        commitMove(selectedSquare, idx);
        setSelectedSquare(null);
        return;
      }

      const clicked = state.board[idx];
      if (clicked && clicked.color === state.turn) {
        setSelectedSquare(idx);
        playSound('tap');
      } else {
        setSelectedSquare(null);
      }
    },
    [
      commitMove,
      isOnline,
      isReplaying,
      legalTargets,
      onlineColor,
      selectedSquare,
      state.board,
      state.turn,
      state.winner,
      vsBot,
    ],
  );

  const handleSquareClickRef = useRef(handleSquareClick);
  handleSquareClickRef.current = handleSquareClick;

  const showing2D = viewMode === '2d-clear' || webglError;

  // 3D WebGL Scene
  useEffect(() => {
    if (showing2D) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const w = Math.max(240, container.clientWidth || 720);
    const h = Math.max(280, container.clientHeight || 500);
    renderer.setSize(w, h);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131b2e');

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 60);
    const isFlipped = onlineColor === 'b';
    if (viewMode === '3d-top') {
      camera.position.set(0, 11.4, isFlipped ? -2.2 : 2.2);
    } else {
      camera.position.set(0, 8.2, isFlipped ? -6.9 : 6.9);
    }
    camera.lookAt(0, 0.1, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Bright studio 3-point lighting so both White and Black pieces have clear edges
    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.15);
    const keyDir = new THREE.DirectionalLight(0xfffbeb, 2.1);
    keyDir.position.set(5, 12, 6);
    keyDir.castShadow = !isSoftwareGl;
    const rimDir = new THREE.DirectionalLight(0xcbd5e1, 1.25);
    rimDir.position.set(-6, 8, -7);
    scene.add(hemi, keyDir, rimDir);

    const boardGroup = new THREE.Group();
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.42, 9.2),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(styleMeta.frameColor),
        roughness: 0.42,
        metalness: 0.3,
      }),
    );
    frameMesh.position.y = -0.23;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    // Coordinate labels on the frame perimeter (a-h / 1-8)
    const coordTextures: THREE.CanvasTexture[] = [];
    const fileLabels = isFlipped ? [...FILES].reverse() : FILES;
    const rankLabels = isFlipped ? [...RANKS].reverse() : RANKS;

    const bottomFileTex = createCoordinateStripTexture(fileLabels, styleMeta.frameColor, '#f8fafc', true);
    const topFileTex = createCoordinateStripTexture(fileLabels, styleMeta.frameColor, '#f8fafc', true);
    const leftRankTex = createCoordinateStripTexture(rankLabels, styleMeta.frameColor, '#f8fafc', false);
    const rightRankTex = createCoordinateStripTexture(rankLabels, styleMeta.frameColor, '#f8fafc', false);
    coordTextures.push(bottomFileTex, topFileTex, leftRankTex, rightRankTex);

    const horizStripGeo = new THREE.PlaneGeometry(8.0, 0.46);
    horizStripGeo.rotateX(-Math.PI / 2);
    const vertStripGeo = new THREE.PlaneGeometry(0.46, 8.0);
    vertStripGeo.rotateX(-Math.PI / 2);

    const bottomStrip = new THREE.Mesh(
      horizStripGeo,
      new THREE.MeshBasicMaterial({ map: bottomFileTex }),
    );
    bottomStrip.position.set(0, -0.015, isFlipped ? -4.28 : 4.28);
    const topStrip = new THREE.Mesh(
      horizStripGeo,
      new THREE.MeshBasicMaterial({ map: topFileTex }),
    );
    topStrip.position.set(0, -0.015, isFlipped ? 4.28 : -4.28);
    const leftStrip = new THREE.Mesh(
      vertStripGeo,
      new THREE.MeshBasicMaterial({ map: leftRankTex }),
    );
    leftStrip.position.set(isFlipped ? 4.28 : -4.28, -0.015, 0);
    const rightStrip = new THREE.Mesh(
      vertStripGeo,
      new THREE.MeshBasicMaterial({ map: rightRankTex }),
    );
    rightStrip.position.set(isFlipped ? -4.28 : 4.28, -0.015, 0);
    boardGroup.add(bottomStrip, topStrip, leftStrip, rightStrip);

    const lightMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.lightSquare),
      roughness: 0.42,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.darkSquare),
      roughness: 0.42,
    });
    const selMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.accentHex),
      emissive: new THREE.Color(styleMeta.accentHex),
      emissiveIntensity: 0.55,
    });
    const lastMoveMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfacc15,
      emissiveIntensity: 0.35,
    });
    const checkMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.65,
    });
    const legalDotMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.7,
    });
    const captureRingMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.7,
    });

    const sqGeo = new THREE.BoxGeometry(0.98, 0.08, 0.98);
    const dotGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20);
    const capRingGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    capRingGeo.rotateX(-Math.PI / 2);

    const lastFrom = displayState.lastMove?.[0];
    const lastTo = displayState.lastMove?.[1];

    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8);
      const c = i % 8;
      const isDark = (r + c) % 2 === 1;
      const isSel = selectedSquare === i && !isReplaying;
      const isLegal = legalTargets.includes(i);
      const isLast = i === lastFrom || i === lastTo;
      const isChecked = i === checkedKingIdx;

      const mat = isChecked
        ? checkMat
        : isSel
          ? selMat
          : isLast
            ? lastMoveMat
            : isDark
              ? darkMat
              : lightMat;

      const sq = new THREE.Mesh(sqGeo, mat);
      sq.position.set(c - 3.5, 0, r - 3.5);
      sq.receiveShadow = true;
      sq.userData = { squareIdx: i };
      boardGroup.add(sq);

      const piece = displayState.board[i];
      if (isLegal) {
        const indicator = new THREE.Mesh(
          piece ? capRingGeo : dotGeo,
          piece ? captureRingMat : legalDotMat,
        );
        indicator.position.set(c - 3.5, 0.055, r - 3.5);
        indicator.userData = { squareIdx: i };
        boardGroup.add(indicator);
      }

      if (piece) {
        const p3d = build3DChessPiece(piece, isSel);
        p3d.position.set(c - 3.5, 0.04, r - 3.5);
        p3d.traverse((obj) => {
          obj.userData = { squareIdx: i };
        });
        boardGroup.add(p3d);
      }
    }

    scene.add(boardGroup);
    renderer.render(scene, camera);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(boardGroup.children, true);
      const hitWithIdx = hits.find((hit) => typeof hit.object.userData?.squareIdx === 'number');
      if (hitWithIdx) {
        handleSquareClickRef.current(hitWithIdx.object.userData.squareIdx as number);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(280, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      disposeObject3D(boardGroup);
      sqGeo.dispose();
      dotGeo.dispose();
      capRingGeo.dispose();
      horizStripGeo.dispose();
      vertStripGeo.dispose();
      coordTextures.forEach((t) => t.dispose());
      lightMat.dispose();
      darkMat.dispose();
      selMat.dispose();
      lastMoveMat.dispose();
      checkMat.dispose();
      legalDotMat.dispose();
      captureRingMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [
    checkedKingIdx,
    displayState.board,
    displayState.lastMove,
    isReplaying,
    legalTargets,
    onlineColor,
    selectedSquare,
    showing2D,
    styleMeta,
    viewMode,
  ]);

  const handleReset = () => {
    setRewarded(false);
    setSelectedSquare(null);
    setReplayIndex(null);
    setIsAutoPlaying(false);
    const fresh: ChessSyncedState = {
      board: createInitialBoard(),
      turn: 'w',
      status: 'White moves first. Select any White piece to see legal moves.',
      winner: null,
    };
    if (onSyncState) {
      onSyncState(fresh);
    } else {
      setLocalState(fresh);
      setHistory([{ ...fresh, moveLabel: 'Start Position' }]);
    }
  };

  const renderRows = useMemo(() => {
    const rows = [0, 1, 2, 3, 4, 5, 6, 7];
    return onlineColor === 'b' ? rows.reverse() : rows;
  }, [onlineColor]);

  const renderCols = useMemo(() => {
    const cols = [0, 1, 2, 3, 4, 5, 6, 7];
    return onlineColor === 'b' ? cols.reverse() : cols;
  }, [onlineColor]);

  const lastFrom = displayState.lastMove?.[0];
  const lastTo = displayState.lastMove?.[1];

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-400">
            <Crown className="w-3.5 h-3.5" />
            Chess ({isOnline ? `Online · ${onlineColor === 'w' ? 'White' : 'Black'}` : vsBot ? 'vs Smart Bot' : '2P Local'})
          </span>

          {!isOnline && (
            <button
              type="button"
              onClick={() => setVsBot((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              {vsBot ? <Bot className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
              {vsBot ? 'vs Bot' : '2 Players'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bm-well inline-flex items-center gap-1 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setWebglError(false);
                setViewMode('3d-angled');
              }}
              className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                viewMode === '3d-angled' && !webglError ? 'bm-btn-accent' : 'opacity-80 hover:opacity-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              3D
            </button>
            <button
              type="button"
              onClick={() => {
                setWebglError(false);
                setViewMode('3d-top');
              }}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                viewMode === '3d-top' && !webglError ? 'bm-btn-accent' : 'opacity-80 hover:opacity-100'
              }`}
            >
              3D Top
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d-clear')}
              className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                showing2D ? 'bm-btn-accent' : 'opacity-80 hover:opacity-100'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              Clear 2D
            </button>
          </div>

          <select
            aria-label="Chess Board Style"
            value={activeStyleId}
            onChange={(e) => {
              const id = e.target.value as BoardStyleId;
              if (canUseBoardStyle(id)) {
                selectOrUnlockBoardStyle(id);
              } else {
                setActiveTab('shop');
              }
            }}
            className="bm-input min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-bold outline-none"
          >
            {BOARD_STYLE_OPTIONS.map((st) => {
              const unlocked = canUseBoardStyle(st.id);
              return (
                <option key={st.id} value={st.id} className="bg-slate-900 text-white">
                  {st.name} {unlocked ? '' : '(Shop)'}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Match
          </button>

          {!isOnline && history.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (isReplaying) {
                  setReplayIndex(null);
                  setIsAutoPlaying(false);
                } else {
                  setSelectedSquare(null);
                  setReplayIndex(0);
                  setIsAutoPlaying(false);
                }
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                isReplaying ? 'bm-btn-accent' : 'bm-control'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              {isReplaying ? 'Exit Replay' : `Replay (${history.length - 1})`}
            </button>
          )}
        </div>
      </div>

      {/* Offline Replay Playback Controls */}
      {!isOnline && isReplaying && (
        <div className="bm-card-solid rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold">
            <span className="font-mono-num font-bold" style={{ color: 'var(--bm-accent)' }}>
              Move {replayIndex} / {history.length - 1}
            </span>
            <span className="mx-2 opacity-50">·</span>
            <span>{history[replayIndex ?? 0]?.moveLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={(replayIndex ?? 0) <= 0}
              onClick={() => {
                setIsAutoPlaying(false);
                setReplayIndex(0);
              }}
              aria-label="First move"
              className="min-h-[36px] min-w-[36px] rounded-lg bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={(replayIndex ?? 0) <= 0}
              onClick={() => {
                setIsAutoPlaying(false);
                setReplayIndex((i) => Math.max(0, (i ?? 0) - 1));
              }}
              aria-label="Previous move"
              className="min-h-[36px] min-w-[36px] rounded-lg bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if ((replayIndex ?? 0) >= history.length - 1) {
                  setReplayIndex(0);
                  setIsAutoPlaying(true);
                } else {
                  setIsAutoPlaying((p) => !p);
                }
              }}
              className="min-h-[36px] px-3 rounded-lg bm-btn-accent text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isAutoPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              disabled={(replayIndex ?? 0) >= history.length - 1}
              onClick={() => {
                setIsAutoPlaying(false);
                setReplayIndex((i) => Math.min(history.length - 1, (i ?? 0) + 1));
              }}
              aria-label="Next move"
              className="min-h-[36px] min-w-[36px] rounded-lg bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={(replayIndex ?? 0) >= history.length - 1}
              onClick={() => {
                setIsAutoPlaying(false);
                setReplayIndex(history.length - 1);
              }}
              aria-label="Last move"
              className="min-h-[36px] min-w-[36px] rounded-lg bm-control flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Turn & Captured Pieces Header */}
      <div className="bm-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-block w-3.5 h-3.5 rounded-full border-2 ${
              displayState.turn === 'w'
                ? 'bg-amber-50 border-amber-500'
                : 'bg-slate-900 border-sky-400'
            }`}
          />
          <span className="font-bold">
            {isReplaying ? `[Replay] ${displayState.status}` : displayState.status}
          </span>
          {checkedKingIdx >= 0 && displayState.winner === null && (
            <span className="inline-flex items-center gap-1 font-bold text-rose-500">
              <AlertTriangle className="w-3.5 h-3.5" />
              King in Check
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <span className="opacity-70 font-semibold">White captured:</span>
            <span className="text-base tracking-tight">
              {captured.blackLost.length > 0
                ? captured.blackLost.map((t, i) => <span key={i}>{UNICODE_PIECES.b[t]}</span>)
                : '—'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="opacity-70 font-semibold">Black captured:</span>
            <span className="text-base tracking-tight">
              {captured.whiteLost.length > 0
                ? captured.whiteLost.map((t, i) => <span key={i}>{UNICODE_PIECES.w[t]}</span>)
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Board Stage */}
      {showing2D ? (
        <div
          className="rounded-3xl p-2 sm:p-5 shadow-2xl mx-auto max-w-[540px]"
          style={{ backgroundColor: styleMeta.frameColor }}
        >
          <div className="grid grid-cols-[16px_1fr_16px] sm:grid-cols-[20px_1fr_20px] gap-1 sm:gap-1.5 items-center">
            <div />
            <div className="grid grid-cols-8 text-center text-[10px] sm:text-[11px] font-bold text-slate-200/85">
              {renderCols.map((c) => (
                <span key={`top-${c}`}>{FILES[c]}</span>
              ))}
            </div>
            <div />

            <div className="grid grid-rows-8 h-full items-center text-center text-[10px] sm:text-[11px] font-bold text-slate-200/85">
              {renderRows.map((r) => (
                <span key={`left-${r}`}>{RANKS[r]}</span>
              ))}
            </div>

            <div className="aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden ring-2 ring-black/40 shadow-inner">
              {renderRows.map((r) =>
                renderCols.map((c) => {
                  const idx = r * 8 + c;
                  const isDark = (r + c) % 2 === 1;
                  const piece = displayState.board[idx];
                  const isSel = selectedSquare === idx && !isReplaying;
                  const isLegal = legalTargets.includes(idx);
                  const isLast = idx === lastFrom || idx === lastTo;
                  const isChecked = idx === checkedKingIdx;

                  let bgColor = isDark ? styleMeta.darkSquare : styleMeta.lightSquare;
                  if (isChecked) bgColor = '#ef4444';
                  else if (isSel) bgColor = styleMeta.accentHex;
                  else if (isLast) bgColor = isDark ? '#a16207' : '#fde047';

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSquareClick(idx)}
                      aria-label={`${FILES[c]}${RANKS[r]}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                      className="relative flex items-center justify-center w-full h-full select-none cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-400"
                      style={{ backgroundColor: bgColor }}
                    >
                      {piece && (
                        <span
                          className="text-xl sm:text-4xl leading-none font-normal pointer-events-none"
                          style={
                            piece.color === 'w'
                              ? {
                                  color: '#ffffff',
                                  WebkitTextStroke: '1.5px #0f172a',
                                  filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.45))',
                                }
                              : {
                                  color: '#111827',
                                  WebkitTextStroke: '0.8px #f8fafc',
                                  filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.4))',
                                }
                          }
                        >
                          {SOLID_GLYPHS[piece.type]}
                        </span>
                      )}

                      {isLegal && !piece && (
                        <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-emerald-500/90 ring-2 ring-white/80 shadow" />
                      )}
                      {isLegal && piece && (
                        <span className="absolute inset-0.5 sm:inset-1 rounded-full border-2 sm:border-[3px] border-rose-500 pointer-events-none" />
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            <div className="grid grid-rows-8 h-full items-center text-center text-[10px] sm:text-[11px] font-bold text-slate-200/85">
              {renderRows.map((r) => (
                <span key={`right-${r}`}>{RANKS[r]}</span>
              ))}
            </div>

            <div />
            <div className="grid grid-cols-8 text-center text-[10px] sm:text-[11px] font-bold text-slate-200/85">
              {renderCols.map((c) => (
                <span key={`bot-${c}`}>{FILES[c]}</span>
              ))}
            </div>
            <div />
          </div>
        </div>
      ) : (
        <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
          <div ref={mountRef} className="w-full h-[54dvh] min-h-[290px] max-h-[560px] sm:h-[58dvh] cursor-pointer touch-none [&_canvas]:max-w-full" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-80 px-1">
        <span>Style: {styleMeta.name}</span>
        <span>Tip: Switch between 3D, 3D Top, or Clear 2D anytime</span>
      </div>
    </div>
  );
}
