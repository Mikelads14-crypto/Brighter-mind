import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot, Check, RotateCcw, Shuffle, SkipForward, Sparkles, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { COMMON_ENGLISH_WORDS, isRealEnglishWord } from '../../data/englishWords';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { BOARD_STYLE_OPTIONS } from '../../data/themes';
import { detectSoftwareWebGL, disposeObject3D } from '../../three/runnerModels';
import type { BoardStyleId } from '../../types/app';
import { MusicBar } from '../MusicBar';

export type ScrabblePreset = '1h3b' | '2h2b' | '3h1b' | '4h0b';

export interface ScrabbleSyncedState {
  grid: Array<string | null>; // 15*15 = 225
  racks: string[][];
  bag: string[];
  scores: number[];
  turnIdx: number;
  consecutivePasses: number;
  winnerIdx: number | null;
  log: string;
}

const LETTER_SCORES: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

type BonusType = 'TW' | 'DW' | 'TL' | 'DL' | 'STAR' | null;

function getSquareBonus(r: number, c: number): BonusType {
  if (r === 7 && c === 7) return 'STAR';
  if ((r === 0 || r === 7 || r === 14) && (c === 0 || c === 7 || c === 14)) return 'TW';
  if ((r === c || r + c === 14) && r >= 1 && r <= 4) return 'DW';
  if ((r === c || r + c === 14) && r >= 10 && r <= 13) return 'DW';
  if (
    ((r === 1 || r === 13) && (c === 5 || c === 9)) ||
    ((r === 5 || r === 9) && (c === 1 || c === 5 || c === 9 || c === 13))
  ) {
    return 'TL';
  }
  if (
    ((r === 0 || r === 14) && (c === 3 || c === 11)) ||
    ((r === 2 || r === 12) && (c === 6 || c === 8)) ||
    ((r === 3 || r === 11) && (c === 0 || c === 7 || c === 14)) ||
    ((r === 6 || r === 8) && (c === 2 || c === 6 || c === 8 || c === 12)) ||
    (r === 7 && (c === 3 || c === 11))
  ) {
    return 'DL';
  }
  return null;
}

