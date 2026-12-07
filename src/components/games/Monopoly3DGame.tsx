import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot, Building2, Dices, Home, RotateCcw, Smartphone, Users } from 'lucide-react';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { detectSoftwareWebGL, disposeObject3D } from '../../three/runnerModels';
import { MusicBar } from '../MusicBar';

export type MonopolyPreset = '1h3b' | '1h4b' | '2h2b' | '3h1b' | '3h2b' | '4h0b';

interface MonopolyTile {
  id: number;
  name: string;
  kind: 'go' | 'property' | 'chest' | 'chance' | 'tax' | 'jail' | 'parking' | 'gotojail' | 'rail';
  colorHex: string;
  price: number;
  rent: number;
  houseCost: number;
}

export interface MonopolyPlayer {
  id: number;
  name: string;
  color: string;
  isBot: boolean;
  pos: number;
  cash: number;
  jailed: boolean;
  bankrupt: boolean;
}

export interface MonopolySyncedState {
  players: MonopolyPlayer[];
  owners: Record<number, number>; // tileIdx -> playerId
  houses: Record<number, number>; // tileIdx -> 0..4
  turnIdx: number;
  dice: [number, number];
  awaitingBuy: number | null;
  winnerId: number | null;
  log: string;
}

// 24-space 7x7 perimeter 3D Monopoly board (7 spaces per side)
const BOARD_TILES: MonopolyTile[] = [
  { id: 0, name: 'GO', kind: 'go', colorHex: '#22c55e', price: 0, rent: 0, houseCost: 0 },
  { id: 1, name: 'Maple Ave', kind: 'property', colorHex: '#92400e', price: 60, rent: 14, houseCost: 50 },
  { id: 2, name: 'Chest', kind: 'chest', colorHex: '#38bdf8', price: 0, rent: 0, houseCost: 0 },
  { id: 3, name: 'Baltic Way', kind: 'property', colorHex: '#92400e', price: 80, rent: 18, houseCost: 50 },
  { id: 4, name: 'Frost Rail', kind: 'rail', colorHex: '#475569', price: 150, rent: 35, houseCost: 0 },
  { id: 5, name: 'Glacier Pl', kind: 'property', colorHex: '#0ea5e9', price: 110, rent: 24, houseCost: 60 },
  { id: 6, name: 'Jail Visit', kind: 'jail', colorHex: '#f97316', price: 0, rent: 0, houseCost: 0 },
  { id: 7, name: 'Sakura St', kind: 'property', colorHex: '#ec4899', price: 140, rent: 30, houseCost: 80 },
  { id: 8, name: 'Chance', kind: 'chance', colorHex: '#facc15', price: 0, rent: 0, houseCost: 0 },
  { id: 9, name: 'Venice Rd', kind: 'property', colorHex: '#ec4899', price: 160, rent: 34, houseCost: 80 },
  { id: 10, name: 'Solar Rail', kind: 'rail', colorHex: '#475569', price: 150, rent: 35, houseCost: 0 },
  { id: 11, name: 'Citrus Sq', kind: 'property', colorHex: '#f97316', price: 190, rent: 42, houseCost: 100 },
  { id: 12, name: 'Free Park', kind: 'parking', colorHex: '#10b981', price: 0, rent: 0, houseCost: 0 },
  { id: 13, name: 'Ruby Blvd', kind: 'property', colorHex: '#ef4444', price: 220, rent: 48, houseCost: 110 },
  { id: 14, name: 'City Tax', kind: 'tax', colorHex: '#64748b', price: 0, rent: 90, houseCost: 0 },
  { id: 15, name: 'Paris Tower', kind: 'property', colorHex: '#ef4444', price: 240, rent: 54, houseCost: 110 },
  { id: 16, name: 'Aurora Ln', kind: 'property', colorHex: '#eab308', price: 270, rent: 62, houseCost: 130 },
  { id: 17, name: 'Chance', kind: 'chance', colorHex: '#facc15', price: 0, rent: 0, houseCost: 0 },
  { id: 18, name: 'Go To Jail', kind: 'gotojail', colorHex: '#dc2626', price: 0, rent: 0, houseCost: 0 },
  { id: 19, name: 'Emerald Pk', kind: 'property', colorHex: '#16a34a', price: 300, rent: 70, houseCost: 150 },
  { id: 20, name: 'Chest', kind: 'chest', colorHex: '#38bdf8', price: 0, rent: 0, houseCost: 0 },
  { id: 21, name: 'Sapphire', kind: 'property', colorHex: '#2563eb', price: 350, rent: 82, houseCost: 170 },
  { id: 22, name: 'Metro Rail', kind: 'rail', colorHex: '#475569', price: 150, rent: 35, houseCost: 0 },
  { id: 23, name: 'Crown Plaza', kind: 'property', colorHex: '#2563eb', price: 400, rent: 96, houseCost: 180 },
];

