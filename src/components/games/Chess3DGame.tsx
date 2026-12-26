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
  Undo2,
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

function computeCapturedPieces(board: ChessBoard): {
  whiteLost: PieceType[];
  blackLost: PieceType[];
  materialAdvantage: number; // positive = White ahead, negative = Black ahead
} {
  const startCounts: Record<PieceType, number> = { P: 8, N: 2, B: 2, R: 2, Q: 1, K: 1 };
  const curW: Record<PieceType, number> = { P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 };
  const curB: Record<PieceType, number> = { P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0 };
  const pts: Record<PieceType, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  let wScore = 0;
  let bScore = 0;
  for (const p of board) {
    if (!p) continue;
    if (p.color === 'w') {
      curW[p.type]++;
      wScore += pts[p.type];
    } else {
      curB[p.type]++;
      bScore += pts[p.type];
    }
  }
  const order: PieceType[] = ['Q', 'R', 'B', 'N', 'P'];
  const whiteLost: PieceType[] = [];
  const blackLost: PieceType[] = [];
  for (const t of order) {
    for (let i = 0; i < Math.max(0, startCounts[t] - curW[t]); i++) whiteLost.push(t);
    for (let i = 0; i < Math.max(0, startCounts[t] - curB[t]); i++) blackLost.push(t);
  }
  return { whiteLost, blackLost, materialAdvantage: wScore - bScore };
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

function createSquareSurfaceTexture(baseHex: string, isMarble: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    if (isMarble) {
      // Subtle organic marble veining
      for (let v = 0; v < 10; v++) {
        ctx.beginPath();
        ctx.strokeStyle = v % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)';
        ctx.lineWidth = 1.2 + (v % 3) * 0.9;
        const startY = (v * 29) % 256;
        ctx.moveTo(0, startY);
        ctx.bezierCurveTo(85, startY + 28 * ((v % 2) ? 1 : -1), 170, startY - 22, 256, startY + 12);
        ctx.stroke();
      }
    } else {
      // Fine satin wood grain fibers
      for (let i = 0; i < 64; i++) {
        const y = (i / 64) * 256;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.055)';
        ctx.fillRect(0, y, 256, 1.5 + (i % 2));
      }
    }

    // Subtle soft bevel highlight around each square edge
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLatheGeometry(points: Array<[number, number]>, segments = 28): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function build3DChessPiece(piece: ChessPiece, isSelected: boolean, isSoftwareGl = false): THREE.Group {
  const g = new THREE.Group();
  const isWhite = piece.color === 'w';
  const cast = !isSoftwareGl;

  // Staunton museum-grade clearcoated ivory vs satin ebony-charcoal
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? 0xfbf7ec : 0x1e2433,
    roughness: isWhite ? 0.22 : 0.26,
    metalness: isWhite ? 0.04 : 0.22,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    emissive: isSelected ? (isWhite ? 0xd97706 : 0x0284c7) : isWhite ? 0x000000 : 0x0b1220,
    emissiveIntensity: isSelected ? 0.28 : isWhite ? 0 : 0.28,
  });

  // Champagne gold for white pieces, brushed silver-platinum for dark pieces (high contrast on dark squares)
  const accentMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xd4a948 : 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.78,
    emissive: isSelected ? (isWhite ? 0xb45309 : 0x38bdf8) : 0x000000,
    emissiveIntensity: isSelected ? 0.35 : 0,
  });

  // Felt cushion pad at the very bottom (grounded at y = 0)
  const feltMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x065f46 : 0x1e293b,
    roughness: 0.95,
  });
  const feltPad = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.38, 0.025, 24), feltMat);
  feltPad.position.y = 0.0125;
  g.add(feltPad);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.022, 10, 28), accentMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.032;
  g.add(rimRing);

  const addShadowMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, y = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  if (piece.type === 'P') {
    const profile = makeLatheGeometry([
      [0.01, 0.02], [0.35, 0.02], [0.34, 0.08], [0.27, 0.13], [0.25, 0.18],
      [0.18, 0.28], [0.13, 0.44], [0.18, 0.50], [0.11, 0.55], [0.01, 0.55],
    ]);
    addShadowMesh(profile, bodyMat);
    const collar = addShadowMesh(new THREE.TorusGeometry(0.16, 0.024, 10, 22), accentMat, 0.51);
    collar.rotation.x = Math.PI / 2;
    addShadowMesh(new THREE.SphereGeometry(0.19, 22, 18), bodyMat, 0.69);
  } else if (piece.type === 'R') {
    const profile = makeLatheGeometry([
      [0.01, 0.02], [0.37, 0.02], [0.36, 0.09], [0.29, 0.16], [0.27, 0.24],
      [0.23, 0.44], [0.22, 0.62], [0.29, 0.69], [0.30, 0.78], [0.23, 0.78],
      [0.22, 0.71], [0.01, 0.71],
    ]);
    addShadowMesh(profile, bodyMat);
    const collar = addShadowMesh(new THREE.TorusGeometry(0.245, 0.024, 10, 24), accentMat, 0.65);
    collar.rotation.x = Math.PI / 2;
    // 6 sculpted castle battlements (merlons)
    const merlonGeo = new THREE.BoxGeometry(0.11, 0.14, 0.09);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const m = new THREE.Mesh(merlonGeo, bodyMat);
      m.position.set(Math.cos(ang) * 0.245, 0.84, Math.sin(ang) * 0.245);
      m.rotation.y = -ang + Math.PI / 2;
      m.castShadow = cast;
      g.add(m);
    }
  } else if (piece.type === 'N') {
    // Turned Staunton pedestal + sculpted horse neck/muzzle/ears/mane
    const base = makeLatheGeometry([
      [0.01, 0.02], [0.37, 0.02], [0.36, 0.09], [0.28, 0.16], [0.25, 0.24], [0.01, 0.24],
    ]);
    addShadowMesh(base, bodyMat);

    const horse = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 18), bodyMat);
    chest.position.set(0, 0.38, 0.02);
    chest.rotation.x = 0.2;
    chest.castShadow = cast;

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.28), bodyMat);
    neck.position.set(0, 0.62, 0.01);
    neck.rotation.x = -0.34;
    neck.castShadow = cast;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.36), bodyMat);
    head.position.set(0, 0.84, -0.11);
    head.rotation.x = 0.32;
    head.castShadow = cast;

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.16, 12), bodyMat);
    muzzle.position.set(0, 0.78, -0.27);
    muzzle.rotation.x = Math.PI / 2 + 0.34;
    muzzle.castShadow = cast;

    const maneGeo = new THREE.BoxGeometry(0.08, 0.40, 0.10);
    const mane = new THREE.Mesh(maneGeo, accentMat);
    mane.position.set(0, 0.66, 0.14);
    mane.rotation.x = -0.28;
    mane.castShadow = cast;

    const earGeo = new THREE.ConeGeometry(0.045, 0.13, 8);
    const earL = new THREE.Mesh(earGeo, bodyMat);
    earL.position.set(-0.07, 0.99, -0.02);
    earL.rotation.x = -0.18;
    const earR = new THREE.Mesh(earGeo, bodyMat);
    earR.position.set(0.07, 0.99, -0.02);
    earR.rotation.x = -0.18;

    horse.add(chest, neck, head, muzzle, mane, earL, earR);
    // White knight faces -Z (toward Black), Black knight faces +Z (toward White)
    horse.rotation.y = isWhite ? 0 : Math.PI;
    g.add(horse);
  } else if (piece.type === 'B') {
    const profile = makeLatheGeometry([
      [0.01, 0.02], [0.37, 0.02], [0.36, 0.09], [0.28, 0.16], [0.22, 0.28],
      [0.16, 0.50], [0.23, 0.58], [0.15, 0.63], [0.21, 0.77], [0.16, 0.94],
      [0.08, 1.03], [0.01, 1.03],
    ]);
    addShadowMesh(profile, bodyMat);
    const collar = addShadowMesh(new THREE.TorusGeometry(0.19, 0.025, 10, 24), accentMat, 0.60);
    collar.rotation.x = Math.PI / 2;
    addShadowMesh(new THREE.SphereGeometry(0.078, 16, 14), accentMat, 1.09);
  } else if (piece.type === 'Q') {
    const profile = makeLatheGeometry([
      [0.01, 0.02], [0.39, 0.02], [0.38, 0.10], [0.30, 0.18], [0.24, 0.34],
      [0.18, 0.58], [0.25, 0.66], [0.18, 0.72], [0.27, 0.92], [0.22, 1.00],
      [0.13, 1.04], [0.01, 1.04],
    ]);
    addShadowMesh(profile, bodyMat);
    const collar = addShadowMesh(new THREE.TorusGeometry(0.225, 0.028, 10, 26), accentMat, 0.68);
    collar.rotation.x = Math.PI / 2;
    const crownBand = addShadowMesh(new THREE.TorusGeometry(0.255, 0.024, 10, 26), accentMat, 0.94);
    crownBand.rotation.x = Math.PI / 2;
    // 8 coronet points topped with pearls
    const pearlGeo = new THREE.SphereGeometry(0.044, 10, 10);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(pearlGeo, accentMat);
      p.position.set(Math.cos(ang) * 0.25, 1.01, Math.sin(ang) * 0.25);
      p.castShadow = cast;
      g.add(p);
    }
    addShadowMesh(new THREE.SphereGeometry(0.088, 16, 14), accentMat, 1.13);
  } else {
    // King: tall Staunton turned silhouette + flared crown + imperial cross finial
    const profile = makeLatheGeometry([
      [0.01, 0.02], [0.40, 0.02], [0.39, 0.10], [0.31, 0.19], [0.25, 0.36],
      [0.19, 0.64], [0.27, 0.73], [0.20, 0.79], [0.27, 0.98], [0.23, 1.08],
      [0.12, 1.12], [0.01, 1.12],
    ]);
    addShadowMesh(profile, bodyMat);
    const collar = addShadowMesh(new THREE.TorusGeometry(0.24, 0.03, 10, 26), accentMat, 0.74);
    collar.rotation.x = Math.PI / 2;
    const band = addShadowMesh(new THREE.TorusGeometry(0.25, 0.024, 10, 26), accentMat, 1.00);
    band.rotation.x = Math.PI / 2;
    addShadowMesh(new THREE.BoxGeometry(0.075, 0.26, 0.075), accentMat, 1.24);
    addShadowMesh(new THREE.BoxGeometry(0.22, 0.072, 0.072), accentMat, 1.27);
  }

  g.scale.setScalar(1.06);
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
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.75 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    if (!isSoftwareGl) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');

    const isFlipped = onlineColor === 'b';
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.2, 80);
    const positionCamera = (width: number, height: number) => {
      const aspect = width / Math.max(1, height);
      const narrowPull = aspect < 1 ? Math.min(1.85, 1.05 / Math.max(0.55, aspect)) : aspect < 1.25 ? 1.12 : 1;
      camera.aspect = aspect;
      if (viewMode === '3d-top') {
        camera.position.set(0, 12.0 * narrowPull, (isFlipped ? -1.8 : 1.8) * narrowPull);
      } else {
        camera.position.set(0, 8.6 * narrowPull, (isFlipped ? -7.2 : 7.2) * narrowPull);
      }
      camera.lookAt(0, 0.15, 0);
      camera.updateProjectionMatrix();
    };
    positionCamera(w, h);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Rich 3-point studio lighting so turned Staunton profiles & dark ebony pieces gleam cleanly
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.2);
    const keyDir = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyDir.position.set(6, 14, 7);
    if (!isSoftwareGl) {
      keyDir.castShadow = true;
      keyDir.shadow.mapSize.set(1024, 1024);
      keyDir.shadow.camera.near = 2;
      keyDir.shadow.camera.far = 34;
      keyDir.shadow.camera.left = -6;
      keyDir.shadow.camera.right = 6;
      keyDir.shadow.camera.top = 6;
      keyDir.shadow.camera.bottom = -6;
      keyDir.shadow.bias = -0.0005;
    }
    const rimDir = new THREE.DirectionalLight(0xbae6fd, 1.35);
    rimDir.position.set(-7, 9, -7);
    scene.add(hemi, keyDir, rimDir);

    const boardGroup = new THREE.Group();
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const isMarbleStyle =
      activeStyleId.includes('marble') ||
      activeStyleId.includes('quartz') ||
      activeStyleId.includes('ice') ||
      activeStyleId.includes('glass');

    // Outer double-tier cabinet frame + brushed brass inlay trim
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.44, 9.4),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(styleMeta.frameColor),
        roughness: isMarbleStyle ? 0.24 : 0.42,
        metalness: isMarbleStyle ? 0.18 : 0.25,
      }),
    );
    frameMesh.position.y = -0.25;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    const brassInlay = new THREE.Mesh(
      new THREE.BoxGeometry(8.14, 0.09, 8.14),
      new THREE.MeshStandardMaterial({ color: 0xd4a948, roughness: 0.25, metalness: 0.88 }),
    );
    brassInlay.position.y = -0.04;
    boardGroup.add(brassInlay);

    // Coordinate labels on the frame perimeter (a-h / 1-8)
    const coordTextures: THREE.CanvasTexture[] = [];
    const fileLabels = isFlipped ? [...FILES].reverse() : FILES;
    const rankLabels = isFlipped ? [...RANKS].reverse() : RANKS;

    const bottomFileTex = createCoordinateStripTexture(fileLabels, styleMeta.frameColor, '#f8fafc', true);
    const topFileTex = createCoordinateStripTexture(fileLabels, styleMeta.frameColor, '#f8fafc', true);
    const leftRankTex = createCoordinateStripTexture(rankLabels, styleMeta.frameColor, '#f8fafc', false);
    const rightRankTex = createCoordinateStripTexture(rankLabels, styleMeta.frameColor, '#f8fafc', false);
    coordTextures.push(bottomFileTex, topFileTex, leftRankTex, rightRankTex);

    const horizStripGeo = new THREE.PlaneGeometry(8.0, 0.48);
    horizStripGeo.rotateX(-Math.PI / 2);
    const vertStripGeo = new THREE.PlaneGeometry(0.48, 8.0);
    vertStripGeo.rotateX(-Math.PI / 2);

    const bottomStrip = new THREE.Mesh(
      horizStripGeo,
      new THREE.MeshBasicMaterial({ map: bottomFileTex }),
    );
    bottomStrip.position.set(0, -0.025, isFlipped ? -4.34 : 4.34);
    const topStrip = new THREE.Mesh(
      horizStripGeo,
      new THREE.MeshBasicMaterial({ map: topFileTex }),
    );
    topStrip.position.set(0, -0.025, isFlipped ? 4.34 : -4.34);
    const leftStrip = new THREE.Mesh(
      vertStripGeo,
      new THREE.MeshBasicMaterial({ map: leftRankTex }),
    );
    leftStrip.position.set(isFlipped ? 4.34 : -4.34, -0.025, 0);
    const rightStrip = new THREE.Mesh(
      vertStripGeo,
      new THREE.MeshBasicMaterial({ map: rightRankTex }),
    );
    rightStrip.position.set(isFlipped ? -4.34 : 4.34, -0.025, 0);
    boardGroup.add(bottomStrip, topStrip, leftStrip, rightStrip);

    const lightTex = createSquareSurfaceTexture(styleMeta.lightSquare, isMarbleStyle);
    const darkTex = createSquareSurfaceTexture(styleMeta.darkSquare, isMarbleStyle);
    lightTex.anisotropy = maxAnisotropy;
    darkTex.anisotropy = maxAnisotropy;
    coordTextures.push(lightTex, darkTex);

    const lightMat = new THREE.MeshStandardMaterial({
      map: lightTex,
      roughness: isMarbleStyle ? 0.22 : 0.36,
      metalness: isMarbleStyle ? 0.06 : 0.02,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      map: darkTex,
      roughness: isMarbleStyle ? 0.22 : 0.36,
      metalness: isMarbleStyle ? 0.08 : 0.02,
    });
    const selMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.accentHex),
      emissive: new THREE.Color(styleMeta.accentHex),
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const lastMoveMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 0.26,
      roughness: 0.32,
    });
    const checkMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });
    const legalDotMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const captureRingMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });

    const sqGeo = new THREE.BoxGeometry(0.99, 0.08, 0.99);
    const dotGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.032, 22);
    const capRingGeo = new THREE.RingGeometry(0.36, 0.46, 28);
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
        indicator.position.set(c - 3.5, 0.056, r - 3.5);
        indicator.userData = { squareIdx: i };
        boardGroup.add(indicator);
      }

      if (piece) {
        const p3d = build3DChessPiece(piece, isSel, isSoftwareGl);
        // Gentle elevation lift on the currently selected piece for crisp tactile feedback
        p3d.position.set(c - 3.5, isSel ? 0.22 : 0.04, r - 3.5);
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
      if (rect.width <= 0 || rect.height <= 0) return;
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
      positionCamera(nw, nh);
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
    activeStyleId,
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
          <span
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black"
            style={{ color: 'var(--bm-coin-color)' }}
          >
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
                <option key={st.id} value={st.id}>
                  {st.name} {unlocked ? '' : '(Shop)'}
                </option>
              );
            })}
          </select>

          {!isOnline && !isReplaying && history.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const stepsBack = vsBot && history.length > 2 && state.turn === 'w' ? 2 : 1;
                const nextLen = Math.max(1, history.length - stepsBack);
                const prevEntry = history[nextLen - 1];
                setHistory(history.slice(0, nextLen));
                setLocalState({
                  board: prevEntry.board,
                  turn: prevEntry.turn,
                  status: prevEntry.status,
                  winner: prevEntry.winner,
                  lastMove: prevEntry.lastMove,
                });
                setSelectedSquare(null);
                setRewarded(false);
                playSound('tap');
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
          )}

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
            {captured.materialAdvantage > 0 && (
              <span className="font-mono-num font-bold text-[11px] ml-1" style={{ color: 'var(--bm-success-color)' }}>
                +{captured.materialAdvantage}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="opacity-70 font-semibold">Black captured:</span>
            <span className="text-base tracking-tight">
              {captured.whiteLost.length > 0
                ? captured.whiteLost.map((t, i) => <span key={i}>{UNICODE_PIECES.w[t]}</span>)
                : '—'}
            </span>
            {captured.materialAdvantage < 0 && (
              <span className="font-mono-num font-bold text-[11px] ml-1" style={{ color: 'var(--bm-success-color)' }}>
                +{Math.abs(captured.materialAdvantage)}
              </span>
            )}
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
