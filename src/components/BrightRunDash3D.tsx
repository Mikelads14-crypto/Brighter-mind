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
import { MusicBar } from './MusicBar';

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

function loadSavedRun(uid: string): SavedRunnerState | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(UNFINISHED_RUN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRunnerState;
    if (!parsed || parsed.uid !== uid || parsed.distance < 5 || parsed.hearts <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSavedRun(data: SavedRunnerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UNFINISHED_RUN_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function clearSavedRun(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadSavedRun(uid);
    if (existing && existing.uid === uid) {
      window.localStorage.removeItem(UNFINISHED_RUN_STORAGE_KEY);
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
  mesh: THREE.Mesh;
  lane: number;
  x: number;
  y: number;
  z: number;
  kind: 'coin' | 'gem' | 'frost' | 'magnet' | 'shield';
  active: boolean;
}

function createTrackSurfaceTexture(groundHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = groundHex;
    ctx.globalAlpha = 0.25;
    for (let y = 0; y < 512; y += 32) {
      ctx.fillRect(0, y, 512, 8);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#e2e8f0';
    for (const lx of [170, 341]) {
      for (let y = 16; y < 512; y += 64) {
        ctx.fillRect(lx - 4, y, 8, 36);
      }
    }

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 0, 10, 512);
    ctx.fillRect(494, 0, 10, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  return tex;
}

function buildChristmasHouseGroup(variant: number, facingSide: 1 | -1): THREE.Group {
  const house = new THREE.Group();
  const wallPalette = [0x92400e, 0x7f1d1d, 0x1e3a8a, 0x78350f];
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallPalette[variant % wallPalette.length],
    roughness: 0.85,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.78,
    metalness: 0.1,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const wreathMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.65,
    metalness: 0.1,
  });
  const redBulbMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const greenBulbMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  // 1. Main Cabin Body (seated at y = 0)
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.1, 4.2), wallMat);
  body.position.y = 1.55;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // 2. Pitched Snow-Draped Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.45, 2.15, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.12;
  roof.castShadow = true;
  house.add(roof);

  // 3. Brick Chimney + Snow Cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), redBulbMat);
  chimney.position.set(1.1, 4.45, -0.7);
  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 0.75), roofMat);
  chimneySnow.position.set(1.1, 5.15, -0.7);
  house.add(chimney, chimneySnow);

  // 4. Road-facing Door + Glowing Windows + Holiday Wreath
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.92), woodMat);
  door.position.set(facingSide * 2.22, 0.78, 0);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 16), wreathMat);
  wreath.rotation.y = Math.PI / 2;
  wreath.position.set(facingSide * 2.31, 1.05, 0);
  house.add(door, wreath);

  const winGeo = new THREE.BoxGeometry(0.12, 0.78, 0.78);
  const winL = new THREE.Mesh(winGeo, windowGlowMat);
  winL.position.set(facingSide * 2.22, 1.85, -1.25);
  const winR = new THREE.Mesh(winGeo, windowGlowMat);
  winR.position.set(facingSide * 2.22, 1.85, 1.25);
  house.add(winL, winR);

  // 5. Festive Holiday Roof Eave Bulbs
  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (let b = 0; b < 5; b++) {
    const bulb = new THREE.Mesh(bulbGeo, b % 2 === 0 ? redBulbMat : greenBulbMat);
    bulb.position.set(facingSide * 2.28, 3.05, -1.6 + b * 0.8);
    house.add(bulb);
  }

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
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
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

    const trackTex = createTrackSurfaceTexture(initBiome.ground);
    trackTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const trackGeo = new THREE.PlaneGeometry(8.2, TRACK_LENGTH);
    const trackMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.72,
      metalness: 0.12,
    });
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(0, 0, -TRACK_LENGTH / 2 + 12);
    trackMesh.receiveShadow = true;
    scene.add(trackMesh);

    const groundGeo = new THREE.PlaneGeometry(140, TRACK_LENGTH);
    const groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initBiome.ground),
      roughness: 0.9,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.04, -TRACK_LENGTH / 2 + 12);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const decorGroup = new THREE.Group();
    const decorGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 8);
    const decorTopGeo = new THREE.SphereGeometry(0.45, 10, 8);
    const decorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.65,
      metalness: 0.35,
    });
    const decorAccentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(activeRunnerObj.trimColor),
      emissive: new THREE.Color(activeRunnerObj.trimColor),
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const decorItems: THREE.Group[] = [];
    for (let i = 0; i < 14; i++) {
      const pair = new THREE.Group();
      const postL = new THREE.Mesh(decorGeo, decorMat);
      postL.position.set(-5.2, 1.6, 0);
      const bulbL = new THREE.Mesh(decorTopGeo, decorAccentMat);
      bulbL.position.set(-5.2, 3.4, 0);

      const postR = new THREE.Mesh(decorGeo, decorMat);
      postR.position.set(5.2, 1.6, 0);
      const bulbR = new THREE.Mesh(decorTopGeo, decorAccentMat);
      bulbR.position.set(5.2, 3.4, 0);

      pair.add(postL, bulbL, postR, bulbR);
      pair.position.z = 8 - i * 6.5;
      decorGroup.add(pair);
      decorItems.push(pair);
    }
    scene.add(decorGroup);

    // Pooled Christmas-decorated village houses flanking both sides of the track
    const housesGroup = new THREE.Group();
    const housePairs: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const row = new THREE.Group();
      const leftHouse = buildChristmasHouseGroup(i, 1);
      leftHouse.position.set(-10.8, 0, 0);
      const rightHouse = buildChristmasHouseGroup(i + 2, -1);
      rightHouse.position.set(10.8, 0, 0);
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

    const hurdleGeo = new THREE.BoxGeometry(1.75, 0.9, 0.65);
    const hurdleStripeGeo = new THREE.BoxGeometry(1.8, 0.22, 0.68);
    const tallGeo = new THREE.BoxGeometry(1.72, 2.35, 1.0);
    const beamGeo = new THREE.BoxGeometry(1.85, 0.68, 0.55);
    const postGeo = new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8);
    const obsDangerMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.35,
      metalness: 0.25,
    });
    const obsStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.25,
      metalness: 0.5,
    });
    const obsTallMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.5,
      metalness: 0.2,
    });
    const obsFlyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.3,
      metalness: 0.45,
      emissive: 0xea580c,
      emissiveIntensity: 0.22,
    });

    const coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16);
    coinGeo.rotateX(Math.PI / 2);
    const gemGeo = new THREE.OctahedronGeometry(0.38, 0);
    const frostGeo = new THREE.IcosahedronGeometry(0.4, 0);
    const magnetGeo = new THREE.TorusGeometry(0.36, 0.1, 10, 18, Math.PI * 1.25);
    const shieldPickupGeo = new THREE.OctahedronGeometry(0.42, 1);

    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.85,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      metalness: 0.75,
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.7,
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
    const shieldPickupMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      roughness: 0.12,
      metalness: 0.85,
    });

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
      const geo =
        kind === 'frost'
          ? frostGeo
          : kind === 'magnet'
            ? magnetGeo
            : kind === 'shield'
              ? shieldPickupGeo
              : kind === 'gem'
                ? gemGeo
                : coinGeo;
      const mat =
        kind === 'frost'
          ? frostMat
          : kind === 'magnet'
            ? magnetMat
            : kind === 'shield'
              ? shieldPickupMat
              : kind === 'gem'
                ? gemMat
                : coinMat;
      const mesh = new THREE.Mesh(geo, mat);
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
      obstacles.forEach((o) => scene.remove(o.mesh));
      pickups.forEach((p) => scene.remove(p.mesh));
      trackGeo.dispose();
      trackMat.dispose();
      trackTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      decorGeo.dispose();
      decorTopGeo.dispose();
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
      gemGeo.dispose();
      frostGeo.dispose();
      magnetGeo.dispose();
      shieldPickupGeo.dispose();
      coinMat.dispose();
      gemMat.dispose();
      frostMat.dispose();
      magnetMat.dispose();
      shieldPickupMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [activeRunnerId, activeRunnerObj, moveLane, phase, triggerJump, triggerSlide, user.uid]);

  const powerReady = phase === 'playing' && hud.powerActiveSec <= 0 && hud.powerCooldownSec <= 0;

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <MusicBar compact />

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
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
          <div className="h-[300px] sm:h-[360px] flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
            <p className="font-display text-lg font-bold">3D Graphics Context Unavailable</p>
            <p className="text-xs text-white/75 max-w-md">
              Your browser paused WebGL hardware acceleration. Refresh or try another browser tab to launch Endless 3D BrightRun Dash.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-[300px] sm:h-[420px] touch-none select-none cursor-pointer [&_canvas]:max-w-full"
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