const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7'];

function getTileCoord3D(tileIdx: number): [number, number] {
  // 24 tiles around a 7x7 grid perimeter (-3 .. +3)
  if (tileIdx <= 6) return [3 - tileIdx, 3];
  if (tileIdx <= 12) return [-3, 3 - (tileIdx - 6)];
  if (tileIdx <= 18) return [-3 + (tileIdx - 12), -3];
  return [3, -3 + (tileIdx - 18)];
}

function createInitialMonopolyState(preset: MonopolyPreset, onlineCount?: number): MonopolySyncedState {
  const count = onlineCount
    ? Math.max(4, Math.min(5, onlineCount))
    : preset === '1h4b' || preset === '3h2b'
      ? 5
      : 4;
  const humans = onlineCount
    ? count
    : preset === '1h3b' || preset === '1h4b'
      ? 1
      : preset === '2h2b'
        ? 2
        : preset === '3h1b' || preset === '3h2b'
          ? 3
          : 4;

  const players: MonopolyPlayer[] = Array.from({ length: count }, (_, i) => ({
    id: i,
    name: i < humans ? `Player ${i + 1}` : `Bot ${i + 1}`,
    color: PLAYER_COLORS[i],
    isBot: i >= humans,
    pos: 0,
    cash: 1500,
    jailed: false,
    bankrupt: false,
  }));

  return {
    players,
    owners: {},
    houses: {},
    turnIdx: 0,
    dice: [1, 1],
    awaitingBuy: null,
    winnerId: null,
    log: `${players[0].name} leads off! Roll the 3D dice.`,
  };
}

