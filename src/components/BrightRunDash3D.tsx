import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Flag,
  Gem,
  Heart,
  Magnet,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { playSound } from '../data/gamesContent';
import { RUNNER_CHARACTERS } from '../data/themes';
import {
  animateRunnerRig,
  buildRunnerModel,
  detectSoftwareWebGL,
  disposeObject3D,
} from '../three/runnerModels';

const LANE_X = 2.25;
const TRACK_LENGTH = 92;
const UNFINISHED_RUN_STORAGE_KEY = 'brightmind_runner_unfinished_v1';

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

const ENDLESS_BIOMES = [
  { name: 'Christmas Village', sky: '#0b2b20', ground: '#e2f4ea' },
  { name: 'Frost Glacier', sky: '#0c4a6e', ground: '#bae6fd' },
  { name: 'Paris Twilight', sky: '#4c1d95', ground: '#f97316' },
  { name: 'Cosmic Nebula', sky: '#1e1b4b', ground: '#0891b2' },
  { name: 'Candy Cane Eve', sky: '#5c141c', ground: '#dcfce7' },
];

interface SavedRunnerState {
  uid: string;
  distance: number;
  hearts: number;
  coinsCollected: number;
  gemsCollected: number;
  frostCollected: number;
  targetLane: number;
  lastBiomeIdx: number;
  magnetTimer: number;
  shieldTimer: number;
  powerCooldownTimer: number;
  updatedAt: number;
}

function getRunStorageKey(uid: string): string {
  return `${UNFINISHED_RUN_STORAGE_KEY}_${uid}`;
}

function loadSavedRun(uid: string): SavedRunnerState | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const scopedRaw = window.localStorage.getItem(getRunStorageKey(uid));
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw) as SavedRunnerState;
      if (parsed && parsed.uid === uid && parsed.distance >= 5 && parsed.hearts > 0) {
        return parsed;
      }
    }
    const legacyRaw = window.localStorage.getItem(UNFINISHED_RUN_STORAGE_KEY);
    if (!legacyRaw) return null;
    const legacyParsed = JSON.parse(legacyRaw) as SavedRunnerState;
    if (!legacyParsed || legacyParsed.uid !== uid || legacyParsed.distance < 5 || legacyParsed.hearts <= 0) {
      return null;
    }
    window.localStorage.setItem(getRunStorageKey(uid), legacyRaw);
    window.localStorage.removeItem(UNFINISHED_RUN_STORAGE_KEY);
    return legacyParsed;
  } catch {
    return null;
  }
}

function writeSavedRun(data: SavedRunnerState): void {
  if (typeof window === 'undefined' || !data?.uid) return;
  try {
    window.localStorage.setItem(getRunStorageKey(data.uid), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function clearSavedRun(uid: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.removeItem(getRunStorageKey(uid));
    const legacyRaw = window.localStorage.getItem(UNFINISHED_RUN_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<SavedRunnerState>;
      if (parsed && parsed.uid === uid) {
        window.localStorage.removeItem(UNFINISHED_RUN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
}

interface TrackObstacle {
  mesh: THREE.Group;
  lane: number;
  z: number;
  kind: 'hurdle' | 'overhead' | 'tall';
  active: boolean;
}

interface TrackPickup {
  mesh: THREE.Object3D;
  lane: number;
  x: number;
  y: number;
  z: number;
  kind: 'coin' | 'gem' | 'frost' | 'magnet' | 'shield';
  active: boolean;
}

interface CollectSpark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

function createTrackTextures(groundHex: string): {
  colorTex: THREE.CanvasTexture;
  roughTex: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d');

  if (ctx && rctx) {
    // Rich dark alpine asphalt & salted frosted cobblestone road
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = '#9ca3af';
    rctx.fillRect(0, 0, 512, 512);

    // Subtle salted cobblestone courses across lanes
    for (let row = 0; row < 32; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      for (let col = -1; col < 17; col++) {
        const x = col * 32 + offset;
        const shade = ((row * 17 + col * 31) % 5) * 4;
        ctx.fillStyle = `rgb(${18 + shade}, ${26 + shade}, ${42 + shade})`;
        ctx.fillRect(x + 2, y + 2, 28, 12);
        rctx.fillStyle = `rgb(${115 + shade * 6}, ${115 + shade * 6}, ${115 + shade * 6})`;
        rctx.fillRect(x + 2, y + 2, 28, 12);
      }
    }

    // Subtle frosted tread & center lane accent glow
    ctx.fillStyle = groundHex;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(0, 0, 32, 512);
    ctx.fillRect(480, 0, 32, 512);
    ctx.globalAlpha = 1;

    // Snowdrift edges along track shoulders
    for (let y = 0; y < 512; y += 8) {
      const wobble = Math.sin(y * 0.08) * 6 + 18;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, y, wobble, 8);
      ctx.fillRect(512 - wobble, y, wobble, 8);
      rctx.fillStyle = '#e5e7eb';
      rctx.fillRect(0, y, wobble, 8);
      rctx.fillRect(512 - wobble, y, wobble, 8);
    }

    // Reflective lane dashes & crisp blue edge guide strips
    ctx.fillStyle = '#f8fafc';
    for (const lx of [170, 341]) {
      for (let y = 14; y < 512; y += 64) {
        ctx.fillRect(lx - 4, y, 8, 34);
        rctx.fillStyle = '#4b5563';
        rctx.fillRect(lx - 4, y, 8, 34);
      }
    }

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(22, 0, 5, 512);
    ctx.fillRect(485, 0, 5, 512);
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(1, 10);

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.repeat.set(1, 10);

  return { colorTex, roughTex };
}

function createSnowFieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#eef6fb';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const w = 14 + (i % 18);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(203, 213, 225, 0.35)' : 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x, y, w, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.72)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCabinWallTexture(baseHex: string, trimHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(0, y, 256, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(0, y + 2, 256, 2);
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 0, 12, 256);
    ctx.fillRect(244, 0, 12, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildEvergreenPineTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.88 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.82 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.1, 8), trunkMat);
  trunk.position.y = 0.55;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers = [
    { y: 1.5, r: 1.2, h: 1.55 },
    { y: 2.35, r: 0.94, h: 1.35 },
    { y: 3.1, r: 0.66, h: 1.15 },
  ];
  for (const tier of tiers) {
    const foliage = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 9), needleMat);
    foliage.position.y = tier.y;
    foliage.castShadow = true;
    tree.add(foliage);

    const snowTip = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.72, tier.h * 0.42, 9), snowCapMat);
    snowTip.position.y = tier.y + tier.h * 0.31;
    tree.add(snowTip);
  }

  const topper = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), starMat);
  topper.position.y = 3.8;
  tree.add(topper);

  tree.scale.setScalar(scale);
  return tree;
}

