import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot, Building2, Dices, Eye, Grid2x2, Home, RotateCcw, Smartphone, Users } from 'lucide-react';
import { playSound } from '../../data/gamesContent';
import { getLevelTier } from '../../data/levelGenerator';
import { detectSoftwareWebGL, disposeObject3D } from '../../three/runnerModels';
import { MusicBar } from '../MusicBar';

export type MonopolyPreset = '1h3b' | '1h4b' | '2h2b' | '3h1b' | '3h2b' | '4h0b';
export type MonopolyViewMode = '3d-angled' | '3d-top' | '2d-clear';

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

// 24-space 7x7 perimeter Monopoly board (7 spaces per side)
const BOARD_TILES: MonopolyTile[] = [
  { id: 0, name: 'GO', kind: 'go', colorHex: '#16a34a', price: 0, rent: 0, houseCost: 0 },
  { id: 1, name: 'Maple Ave', kind: 'property', colorHex: '#92400e', price: 60, rent: 14, houseCost: 50 },
  { id: 2, name: 'Chest', kind: 'chest', colorHex: '#0284c7', price: 0, rent: 0, houseCost: 0 },
  { id: 3, name: 'Baltic Way', kind: 'property', colorHex: '#92400e', price: 80, rent: 18, houseCost: 50 },
  { id: 4, name: 'Frost Rail', kind: 'rail', colorHex: '#334155', price: 150, rent: 35, houseCost: 0 },
  { id: 5, name: 'Glacier Pl', kind: 'property', colorHex: '#0ea5e9', price: 110, rent: 24, houseCost: 60 },
  { id: 6, name: 'Jail Visit', kind: 'jail', colorHex: '#ea580c', price: 0, rent: 0, houseCost: 0 },
  { id: 7, name: 'Sakura St', kind: 'property', colorHex: '#db2777', price: 140, rent: 30, houseCost: 80 },
  { id: 8, name: 'Chance', kind: 'chance', colorHex: '#eab308', price: 0, rent: 0, houseCost: 0 },
  { id: 9, name: 'Venice Rd', kind: 'property', colorHex: '#db2777', price: 160, rent: 34, houseCost: 80 },
  { id: 10, name: 'Solar Rail', kind: 'rail', colorHex: '#334155', price: 150, rent: 35, houseCost: 0 },
  { id: 11, name: 'Citrus Sq', kind: 'property', colorHex: '#f97316', price: 190, rent: 42, houseCost: 100 },
  { id: 12, name: 'Free Park', kind: 'parking', colorHex: '#059669', price: 0, rent: 0, houseCost: 0 },
  { id: 13, name: 'Ruby Blvd', kind: 'property', colorHex: '#dc2626', price: 220, rent: 48, houseCost: 110 },
  { id: 14, name: 'City Tax', kind: 'tax', colorHex: '#475569', price: 0, rent: 90, houseCost: 0 },
  { id: 15, name: 'Paris Tower', kind: 'property', colorHex: '#dc2626', price: 240, rent: 54, houseCost: 110 },
  { id: 16, name: 'Aurora Ln', kind: 'property', colorHex: '#ca8a04', price: 270, rent: 62, houseCost: 130 },
  { id: 17, name: 'Chance', kind: 'chance', colorHex: '#eab308', price: 0, rent: 0, houseCost: 0 },
  { id: 18, name: 'Go To Jail', kind: 'gotojail', colorHex: '#b91c1c', price: 0, rent: 0, houseCost: 0 },
  { id: 19, name: 'Emerald Pk', kind: 'property', colorHex: '#15803d', price: 300, rent: 70, houseCost: 150 },
  { id: 20, name: 'Chest', kind: 'chest', colorHex: '#0284c7', price: 0, rent: 0, houseCost: 0 },
  { id: 21, name: 'Sapphire', kind: 'property', colorHex: '#2563eb', price: 350, rent: 82, houseCost: 170 },
  { id: 22, name: 'Metro Rail', kind: 'rail', colorHex: '#334155', price: 150, rent: 35, houseCost: 0 },
  { id: 23, name: 'Crown Plaza', kind: 'property', colorHex: '#1d4ed8', price: 400, rent: 96, houseCost: 180 },
];

const PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7'];
const PLAYER_SHORT = ['P1', 'P2', 'P3', 'P4', 'P5'];