function createTileLabelTexture(tile: MonopolyTile): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 160, 160);
    ctx.fillStyle = tile.colorHex;
    ctx.fillRect(0, 0, 160, 40);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 156);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tile.name.slice(0, 11), 80, 92);
    if (tile.price > 0) {
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#0369a1';
      ctx.fillText(`$${tile.price}`, 80, 132);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Monopoly3DGame({
  level = 1,
  onlineSeatIdx,
  externalState,
  onSyncState,
  onComplete,
}: {
  level?: number;
  onlineSeatIdx?: number | null;
  externalState?: MonopolySyncedState | null;
  onSyncState?: (next: MonopolySyncedState) => void;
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
  const isTouchPhoneOrTablet = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth <= 1024 ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0
    );
  }, []);

  const [preset, setPreset] = useState<MonopolyPreset>('1h3b');
  const [localState, setLocalState] = useState<MonopolySyncedState>(() =>
    createInitialMonopolyState('1h3b'),
  );
  const [webglError, setWebglError] = useState(false);
  const [rewarded, setRewarded] = useState(false);

  const state = externalState || localState;
  const isOnline = typeof onlineSeatIdx === 'number' && Boolean(onSyncState);
  const currentPlayer = state.players[state.turnIdx] || state.players[0];
  const isMyTurn =
    state.winnerId === null &&
    (isOnline ? onlineSeatIdx === state.turnIdx : !currentPlayer.isBot);

  const mountRef = useRef<HTMLDivElement | null>(null);

  const advanceTurn = useCallback((s: MonopolySyncedState, logMsg: string): MonopolySyncedState => {
    const alive = s.players.filter((p) => !p.bankrupt);
    if (alive.length <= 1) {
      const winner = alive[0] || s.players[0];
      return {
        ...s,
        awaitingBuy: null,
        winnerId: winner.id,
        log: `${winner.name} claims the Monopoly 3D Empire!`,
      };
    }
    let nextIdx = (s.turnIdx + 1) % s.players.length;
    while (s.players[nextIdx].bankrupt) {
      nextIdx = (nextIdx + 1) % s.players.length;
    }
    return {
      ...s,
      turnIdx: nextIdx,
      awaitingBuy: null,
      log: logMsg,
    };
  }, []);

  const commitState = useCallback(
    (next: MonopolySyncedState) => {
      if (onSyncState) onSyncState(next);
      else setLocalState(next);

      if (next.winnerId !== null && !rewarded && onComplete) {
        setRewarded(true);
        const winner = next.players.find((p) => p.id === next.winnerId);
        const won = isOnline ? next.winnerId === onlineSeatIdx : !winner?.isBot;
        onComplete(
          'monopoly',
          won ? 1400 : 450,
          won,
          won ? tier.coinReward + 90 : 30,
          won ? tier.gemReward + 5 : 2,
          won ? tier.xpReward + 110 : 50,
          next.log,
        );
      }
    },
    [isOnline, onComplete, onSyncState, onlineSeatIdx, rewarded, tier],
  );

  const executeRoll = useCallback(
    (curState: MonopolySyncedState) => {
      if (curState.winnerId !== null || curState.awaitingBuy !== null) return;
      const pIdx = curState.turnIdx;
      const players = curState.players.map((p) => ({ ...p }));
      const p = players[pIdx];
      const owners = { ...curState.owners };
      const houses = { ...curState.houses };

      if (p.jailed) {
        p.jailed = false;
        p.cash -= 50;
        const next = advanceTurn(
          { ...curState, players, owners, houses },
          `${p.name} paid $50 bail to exit Jail.`,
        );
        commitState(next);
        return;
      }

      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const total = d1 + d2;
      const prevPos = p.pos;
      p.pos = (prevPos + total) % BOARD_TILES.length;

      let note = `${p.name} rolled ${d1}+${d2} (${total}) -> ${BOARD_TILES[p.pos].name}. `;
      if (prevPos + total >= BOARD_TILES.length) {
        p.cash += 200;
        note += 'Passed GO (+$200)! ';
      }

      const tile = BOARD_TILES[p.pos];
      playSound('tap');

      if (tile.kind === 'gotojail') {
        p.pos = 6;
        p.jailed = true;
        commitState(advanceTurn({ ...curState, players, owners, houses, dice: [d1, d2] }, note + 'Sent straight to Jail!'));
        return;
      }

      if (tile.kind === 'tax') {
        p.cash -= tile.rent;
        if (p.cash <= 0) {
          p.bankrupt = true;
          note += 'Bankrupt on tax!';
        } else {
          note += `Paid $${tile.rent} tax.`;
        }
        commitState(advanceTurn({ ...curState, players, owners, houses, dice: [d1, d2] }, note));
        return;
      }

      if (tile.kind === 'chance' || tile.kind === 'chest') {
        const delta = Math.random() > 0.42 ? 120 : -65;
        p.cash += delta;
        if (p.cash <= 0) p.bankrupt = true;
        note += delta > 0 ? `Bonus card +$${delta}!` : `Repair fee -$${Math.abs(delta)}.`;
        commitState(advanceTurn({ ...curState, players, owners, houses, dice: [d1, d2] }, note));
        return;
      }

      if (tile.kind === 'property' || tile.kind === 'rail') {
        const ownerId = owners[tile.id];
        if (ownerId === undefined) {
          if (p.cash >= tile.price) {
            commitState({
              players,
              owners,
              houses,
              turnIdx: pIdx,
              dice: [d1, d2],
              awaitingBuy: tile.id,
              winnerId: null,
              log: `${note}Available for $${tile.price}! Buy or Pass?`,
            });
            return;
          }
          commitState(advanceTurn({ ...curState, players, owners, houses, dice: [d1, d2] }, note + 'Too costly to buy.'));
          return;
        }
        if (ownerId !== p.id) {
          const owner = players.find((pl) => pl.id === ownerId);
          if (owner && !owner.bankrupt) {
            const rentAmt = tile.rent * (1 + (houses[tile.id] || 0));
            p.cash -= rentAmt;
            owner.cash += rentAmt;
            if (p.cash <= 0) {
              p.bankrupt = true;
              note += `Paid $${rentAmt} to ${owner.name} and went bankrupt!`;
            } else {
              note += `Paid $${rentAmt} rent to ${owner.name}.`;
            }
          }
        }
      }

      commitState(advanceTurn({ ...curState, players, owners, houses, dice: [d1, d2] }, note));
    },
    [advanceTurn, commitState],
  );

  const handleBuyDecision = useCallback(
    (buy: boolean) => {
      if (state.awaitingBuy === null) return;
      const tile = BOARD_TILES[state.awaitingBuy];
      const players = state.players.map((p) => ({ ...p }));
      const p = players[state.turnIdx];
      const owners = { ...state.owners };
      const houses = { ...state.houses };

      let msg = `${p.name} passed on ${tile.name}.`;
      if (buy && p.cash >= tile.price) {
        p.cash -= tile.price;
        owners[tile.id] = p.id;
        houses[tile.id] = 0;
        msg = `${p.name} bought ${tile.name} for $${tile.price}!`;
        playSound('success');
      }
      commitState(advanceTurn({ ...state, players, owners, houses }, msg));
    },
    [advanceTurn, commitState, state],
  );

  const handleBuildHouse = () => {
    if (!isMyTurn || state.awaitingBuy !== null) return;
    const targetTile = BOARD_TILES.find(
      (t) =>
        t.kind === 'property' &&
        state.owners[t.id] === currentPlayer.id &&
        (state.houses[t.id] || 0) < 3 &&
        currentPlayer.cash >= t.houseCost,
    );
    if (!targetTile) return;
    const players = state.players.map((p, idx) =>
      idx === state.turnIdx ? { ...p, cash: p.cash - targetTile.houseCost } : p,
    );
    const houses = { ...state.houses, [targetTile.id]: (state.houses[targetTile.id] || 0) + 1 };
    playSound('success');
    commitState({
      ...state,
      players,
      houses,
      log: `${currentPlayer.name} built a 3D House on ${targetTile.name}!`,
    });
  };

  // Bot turn driver
  useEffect(() => {
    if (isOnline || state.winnerId !== null || !currentPlayer.isBot) return;
    const t = setTimeout(() => {
      if (state.awaitingBuy !== null) {
        const tile = BOARD_TILES[state.awaitingBuy];
        handleBuyDecision(currentPlayer.cash >= tile.price + 120);
      } else {
        executeRoll(state);
      }
    }, 620);
    return () => clearTimeout(t);
  }, [currentPlayer.cash, currentPlayer.isBot, executeRoll, handleBuyDecision, isOnline, state]);

  // 3D WebGL Renderer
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

    const w = Math.max(320, container.clientWidth || 700);
    const h = Math.max(320, container.clientHeight || 420);
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09131d');

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.2, 60);
    camera.position.set(0, 10.6, 8.8);
    camera.lookAt(0, 0, 0.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.9));
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.8);
    dir.position.set(5, 13, 7);
    scene.add(dir);

    const boardGroup = new THREE.Group();
    const centerBoard = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.35, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.7 }),
    );
    centerBoard.position.y = -0.2;
    boardGroup.add(centerBoard);

    const tileGeo = new THREE.BoxGeometry(1.04, 0.14, 1.04);
    const houseGeo = new THREE.BoxGeometry(0.22, 0.24, 0.22);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3 });
    const texturesToDispose: THREE.CanvasTexture[] = [];

    for (const tile of BOARD_TILES) {
      const [tx, tz] = getTileCoord3D(tile.id);
      const tex = createTileLabelTexture(tile);
      texturesToDispose.push(tex);
      const tMesh = new THREE.Mesh(
        tileGeo,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38 }),
      );
      tMesh.position.set(tx * 1.08, 0.04, tz * 1.08);
      boardGroup.add(tMesh);

      const ownerId = state.owners[tile.id];
      if (ownerId !== undefined) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(1.06, 0.04, 1.06),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(PLAYER_COLORS[ownerId]) }),
        );
        ring.position.set(tx * 1.08, -0.02, tz * 1.08);
        boardGroup.add(ring);
      }

      const hCount = state.houses[tile.id] || 0;
      for (let hi = 0; hi < hCount; hi++) {
        const hMesh = new THREE.Mesh(houseGeo, houseMat);
        hMesh.position.set(tx * 1.08 - 0.28 + hi * 0.26, 0.22, tz * 1.08 - 0.25);
        boardGroup.add(hMesh);
      }
    }

    // 3D Player Pawns
    const tokenGeo = new THREE.ConeGeometry(0.2, 0.52, 12);
    const tokenHeadGeo = new THREE.SphereGeometry(0.14, 10, 8);
    state.players.forEach((p, idx) => {
      if (p.bankrupt) return;
      const [px, pz] = getTileCoord3D(p.pos);
      const offsetX = ((idx % 3) - 1) * 0.24;
      const offsetZ = (Math.floor(idx / 3) - 0.5) * 0.24;
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.color), roughness: 0.25, metalness: 0.4 });
      const body = new THREE.Mesh(tokenGeo, mat);
      body.position.set(px * 1.08 + offsetX, 0.36, pz * 1.08 + offsetZ);
      const head = new THREE.Mesh(tokenHeadGeo, mat);
      head.position.set(px * 1.08 + offsetX, 0.65, pz * 1.08 + offsetZ);
      boardGroup.add(body, head);
    });

    // Two 3D Dice in center felt
    const dieGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    const dieMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
    const d1 = new THREE.Mesh(dieGeo, dieMat);
    d1.position.set(-0.55, 0.3, 0);
    d1.rotation.set(state.dice[0] * 0.4, state.dice[1] * 0.5, 0);
    const d2 = new THREE.Mesh(dieGeo, dieMat);
    d2.position.set(0.55, 0.3, 0);
    d2.rotation.set(state.dice[1] * 0.5, state.dice[0] * 0.4, 0.2);
    boardGroup.add(d1, d2);

    scene.add(boardGroup);
    renderer.render(scene, camera);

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
      disposeObject3D(boardGroup);
      tileGeo.dispose();
      houseGeo.dispose();
      houseMat.dispose();
      tokenGeo.dispose();
      tokenHeadGeo.dispose();
      dieGeo.dispose();
      dieMat.dispose();
      texturesToDispose.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, [state]);

  const handleReset = (nextPreset: MonopolyPreset = preset) => {
    setRewarded(false);
    const fresh = createInitialMonopolyState(nextPreset);
    if (onSyncState) onSyncState(fresh);
    else setLocalState(fresh);
  };

  const canBuildHouse =
    isMyTurn &&
    state.awaitingBuy === null &&
    BOARD_TILES.some(
      (t) =>
        t.kind === 'property' &&
        state.owners[t.id] === currentPlayer.id &&
        (state.houses[t.id] || 0) < 3 &&
        currentPlayer.cash >= t.houseCost,
    );

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-black text-emerald-300">
            <Building2 className="w-3.5 h-3.5" />
            Monopoly 3D (4–5 Players)
          </span>

          {!isOnline && (
            <select
              aria-label="Monopoly 3D Players Preset"
              value={preset}
              onChange={(e) => {
                const val = e.target.value as MonopolyPreset;
                setPreset(val);
                handleReset(val);
              }}
              className="rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-bold text-white outline-none"
            >
              <option value="1h3b" className="bg-slate-900">1 Human + 3 Bots (4P)</option>
              <option value="1h4b" className="bg-slate-900">1 Human + 4 Bots (5P)</option>
              <option value="2h2b" disabled={!isTouchPhoneOrTablet} className="bg-slate-900">
                2 Humans + 2 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="3h1b" disabled={!isTouchPhoneOrTablet} className="bg-slate-900">
                3 Humans + 1 Bot {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="3h2b" disabled={!isTouchPhoneOrTablet} className="bg-slate-900">
                3 Humans + 2 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="4h0b" disabled={!isTouchPhoneOrTablet} className="bg-slate-900">
                4 Humans + 0 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleReset()}
          className="inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Empire
        </button>
      </div>

      {!isTouchPhoneOrTablet && !isOnline && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200 flex items-center gap-2">
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>
            Multi-human local pass-and-play is restricted to Phones & Tablets. On desktop, enjoy 4–5 Player games vs Bots or Live Online Arena!
          </span>
        </div>
      )}

      {/* Player Balances */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {state.players.map((pl, idx) => (
          <div
            key={pl.id}
            className={`rounded-xl border px-3 py-2 text-xs ${
              state.turnIdx === idx && state.winnerId === null
                ? 'border-amber-400 bg-amber-400/15'
                : pl.bankrupt
                  ? 'border-white/10 bg-black/40 opacity-45'
                  : 'border-white/15 bg-black/25'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pl.color }} />
                {pl.name}
              </span>
              {pl.isBot ? <Bot className="w-3.5 h-3.5 text-cyan-300" /> : <Users className="w-3.5 h-3.5 text-emerald-300" />}
            </div>
            <p className="font-mono font-black text-sm mt-1">
              {pl.bankrupt ? 'BANKRUPT' : `$${pl.cash}`}
            </p>
          </div>
        ))}
      </div>

      {/* 3D Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
        {webglError ? (
          <div className="h-[360px] flex items-center justify-center p-6 text-white text-sm">
            WebGL 3D paused — refresh tab to view Monopoly 3D.
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-[350px] sm:h-[420px]" />
        )}
      </div>

      {/* Turn Controls */}
      <div className="bm-card rounded-2xl border border-white/15 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold text-white">{state.log}</p>
          <p className="text-[11px] opacity-70">
            Last Roll: {state.dice[0]} + {state.dice[1]} = {state.dice[0] + state.dice[1]}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {state.awaitingBuy !== null && isMyTurn ? (
            <>
              <button
                type="button"
                onClick={() => handleBuyDecision(true)}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 cursor-pointer"
              >
                Buy {BOARD_TILES[state.awaitingBuy].name} (${BOARD_TILES[state.awaitingBuy].price})
              </button>
              <button
                type="button"
                onClick={() => handleBuyDecision(false)}
                className="rounded-xl bm-control px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Skip
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!isMyTurn || state.winnerId !== null}
                onClick={() => executeRoll(state)}
                className="bm-btn-accent inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-black disabled:opacity-45 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                Roll 3D Dice
              </button>
              {canBuildHouse && (
                <button
                  type="button"
                  onClick={handleBuildHouse}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs font-bold text-emerald-300 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Build 3D House
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