function createTileBag(): string[] {
  const counts: Record<string, number> = {
    E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4,
    D: 4, G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2,
    K: 1, J: 1, X: 1, Q: 1, Z: 1,
  };
  const bag: string[] = [];
  for (const [ch, n] of Object.entries(counts)) {
    for (let i = 0; i < n; i++) bag.push(ch);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function createInitialScrabbleState(): ScrabbleSyncedState {
  const bag = createTileBag();
  const racks: string[][] = [];
  for (let p = 0; p < 4; p++) {
    racks.push(bag.splice(0, 7));
  }
  return {
    grid: Array(225).fill(null),
    racks,
    bag,
    scores: [0, 0, 0, 0],
    turnIdx: 0,
    consecutivePasses: 0,
    winnerIdx: null,
    log: 'Player 1 starts! Place a word covering center ★ (7,7).',
  };
}

function createTileTexture(letter: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 60, 62);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(String(LETTER_SCORES[letter] || 1), 102, 102);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function validateAndScorePlacements(
  grid: Array<string | null>,
  placements: Array<{ idx: number; letter: string }>,
): { valid: boolean; reason?: string; score: number; wordsFormed: string[] } {
  if (placements.length === 0) return { valid: false, reason: 'Place at least 1 tile.', score: 0, wordsFormed: [] };

  const rows = placements.map((p) => Math.floor(p.idx / 15));
  const cols = placements.map((p) => p.idx % 15);
  const sameRow = rows.every((r) => r === rows[0]);
  const sameCol = cols.every((c) => c === cols[0]);
  if (!sameRow && !sameCol) {
    return { valid: false, reason: 'Tiles placed in one turn must align in one row or column.', score: 0, wordsFormed: [] };
  }

  const nextGrid = [...grid];
  const placedMap = new Map<number, string>();
  for (const p of placements) {
    if (nextGrid[p.idx] !== null) return { valid: false, reason: 'Cell occupied.', score: 0, wordsFormed: [] };
    nextGrid[p.idx] = p.letter;
    placedMap.set(p.idx, p.letter);
  }

  const boardWasEmpty = grid.every((c) => c === null);
  if (boardWasEmpty) {
    if (!placedMap.has(7 * 15 + 7) || placements.length < 2) {
      return { valid: false, reason: 'First word must cover center ★ and be at least 2 letters.', score: 0, wordsFormed: [] };
    }
  } else {
    let touchesExisting = false;
    for (const p of placements) {
      const r = Math.floor(p.idx / 15);
      const c = p.idx % 15;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && grid[nr * 15 + nc] !== null) {
          touchesExisting = true;
        }
      }
    }
    if (!touchesExisting) {
      return { valid: false, reason: 'New tiles must connect to existing letters on the board.', score: 0, wordsFormed: [] };
    }
  }

  // Contiguity check along main line
  if (sameRow) {
    const r = rows[0];
    const minC = Math.min(...cols);
    const maxC = Math.max(...cols);
    for (let c = minC; c <= maxC; c++) {
      if (!nextGrid[r * 15 + c]) return { valid: false, reason: 'No gaps allowed between placed tiles.', score: 0, wordsFormed: [] };
    }
  } else {
    const c = cols[0];
    const minR = Math.min(...rows);
    const maxR = Math.max(...rows);
    for (let r = minR; r <= maxR; r++) {
      if (!nextGrid[r * 15 + c]) return { valid: false, reason: 'No gaps allowed between placed tiles.', score: 0, wordsFormed: [] };
    }
  }

  const extractLineWord = (startIdx: number, dr: number, dc: number) => {
    let r = Math.floor(startIdx / 15);
    let c = startIdx % 15;
    while (r - dr >= 0 && r - dr < 15 && c - dc >= 0 && c - dc < 15 && nextGrid[(r - dr) * 15 + (c - dc)]) {
      r -= dr;
      c -= dc;
    }
    const cells: number[] = [];
    let word = '';
    while (r >= 0 && r < 15 && c >= 0 && c < 15 && nextGrid[r * 15 + c]) {
      const idx = r * 15 + c;
      cells.push(idx);
      word += nextGrid[idx]!;
      r += dr;
      c += dc;
    }
    return { word, cells };
  };

  const seenWordKeys = new Set<string>();
  const wordsFormed: string[] = [];
  let totalScore = 0;

  for (const p of placements) {
    for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
      const { word, cells } = extractLineWord(p.idx, dr, dc);
      if (word.length < 2) continue;
      const key = `${dr}-${dc}-${cells[0]}`;
      if (seenWordKeys.has(key)) continue;
      seenWordKeys.add(key);

      if (!isRealEnglishWord(word)) {
        return { valid: false, reason: `"${word}" is not in the English dictionary.`, score: 0, wordsFormed: [] };
      }
      wordsFormed.push(word);

      let wordMult = 1;
      let wordPts = 0;
      for (const cellIdx of cells) {
        const ch = nextGrid[cellIdx]!;
        let pts = LETTER_SCORES[ch] || 1;
        if (placedMap.has(cellIdx)) {
          const b = getSquareBonus(Math.floor(cellIdx / 15), cellIdx % 15);
          if (b === 'DL') pts *= 2;
          else if (b === 'TL') pts *= 3;
          else if (b === 'DW' || b === 'STAR') wordMult *= 2;
          else if (b === 'TW') wordMult *= 3;
        }
        wordPts += pts;
      }
      totalScore += wordPts * wordMult;
    }
  }

  if (wordsFormed.length === 0) {
    return { valid: false, reason: 'Form at least one 2+ letter English word.', score: 0, wordsFormed: [] };
  }
  if (placements.length === 7) totalScore += 50;

  return { valid: true, score: totalScore, wordsFormed };
}

