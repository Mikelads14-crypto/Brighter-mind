import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot, Crown, RotateCcw, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { BOARD_STYLE_OPTIONS } from '../../data/themes';
import { detectSoftwareWebGL, disposeObject3D } from '../../three/runnerModels';
import type { BoardStyleId } from '../../types/app';
import { MusicBar } from '../MusicBar';

export type PieceColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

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

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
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
      // Sample top captures + checks to keep 60fps instant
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

function build3DChessPiece(piece: ChessPiece): THREE.Group {
  const g = new THREE.Group();
  const isWhite = piece.color === 'w';
  const mat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xf8fafc : 0x1e293b,
    roughness: isWhite ? 0.25 : 0.35,
    metalness: isWhite ? 0.12 : 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfacc15 : 0x38bdf8,
    roughness: 0.25,
    metalness: 0.75,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 18), mat);
  base.position.y = 0.07;
  base.castShadow = true;
  g.add(base);

  if (piece.type === 'P') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.38, 16), mat);
    stem.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), mat);
    head.position.y = 0.58;
    stem.castShadow = true;
    head.castShadow = true;
    g.add(stem, head);
  } else if (piece.type === 'R') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.54, 16), mat);
    tower.position.y = 0.41;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.14, 8), accentMat);
    crown.position.y = 0.72;
    g.add(tower, crown);
  } else if (piece.type === 'N') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.4, 14), mat);
    body.position.y = 0.34;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.32), mat);
    neck.position.set(0, 0.6, isWhite ? -0.04 : 0.04);
    neck.rotation.x = isWhite ? -0.35 : 0.35;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.1), accentMat);
    mane.position.set(0, 0.65, isWhite ? 0.12 : -0.12);
    g.add(body, neck, mane);
  } else if (piece.type === 'B') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.56, 16), mat);
    body.position.y = 0.42;
    const mitre = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.3, 14), mat);
    mitre.position.y = 0.82;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), accentMat);
    tip.position.y = 1.0;
    g.add(body, mitre, tip);
  } else if (piece.type === 'Q') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.68, 18), mat);
    body.position.y = 0.48;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 18), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.84;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), accentMat);
    orb.position.y = 0.96;
    g.add(body, ring, orb);
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.29, 0.74, 18), mat);
    body.position.y = 0.51;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), accentMat);
    crossV.position.y = 1.02;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08), accentMat);
    crossH.position.y = 1.04;
    g.add(body, crossV, crossH);
  }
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
  const [localState, setLocalState] = useState<ChessSyncedState>(() => ({
    board: createInitialBoard(),
    turn: 'w',
    status: 'White moves first! Click any White 3D piece.',
    winner: null,
  }));
  const [selectedSquare, setSelectedSquare] = useState<number | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [rewarded, setRewarded] = useState(false);

  const state = externalState || localState;
  const isOnline = Boolean(onlineColor && onSyncState);
  const activeStyleId: BoardStyleId = canUseBoardStyle(user.activeBoardStyle || 'classic-wood')
    ? user.activeBoardStyle || 'classic-wood'
    : 'classic-wood';
  const styleMeta =
    BOARD_STYLE_OPTIONS.find((s) => s.id === activeStyleId) || BOARD_STYLE_OPTIONS[0];

  const mountRef = useRef<HTMLDivElement | null>(null);

  const legalTargets = useMemo(() => {
    if (selectedSquare === null || state.winner) return [];
    const p = state.board[selectedSquare];
    if (!p || p.color !== state.turn) return [];
    if (isOnline && onlineColor !== state.turn) return [];
    if (!isOnline && vsBot && state.turn === 'b') return [];
    return getLegalMoves(state.board, selectedSquare);
  }, [isOnline, onlineColor, selectedSquare, state.board, state.turn, state.winner, vsBot]);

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

      playSound(winner ? 'success' : 'tap');
      if (onSyncState) {
        onSyncState(nextState);
      } else {
        setLocalState(nextState);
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
          won ? tier.coinReward + 55 : 20,
          won ? tier.gemReward + 3 : 1,
          won ? tier.xpReward + 80 : 40,
          status,
        );
      }
    },
    [isOnline, onComplete, onSyncState, onlineColor, rewarded, state.board, state.turn, tier, vsBot],
  );

  // Bot automatic response as Black
  useEffect(() => {
    if (isOnline || !vsBot || state.winner || state.turn !== 'b') return;
    const t = setTimeout(() => {
      const mv = pickBotMove(state.board);
      if (mv) commitMove(mv[0], mv[1]);
    }, 450);
    return () => clearTimeout(t);
  }, [commitMove, isOnline, state.board, state.turn, state.winner, vsBot]);

  const handleSquareClick = useCallback(
    (idx: number) => {
      if (state.winner) return;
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
    [commitMove, isOnline, legalTargets, onlineColor, selectedSquare, state.board, state.turn, state.winner, vsBot],
  );

  const handleSquareClickRef = useRef(handleSquareClick);
  handleSquareClickRef.current = handleSquareClick;

  // 3D WebGL Scene
  useEffect(() => {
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

    const w = Math.max(320, container.clientWidth || 680);
    const h = Math.max(320, container.clientHeight || 440);
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoftwareGl;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d1a');

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 60);
    const isFlipped = onlineColor === 'b';
    camera.position.set(0, 9.2, isFlipped ? -8.4 : 8.4);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.85);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.9);
    dir.position.set(5, 11, 6);
    dir.castShadow = !isSoftwareGl;
    scene.add(hemi, dir);

    const boardGroup = new THREE.Group();
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.4, 9.0),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(styleMeta.frameColor),
        roughness: 0.45,
        metalness: 0.35,
      }),
    );
    frameMesh.position.y = -0.22;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    const squareMeshes: THREE.Mesh[] = [];
    const lightMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.lightSquare),
      roughness: 0.4,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.darkSquare),
      roughness: 0.4,
    });
    const selMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(styleMeta.accentHex),
      emissive: new THREE.Color(styleMeta.accentHex),
      emissiveIntensity: 0.5,
    });
    const legalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
    });

    const sqGeo = new THREE.BoxGeometry(0.98, 0.08, 0.98);
    const ringGeo = new THREE.RingGeometry(0.2, 0.34, 18);
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8);
      const c = i % 8;
      const isDark = (r + c) % 2 === 1;
      const isSel = selectedSquare === i;
      const isLegal = legalTargets.includes(i);
      const sq = new THREE.Mesh(sqGeo, isSel ? selMat : isDark ? darkMat : lightMat);
      sq.position.set(c - 3.5, 0, r - 3.5);
      sq.receiveShadow = true;
      sq.userData = { squareIdx: i };
      boardGroup.add(sq);
      squareMeshes.push(sq);

      if (isLegal) {
        const ring = new THREE.Mesh(ringGeo, legalMat);
        ring.position.set(c - 3.5, 0.05, r - 3.5);
        ring.userData = { squareIdx: i };
        boardGroup.add(ring);
        squareMeshes.push(ring);
      }

      const piece = state.board[i];
      if (piece) {
        const p3d = build3DChessPiece(piece);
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
      const nw = Math.max(320, container.clientWidth);
      const nh = Math.max(320, container.clientHeight);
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
      ringGeo.dispose();
      lightMat.dispose();
      darkMat.dispose();
      selMat.dispose();
      legalMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [legalTargets, onlineColor, selectedSquare, state.board, styleMeta]);

  const handleReset = () => {
    setRewarded(false);
    setSelectedSquare(null);
    const fresh: ChessSyncedState = {
      board: createInitialBoard(),
      turn: 'w',
      status: 'White moves first! Click any White 3D piece.',
      winner: null,
    };
    if (onSyncState) onSyncState(fresh);
    else setLocalState(fresh);
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300">
            <Crown className="w-3.5 h-3.5" />
            Chess 3D ({isOnline ? `Online · ${onlineColor === 'w' ? 'White' : 'Black'}` : vsBot ? 'vs Smart Bot' : '2P Local'})
          </span>

          {!isOnline && (
            <button
              type="button"
              onClick={() => setVsBot((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              {vsBot ? <Bot className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
              {vsBot ? 'Mode: vs Bot' : 'Mode: 2 Players'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="3D Chess Board Style"
            value={activeStyleId}
            onChange={(e) => {
              const id = e.target.value as BoardStyleId;
              if (canUseBoardStyle(id)) {
                selectOrUnlockBoardStyle(id);
              } else {
                setActiveTab('shop');
              }
            }}
            className="rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white outline-none"
          >
            {BOARD_STYLE_OPTIONS.map((st) => {
              const unlocked = canUseBoardStyle(st.id);
              return (
                <option key={st.id} value={st.id} className="bg-slate-900">
                  {st.name} {unlocked ? '' : '(Shop)'}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Match
          </button>
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
        {webglError ? (
          <div className="h-[380px] flex items-center justify-center p-6 text-center text-white text-sm">
            WebGL 3D context paused — refresh tab to resume Chess 3D.
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-[360px] sm:h-[440px] cursor-pointer" />
        )}
      </div>

      <div className="bm-card rounded-xl border border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-bold text-white">{state.status}</span>
        <span className="opacity-70">Style: {styleMeta.name}</span>
      </div>
    </div>
  );
}