function buildChristmasHouseGroup(
  variant: number,
  facingSide: 1 | -1,
  smokePuffsOut: THREE.Mesh[],
): THREE.Group {
  const house = new THREE.Group();
  const wallCombos = [
    { base: '#7f1d1d', trim: '#451a03' },
    { base: '#92400e', trim: '#78350f' },
    { base: '#1e3a8a', trim: '#f1f5f9' },
    { base: '#065f46', trim: '#451a03' },
  ];
  const combo = wallCombos[variant % wallCombos.length];
  const wallTex = createCabinWallTexture(combo.base, combo.trim);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.88,
    metalness: 0.08,
  });
  const roofSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.9,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.78,
    metalness: 0.08,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });
  const wreathMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.62,
    metalness: 0.08,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });
  const icicleMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.3,
    transparent: true,
    opacity: 0.84,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.95,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  // 1. Stone Cobble Foundation Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.38, 4.55), plinthMat);
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  house.add(plinth);

  // 2. Main Textured Timber Cottage Walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.95, 4.3), wallMat);
  body.position.y = 1.85;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // 3. Steep Snow-Blanketed Pitched Roof + Wooden Fascia Overhang
  const roofUnder = new THREE.Mesh(new THREE.ConeGeometry(3.62, 2.25, 4), woodMat);
  roofUnder.rotation.y = Math.PI / 4;
  roofUnder.position.y = 4.36;
  roofUnder.castShadow = true;
  house.add(roofUnder);

  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(3.66, 2.28, 4), roofSnowMat);
  roofSnow.rotation.y = Math.PI / 4;
  roofSnow.position.y = 4.44;
  house.add(roofSnow);

  // 4. Covered Road-Facing Porch + Timber Columns + Steps
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 2.15), woodMat);
  porchDeck.position.set(facingSide * 2.55, 0.12, 0);
  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 2.3), roofSnowMat);
  porchAwning.position.set(facingSide * 2.6, 2.18, 0);
  porchAwning.rotation.z = -facingSide * 0.22;
  house.add(porchDeck, porchAwning);

  for (const pz of [-0.88, 0.88]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.9, 8), woodMat);
    col.position.set(facingSide * 2.92, 1.15, pz);
    house.add(col);
  }

  // 5. Paneled Front Door + Braided Evergreen Wreath + Crimson Bow
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.58, 0.94), woodMat);
  door.position.set(facingSide * 2.26, 1.0, 0);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 8, 16), wreathMat);
  wreath.rotation.y = Math.PI / 2;
  wreath.position.set(facingSide * 2.36, 1.24, 0);
  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), redMat);
  bow.position.set(facingSide * 2.39, 1.02, 0);
  house.add(door, wreath, bow);

  // 6. Warm Glowing Mullioned Multi-Pane Windows + Snowy Sill Boxes
  const winGeo = new THREE.BoxGeometry(0.12, 0.84, 0.84);
  const frameGeo = new THREE.BoxGeometry(0.14, 0.92, 0.07);
  const barHGeo = new THREE.BoxGeometry(0.14, 0.07, 0.92);
  const sillGeo = new THREE.BoxGeometry(0.22, 0.1, 0.98);
  for (const wz of [-1.42, 1.42]) {
    const pane = new THREE.Mesh(winGeo, windowGlowMat);
    pane.position.set(facingSide * 2.26, 1.95, wz);
    const barV = new THREE.Mesh(frameGeo, woodMat);
    barV.position.set(facingSide * 2.28, 1.95, wz);
    const barH = new THREE.Mesh(barHGeo, woodMat);
    barH.position.set(facingSide * 2.28, 1.95, wz);
    const sill = new THREE.Mesh(sillGeo, roofSnowMat);
    sill.position.set(facingSide * 2.3, 1.48, wz);
    house.add(pane, barV, barH, sill);
  }

  // 7. Draped Roof Eave Holiday String Lights + Translucent Icicles
  const bulbGeo = new THREE.SphereGeometry(0.105, 8, 8);
  const icicleGeo = new THREE.ConeGeometry(0.055, 0.28, 5);
  const lightMats = [redMat, goldMat, greenMat];
  for (let b = 0; b < 7; b++) {
    const zOff = -1.95 + b * 0.65;
    const bulb = new THREE.Mesh(bulbGeo, lightMats[b % lightMats.length]);
    bulb.position.set(facingSide * 2.34, 3.24 - Math.sin((b / 6) * Math.PI) * 0.14, zOff);
    house.add(bulb);

    if (b % 2 === 0) {
      const icicle = new THREE.Mesh(icicleGeo, icicleMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(facingSide * 2.38, 3.12, zOff);
      house.add(icicle);
    }
  }

  // 8. Brick Chimney + Snow Cap + Gently Rising Smoke Puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.45, 0.68), plinthMat);
  chimney.position.set(-facingSide * 0.9, 4.7, -0.75);
  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.8), roofSnowMat);
  chimneySnow.position.set(-facingSide * 0.9, 5.45, -0.75);
  house.add(chimney, chimneySnow);

  for (let s = 0; s < 2; s++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.22 + s * 0.08, 8, 8), smokeMat);
    puff.position.set(-facingSide * 0.9, 5.75 + s * 0.65, -0.75);
    puff.userData.baseY = 5.75 + s * 0.65;
    puff.userData.phase = variant * 1.3 + s * 1.9;
    house.add(puff);
    smokePuffsOut.push(puff);
  }

  // 9. Snow-Frosted Evergreen Christmas Tree Standing Beside Cottage
  const pine = buildEvergreenPineTree(variant % 2 === 0 ? 1.05 : 0.88);
  pine.position.set(-facingSide * 0.25, 0, 3.35);
  house.add(pine);

  return house;
}