function findBotMove(
  grid: Array<string | null>,
  rack: string[],
): { placements: Array<{ idx: number; letter: string }>; score: number; wordsFormed: string[] } | null {
  const boardEmpty = grid.every((c) => c === null);
  const rackFreq = new Map<string, number>();
  for (const ch of rack) rackFreq.set(ch, (rackFreq.get(ch) || 0) + 1);

  const candidates = Array.from(COMMON_ENGLISH_WORDS).filter((w) => w.length >= 3 && w.length <= 6);

  if (boardEmpty) {
    for (const word of candidates) {
      const need = new Map<string, number>();
      for (const ch of word) need.set(ch, (need.get(ch) || 0) + 1);
      let ok = true;
      for (const [ch, n] of need) {
        if ((rackFreq.get(ch) || 0) < n) { ok = false; break; }
      }
      if (ok) {
        const placements = Array.from(word).map((letter, i) => ({
          idx: 7 * 15 + 7 - Math.floor(word.length / 2) + i,
          letter,
        }));
        const res = validateAndScorePlacements(grid, placements);
        if (res.valid) return { placements, score: res.score, wordsFormed: res.wordsFormed };
      }
    }
    return null;
  }

  // Try anchoring one letter onto existing board tiles
  for (let i = 0; i < 225; i++) {
    const existing = grid[i];
    if (!existing) continue;
    const r = Math.floor(i / 15);
    const c = i % 15;
    for (const word of candidates) {
      const anchorPos = word.indexOf(existing);
      if (anchorPos === -1) continue;

      for (const horiz of [true, false]) {
        const sr = horiz ? r : r - anchorPos;
        const sc = horiz ? c - anchorPos : c;
        if (sr < 0 || sc < 0 || (horiz ? sc + word.length > 15 : sr + word.length > 15)) continue;

        const placements: Array<{ idx: number; letter: string }> = [];
        const tempFreq = new Map(rackFreq);
        let feasible = true;
        for (let k = 0; k < word.length; k++) {
          const cr = horiz ? sr : sr + k;
          const cc = horiz ? sc + k : sc;
          const cIdx = cr * 15 + cc;
          if (grid[cIdx] === word[k]) continue;
          if (grid[cIdx] !== null) { feasible = false; break; }
          const avail = tempFreq.get(word[k]) || 0;
          if (avail <= 0) { feasible = false; break; }
          tempFreq.set(word[k], avail - 1);
          placements.push({ idx: cIdx, letter: word[k] });
        }
        if (!feasible || placements.length === 0) continue;
        const res = validateAndScorePlacements(grid, placements);
        if (res.valid) return { placements, score: res.score, wordsFormed: res.wordsFormed };
      }
    }
  }
  return null;
}