function getTileCoord3D(tileIdx: number): [number, number] {
  if (tileIdx <= 6) return [3 - tileIdx, 3];
  if (tileIdx <= 12) return [-3, 3 - (tileIdx - 6)];
  if (tileIdx <= 18) return [-3 + (tileIdx - 12), -3];
  return [3, -3 + (tileIdx - 18)];
}

// Map 2D 7x7 CSS grid (row 0..6, col 0..6) to tile index or null for interior
function getTileAtGridCell(row: number, col: number): MonopolyTile | null {
  for (const tile of BOARD_TILES) {
    const [tx, tz] = getTileCoord3D(tile.id);
    const gridCol = tx + 3;
    const gridRow = tz + 3;
    if (gridRow === row && gridCol === col) return tile;
  }
  return null;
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
    log: `${players[0].name} leads off! Roll the dice.`,
  };
}

function createTileLabelTexture(
  tile: MonopolyTile,
  ownerColor?: string,
  ownerLabel?: string,
  houseCount = 0,
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm crisp ivory cardstock face
    ctx.fillStyle = '#fcfcfd';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle inner tint for special spaces
    if (tile.kind === 'go') {
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(0, 0, 512, 512);
    } else if (tile.kind === 'gotojail') {
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(0, 0, 512, 512);
    } else if (tile.kind === 'parking') {
      ctx.fillStyle = '#f0fdf4';
      ctx.fillRect(0, 0, 512, 512);
    } else if (tile.kind === 'chance') {
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(0, 0, 512, 512);
    } else if (tile.kind === 'chest') {
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(0, 0, 512, 512);
    }

    // Header band
    ctx.fillStyle = tile.colorHex;
    ctx.fillRect(0, 0, 512, 126);

    // Subtle glossy bottom divider line on header
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 122, 512, 6);

    // Crisp outer frame (vivid owner color when purchased)
    ctx.strokeStyle = ownerColor || '#1e293b';
    ctx.lineWidth = ownerColor ? 26 : 12;
    const inset = ownerColor ? 13 : 6;
    ctx.strokeRect(inset, inset, 512 - inset * 2, 512 - inset * 2);

    // Kind label in header band
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headerTag =
      tile.kind === 'go'
        ? 'COLLECT +$200'
        : tile.kind === 'rail'
          ? 'RAILROAD'
          : tile.kind === 'tax'
            ? 'PAY TAX'
            : tile.kind === 'chest'
              ? 'CHEST'
              : tile.kind === 'chance'
                ? 'CHANCE'
                : tile.kind === 'jail'
                  ? 'JUST VISITING'
                  : tile.kind === 'gotojail'
                    ? 'GO TO JAIL'
                    : tile.kind === 'parking'
                      ? 'FREE PARK'
                      : 'PROPERTY';
    ctx.fillText(headerTag, 256, 66);

    // Tile Name (large, ultra-readable dark ink)
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 62px system-ui, sans-serif';
    ctx.fillText(tile.name.slice(0, 12), 256, 224);

    // Clear Price + Rent or Special Symbol
    if (tile.price > 0) {
      ctx.font = '900 72px ui-monospace, monospace';
      ctx.fillStyle = '#0f766e';
      ctx.fillText(`$${tile.price}`, 256, 316);

      const currentRent = tile.rent * (1 + houseCount);
      ctx.font = '700 38px ui-monospace, monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText(`RENT $${currentRent}`, 256, 382);
    } else if (tile.kind === 'tax') {
      ctx.font = '900 74px ui-monospace, monospace';
      ctx.fillStyle = '#b91c1c';
      ctx.fillText(`-$${tile.rent}`, 256, 326);
    } else if (tile.kind === 'go') {
      ctx.font = '900 88px system-ui, sans-serif';
      ctx.fillStyle = '#15803d';
      ctx.fillText('GO →', 256, 336);
    } else if (tile.kind === 'chance') {
      ctx.font = '900 96px system-ui, sans-serif';
      ctx.fillStyle = '#a16207';
      ctx.fillText('?', 256, 336);
    } else if (tile.kind === 'chest') {
      ctx.font = '900 70px system-ui, sans-serif';
      ctx.fillStyle = '#0369a1';
      ctx.fillText('★ BONUS', 256, 334);
    } else if (tile.kind === 'jail' || tile.kind === 'gotojail') {
      ctx.strokeStyle = tile.kind === 'gotojail' ? '#b91c1c' : '#ea580c';
      ctx.lineWidth = 10;
      for (let i = 0; i < 4; i++) {
        const bx = 186 + i * 46;
        ctx.beginPath();
        ctx.moveTo(bx, 286);
        ctx.lineTo(bx, 404);
        ctx.stroke();
      }
    }

    // Owner badge strip at bottom
    if (ownerColor && ownerLabel) {
      ctx.fillStyle = ownerColor;
      ctx.fillRect(28, 418, 456, 66);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 38px system-ui, sans-serif';
      ctx.fillText(
        houseCount > 0 ? `${ownerLabel} · ${houseCount} HOUSE${houseCount > 1 ? 'S' : ''}` : `OWNED · ${ownerLabel}`,
        256,
        452,
      );
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createDieFaceTexture(value: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Ivory rounded-feel face
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 160, 160);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 152, 152);

    const pipCoords: Record<number, Array<[number, number]>> = {
      1: [[80, 80]],
      2: [[44, 44], [116, 116]],
      3: [[44, 44], [80, 80], [116, 116]],
      4: [[44, 44], [116, 44], [44, 116], [116, 116]],
      5: [[44, 44], [116, 44], [80, 80], [44, 116], [116, 116]],
      6: [[44, 38], [116, 38], [44, 80], [116, 80], [44, 122], [116, 122]],
    };
    ctx.fillStyle = value === 1 ? '#dc2626' : '#0f172a';
    for (const [x, y] of pipCoords[value] || pipCoords[1]) {
      ctx.beginPath();
      ctx.arc(x, y, value === 1 ? 19 : 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getStandardSixDieFaces(topValue: number): [number, number, number, number, number, number] {
  // Opposite faces sum to 7. BoxGeometry order: +X, -X, +Y(top), -Y(bottom), +Z, -Z
  const top = Math.max(1, Math.min(6, topValue));
  const bottom = 7 - top;
  const sideMap: Record<number, [number, number, number, number]> = {
    1: [2, 5, 3, 4],
    2: [6, 1, 3, 4],
    3: [2, 5, 6, 1],
    4: [2, 5, 1, 6],
    5: [1, 6, 3, 4],
    6: [5, 2, 3, 4],
  };
  const [px, nx, pz, nz] = sideMap[top];
  return [px, nx, top, bottom, pz, nz];
}

function createCenterFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 340);
    grad.addColorStop(0, '#0f766e');
    grad.addColorStop(0.55, '#065f46');
    grad.addColorStop(1, '#043d2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle woven felt grain
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 512, 1);
    }

    // Double gold inlay border
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 472, 472);
    ctx.strokeStyle = 'rgba(245,196,81,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 440, 440);

    // Center crest band
    ctx.fillStyle = 'rgba(2, 44, 34, 0.72)';
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 4;
    ctx.fillRect(66, 98, 380, 92);
    ctx.strokeRect(66, 98, 380, 92);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MONOPOLY', 256, 146);

    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('2027 EDITION · TAP ANY TILE', 256, 368);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('PASS GO · COLLECT $200', 256, 404);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWalnutTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4a2c1b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const y = (i / 60) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(28,15,8,0.22)' : 'rgba(120,76,44,0.16)';
      ctx.fillRect(0, y, 256, 3 + (i % 3));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function DiceFace({ value }: { value: number }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] || [4];
  return (
    <div className="w-10 h-10 rounded-lg bg-white border-2 border-slate-300 shadow-md p-1.5 grid grid-cols-3 grid-rows-3 place-items-center">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`w-1.5 h-1.5 rounded-full ${
            active.includes(i)
              ? value === 1
                ? 'bg-rose-600'
                : 'bg-slate-900'
              : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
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
  const [viewMode, setViewMode] = useState<MonopolyViewMode>('3d-angled');
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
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
  const showing2D = viewMode === '2d-clear' || webglError;

  const activeInspectTile = useMemo(() => {
    const id = selectedTileId ?? state.awaitingBuy ?? currentPlayer.pos ?? 0;
    return BOARD_TILES[id] || BOARD_TILES[0];
  }, [currentPlayer.pos, selectedTileId, state.awaitingBuy]);

  const advanceTurn = useCallback((s: MonopolySyncedState, logMsg: string): MonopolySyncedState => {
    const alive = s.players.filter((p) => !p.bankrupt);
    if (alive.length <= 1) {
      const winner = alive[0] || s.players[0];
      return {
        ...s,
        awaitingBuy: null,
        winnerId: winner.id,
        log: `${winner.name} claims the Monopoly Empire!`,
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
          won ? tier.coinReward + 150 : 45,
          won ? 2 : 0,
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
      log: `${currentPlayer.name} built a House on ${targetTile.name}!`,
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
    if (showing2D) return;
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

    const w = Math.max(240, container.clientWidth || 740);
    const h = Math.max(280, container.clientHeight || 500);
    renderer.setSize(w, h);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.75 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    if (!isSoftwareGl) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c192c');

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.2, 80);
    const positionCamera = (width: number, height: number) => {
      const aspect = width / Math.max(1, height);
      const narrowPull = aspect < 1 ? Math.min(1.85, 1.05 / Math.max(0.55, aspect)) : aspect < 1.25 ? 1.14 : 1;
      camera.aspect = aspect;
      if (viewMode === '3d-top') {
        camera.position.set(0, 12.2 * narrowPull, 1.1 * narrowPull);
        camera.lookAt(0, 0, 0);
      } else {
        camera.position.set(0, 9.2 * narrowPull, 7.6 * narrowPull);
        camera.lookAt(0, 0, 0.2);
      }
      camera.updateProjectionMatrix();
    };
    positionCamera(w, h);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.15));
    const dir = new THREE.DirectionalLight(0xfffbeb, 2.2);
    dir.position.set(6, 15, 8);
    if (!isSoftwareGl) {
      dir.castShadow = true;
      dir.shadow.mapSize.set(1024, 1024);
      dir.shadow.camera.near = 2;
      dir.shadow.camera.far = 32;
      dir.shadow.camera.left = -6;
      dir.shadow.camera.right = 6;
      dir.shadow.camera.top = 6;
      dir.shadow.camera.bottom = -6;
      dir.shadow.bias = -0.0005;
    }
    const rim = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    rim.position.set(-7, 10, -7);
    scene.add(dir, rim);

    const boardGroup = new THREE.Group();
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const centerFeltTex = createCenterFeltTexture();
    centerFeltTex.anisotropy = maxAnisotropy;
    const walnutTex = createWalnutTexture();
    walnutTex.anisotropy = maxAnisotropy;

    // Beveled walnut outer cabinet + brass trim inlay
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(9.05, 0.44, 9.05),
      new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.42, metalness: 0.08 }),
    );
    outerFrame.position.y = -0.32;
    outerFrame.receiveShadow = true;
    boardGroup.add(outerFrame);

    const goldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(8.12, 0.06, 8.12),
      new THREE.MeshStandardMaterial({ color: 0xd4a948, roughness: 0.25, metalness: 0.85 }),
    );
    goldTrim.position.y = -0.08;
    boardGroup.add(goldTrim);

    const centerBoard = new THREE.Mesh(
      new THREE.BoxGeometry(8.02, 0.24, 8.02),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.75 }),
    );
    centerBoard.position.y = -0.14;
    centerBoard.receiveShadow = true;
    boardGroup.add(centerBoard);

    const centerFeltTop = new THREE.Mesh(
      new THREE.PlaneGeometry(5.38, 5.38),
      new THREE.MeshStandardMaterial({ map: centerFeltTex, roughness: 0.9 }),
    );
    centerFeltTop.rotation.x = -Math.PI / 2;
    centerFeltTop.position.y = -0.005;
    centerFeltTop.receiveShadow = true;
    boardGroup.add(centerFeltTop);

    const tileGeo = new THREE.BoxGeometry(1.06, 0.14, 1.06);
    const houseBaseGeo = new THREE.BoxGeometry(0.24, 0.18, 0.24);
    const houseRoofGeo = new THREE.ConeGeometry(0.2, 0.16, 4);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.28 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 });
    const selectHighlightGeo = new THREE.RingGeometry(0.56, 0.64, 4);
    selectHighlightGeo.rotateX(-Math.PI / 2);
    selectHighlightGeo.rotateY(Math.PI / 4);
    const selectHighlightMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const texturesToDispose: THREE.CanvasTexture[] = [centerFeltTex, walnutTex];
    const clickableMeshes: THREE.Mesh[] = [];

    for (const tile of BOARD_TILES) {
      const [tx, tz] = getTileCoord3D(tile.id);
      const ownerId = state.owners[tile.id];
      const owner = ownerId !== undefined ? state.players.find((p) => p.id === ownerId) : undefined;
      const hCount = state.houses[tile.id] || 0;

      const tex = createTileLabelTexture(
        tile,
        owner?.color,
        owner ? PLAYER_SHORT[owner.id] : undefined,
        hCount,
        maxAnisotropy,
      );
      texturesToDispose.push(tex);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28 });
      const tMesh = new THREE.Mesh(tileGeo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      tMesh.position.set(tx * 1.1, 0.04, tz * 1.1);
      tMesh.receiveShadow = true;
      tMesh.userData = { tileId: tile.id };
      clickableMeshes.push(tMesh);
      boardGroup.add(tMesh);

      if (owner) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(1.13, 0.06, 1.13),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(owner.color),
            emissive: new THREE.Color(owner.color),
            emissiveIntensity: 0.28,
            roughness: 0.35,
          }),
        );
        ring.position.set(tx * 1.1, -0.01, tz * 1.1);
        boardGroup.add(ring);
      }

      if (selectedTileId === tile.id || (selectedTileId === null && state.awaitingBuy === tile.id)) {
        const selRing = new THREE.Mesh(selectHighlightGeo, selectHighlightMat);
        selRing.position.set(tx * 1.1, 0.125, tz * 1.1);
        selRing.scale.set(1.26, 1.26, 1.26);
        boardGroup.add(selRing);
      }

      for (let hi = 0; hi < hCount; hi++) {
        const hx = tx * 1.1 - 0.28 + hi * 0.28;
        const hz = tz * 1.1 - 0.33;
        const hBase = new THREE.Mesh(houseBaseGeo, houseMat);
        hBase.position.set(hx, 0.2, hz);
        hBase.castShadow = !isSoftwareGl;
        const hRoof = new THREE.Mesh(houseRoofGeo, roofMat);
        hRoof.rotation.y = Math.PI / 4;
        hRoof.position.set(hx, 0.36, hz);
        hRoof.castShadow = !isSoftwareGl;
        boardGroup.add(hBase, hRoof);
      }
    }

    // 3D Player Pawns with metallic pedestal collar + contact shadow + active gold ring
    const tokenGeo = new THREE.ConeGeometry(0.21, 0.56, 18);
    const tokenHeadGeo = new THREE.SphereGeometry(0.15, 16, 14);
    const collarGeo = new THREE.TorusGeometry(0.22, 0.042, 10, 22);
    collarGeo.rotateX(Math.PI / 2);
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.3 });
    const shadowDiscGeo = new THREE.CircleGeometry(0.27, 18);
    shadowDiscGeo.rotateX(-Math.PI / 2);
    const shadowDiscMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.28 });
    const activeHaloGeo = new THREE.RingGeometry(0.27, 0.36, 24);
    activeHaloGeo.rotateX(-Math.PI / 2);
    const activeHaloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    state.players.forEach((p, idx) => {
      if (p.bankrupt) return;
      const [px, pz] = getTileCoord3D(p.pos);
      const offsetX = ((idx % 3) - 1) * 0.26;
      const offsetZ = (Math.floor(idx / 3) - 0.5) * 0.26;
      const wx = px * 1.1 + offsetX;
      const wz = pz * 1.1 + offsetZ;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(p.color),
        roughness: 0.2,
        metalness: 0.22,
        emissive: new THREE.Color(p.color),
        emissiveIntensity: idx === state.turnIdx ? 0.24 : 0.06,
      });
      const disc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
      disc.position.set(wx, 0.116, wz);
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.position.set(wx, 0.14, wz);
      collar.castShadow = !isSoftwareGl;
      const body = new THREE.Mesh(tokenGeo, mat);
      body.position.set(wx, 0.42, wz);
      body.castShadow = !isSoftwareGl;
      const head = new THREE.Mesh(tokenHeadGeo, mat);
      head.position.set(wx, 0.75, wz);
      head.castShadow = !isSoftwareGl;
      boardGroup.add(disc, collar, body, head);

      if (idx === state.turnIdx && state.winnerId === null) {
        const halo = new THREE.Mesh(activeHaloGeo, activeHaloMat);
        halo.position.set(wx, 0.122, wz);
        boardGroup.add(halo);
      }
    });

    // Full 6-sided textured 3D Dice matching state.dice
    const dieGeo = new THREE.BoxGeometry(0.72, 0.72, 0.72);
    const buildDieMaterials = (topVal: number) => {
      const vals = getStandardSixDieFaces(topVal);
      return vals.map((v) => {
        const tex = createDieFaceTexture(v);
        tex.anisotropy = maxAnisotropy;
        texturesToDispose.push(tex);
        return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.24, metalness: 0.04 });
      });
    };

    const d1 = new THREE.Mesh(dieGeo, buildDieMaterials(state.dice[0]));
    d1.position.set(-0.62, 0.36, 0.16);
    d1.rotation.y = 0.26;
    d1.castShadow = !isSoftwareGl;
    d1.receiveShadow = true;

    const d2 = new THREE.Mesh(dieGeo, buildDieMaterials(state.dice[1]));
    d2.position.set(0.62, 0.36, -0.06);
    d2.rotation.y = -0.28;
    d2.castShadow = !isSoftwareGl;
    d2.receiveShadow = true;
    boardGroup.add(d1, d2);

    scene.add(boardGroup);
    renderer.render(scene, camera);

    // 3D raycast tile click/tap so players can inspect any property directly on the 3D board
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.tileId;
        if (typeof hitId === 'number') {
          setSelectedTileId(hitId);
          playSound('tap');
        }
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
      tileGeo.dispose();
      houseBaseGeo.dispose();
      houseRoofGeo.dispose();
      houseMat.dispose();
      roofMat.dispose();
      selectHighlightGeo.dispose();
      selectHighlightMat.dispose();
      tokenGeo.dispose();
      tokenHeadGeo.dispose();
      collarGeo.dispose();
      collarMat.dispose();
      shadowDiscGeo.dispose();
      shadowDiscMat.dispose();
      activeHaloGeo.dispose();
      activeHaloMat.dispose();
      dieGeo.dispose();
      texturesToDispose.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, [selectedTileId, showing2D, state, viewMode]);

  const handleReset = (nextPreset: MonopolyPreset = preset) => {
    setRewarded(false);
    setSelectedTileId(null);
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

  const activeInspectOwnerId = state.owners[activeInspectTile.id];
  const activeInspectOwner =
    activeInspectOwnerId !== undefined
      ? state.players.find((p) => p.id === activeInspectOwnerId)
      : undefined;

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-black"
            style={{ color: 'var(--bm-success-color)' }}
          >
            <Building2 className="w-3.5 h-3.5" />
            Monopoly (4–5 Players)
          </span>

          {!isOnline && (
            <select
              aria-label="Monopoly Players Preset"
              value={preset}
              onChange={(e) => {
                const val = e.target.value as MonopolyPreset;
                setPreset(val);
                handleReset(val);
              }}
              className="bm-input min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-bold outline-none"
            >
              <option value="1h3b">1 Human + 3 Bots (4P)</option>
              <option value="1h4b">1 Human + 4 Bots (5P)</option>
              <option value="2h2b" disabled={!isTouchPhoneOrTablet}>
                2 Humans + 2 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="3h1b" disabled={!isTouchPhoneOrTablet}>
                3 Humans + 1 Bot {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="3h2b" disabled={!isTouchPhoneOrTablet}>
                3 Humans + 2 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
              <option value="4h0b" disabled={!isTouchPhoneOrTablet}>
                4 Humans + 0 Bots {!isTouchPhoneOrTablet ? '(Phone/Tablet Only)' : ''}
              </option>
            </select>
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

          <button
            type="button"
            onClick={() => handleReset()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bm-control px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Empire
          </button>
        </div>
      </div>

      {!isTouchPhoneOrTablet && !isOnline && (
        <div className="bm-well rounded-xl px-3.5 py-2 text-xs flex items-center gap-2 opacity-90">
          <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
          <span>
            Multi-human local pass-and-play is available on Phones & Tablets. On desktop, play 4–5 Player matches vs Bots or Live Online Arena.
          </span>
        </div>
      )}

      {/* Player Balances & Owned Count */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {state.players.map((pl, idx) => {
          const ownedCount = Object.values(state.owners).filter((id) => id === pl.id).length;
          return (
            <div
              key={pl.id}
              className={`rounded-xl border px-3 py-2 text-xs transition ${
                state.turnIdx === idx && state.winnerId === null
                  ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50'
                  : pl.bankrupt
                    ? 'border-white/10 bg-black/30 opacity-45'
                    : 'bm-card-solid'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 font-bold truncate">
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-white/80 shrink-0"
                    style={{ backgroundColor: pl.color }}
                  />
                  {pl.name}
                </span>
                {pl.isBot ? <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" /> : <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <p className="font-mono font-black text-sm tabular-nums">
                  {pl.bankrupt ? 'BANKRUPT' : `$${pl.cash}`}
                </p>
                <span className="text-[11px] opacity-75">
                  {ownedCount} deeds
                </span>
              </div>
              <p className="text-[10px] opacity-70 truncate mt-0.5">
                At: {BOARD_TILES[pl.pos]?.name}
              </p>
            </div>
          );
        })}
      </div>

      {/* Main Board Stage */}
      {showing2D ? (
        <div className="rounded-3xl border border-emerald-500/35 bg-emerald-950 p-2 sm:p-4 shadow-2xl">
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 max-w-[680px] mx-auto">
            {Array.from({ length: 49 }, (_, cellIdx) => {
              const row = Math.floor(cellIdx / 7);
              const col = cellIdx % 7;

              // Center 5x5 felt hub rendered once at row 1, col 1
              if (row >= 1 && row <= 5 && col >= 1 && col <= 5) {
                if (row === 1 && col === 1) {
                  return (
                    <div
                      key="center-hub"
                      className="col-span-5 row-span-5 rounded-2xl border-2 border-emerald-400/35 bg-emerald-900/80 p-2 sm:p-5 flex flex-col items-center justify-between text-center text-white shadow-inner"
                    >
                      <div className="space-y-0.5 sm:space-y-1">
                        <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-200">
                          BrightMind Monopoly
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-amber-200">
                          {currentPlayer.name}&apos;s Turn {currentPlayer.isBot ? '(Bot)' : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 my-1 sm:my-2">
                        <DiceFace value={state.dice[0]} />
                        <DiceFace value={state.dice[1]} />
                      </div>

                      <div className="w-full max-w-xs space-y-1 sm:space-y-2">
                        <div className="rounded-xl bg-black/30 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs">
                          <span className="font-bold">{activeInspectTile.name}</span>
                          {activeInspectTile.price > 0 && (
                            <span className="opacity-85"> · ${activeInspectTile.price} · Rent ${activeInspectTile.rent * (1 + (state.houses[activeInspectTile.id] || 0))}</span>
                          )}
                          {activeInspectOwner && (
                            <span className="block font-semibold mt-0.5" style={{ color: activeInspectOwner.color }}>
                              Owned by {activeInspectOwner.name}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] sm:text-xs opacity-90 line-clamp-2">{state.log}</p>
                      </div>
                    </div>
                  );
                }
                return null;
              }

              const tile = getTileAtGridCell(row, col);
              if (!tile) return null;

              const ownerId = state.owners[tile.id];
              const owner = ownerId !== undefined ? state.players.find((p) => p.id === ownerId) : undefined;
              const houses = state.houses[tile.id] || 0;
              const playersHere = state.players.filter((p) => !p.bankrupt && p.pos === tile.id);
              const isSelected = activeInspectTile.id === tile.id;

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setSelectedTileId(tile.id)}
                  className={`relative min-h-[54px] sm:min-h-[82px] rounded-lg bg-white text-slate-900 overflow-hidden flex flex-col justify-between text-left cursor-pointer transition shadow-sm ${
                    isSelected ? 'ring-2 ring-amber-400 scale-[1.02] z-10' : 'border border-slate-300'
                  }`}
                >
                  <div
                    className="h-3 sm:h-3.5 w-full px-1 flex items-center justify-between text-[8px] sm:text-[9px] font-black text-white"
                    style={{ backgroundColor: tile.colorHex }}
                  >
                    <span className="truncate">
                      {houses > 0 ? `🏠×${houses}` : owner ? PLAYER_SHORT[owner.id] : ''}
                    </span>
                  </div>

                  <div className="px-1 py-0.5 flex-1 flex flex-col items-center justify-center text-center">
                    <span className="text-[9px] sm:text-[11px] font-extrabold leading-tight line-clamp-2">
                      {tile.name}
                    </span>
                    {tile.price > 0 && (
                      <span className="text-[9px] sm:text-[10px] font-mono font-bold text-teal-700">
                        ${tile.price}
                      </span>
                    )}
                    {tile.kind === 'tax' && (
                      <span className="text-[9px] sm:text-[10px] font-mono font-bold text-rose-700">
                        -${tile.rent}
                      </span>
                    )}
                  </div>

                  {owner && (
                    <div
                      className="h-1.5 w-full"
                      style={{ backgroundColor: owner.color }}
                    />
                  )}

                  {playersHere.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-0.5 pb-1 px-0.5">
                      {playersHere.map((pl) => (
                        <span
                          key={pl.id}
                          title={pl.name}
                          className="inline-flex items-center justify-center h-4 px-1 rounded-full text-[8px] font-black text-white shadow ring-1 ring-slate-900/60"
                          style={{ backgroundColor: pl.color }}
                        >
                          {PLAYER_SHORT[pl.id]}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
            <div ref={mountRef} className="w-full h-[50dvh] min-h-[280px] max-h-[560px] sm:h-[58dvh] touch-none cursor-pointer [&_canvas]:max-w-full" />
          </div>

          {/* Crisp Selected Tile Deed Inspector Bar (Zero overlay over WebGL canvas) */}
          <div className="bm-card rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-3.5 h-8 rounded shrink-0"
                style={{ backgroundColor: activeInspectTile.colorHex }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-display font-extrabold text-sm truncate">
                  {activeInspectTile.name}
                  {activeInspectTile.price > 0 ? ` · $${activeInspectTile.price}` : ''}
                </p>
                <p className="opacity-75 truncate">
                  {activeInspectTile.price > 0
                    ? `Rent $${activeInspectTile.rent * (1 + (state.houses[activeInspectTile.id] || 0))} · House $${activeInspectTile.houseCost || '—'} · Houses: ${state.houses[activeInspectTile.id] || 0}/3`
                    : activeInspectTile.kind === 'tax'
                      ? `Tax: -$${activeInspectTile.rent}`
                      : activeInspectTile.kind === 'go'
                        ? 'Pass or land to collect +$200'
                        : 'Tap any 3D board tile to inspect its deed'}
                </p>
              </div>
            </div>
            <span className="font-bold shrink-0">
              {activeInspectOwner ? (
                <span style={{ color: activeInspectOwner.color }}>
                  Owner: {activeInspectOwner.name}
                </span>
              ) : activeInspectTile.price > 0 ? (
                <span style={{ color: 'var(--bm-success-color)' }}>Available</span>
              ) : (
                <span className="opacity-65">Special</span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Turn Controls & Active Tile Summary */}
      <div className="bm-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <DiceFace value={state.dice[0]} />
            <DiceFace value={state.dice[1]} />
          </div>
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-bold">{state.log}</p>
            <p className="text-xs opacity-75">
              Roll: {state.dice[0]} + {state.dice[1]} = {state.dice[0] + state.dice[1]} · Current space: {BOARD_TILES[currentPlayer.pos]?.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          {state.awaitingBuy !== null && isMyTurn ? (
            <>
              <button
                type="button"
                onClick={() => handleBuyDecision(true)}
                className="min-h-[44px] flex-1 sm:flex-none rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer hover:brightness-105"
              >
                Buy {BOARD_TILES[state.awaitingBuy].name} (${BOARD_TILES[state.awaitingBuy].price})
              </button>
              <button
                type="button"
                onClick={() => handleBuyDecision(false)}
                className="min-h-[44px] rounded-xl bm-control px-4 py-2.5 text-xs font-bold cursor-pointer"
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
                className="bm-btn-accent min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-black disabled:opacity-45 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                Roll Dice
              </button>
              {canBuildHouse && (
                <button
                  type="button"
                  onClick={handleBuildHouse}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-2 text-xs font-bold text-emerald-400 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Build House
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