export function BrightRunDash3D({
  onComplete,
}: {
  level?: number;
  onComplete: (
    gameType: string,
    score: number,
    won: boolean,
    coins: number,
    gems: number,
    xp: number,
    label: string,
    frostCoins?: number,
  ) => void;
}) {
  const { user, setActiveTab } = useApp();
  const activeRunnerId = user.activeRunner || 'volt-sprinter';
  const activeRunnerObj =
    RUNNER_CHARACTERS.find((c) => c.id === activeRunnerId) || RUNNER_CHARACTERS[0];

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [webglError, setWebglError] = useState(false);
  const [savedRun, setSavedRun] = useState<SavedRunnerState | null>(() => loadSavedRun(user.uid));
  const pendingResumeRef = useRef<SavedRunnerState | null>(null);

  const [hud, setHud] = useState({
    distance: 0,
    speedKmh: 52,
    biomeName: ENDLESS_BIOMES[0].name,
    hearts: 2,
    coinsCollected: 0,
    gemsCollected: 0,
    frostCollected: 0,
    magnetSec: 0,
    shieldSec: 0,
    powerActiveSec: 0,
    powerCooldownSec: 0,
    lane: 0,
  });

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const gameRef = useRef({
    running: false,
    ended: false,
    targetLane: 0,
    playerX: 0,
    playerY: 0,
    velY: 0,
    jumpsUsed: 0,
    slideTimer: 0,
    invulnTimer: 0,
    magnetTimer: 0,
    shieldTimer: 0,
    powerActiveTimer: 0,
    powerCooldownTimer: 0,
    hearts: 2,
    distance: 0,
    coinsCollected: 0,
    gemsCollected: 0,
    frostCollected: 0,
    spawnDistAcc: 0,
    pickupDistAcc: 0,
    lastBiomeIdx: 0,
  });

  useEffect(() => {
    setSavedRun(loadSavedRun(user.uid));
  }, [user.uid, phase]);

  const moveLane = useCallback((delta: -1 | 1) => {
    const g = gameRef.current;
    if (!g.running || g.ended) return;
    const next = Math.max(-1, Math.min(1, g.targetLane + delta));
    if (next !== g.targetLane) {
      g.targetLane = next;
      playSound('tap');
    }
  }, []);

  const triggerJump = useCallback(() => {
    const g = gameRef.current;
    if (!g.running || g.ended) return;
    const hasTripleJump =
      activeRunnerObj.powerId === 'tidal-triple-jump' && g.powerActiveTimer > 0;
    const maxJumps = hasTripleJump ? 3 : 2;
    if (g.jumpsUsed < maxJumps) {
      g.velY = g.jumpsUsed === 0 ? 11.6 : 10.0;
      g.jumpsUsed += 1;
      g.slideTimer = 0;
      playSound('tap');
    }
  }, [activeRunnerObj.powerId]);

  const triggerSlide = useCallback(() => {
    const g = gameRef.current;
    if (!g.running || g.ended) return;
    g.slideTimer = 0.68;
    if (g.playerY > 0.15) {
      g.velY = Math.min(g.velY, -14);
    }
    playSound('tap');
  }, []);

  const triggerPower = useCallback(() => {
    const g = gameRef.current;
    if (!g.running || g.ended) return;
    if (g.powerActiveTimer > 0 || g.powerCooldownTimer > 0) return;
    g.powerActiveTimer = activeRunnerObj.powerDurationSec;
    g.powerCooldownTimer = activeRunnerObj.powerCooldownSec;
    playSound('success');
  }, [activeRunnerObj.powerCooldownSec, activeRunnerObj.powerDurationSec]);

  const cashOutEndlessRun = useCallback(() => {
    const g = gameRef.current;
    if (!g.running || g.ended) return;
    g.ended = true;
    g.running = false;
    clearSavedRun(user.uid);
    setSavedRun(null);
    const dist = Math.floor(g.distance);
    const won = dist >= 80;
    const totalCoins = Math.max(20, g.coinsCollected * 2 + Math.floor(dist / 10));
    const totalGems = g.gemsCollected + (dist >= 400 ? 1 : 0);
    const totalFrost = g.frostCollected;
    const totalXp = Math.max(40, Math.floor(dist * 0.65) + g.coinsCollected * 6);
    const finalScore = dist * 5 + g.coinsCollected * 25 + g.gemsCollected * 60 + g.frostCollected * 90;
    playSound('success');
    onCompleteRef.current(
      'runner',
      finalScore,
      won,
      totalCoins,
      totalGems,
      totalXp,
      `Endless 3D Dash · ${dist}m Cleared!`,
      totalFrost,
    );
  }, [user.uid]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveLane(1);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        triggerSlide();
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        triggerPower();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveLane, phase, triggerJump, triggerPower, triggerSlide]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const resumeData = phase === 'playing' ? pendingResumeRef.current : null;
    pendingResumeRef.current = null;

    const g = gameRef.current;
    g.running = phase === 'playing';
    g.ended = false;
    g.targetLane = resumeData ? resumeData.targetLane : 0;
    g.playerX = g.targetLane * LANE_X;
    g.playerY = 0;
    g.velY = 0;
    g.jumpsUsed = 0;
    g.slideTimer = 0;
    g.invulnTimer = resumeData ? 1.2 : 0;
    g.magnetTimer = resumeData ? resumeData.magnetTimer : 0;
    g.shieldTimer = resumeData ? resumeData.shieldTimer : 0;
    g.powerActiveTimer = 0;
    g.powerCooldownTimer = resumeData ? resumeData.powerCooldownTimer : 0;
    g.hearts = resumeData ? Math.min(2, Math.max(1, resumeData.hearts)) : 2;
    g.distance = resumeData ? resumeData.distance : 0;
    g.coinsCollected = resumeData ? resumeData.coinsCollected : 0;
    g.gemsCollected = resumeData ? resumeData.gemsCollected : 0;
    g.frostCollected = resumeData ? resumeData.frostCollected : 0;
    g.spawnDistAcc = 0;
    g.pickupDistAcc = 0;
    g.lastBiomeIdx = resumeData ? resumeData.lastBiomeIdx % ENDLESS_BIOMES.length : 0;

    const initBiome = ENDLESS_BIOMES[g.lastBiomeIdx];
    setHud({
      distance: Math.floor(g.distance),
      speedKmh: Math.round((14.8 + Math.min(18, g.distance * 0.016)) * 3.6),
      biomeName: initBiome.name,
      hearts: g.hearts,
      coinsCollected: g.coinsCollected,
      gemsCollected: g.gemsCollected,
      frostCollected: g.frostCollected,
      magnetSec: Math.ceil(g.magnetTimer),
      shieldSec: Math.ceil(g.shieldTimer),
      powerActiveSec: 0,
      powerCooldownSec: Math.ceil(g.powerCooldownTimer),
      lane: g.targetLane,
    });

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

    const width = Math.max(240, container.clientWidth || 760);
    const height = Math.max(260, container.clientHeight || 400);
    renderer.setSize(width, height);
    const isMobileViewport = window.innerWidth < 768;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobileViewport ? 1.5 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(initBiome.sky);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.0145);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 140);
    camera.position.set(0, 4.1, 6.4);
    camera.lookAt(0, 1.35, -8);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(6, 12, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 40;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-7, 5, -14);
    scene.add(rimLight);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const { colorTex: trackTex, roughTex: trackRoughTex } = createTrackTextures(initBiome.ground);
    trackTex.anisotropy = maxAniso;
    trackRoughTex.anisotropy = maxAniso;
    const trackGeo = new THREE.PlaneGeometry(8.6, TRACK_LENGTH);
    const trackMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughnessMap: trackRoughTex,
      roughness: 0.85,
      metalness: 0.14,
    });
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(0, 0, -TRACK_LENGTH / 2 + 12);
    trackMesh.receiveShadow = true;
    scene.add(trackMesh);

    const snowGroundTex = createSnowFieldTexture();
    snowGroundTex.anisotropy = maxAniso;
    const groundGeo = new THREE.PlaneGeometry(160, TRACK_LENGTH);
    const groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initBiome.ground),
      map: snowGroundTex,
      roughness: 0.92,
      metalness: 0.04,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.04, -TRACK_LENGTH / 2 + 12);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Distant Snow-Capped Mountain Ridge Horizon Silhouette
    const mountainsGroup = new THREE.Group();
    const mountainGeo = new THREE.ConeGeometry(16, 22, 6);
    const mountainSnowGeo = new THREE.ConeGeometry(7.2, 9.5, 6);
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });
    const mountainCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 });
    for (let m = 0; m < 10; m++) {
      const peak = new THREE.Group();
      const xPos = -72 + m * 16 + (m % 2 === 0 ? 2 : -2);
      const scaleH = 0.85 + (m % 3) * 0.35;
      const bodyM = new THREE.Mesh(mountainGeo, mountainMat);
      bodyM.position.y = 10 * scaleH;
      bodyM.scale.set(1 + (m % 2) * 0.25, scaleH, 0.8);
      const capM = new THREE.Mesh(mountainSnowGeo, mountainCapMat);
      capM.position.y = 16.8 * scaleH;
      capM.scale.set(1 + (m % 2) * 0.25, scaleH, 0.8);
      peak.add(bodyM, capM);
      peak.position.set(xPos, 0, -96 - (m % 3) * 8);
      mountainsGroup.add(peak);
    }
    scene.add(mountainsGroup);

    // Gentle Ambient Drifting Snowfall Particles
    const snowCount = isSoftwareGl ? 90 : 240;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 44;
      snowPositions[i * 3 + 1] = Math.random() * 14 + 0.5;
      snowPositions[i * 3 + 2] = -Math.random() * 75 + 6;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowSpriteTex = createSnowflakeSpriteTexture();
    const snowMat = new THREE.PointsMaterial({
      size: 0.42,
      map: snowSpriteTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    // Victorian Holiday Streetlamps along both shoulders
    const decorGroup = new THREE.Group();
    const lampBaseGeo = new THREE.CylinderGeometry(0.18, 0.28, 0.45, 8);
    const decorGeo = new THREE.CylinderGeometry(0.08, 0.13, 3.1, 8);
    const lanternHousingGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.46, 6);
    const lanternCapGeo = new THREE.ConeGeometry(0.32, 0.24, 6);
    const decorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.65,
    });
    const decorAccentMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.05,
      roughness: 0.2,
    });
    const decorItems: THREE.Group[] = [];
    for (let i = 0; i < 14; i++) {
      const pair = new THREE.Group();
      for (const side of [-1, 1] as const) {
        const sx = side * 4.95;
        const base = new THREE.Mesh(lampBaseGeo, decorMat);
        base.position.set(sx, 0.22, 0);
        const post = new THREE.Mesh(decorGeo, decorMat);
        post.position.set(sx, 1.9, 0);
        const lantern = new THREE.Mesh(lanternHousingGeo, decorAccentMat);
        lantern.position.set(sx, 3.55, 0);
        const cap = new THREE.Mesh(lanternCapGeo, decorMat);
        cap.position.set(sx, 3.88, 0);
        pair.add(base, post, lantern, cap);
      }
      pair.position.z = 8 - i * 6.5;
      decorGroup.add(pair);
      decorItems.push(pair);
    }
    scene.add(decorGroup);

    // Pooled Christmas-decorated village houses flanking both sides of the track
    const housesGroup = new THREE.Group();
    const housePairs: THREE.Group[] = [];
    const smokePuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const row = new THREE.Group();
      const leftHouse = buildChristmasHouseGroup(i, 1, smokePuffs);
      leftHouse.position.set(-10.6, 0, 0);
      const rightHouse = buildChristmasHouseGroup(i + 2, -1, smokePuffs);
      rightHouse.position.set(10.6, 0, 0);
      row.add(leftHouse, rightHouse);
      row.position.z = 6 - i * 16;
      housesGroup.add(row);
      housePairs.push(row);
    }
    scene.add(housesGroup);

    const playerRig = buildRunnerModel(activeRunnerId);
    scene.add(playerRig.group);

    const shieldGeo = new THREE.SphereGeometry(1.05, 18, 14);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(activeRunnerObj.trimColor),
      emissive: new THREE.Color(activeRunnerObj.trimColor),
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15,
      metalness: 0.8,
      depthWrite: false,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.y = 0.9;
    shieldMesh.visible = false;
    playerRig.group.add(shieldMesh);

    const hurdleGeo = new THREE.BoxGeometry(1.75, 0.86, 0.52);
    const hurdleStripeGeo = new THREE.BoxGeometry(1.8, 0.22, 0.56);
    const tallGeo = new THREE.BoxGeometry(1.68, 2.35, 1.0);
    const beamGeo = new THREE.BoxGeometry(1.85, 0.64, 0.55);
    const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8);
    const obsDangerMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.28,
    });
    const obsStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xeab308,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.55,
    });
    const obsTallMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.52,
      metalness: 0.18,
    });
    const obsFlyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.28,
      metalness: 0.45,
      emissive: 0xea580c,
      emissiveIntensity: 0.28,
    });

    // Sculpted shared geometries for realistic pickups
    const coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.09, 18);
    coinGeo.rotateX(Math.PI / 2);
    const coinRimGeo = new THREE.TorusGeometry(0.28, 0.045, 8, 18);
    const gemTopGeo = new THREE.ConeGeometry(0.34, 0.28, 6);
    const gemBotGeo = new THREE.ConeGeometry(0.34, 0.34, 6);
    gemBotGeo.rotateX(Math.PI);
    const frostBranchGeo = new THREE.BoxGeometry(0.68, 0.11, 0.1);
    const magnetGeo = new THREE.TorusGeometry(0.32, 0.095, 10, 18, Math.PI);
    const magnetTipGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.16, 10);
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.42);
    shieldShape.lineTo(0.34, 0.24);
    shieldShape.lineTo(0.28, -0.18);
    shieldShape.lineTo(0, -0.44);
    shieldShape.lineTo(-0.28, -0.18);
    shieldShape.lineTo(-0.34, 0.24);
    shieldShape.closePath();
    const shieldPickupGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    shieldPickupGeo.center();

    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.38,
      roughness: 0.15,
      metalness: 0.88,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.78,
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75,
      roughness: 0.08,
      metalness: 0.9,
    });
    const magnetMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.8,
    });
    const silverTipMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      metalness: 0.9,
    });
    const shieldPickupMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      roughness: 0.14,
      metalness: 0.85,
    });

    const sparkGeo = new THREE.SphereGeometry(0.085, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const sparks: CollectSpark[] = [];

    function emitSparks(x: number, y: number, z: number) {
      const count = isSoftwareGl ? 3 : 6;
      for (let i = 0; i < count; i++) {
        const sm = new THREE.Mesh(sparkGeo, sparkMat);
        sm.position.set(x, y, z);
        scene.add(sm);
        const ang = (i / count) * Math.PI * 2;
        sparks.push({
          mesh: sm,
          vx: Math.cos(ang) * 3.2,
          vy: 2.2 + Math.random() * 2.2,
          vz: Math.sin(ang) * 2.4,
          life: 0.42,
        });
      }
    }

    const obstacles: TrackObstacle[] = [];
    const pickups: TrackPickup[] = [];

    function spawnObstacle(zPos: number) {
      const lane = Math.floor(Math.random() * 3) - 1;
      const roll = Math.random();
      const kind: TrackObstacle['kind'] =
        roll < 0.44 ? 'hurdle' : roll < 0.74 ? 'overhead' : 'tall';

      const grp = new THREE.Group();
      if (kind === 'hurdle') {
        const base = new THREE.Mesh(hurdleGeo, obsDangerMat);
        base.position.y = 0.45;
        base.castShadow = true;
        const stripe = new THREE.Mesh(hurdleStripeGeo, obsStripeMat);
        stripe.position.y = 0.72;
        grp.add(base, stripe);
      } else if (kind === 'overhead') {
        const beam = new THREE.Mesh(beamGeo, obsFlyMat);
        beam.position.y = 1.62;
        beam.castShadow = true;
        const pL = new THREE.Mesh(postGeo, obsStripeMat);
        pL.position.set(-0.82, 1.1, 0);
        const pR = new THREE.Mesh(postGeo, obsStripeMat);
        pR.position.set(0.82, 1.1, 0);
        grp.add(beam, pL, pR);
      } else {
        const mono = new THREE.Mesh(tallGeo, obsTallMat);
        mono.position.y = 1.18;
        mono.castShadow = true;
        const cap = new THREE.Mesh(hurdleStripeGeo, obsDangerMat);
        cap.position.y = 2.22;
        grp.add(mono, cap);
      }

      grp.position.set(lane * LANE_X, 0, zPos);
      scene.add(grp);
      obstacles.push({ mesh: grp, lane, z: zPos, kind, active: true });
    }

    function spawnPickup(zPos: number) {
      const lane = Math.floor(Math.random() * 3) - 1;
      const roll = Math.random();
      const kind: TrackPickup['kind'] =
        roll < 0.008
          ? 'frost'
          : roll < 0.028
            ? 'magnet'
            : roll < 0.048
              ? 'shield'
              : roll < 0.15
                ? 'gem'
                : 'coin';

      const mesh = new THREE.Group();
      if (kind === 'coin') {
        const disc = new THREE.Mesh(coinGeo, coinMat);
        const rim = new THREE.Mesh(coinRimGeo, coinMat);
        rim.position.z = 0.035;
        mesh.add(disc, rim);
      } else if (kind === 'gem') {
        const top = new THREE.Mesh(gemTopGeo, gemMat);
        top.position.y = 0.14;
        const bot = new THREE.Mesh(gemBotGeo, gemMat);
        bot.position.y = -0.17;
        mesh.add(top, bot);
      } else if (kind === 'frost') {
        for (let b = 0; b < 3; b++) {
          const arm = new THREE.Mesh(frostBranchGeo, frostMat);
          arm.rotation.z = (b * Math.PI) / 3;
          mesh.add(arm);
        }
      } else if (kind === 'magnet') {
        const arc = new THREE.Mesh(magnetGeo, magnetMat);
        const tipL = new THREE.Mesh(magnetTipGeo, silverTipMat);
        tipL.position.set(-0.32, -0.07, 0);
        const tipR = new THREE.Mesh(magnetTipGeo, silverTipMat);
        tipR.position.set(0.32, -0.07, 0);
        mesh.add(arc, tipL, tipR);
      } else {
        const crest = new THREE.Mesh(shieldPickupGeo, shieldPickupMat);
        mesh.add(crest);
      }

      const y = Math.random() < 0.35 ? 1.95 : 0.75;
      const x = lane * LANE_X;
      mesh.position.set(x, y, zPos);
      scene.add(mesh);
      pickups.push({ mesh, lane, x, y, z: zPos, kind, active: true });
    }

    let touchStartX = 0;
    let touchStartY = 0;
    const onPointerDown = (e: PointerEvent) => {
      touchStartX = e.clientX;
      touchStartY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!g.running) return;
      const dx = e.clientX - touchStartX;
      const dy = e.clientY - touchStartY;
      if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
        moveLane(dx > 0 ? 1 : -1);
      } else if (dy < -28) {
        triggerJump();
      } else if (dy > 28) {
        triggerSlide();
      } else {
        triggerJump();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(260, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let hudTick = 0;
    let lastSaveElapsed = 0;
    const clock = new THREE.Clock();

    function persistProgressSnapshot() {
      if (!g.running || g.ended || g.distance < 5 || !user.uid) return;
      writeSavedRun({
        uid: user.uid,
        distance: g.distance,
        hearts: g.hearts,
        coinsCollected: g.coinsCollected,
        gemsCollected: g.gemsCollected,
        frostCollected: g.frostCollected,
        targetLane: g.targetLane,
        lastBiomeIdx: g.lastBiomeIdx,
        magnetTimer: g.magnetTimer,
        shieldTimer: g.shieldTimer,
        powerCooldownTimer: g.powerCooldownTimer,
        updatedAt: Date.now(),
      });
    }

    const onPageHide = () => persistProgressSnapshot();
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function finishEndlessCrash() {
      if (g.ended) return;
      g.ended = true;
      g.running = false;
      clearSavedRun(user.uid);
      setSavedRun(null);
      const dist = Math.floor(g.distance);
      const won = dist >= 100;
      const totalCoins = Math.max(15, g.coinsCollected * 2 + Math.floor(dist / 12));
      const totalGems = g.gemsCollected + (dist >= 350 ? 1 : 0);
      const totalFrost = g.frostCollected;
      const totalXp = Math.max(35, Math.floor(dist * 0.6) + g.coinsCollected * 5);
      const finalScore =
        dist * 5 + g.coinsCollected * 25 + g.gemsCollected * 60 + g.frostCollected * 90;
      onCompleteRef.current(
        'runner',
        finalScore,
        won,
        totalCoins,
        totalGems,
        totalXp,
        `Endless 3D Dash ended at ${dist}m!`,
        totalFrost,
      );
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const powerActive = g.powerActiveTimer > 0;

      if (g.running && !g.ended) {
        if (g.powerActiveTimer > 0) g.powerActiveTimer = Math.max(0, g.powerActiveTimer - dt);
        if (g.powerCooldownTimer > 0) g.powerCooldownTimer = Math.max(0, g.powerCooldownTimer - dt);
        if (g.invulnTimer > 0) g.invulnTimer = Math.max(0, g.invulnTimer - dt);
        if (g.slideTimer > 0) g.slideTimer = Math.max(0, g.slideTimer - dt);
        if (g.magnetTimer > 0) g.magnetTimer = Math.max(0, g.magnetTimer - dt);
        if (g.shieldTimer > 0) g.shieldTimer = Math.max(0, g.shieldTimer - dt);

        // Escalating endless speed curve
        const baseSpeed = 14.8 + Math.min(18, g.distance * 0.016);
        const speedMul =
          powerActive && activeRunnerObj.powerId === 'volt-surge'
            ? 1.5
            : powerActive && activeRunnerObj.powerId === 'chrono-glitch'
              ? 0.48
              : 1.0;
        const worldSpeed = baseSpeed * speedMul;
        const metersDelta = worldSpeed * dt;
        g.distance += metersDelta;

        if (elapsed - lastSaveElapsed >= 1.1) {
          lastSaveElapsed = elapsed;
          persistProgressSnapshot();
        }

        // Dynamic Endless Biome transitions every 240m
        const biomeIdx = Math.floor(g.distance / 240) % ENDLESS_BIOMES.length;
        if (biomeIdx !== g.lastBiomeIdx) {
          g.lastBiomeIdx = biomeIdx;
          const b = ENDLESS_BIOMES[biomeIdx];
          const nextSky = new THREE.Color(b.sky);
          scene.background = nextSky;
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.copy(nextSky);
          }
          groundMat.color.set(b.ground);
        }

        trackTex.offset.y -= metersDelta * 0.11;
        trackRoughTex.offset.y = trackTex.offset.y;
        snowGroundTex.offset.y -= metersDelta * 0.022;

        // Animate gently rising chimney smoke puffs & ambient drifting snow
        for (const puff of smokePuffs) {
          const cycle = (elapsed * 0.55 + (puff.userData.phase as number)) % 1;
          puff.position.y = (puff.userData.baseY as number) + cycle * 1.4;
          puff.scale.setScalar(0.85 + cycle * 0.75);
        }
        const snowAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let sy = snowAttr.getY(i) - dt * 2.1;
          let sz = snowAttr.getZ(i) + metersDelta * 0.65;
          if (sy < 0.2) sy = 14.5;
          if (sz > 8) sz = -68;
          snowAttr.setY(i, sy);
          snowAttr.setZ(i, sz);
        }
        snowAttr.needsUpdate = true;

        for (const pair of decorItems) {
          pair.position.z += metersDelta;
          if (pair.position.z > 10) {
            pair.position.z -= 14 * 6.5;
          }
        }
        for (const row of housePairs) {
          row.position.z += metersDelta;
          if (row.position.z > 14) {
            row.position.z -= 6 * 16;
          }
        }

        const targetX = g.targetLane * LANE_X;
        const prevX = g.playerX;
        g.playerX = THREE.MathUtils.damp(g.playerX, targetX, 15, dt);
        playerRig.group.rotation.z = THREE.MathUtils.damp(
          playerRig.group.rotation.z,
          -(g.playerX - prevX) * 2.2,
          12,
          dt,
        );

        if (powerActive && activeRunnerObj.powerId === 'zero-g-thrusters') {
          g.playerY = THREE.MathUtils.damp(g.playerY, 1.55, 8, dt);
          g.velY = 0;
          g.jumpsUsed = 0;
        } else {
          const grav =
            powerActive && activeRunnerObj.powerId === 'tidal-triple-jump' && g.velY < 0
              ? 18
              : 32;
          g.velY -= grav * dt;
          g.playerY += g.velY * dt;
          if (g.playerY <= 0) {
            g.playerY = 0;
            g.velY = 0;
            g.jumpsUsed = 0;
          }
        }

        playerRig.group.position.set(g.playerX, g.playerY, 0);

        // Continuous Endless spawning
        g.spawnDistAcc += metersDelta;
        g.pickupDistAcc += metersDelta;
        const obsSpacing = Math.max(9.2, 18.5 - Math.min(9.0, g.distance * 0.008));
        if (g.spawnDistAcc >= obsSpacing) {
          g.spawnDistAcc = 0;
          spawnObstacle(-70);
        }
        if (g.pickupDistAcc >= 7.8) {
          g.pickupDistAcc = 0;
          spawnPickup(-70);
        }

        const isInvinciblePower =
          powerActive &&
          ['volt-surge', 'cryo-aegis', 'phantom-phase', 'blade-cleave', 'shadow-blink', 'solar-rebirth'].includes(
            activeRunnerObj.powerId,
          );
        const coinMult = powerActive && activeRunnerObj.powerId === 'solar-rebirth' ? 2 : 1;

        const isMagnet = g.magnetTimer > 0 || (powerActive && activeRunnerObj.powerId === 'gift-magnet');
        for (let i = pickups.length - 1; i >= 0; i--) {
          const pk = pickups[i];
          if (!pk.active) continue;
          pk.z += metersDelta;
          pk.mesh.rotation.y += dt * 3.4;

          if (
            isMagnet &&
            (pk.kind === 'coin' || pk.kind === 'gem' || pk.kind === 'frost') &&
            pk.z > -24 &&
            pk.z < 2.2
          ) {
            pk.x = THREE.MathUtils.damp(pk.x, g.playerX, 10, dt);
            pk.y = THREE.MathUtils.damp(pk.y, g.playerY + 0.9, 10, dt);
            pk.z = THREE.MathUtils.damp(pk.z, 0, 8, dt);
          }

          pk.mesh.position.set(pk.x, pk.y + Math.sin(elapsed * 5 + i) * 0.08, pk.z);

          _tmpVecA.set(g.playerX, g.playerY + 0.9, 0);
          _tmpVecB.set(pk.x, pk.y, pk.z);
          if (_tmpVecA.distanceTo(_tmpVecB) < 1.15) {
            pk.active = false;
            emitSparks(pk.x, pk.y, pk.z);
            scene.remove(pk.mesh);
            pickups.splice(i, 1);
            playSound('success');
            if (pk.kind === 'frost') g.frostCollected += 1;
            else if (pk.kind === 'gem') g.gemsCollected += 1;
            else if (pk.kind === 'magnet') g.magnetTimer = 8.5;
            else if (pk.kind === 'shield') g.shieldTimer = 10.0;
            else g.coinsCollected += coinMult;
          } else if (pk.z > 6) {
            pk.active = false;
            scene.remove(pk.mesh);
            pickups.splice(i, 1);
          }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life -= dt;
          if (sp.life <= 0) {
            scene.remove(sp.mesh);
            sparks.splice(i, 1);
          } else {
            sp.vy -= 9 * dt;
            sp.mesh.position.x += sp.vx * dt;
            sp.mesh.position.y += sp.vy * dt;
            sp.mesh.position.z += sp.vz * dt;
            sp.mesh.scale.setScalar(sp.life / 0.42);
          }
        }

        const playerFootY = g.playerY;
        const playerTopY = g.playerY + (g.slideTimer > 0 ? 0.85 : 1.78);

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const obs = obstacles[i];
          if (!obs.active) continue;
          obs.z += metersDelta;
          obs.mesh.position.z = obs.z;

          const dx = Math.abs(g.playerX - obs.lane * LANE_X);
          const dz = Math.abs(obs.z);

          if (dx < 0.95 && dz < 0.62) {
            const obsMinY = obs.kind === 'overhead' ? 1.25 : 0;
            const obsMaxY = obs.kind === 'hurdle' ? 0.95 : 2.35;
            const overlapsY = playerTopY > obsMinY && playerFootY < obsMaxY;

            if (overlapsY) {
              if (
                powerActive &&
                (activeRunnerObj.powerId === 'cryo-aegis' ||
                  activeRunnerObj.powerId === 'blade-cleave' ||
                  activeRunnerObj.powerId === 'solar-rebirth')
              ) {
                obs.active = false;
                emitSparks(obs.lane * LANE_X, 1.1, obs.z);
                scene.remove(obs.mesh);
                obstacles.splice(i, 1);
                g.coinsCollected += activeRunnerObj.powerId === 'blade-cleave' ? 3 : 2;
                playSound('success');
                continue;
              }
              if (g.shieldTimer > 0) {
                g.shieldTimer = 0;
                g.invulnTimer = 1.1;
                obs.active = false;
                emitSparks(obs.lane * LANE_X, 1.1, obs.z);
                scene.remove(obs.mesh);
                obstacles.splice(i, 1);
                playSound('success');
                continue;
              }
              if (g.invulnTimer <= 0 && !isInvinciblePower) {
                g.hearts -= 1;
                g.invulnTimer = 1.45;
                obs.active = false;
                scene.remove(obs.mesh);
                obstacles.splice(i, 1);
                playSound('error');
                if (g.hearts <= 0) {
                  finishEndlessCrash();
                  return;
                }
                continue;
              }
            }
          }

          if (obs.z > 7) {
            obs.active = false;
            scene.remove(obs.mesh);
            obstacles.splice(i, 1);
          }
        }

        // Dynamic speed-responsive FOV & smooth lateral camera tracking
        const targetFov = 55 + Math.min(6, (worldSpeed - 14.8) * 0.3);
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.playerX * 0.42, 7, dt);
        camera.lookAt(g.playerX * 0.25, 1.35, -10);
      } else {
        playerRig.group.position.set(0, 0, 0);
      }

      shieldMesh.visible = powerActive || g.shieldTimer > 0;
      shieldMesh.rotation.y = elapsed * 2.5;
      const blinkHide = g.invulnTimer > 0 && Math.floor(g.invulnTimer * 14) % 2 === 0;
      playerRig.group.visible = !blinkHide;

      animateRunnerRig(
        playerRig,
        g.running ? g.distance * 1.65 : elapsed * 3.5,
        g.slideTimer > 0,
        g.playerY > 0.12,
        powerActive,
        elapsed,
        g.playerY,
      );

      renderer.render(scene, camera);

      hudTick += 1;
      if (hudTick % 4 === 0 && !disposed) {
        const curSpeed = Math.round((14.8 + Math.min(18, g.distance * 0.016)) * 3.6);
        setHud({
          distance: Math.floor(g.distance),
          speedKmh: curSpeed,
          biomeName: ENDLESS_BIOMES[g.lastBiomeIdx].name,
          hearts: g.hearts,
          coinsCollected: g.coinsCollected,
          gemsCollected: g.gemsCollected,
          frostCollected: g.frostCollected,
          magnetSec: Math.ceil(g.magnetTimer),
          shieldSec: Math.ceil(g.shieldTimer),
          powerActiveSec: Number(g.powerActiveTimer.toFixed(1)),
          powerCooldownSec: Math.ceil(g.powerCooldownTimer),
          lane: g.targetLane,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      persistProgressSnapshot();
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposeObject3D(playerRig.group);
      disposeObject3D(decorGroup);
      disposeObject3D(housesGroup);
      disposeObject3D(mountainsGroup);
      sparks.forEach((s) => scene.remove(s.mesh));
      obstacles.forEach((o) => scene.remove(o.mesh));
      pickups.forEach((p) => scene.remove(p.mesh));
      trackGeo.dispose();
      trackMat.dispose();
      trackTex.dispose();
      trackRoughTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      snowGroundTex.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      snowSpriteTex.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      decorGeo.dispose();
      lampBaseGeo.dispose();
      lanternHousingGeo.dispose();
      lanternCapGeo.dispose();
      decorMat.dispose();
      decorAccentMat.dispose();
      shieldGeo.dispose();
      shieldMat.dispose();
      hurdleGeo.dispose();
      hurdleStripeGeo.dispose();
      tallGeo.dispose();
      beamGeo.dispose();
      postGeo.dispose();
      obsDangerMat.dispose();
      obsStripeMat.dispose();
      obsTallMat.dispose();
      obsFlyMat.dispose();
      coinGeo.dispose();
      coinRimGeo.dispose();
      gemTopGeo.dispose();
      gemBotGeo.dispose();
      frostBranchGeo.dispose();
      magnetGeo.dispose();
      magnetTipGeo.dispose();
      shieldPickupGeo.dispose();
      coinMat.dispose();
      gemMat.dispose();
      frostMat.dispose();
      magnetMat.dispose();
      silverTipMat.dispose();
      shieldPickupMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [activeRunnerId, activeRunnerObj, moveLane, phase, triggerJump, triggerSlide, user.uid]);

  const powerReady = phase === 'playing' && hud.powerActiveSec <= 0 && hud.powerCooldownSec <= 0;

  return (
    <div className="space-y-2 sm:space-y-3 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">Endless 3D Run · {hud.biomeName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-bold" style={{ color: 'var(--bm-accent)' }}>
            {activeRunnerObj.name}
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="text-xs font-semibold underline underline-offset-4 opacity-85 hover:opacity-100 cursor-pointer"
          >
            3D Runners
          </button>
          <span className="inline-flex items-center gap-1" aria-label={`${hud.hearts} of 2 hearts remaining`}>
            {[0, 1].map((i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${i < hud.hearts ? 'fill-red-500 text-red-500' : 'opacity-25'}`}
              />
            ))}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          <span className="font-bold">{hud.distance}m</span>
          <span className="opacity-75">{hud.speedKmh} km/h</span>
          <span className="inline-flex items-center gap-1">
            <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />+{hud.coinsCollected}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />+{hud.gemsCollected}
          </span>
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <Snowflake className="w-4 h-4" />+{hud.frostCollected}
          </span>
          {phase === 'playing' && hud.distance >= 40 && (
            <button
              type="button"
              onClick={cashOutEndlessRun}
              className="min-h-[38px] rounded-lg bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950 hover:bg-emerald-400 inline-flex items-center gap-1 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Bank Run
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border bm-border-hairline shadow-xl bg-slate-950">
        {webglError ? (
          <div className="h-[calc(100dvh-225px)] min-h-[250px] max-h-[540px] flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
            <p className="font-display text-lg font-bold">3D Graphics Context Unavailable</p>
            <p className="text-xs text-white/75 max-w-md">
              Your browser paused WebGL hardware acceleration. Refresh or try another browser tab to launch Endless 3D BrightRun Dash.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-[calc(100dvh-225px)] min-h-[250px] max-h-[540px] sm:h-[calc(100dvh-240px)] touch-none select-none cursor-pointer [&_canvas]:max-w-full"
          />
        )}

        {phase === 'playing' && (
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
            <div className="px-3 py-1.5 rounded-lg bg-slate-950/85 text-white text-xs font-semibold flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {activeRunnerObj.powerName}:{' '}
                {hud.powerActiveSec > 0
                  ? `ACTIVE (${hud.powerActiveSec}s)`
                  : hud.powerCooldownSec > 0
                    ? `Recharging ${hud.powerCooldownSec}s`
                    : 'READY [E / Power]'}
              </span>
            </div>
            {hud.magnetSec > 0 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-rose-600/90 text-white text-xs font-bold flex items-center gap-1">
                <Magnet className="w-3.5 h-3.5" />
                <span>Magnet {hud.magnetSec}s</span>
              </div>
            )}
            {hud.shieldSec > 0 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-sky-600/90 text-white text-xs font-bold flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                <span>Shield {hud.shieldSec}s</span>
              </div>
            )}
          </div>
        )}

        {phase === 'ready' && !webglError && (
          <div className="absolute inset-0 bg-slate-950/82 flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white space-y-3 sm:space-y-4">
            <span className="text-[11px] uppercase tracking-widest font-bold text-cyan-300">
              Endless Christmas 3D Mode · 2 Hearts · Auto-Resume
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              BrightRun Holiday Endless 3D
            </h2>
            <div className="max-w-md space-y-1.5 text-xs sm:text-sm text-white/85">
              <p>
                Dash past Christmas-decorated village houses as <strong>{activeRunnerObj.name}</strong>! Switch lanes (<strong>A/D or Left/Right</strong>), Jump (<strong>Space/Up</strong>), Slide (<strong>Down/S</strong>), and grab <strong>Magnet</strong> &amp; <strong>Shield</strong> pickups.
              </p>
              <p className="text-amber-300 font-semibold">
                Character Power — {activeRunnerObj.powerName}: {activeRunnerObj.powerDescription}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {savedRun ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      pendingResumeRef.current = savedRun;
                      setPhase('playing');
                    }}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>
                      Resume Unfinished ({Math.floor(savedRun.distance)}m · {savedRun.hearts}/2 Hearts)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearSavedRun(user.uid);
                      setSavedRun(null);
                      pendingResumeRef.current = null;
                      setPhase('playing');
                    }}
                    className="bm-btn-accent min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Start Fresh</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhase('playing')}
                  className="bm-btn-accent min-h-[48px] px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Start Endless 3D Run</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="px-5 min-h-[48px] rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition cursor-pointer"
              >
                Switch 3D Runner
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 max-w-2xl mx-auto">
        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(-1);
          }}
          className="min-h-[50px] rounded-xl bm-control font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Left</span>
        </button>

        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          className="min-h-[50px] rounded-xl bm-btn-accent font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Jump</span>
        </button>

        <button
          type="button"
          disabled={phase !== 'playing' || !powerReady}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerPower();
          }}
          className={`min-h-[50px] rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer transition touch-manipulation ${
            hud.powerActiveSec > 0
              ? 'bg-amber-400 text-slate-950'
              : powerReady
                ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                : 'bm-well opacity-50 cursor-not-allowed'
          }`}
          title={activeRunnerObj.powerDescription}
        >
          <Zap className="w-4 h-4" />
          <span>
            {hud.powerActiveSec > 0
              ? `${hud.powerActiveSec}s`
              : hud.powerCooldownSec > 0
                ? `${hud.powerCooldownSec}s`
                : 'Power'}
          </span>
        </button>

        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerSlide();
          }}
          className="min-h-[50px] rounded-xl bm-control font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <ArrowDown className="w-4 h-4" />
          <span>Slide</span>
        </button>

        <button
          type="button"
          disabled={phase !== 'playing'}
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(1);
          }}
          className="min-h-[50px] rounded-xl bm-control font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 touch-manipulation"
        >
          <span className="hidden sm:inline">Right</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