export function Scrabble3DGame({
  level = 1,
  onlineSeatIdx,
  externalState,
  onSyncState,
  onComplete,
}: {
  level?: number;
  onlineSeatIdx?: number | null;
  externalState?: ScrabbleSyncedState | null;
  onSyncState?: (next: ScrabbleSyncedState) => void;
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
  const [preset, setPreset] = useState<ScrabblePreset>('1h3b');
  const [localState, setLocalState] = useState<ScrabbleSyncedState>(createInitialScrabbleState);
  const [selectedRackIdx, setSelectedRackIdx] = useState<number | null>(null);
  const [draftPlacements, setDraftPlacements] = useState<Array<{ idx: number; letter: string; rackIdx: number }>>([]);
  const [feedback, setFeedback] = useState<string>('');
  const [webglError, setWebglError] = useState(false);
  const [rewarded, setRewarded] = useState(false);

  const state = externalState || localState;
  const isOnline = typeof onlineSeatIdx === 'number' && Boolean(onSyncState);

  const botSeats = useMemo(() => {
    if (isOnline) return new Set<number>();
    if (preset === '1h3b') return new Set([1, 2, 3]);
    if (preset === '2h2b') return new Set([2, 3]);
    if (preset === '3h1b') return new Set([3]);
    return new Set<number>();
  }, [isOnline, preset]);

  const activeStyleId: BoardStyleId = canUseBoardStyle(user.activeBoardStyle || 'classic-wood')
    ? user.activeBoardStyle || 'classic-wood'
    : 'classic-wood';
  const styleMeta =
    BOARD_STYLE_OPTIONS.find((s) => s.id === activeStyleId) || BOARD_STYLE_OPTIONS[0];

  const isMyTurn =
    state.winnerIdx === null &&
    (isOnline ? onlineSeatIdx === state.turnIdx : !botSeats.has(state.turnIdx));

  const mountRef = useRef<HTMLDivElement | null>(null);

  const commitState = useCallback(
    (next: ScrabbleSyncedState) => {
      if (onSyncState) onSyncState(next);
      else setLocalState(next);

      if (next.winnerIdx !== null && !rewarded && onComplete) {
        setRewarded(true);
        const humanWon = isOnline ? next.winnerIdx === onlineSeatIdx : !botSeats.has(next.winnerIdx);
        onComplete(
          'scrabble',
          Math.max(250, next.scores[0] * 12),
          humanWon,
          humanWon ? tier.coinReward + 100 : 32,
          humanWon ? 2 : 0,
          humanWon ? tier.xpReward + 75 : 40,
          `Scrabble 3D Winner: Player ${next.winnerIdx + 1} (${next.scores[next.winnerIdx]} pts)!`,
        );
      }
    },
    [botSeats, isOnline, onComplete, onSyncState, onlineSeatIdx, rewarded, tier],
  );

  const handleSquareClick = useCallback(
    (idx: number) => {
      if (!isMyTurn) return;
      const existingDraft = draftPlacements.find((d) => d.idx === idx);
      if (existingDraft) {
        setDraftPlacements((prev) => prev.filter((d) => d.idx !== idx));
        playSound('tap');
        return;
      }
      if (state.grid[idx] !== null) return;
      if (selectedRackIdx === null) return;
      const letter = state.racks[state.turnIdx]?.[selectedRackIdx];
      if (!letter) return;

      setDraftPlacements((prev) => [...prev, { idx, letter, rackIdx: selectedRackIdx }]);
      setSelectedRackIdx(null);
      setFeedback('');
      playSound('tap');
    },
    [draftPlacements, isMyTurn, selectedRackIdx, state.grid, state.racks, state.turnIdx],
  );

  const handleSquareClickRef = useRef(handleSquareClick);
  handleSquareClickRef.current = handleSquareClick;

  const handlePlayWord = () => {
    if (!isMyTurn || draftPlacements.length === 0) return;
    const res = validateAndScorePlacements(
      state.grid,
      draftPlacements.map(({ idx, letter }) => ({ idx, letter })),
    );
    if (!res.valid) {
      setFeedback(res.reason || 'Invalid placement');
      playSound('error');
      return;
    }

    const nextGrid = [...state.grid];
    for (const d of draftPlacements) nextGrid[d.idx] = d.letter;

    const usedSet = new Set(draftPlacements.map((d) => d.rackIdx));
    const nextBag = [...state.bag];
    const remaining = state.racks[state.turnIdx].filter((_, i) => !usedSet.has(i));
    while (remaining.length < 7 && nextBag.length > 0) {
      remaining.push(nextBag.shift()!);
    }

    const nextRacks = state.racks.map((r, i) => (i === state.turnIdx ? remaining : r));
    const nextScores = state.scores.map((s, i) => (i === state.turnIdx ? s + res.score : s));
    const nextTurn = (state.turnIdx + 1) % 4;

    const gameEnded = remaining.length === 0 && nextBag.length === 0;
    const winnerIdx = gameEnded ? nextScores.indexOf(Math.max(...nextScores)) : null;

    setDraftPlacements([]);
    setSelectedRackIdx(null);
    setFeedback('');
    playSound('success');
    commitState({
      grid: nextGrid,
      racks: nextRacks,
      bag: nextBag,
      scores: nextScores,
      turnIdx: nextTurn,
      consecutivePasses: 0,
      winnerIdx,
      log: `Player ${state.turnIdx + 1} played ${res.wordsFormed.join(', ')} for +${res.score} pts!`,
    });
  };

  const handlePassTurn = () => {
    if (!isMyTurn) return;
    setDraftPlacements([]);
    setSelectedRackIdx(null);
    const passes = state.consecutivePasses + 1;
    const winnerIdx = passes >= 4 ? state.scores.indexOf(Math.max(...state.scores)) : null;
    const nextTurn = (state.turnIdx + 1) % 4;
    commitState({
      ...state,
      turnIdx: nextTurn,
      consecutivePasses: passes,
      winnerIdx,
      log:
        winnerIdx !== null
          ? `All players passed! Player ${winnerIdx + 1} wins with ${state.scores[winnerIdx]} pts!`
          : `Player ${state.turnIdx + 1} passed. Player ${nextTurn + 1}'s turn.`,
    });
  };

  // Bot turn runner
  useEffect(() => {
    if (isOnline || state.winnerIdx !== null || !botSeats.has(state.turnIdx)) return;
    const timer = setTimeout(() => {
      const rack = state.racks[state.turnIdx];
      const botPlay = findBotMove(state.grid, rack);
      if (botPlay) {
        const nextGrid = [...state.grid];
        const nextRack = [...rack];
        for (const p of botPlay.placements) {
          nextGrid[p.idx] = p.letter;
          const pos = nextRack.indexOf(p.letter);
          if (pos !== -1) nextRack.splice(pos, 1);
        }
        const nextBag = [...state.bag];
        while (nextRack.length < 7 && nextBag.length > 0) nextRack.push(nextBag.shift()!);
        const nextScores = state.scores.map((s, i) => (i === state.turnIdx ? s + botPlay.score : s));
        const nextTurn = (state.turnIdx + 1) % 4;
        const winnerIdx =
          nextRack.length === 0 && nextBag.length === 0
            ? nextScores.indexOf(Math.max(...nextScores))
            : null;
        playSound('tap');
        commitState({
          grid: nextGrid,
          racks: state.racks.map((r, i) => (i === state.turnIdx ? nextRack : r)),
          bag: nextBag,
          scores: nextScores,
          turnIdx: nextTurn,
          consecutivePasses: 0,
          winnerIdx,
          log: `Player ${state.turnIdx + 1} (Bot) played ${botPlay.wordsFormed[0]} (+${botPlay.score} pts).`,
        });
      } else {
        const passes = state.consecutivePasses + 1;
        const winnerIdx = passes >= 4 ? state.scores.indexOf(Math.max(...state.scores)) : null;
        const nextTurn = (state.turnIdx + 1) % 4;
        commitState({
          ...state,
          turnIdx: nextTurn,
          consecutivePasses: passes,
          winnerIdx,
          log: `Player ${state.turnIdx + 1} (Bot) passed.`,
        });
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [botSeats, commitState, isOnline, state]);

  // 3D WebGL Board Renderer
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const w = Math.max(240, container.clientWidth || 720);
    const h = Math.max(280, container.clientHeight || 430);
    renderer.setSize(w, h);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d1a');

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 80);
    camera.position.set(0, 15.8, 10.5);
    camera.lookAt(0, 0, 0.4);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9));
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.7);
    dir.position.set(6, 15, 8);
    scene.add(dir);

    const boardGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 0.42, 16.2),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(styleMeta.frameColor), roughness: 0.45 }),
    );
    frame.position.y = -0.22;
    boardGroup.add(frame);

    const sqGeo = new THREE.BoxGeometry(0.95, 0.08, 0.95);
    const tileGeo = new THREE.BoxGeometry(0.86, 0.22, 0.86);
    const texturesToDispose: THREE.CanvasTexture[] = [];

    const bonusColors: Record<Exclude<BonusType, null>, number> = {
      TW: 0xe11d48,
      DW: 0xfb7185,
      TL: 0x0284c7,
      DL: 0x38bdf8,
      STAR: 0xfacc15,
    };

    const draftMap = new Map(draftPlacements.map((d) => [d.idx, d.letter]));

    for (let i = 0; i < 225; i++) {
      const r = Math.floor(i / 15);
      const c = i % 15;
      const bonus = getSquareBonus(r, c);
      const sqColor = bonus ? bonusColors[bonus] : (r + c) % 2 === 0 ? styleMeta.lightSquare : styleMeta.darkSquare;
      const sqMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(sqColor), roughness: 0.45 });
      const sq = new THREE.Mesh(sqGeo, sqMat);
      sq.position.set(c - 7, 0, r - 7);
      sq.userData = { squareIdx: i };
      boardGroup.add(sq);

      const ch = draftMap.get(i) || state.grid[i];
      if (ch) {
        const tex = createTileTexture(ch);
        texturesToDispose.push(tex);
        const tileMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.25,
          emissive: draftMap.has(i) ? new THREE.Color(0xfacc15) : new THREE.Color(0x000000),
          emissiveIntensity: draftMap.has(i) ? 0.35 : 0,
        });
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.position.set(c - 7, 0.15, r - 7);
        tile.userData = { squareIdx: i };
        boardGroup.add(tile);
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
      const hits = raycaster.intersectObjects(boardGroup.children, false);
      const hit = hits.find((h) => typeof h.object.userData?.squareIdx === 'number');
      if (hit) {
        handleSquareClickRef.current(hit.object.userData.squareIdx as number);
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
      tileGeo.dispose();
      texturesToDispose.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, [draftPlacements, state.grid, styleMeta]);

  const activeRack = state.racks[isOnline ? onlineSeatIdx! : state.turnIdx] || [];
  const usedRackIndices = new Set(draftPlacements.map((d) => d.rackIdx));

  const handleReset = () => {
    setRewarded(false);
    setDraftPlacements([]);
    setSelectedRackIdx(null);
    setFeedback('');
    const fresh = createInitialScrabbleState();
    if (onSyncState) onSyncState(fresh);
    else setLocalState(fresh);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-black text-cyan-300">
            <Sparkles className="w-3.5 h-3.5" />
            Scrabble 3D (4 Players)
          </span>
          {!isOnline && (
            <select
              aria-label="Scrabble players preset"
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value as ScrabblePreset);
                handleReset();
              }}
              className="min-h-[40px] rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white outline-none"
            >
              <option value="1h3b" className="bg-slate-900">1 Human + 3 Bots</option>
              <option value="2h2b" className="bg-slate-900">2 Humans + 2 Bots</option>
              <option value="3h1b" className="bg-slate-900">3 Humans + 1 Bot</option>
              <option value="4h0b" className="bg-slate-900">4 Humans + 0 Bots</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="3D Scrabble Board Style"
            value={activeStyleId}
            onChange={(e) => {
              const id = e.target.value as BoardStyleId;
              if (canUseBoardStyle(id)) selectOrUnlockBoardStyle(id);
              else setActiveTab('shop');
            }}
            className="min-h-[40px] rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white outline-none"
          >
            {BOARD_STYLE_OPTIONS.map((st) => (
              <option key={st.id} value={st.id} className="bg-slate-900">
                {st.name} {canUseBoardStyle(st.id) ? '' : '(Shop)'}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Game
          </button>
        </div>
      </div>

      {/* 4-Player Scoreboard */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {state.scores.map((sc, idx) => {
          const active = state.turnIdx === idx && state.winnerIdx === null;
          const isBot = botSeats.has(idx);
          return (
            <div
              key={idx}
              className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between ${
                active
                  ? 'border-amber-400 bg-amber-400/15'
                  : 'border-white/15 bg-black/25'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-bold">
                {isBot ? <Bot className="w-3.5 h-3.5 text-cyan-300" /> : <Users className="w-3.5 h-3.5 text-emerald-300" />}
                P{idx + 1}{isBot ? ' Bot' : isOnline && onlineSeatIdx === idx ? ' (You)' : ''}
              </span>
              <span className="font-mono font-black text-sm">{sc} pts</span>
            </div>
          );
        })}
      </div>

      {/* 3D Board Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
        {webglError ? (
          <div className="h-[310px] sm:h-[360px] flex items-center justify-center p-6 text-white text-sm">
            WebGL 3D paused — refresh to display Scrabble 3D.
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-[46dvh] min-h-[270px] max-h-[500px] sm:h-[54dvh] cursor-pointer touch-none [&_canvas]:max-w-full" />
        )}
      </div>

      {/* Tile Rack & Action Bar */}
      <div className="bm-card rounded-2xl border border-white/15 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-white">{state.log}</span>
          <span className="opacity-70">Tiles left in bag: {state.bag.length}</span>
        </div>

        {feedback && (
          <p className="rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-1.5 text-xs font-bold text-rose-200">
            {feedback}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {activeRack.map((letter, idx) => {
              const placed = usedRackIndices.has(idx);
              const selected = selectedRackIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!isMyTurn || placed}
                  onClick={() => setSelectedRackIdx(selected ? null : idx)}
                  className={`relative h-12 w-11 rounded-xl border-2 font-black text-lg transition cursor-pointer disabled:opacity-30 ${
                    selected
                      ? 'border-amber-400 bg-amber-200 text-slate-950 -translate-y-1'
                      : 'border-amber-600/60 bg-amber-100 text-slate-900 hover:bg-amber-200'
                  }`}
                >
                  {letter}
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-slate-700">
                    {LETTER_SCORES[letter] || 1}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={draftPlacements.length === 0}
              onClick={() => setDraftPlacements([])}
              className="min-h-[44px] inline-flex items-center gap-1 rounded-xl bm-control px-3.5 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Recall
            </button>
            <button
              type="button"
              disabled={!isMyTurn || draftPlacements.length === 0}
              onClick={handlePlayWord}
              className="min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Play Word
            </button>
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={handlePassTurn}
              className="min-h-[44px] inline-flex items-center gap-1 rounded-xl bm-control px-3.5 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
