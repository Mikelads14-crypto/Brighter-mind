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
  { name: 'Midnight Boulevard', sky: '#051229', fog: '#081b3b', ground: '#0b1628', accent: '#f5c451' },
  { name: 'Blue Hour Coast', sky: '#082044', fog: '#0e3263', ground: '#0b1c33', accent: '#38bdf8' },
  { name: 'Golden Sunrise', sky: '#24254a', fog: '#3d345c', ground: '#15192b', accent: '#fbbf24' },
  { name: 'Downtown Rain', sky: '#071627', fog: '#0d2238', ground: '#07101c', accent: '#60a5fa' },
  { name: 'Harbor Lights 2027', sky: '#03112b', fog: '#07224d', ground: '#061124', accent: '#facc15' },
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
  kind: 'car' | 'hurdle' | 'overhead';
  speedOffset: number;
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

function createTrackTextures(accentHex: string): {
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
    // Realistic dark fine-grain wet asphalt road surface
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = '#8c8c8c';
    rctx.fillRect(0, 0, 512, 512);

    // Asphalt mineral aggregate grain
    for (let i = 0; i < 6500; i++) {
      const x = (i * 197 + 13) % 512;
      const y = (i * 353 + 29) % 512;
      const tone = 16 + ((i * 31) % 24);
      ctx.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 14})`;
      ctx.fillRect(x, y, 2, 2);
      if (i % 2 === 0) {
        const rt = 95 + ((i * 17) % 80);
        rctx.fillStyle = `rgb(${rt}, ${rt}, ${rt})`;
        rctx.fillRect(x, y, 2, 2);
      }
    }

    // Realistic tire-wear glossy darker tracks down each of the 3 running lanes
    const laneCenters = [88, 256, 424];
    for (const cx of laneCenters) {
      const wearGrad = ctx.createLinearGradient(cx - 55, 0, cx + 55, 0);
      wearGrad.addColorStop(0, 'rgba(0,0,0,0)');
      wearGrad.addColorStop(0.5, 'rgba(5,8,16,0.45)');
      wearGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wearGrad;
      ctx.fillRect(cx - 55, 0, 110, 512);

      // Wet sheen roughness along tire tracks (lower value = smoother reflections)
      const rGrad = rctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
      rGrad.addColorStop(0, 'rgba(70,70,70,0)');
      rGrad.addColorStop(0.5, 'rgba(48,48,48,0.85)');
      rGrad.addColorStop(1, 'rgba(70,70,70,0)');
      rctx.fillStyle = rGrad;
      rctx.fillRect(cx - 50, 0, 100, 512);
    }

    // Subtle concrete sidewalks / curbs along both edges
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    rctx.fillStyle = '#d4d4d8';
    rctx.fillRect(0, 0, 26, 512);
    rctx.fillRect(486, 0, 26, 512);

    // Curb slab joints
    ctx.fillStyle = '#1e293b';
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 26, 3);
      ctx.fillRect(486, y, 26, 3);
    }

    // Crisp double gold highway shoulder lines (2027 Royal Blue & Gold signature)
    ctx.fillStyle = accentHex;
    ctx.fillRect(30, 0, 5, 512);
    ctx.fillRect(477, 0, 5, 512);
    ctx.fillStyle = 'rgba(245, 196, 81, 0.55)';
    ctx.fillRect(39, 0, 3, 512);
    ctx.fillRect(470, 0, 3, 512);
    rctx.fillStyle = '#404040';
    rctx.fillRect(30, 0, 12, 512);
    rctx.fillRect(470, 0, 12, 512);

    // Reflective dashed white lane dividers
    ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
    rctx.fillStyle = '#333333';
    for (const lx of [171, 341]) {
      for (let y = 18; y < 512; y += 128) {
        ctx.fillRect(lx - 4, y, 8, 56);
        rctx.fillRect(lx - 4, y, 8, 56);
      }
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(1, 8);

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.repeat.set(1, 8);

  return { colorTex, roughTex };
}

function createSideRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 2400; i++) {
      const x = (i * 131 + 7) % 256;
      const y = (i * 293 + 17) % 512;
      const v = 18 + ((i * 23) % 18);
      ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Concrete road edge curbs
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(242, 0, 14, 512);
    // Double yellow median line down center of the 2-lane side avenue
    ctx.fillStyle = '#eab308';
    ctx.fillRect(122, 0, 4, 512);
    ctx.fillRect(130, 0, 4, 512);
    // Dashed white outer lane markers
    ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(66, y, 3, 38);
      ctx.fillRect(187, y, 3, 38);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  return tex;
}

function createCityGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141b29';
    ctx.fillRect(0, 0, 256, 256);
    // Concrete sidewalk slabs & paving seams
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 16);
  return tex;
}

function createParticleDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.4, 'rgba(255, 240, 190, 0.78)');
    grad.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyscraperFacadeTexture(variant: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  style: 'glass' | 'limestone' | 'brick' | 'basalt';
} {
  const w = 256;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext('2d');

  const styles: Array<'glass' | 'limestone' | 'brick' | 'basalt'> = [
    'glass',
    'limestone',
    'brick',
    'basalt',
  ];
  const style = styles[variant % styles.length];
  const wallPalette: Record<typeof style, string> = {
    glass: '#1a2639',
    limestone: '#6b655c',
    brick: '#5b3328',
    basalt: '#2b303a',
  };

  if (ctx && ectx) {
    ctx.fillStyle = wallPalette[style];
    ctx.fillRect(0, 0, w, h);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    // Subtle stone/brick masonry grain
    for (let i = 0; i < 1800; i++) {
      const gx = (i * 97 + variant * 13) % w;
      const gy = (i * 193 + variant * 29) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, style === 'brick' ? 6 : 3, 2);
    }

    const cols = style === 'glass' ? 7 : style === 'brick' ? 5 : 6;
    const rows = 18;
    const cellW = w / cols;
    const cellH = h / rows;
    const padX = style === 'glass' ? 4 : 7;
    const padY = style === 'glass' ? 6 : 7;

    // Concrete/stone horizontal floor spandrels & window ledges
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle =
        style === 'limestone'
          ? 'rgba(214, 207, 195, 0.25)'
          : style === 'brick'
            ? 'rgba(203, 193, 178, 0.28)'
            : 'rgba(148, 163, 184, 0.2)';
      ctx.fillRect(0, r * cellH, w, 3);
    }

    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = (r * 41 + c * 79 + variant * 23) % 100;
        const lit = hash < (style === 'glass' ? 56 : 44);
        const warm = hash % 4 !== 0;
        const wx = c * cellW + padX;
        const wy = r * cellH + padY;
        const ww = cellW - padX * 2;
        const wh = cellH - padY * 1.35;

        // Window recess frame
        ctx.fillStyle = '#090d16';
        ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);

        if (lit) {
          const brightness = 0.55 + (hash % 42) / 100;
          const roomFill = warm
            ? `rgba(255, ${210 + (hash % 32)}, ${135 + (hash % 45)}, ${brightness})`
            : `rgba(186, 224, 253, ${brightness * 0.85})`;
          ctx.fillStyle = roomFill;
          ctx.fillRect(wx, wy, ww, wh);
          ectx.fillStyle = roomFill;
          ectx.fillRect(wx, wy, ww, wh);

          // Interior Venetian blind / ceiling shadow detail at top of lit panes
          ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.fillRect(wx, wy, ww, wh * ((hash % 3) * 0.14 + 0.12));
          ectx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ectx.fillRect(wx, wy, ww, wh * ((hash % 3) * 0.14 + 0.12));
        } else {
          // Dark reflective sky-tinted architectural glass pane
          const paneGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          paneGrad.addColorStop(0, 'rgba(30, 52, 84, 0.85)');
          paneGrad.addColorStop(1, 'rgba(12, 20, 36, 0.92)');
          ctx.fillStyle = paneGrad;
          ctx.fillRect(wx, wy, ww, wh);
        }

        // Window mullion divider + limestone sill on masonry towers
        if (style !== 'glass') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
          ctx.fillStyle = 'rgba(214, 211, 209, 0.45)';
          ctx.fillRect(wx - 2, wy + wh, ww + 4, 2.5);
        }
      }
    }

    // Crisp aluminum/stone vertical structural piers
    ctx.fillStyle =
      style === 'limestone'
        ? 'rgba(214, 208, 198, 0.22)'
        : style === 'glass'
          ? 'rgba(148, 163, 184, 0.24)'
          : 'rgba(15, 23, 42, 0.22)';
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(c * cellW - 1.5, 0, 3, h);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap, style };
}

function buildModernCityBlock(
  variant: number,
  facingSide: 1 | -1,
  facadeBank: Array<{
    map: THREE.CanvasTexture;
    emissiveMap: THREE.CanvasTexture;
    style: 'glass' | 'limestone' | 'brick' | 'basalt';
  }>,
): THREE.Group {
  const block = new THREE.Group();
  const fTex = facadeBank[variant % facadeBank.length];
  const fTex2 = facadeBank[(variant + 1) % facadeBank.length];

  const mainW = 5.8 + (variant % 2) * 0.8;
  const mainD = 9.4 + (variant % 3) * 0.9;
  const mainH = 14 + (variant % 4) * 5.2;

  const isMasonry = fTex.style === 'brick' || fTex.style === 'limestone';
  const towerMat = new THREE.MeshStandardMaterial({
    map: fTex.map,
    emissiveMap: fTex.emissiveMap,
    emissive: new THREE.Color(0xfff4d6),
    emissiveIntensity: 0.78,
    roughness: isMasonry ? 0.72 : 0.34,
    metalness: isMasonry ? 0.12 : 0.56,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: fTex.style === 'limestone' ? 0x57534e : fTex.style === 'brick' ? 0x3b2a26 : 0x263142,
    roughness: 0.76,
    metalness: 0.14,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.58,
    metalness: 0.25,
  });
  const metalRoofMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.45,
    metalness: 0.65,
  });
  const shopWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.2,
  });
  const awningColors = [0x1e3a5f, 0x7c2d12, 0x14532d, 0x334155];
  const awningMat = new THREE.MeshStandardMaterial({
    color: awningColors[variant % awningColors.length],
    roughness: 0.8,
    metalness: 0.08,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.28,
  });

  // Ground-level commercial/lobby podium with warm retail shop windows & pilasters
  const podiumH = 2.8;
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.55, podiumH, mainD + 0.45),
    concreteMat,
  );
  podium.position.y = podiumH / 2;
  podium.receiveShadow = true;
  podium.castShadow = true;
  block.add(podium);

  // Illuminated street-level shopfront display glass + mullions
  for (const zOff of [-mainD * 0.27, mainD * 0.27]) {
    const shopWin = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.75, mainD * 0.34),
      shopWindowMat,
    );
    shopWin.position.set(facingSide * (mainW * 0.5 + 0.24), 1.15, zOff);
    block.add(shopWin);
  }

  // Real sloped fabric/metal storefront awnings along sidewalk
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.14, mainD * 0.84),
    awningMat,
  );
  awning.position.set(facingSide * (mainW * 0.5 + 0.72), 2.38, 0);
  awning.rotation.z = -facingSide * 0.22;
  block.add(awning);

  // Concrete ledge cornice above ground podium
  const ledge = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.72, 0.24, mainD + 0.62),
    stoneTrimMat,
  );
  ledge.position.y = podiumH + 0.08;
  block.add(ledge);

  // Main skyscraper shaft
  const tower = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), [
    towerMat,
    towerMat,
    concreteMat,
    concreteMat,
    towerMat,
    towerMat,
  ]);
  tower.position.y = mainH / 2 + podiumH;
  tower.castShadow = true;
  block.add(tower);

  // Architectural stone parapet rim at top of tower
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(mainW + 0.24, 0.42, mainD + 0.24),
    stoneTrimMat,
  );
  parapet.position.y = mainH + podiumH + 0.18;
  block.add(parapet);

  const roofY = mainH + podiumH + 0.38;

  // Setback upper tier OR mechanical penthouse + real rooftop HVAC/water tower props
  if (variant % 2 === 0) {
    const upperMat = new THREE.MeshStandardMaterial({
      map: fTex2.map,
      emissiveMap: fTex2.emissiveMap,
      emissive: new THREE.Color(0xfff4d6),
      emissiveIntensity: 0.72,
      roughness: 0.42,
      metalness: 0.45,
    });
    const upperH = 5.4;
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(mainW * 0.68, upperH, mainD * 0.58),
      upperMat,
    );
    upper.position.y = roofY + upperH / 2;
    block.add(upper);

    const mechBox = new THREE.Mesh(
      new THREE.BoxGeometry(mainW * 0.34, 1.3, mainD * 0.28),
      metalRoofMat,
    );
    mechBox.position.set(0, roofY + upperH + 0.65, 0);
    block.add(mechBox);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.6, 6), metalRoofMat);
    spire.position.y = roofY + upperH + 3.0;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
    beacon.position.y = roofY + upperH + 4.85;
    block.add(spire, beacon);
  } else {
    // Rooftop HVAC chiller units & cylindrical cedar/steel water tower
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 2.6), metalRoofMat);
    hvac.position.set(-facingSide * 0.7, roofY + 0.62, -1.2);
    const wtLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.1, 6), metalRoofMat);
    wtLegs.position.set(facingSide * 0.8, roofY + 0.55, 1.6);
    const wtTank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 12), concreteMat);
    wtTank.position.set(facingSide * 0.8, roofY + 1.9, 1.6);
    const wtCap = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.65, 12), metalRoofMat);
    wtCap.position.set(facingSide * 0.8, roofY + 3.12, 1.6);
    block.add(hvac, wtLegs, wtTank, wtCap);
  }

  // Secondary adjacent urban mid-rise behind main block for deep dense skyline
  const backH = 11 + ((variant + 1) % 3) * 5.5;
  const backTower = new THREE.Mesh(new THREE.BoxGeometry(5.6, backH, 7.6), towerMat);
  backTower.position.set(-facingSide * 7.8, backH / 2, 1.8);
  block.add(backTower);

  // Sidewalk tree planter / bollard posts along shopfront curb
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.82, 8);
  for (let bz = -3.6; bz <= 3.6; bz += 3.6) {
    const bollard = new THREE.Mesh(bollardGeo, metalRoofMat);
    bollard.position.set(facingSide * (mainW * 0.5 + 1.35), 0.41, bz);
    block.add(bollard);
  }

  return block;
}

function buildCityCarModel(bodyColorHex: number, isTaxi = false): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColorHex,
    roughness: 0.28,
    metalness: 0.62,
  });
  const cabinGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.16,
    metalness: 0.85,
  });
  const trimDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
    metalness: 0.22,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.88,
    metalness: 0.06,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.82,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 1.45,
    roughness: 0.22,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Ground contact shadow plane under chassis
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 4.35), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  car.add(shadow);

  // Lower sculpted body chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 3.95), bodyMat);
  chassis.position.y = 0.56;
  chassis.castShadow = true;
  car.add(chassis);

  // Front & rear bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.16), trimDarkMat);
  frontBumper.position.set(0, 0.38, -2.01);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.16), trimDarkMat);
  rearBumper.position.set(0, 0.38, 2.01);
  car.add(frontBumper, rearBumper);

  // Cabin greenhouse frame + roof cap
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 2.08), cabinGlassMat);
  cabinGlass.position.set(0, 1.04, 0.14);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 1.65), bodyMat);
  roof.position.set(0, 1.29, 0.18);
  car.add(cabinGlass, roof);

  if (isTaxi) {
    const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.22), headlightMat);
    taxiSign.position.set(0, 1.4, -0.1);
    car.add(taxiSign);
  }

  // Side mirrors
  for (const side of [-1, 1] as const) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.14), bodyMat);
    mirror.position.set(side * 0.96, 0.88, -0.58);
    car.add(mirror);
  }

  // 4 wheels (rubber tires + metallic hubcaps) resting at y = 0
  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
  hubGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-1.25, 1.22]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(wx, 0.32, wz);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      hub.position.set(wx, 0.32, wz);
      car.add(tire, hub);
    }
  }

  // Front headlights (-Z forward) & rear taillights (+Z rear)
  for (const lx of [-0.62, 0.62]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
    head.position.set(lx, 0.6, -1.99);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), taillightMat);
    tail.position.set(lx, 0.62, 1.99);
    car.add(head, tail);
  }

  return car;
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
    const { colorTex: trackTex, roughTex: trackRoughTex } = createTrackTextures(initBiome.accent);
    trackTex.anisotropy = maxAniso;
    trackRoughTex.anisotropy = maxAniso;
    const trackGeo = new THREE.PlaneGeometry(8.8, TRACK_LENGTH);
    const trackMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughnessMap: trackRoughTex,
      roughness: 0.56,
      metalness: 0.22,
    });
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(0, 0, -TRACK_LENGTH / 2 + 12);
    trackMesh.receiveShadow = true;
    scene.add(trackMesh);

    const sideRoadTex = createSideRoadTexture();
    sideRoadTex.anisotropy = maxAniso;
    const sideRoadGeo = new THREE.PlaneGeometry(4.8, TRACK_LENGTH);
    const sideRoadMat = new THREE.MeshStandardMaterial({
      map: sideRoadTex,
      roughness: 0.58,
      metalness: 0.18,
    });
    const leftRoadMesh = new THREE.Mesh(sideRoadGeo, sideRoadMat);
    leftRoadMesh.rotation.x = -Math.PI / 2;
    leftRoadMesh.position.set(-7.1, -0.01, -TRACK_LENGTH / 2 + 12);
    leftRoadMesh.receiveShadow = true;
    const rightRoadMesh = new THREE.Mesh(sideRoadGeo, sideRoadMat);
    rightRoadMesh.rotation.x = -Math.PI / 2;
    rightRoadMesh.position.set(7.1, -0.01, -TRACK_LENGTH / 2 + 12);
    rightRoadMesh.receiveShadow = true;
    scene.add(leftRoadMesh, rightRoadMesh);

    const cityGroundTex = createCityGroundTexture();
    cityGroundTex.anisotropy = maxAniso;
    const groundGeo = new THREE.PlaneGeometry(160, TRACK_LENGTH);
    const groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initBiome.ground),
      map: cityGroundTex,
      roughness: 0.72,
      metalness: 0.16,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.04, -TRACK_LENGTH / 2 + 12);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Distant Realistic City Skyline Silhouette
    const skylineGroup = new THREE.Group();
    const skylineMat = new THREE.MeshStandardMaterial({ color: 0x0b1730, roughness: 0.65, metalness: 0.4 });
    const skylineGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    for (let m = 0; m < 16; m++) {
      const tw = 6 + (m % 3) * 3;
      const th = 18 + ((m * 11) % 26);
      const bld = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 4), skylineMat);
      bld.position.set(-76 + m * 10.2, th / 2, -104 - (m % 3) * 6);
      skylineGroup.add(bld);
      if (m % 2 === 0) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.72, 0.28, 0.35), skylineGlowMat);
        cap.position.set(-76 + m * 10.2, th - 0.6, -101.8 - (m % 3) * 6);
        skylineGroup.add(cap);
      }
    }
    scene.add(skylineGroup);

    // Subtle Atmospheric City Mist / Golden Bokeh Particles
    const snowCount = isSoftwareGl ? 70 : 160;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 44;
      snowPositions[i * 3 + 1] = Math.random() * 14 + 0.8;
      snowPositions[i * 3 + 2] = -Math.random() * 75 + 6;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowSpriteTex = createParticleDotTexture();
    const snowMat = new THREE.PointsMaterial({
      size: 0.22,
      map: snowSpriteTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    // Pooled Multi-Stage 2027 Sky Fireworks (rocket ascent + dual-shell chrysanthemum & willow bloom)
    const fwSparksPerBurst = isSoftwareGl ? 54 : 84;
    const fwConfigs = [
      { cx: -18, cy: 20, cz: -70, phase: 0.0, color: 0xf5c451, coreColor: 0xffffff },
      { cx: 19, cy: 23, cz: -78, phase: 0.22, color: 0x38bdf8, coreColor: 0xfef08a },
      { cx: -2, cy: 26, cz: -86, phase: 0.44, color: 0xf43f5e, coreColor: 0xfef08a },
      { cx: 14, cy: 19, cz: -66, phase: 0.66, color: 0x34d399, coreColor: 0xffffff },
      { cx: -12, cy: 24, cz: -82, phase: 0.83, color: 0xc084fc, coreColor: 0xfde047 },
    ];
    const fwBursts = fwConfigs.map((cfg) => {
      const pos = new Float32Array(fwSparksPerBurst * 3);
      const dirs: Array<[number, number, number]> = [];
      for (let i = 0; i < fwSparksPerBurst; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const isInner = i >= Math.floor(fwSparksPerBurst * 0.65);
        const speed = isInner ? 3.0 + Math.random() * 2.2 : 6.2 + Math.random() * 3.8;
        dirs.push([
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed * 0.42,
        ]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: cfg.color,
        size: 1.05,
        map: snowSpriteTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      scene.add(pts);

      const corePos = new Float32Array(3);
      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));
      const coreMat = new THREE.PointsMaterial({
        color: cfg.coreColor,
        size: 2.2,
        map: snowSpriteTex,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const corePts = new THREE.Points(coreGeo, coreMat);
      corePts.frustumCulled = false;
      scene.add(corePts);

      return { ...cfg, geo, mat, pts, coreGeo, coreMat, corePts, dirs };
    });

    // Modern Curved LED Boulevard Streetlamps along both runner curbs
    const decorGroup = new THREE.Group();
    const lampBaseGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.4, 8);
    const decorGeo = new THREE.CylinderGeometry(0.065, 0.1, 4.6, 8);
    const armGeo = new THREE.BoxGeometry(1.05, 0.08, 0.08);
    const headGeo = new THREE.BoxGeometry(0.55, 0.1, 0.22);
    const decorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.78,
    });
    const decorAccentMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf5c451,
      emissiveIntensity: 1.45,
      roughness: 0.15,
    });
    const decorItems: THREE.Group[] = [];
    for (let i = 0; i < 12; i++) {
      const pair = new THREE.Group();
      for (const side of [-1, 1] as const) {
        const sx = side * 4.65;
        const base = new THREE.Mesh(lampBaseGeo, decorMat);
        base.position.set(sx, 0.2, 0);
        const post = new THREE.Mesh(decorGeo, decorMat);
        post.position.set(sx, 2.55, 0);
        const arm = new THREE.Mesh(armGeo, decorMat);
        arm.position.set(sx - side * 0.5, 4.85, 0);
        const head = new THREE.Mesh(headGeo, decorAccentMat);
        head.position.set(sx - side * 0.92, 4.78, 0);
        pair.add(base, post, arm, head);
      }
      pair.position.z = 8 - i * 8;
      decorGroup.add(pair);
      decorItems.push(pair);
    }
    scene.add(decorGroup);

    // Architectural masonry, stone & curtain-wall facade textures shared across city towers
    const facadeBank = [0, 1, 2, 3].map((v) => createSkyscraperFacadeTexture(v));

    // Realistic City Buildings flanking the side traffic avenues (left/right at x = ±13.2)
    const housesGroup = new THREE.Group();
    const housePairs: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const row = new THREE.Group();
      const leftTower = buildModernCityBlock(i, 1, facadeBank);
      leftTower.position.set(-13.2, 0, 0);
      const rightTower = buildModernCityBlock(i + 1, -1, facadeBank);
      rightTower.position.set(13.2, 0, 0);
      row.add(leftTower, rightTower);
      row.position.z = 6 - i * 16;
      housesGroup.add(row);
      housePairs.push(row);
    }
    scene.add(housesGroup);

    // Shared car geometries & materials for zero-allocation spawning of track cars
    const carSharedGeos = {
      shadow: new THREE.PlaneGeometry(1.98, 4.25),
      chassis: new THREE.BoxGeometry(1.74, 0.54, 3.88),
      bumper: new THREE.BoxGeometry(1.78, 0.24, 0.16),
      cabin: new THREE.BoxGeometry(1.48, 0.45, 2.02),
      roof: new THREE.BoxGeometry(1.42, 0.08, 1.62),
      taxiSign: new THREE.BoxGeometry(0.46, 0.15, 0.22),
      mirror: new THREE.BoxGeometry(0.16, 0.1, 0.14),
      tire: (() => {
        const g = new THREE.CylinderGeometry(0.31, 0.31, 0.24, 14);
        g.rotateZ(Math.PI / 2);
        return g;
      })(),
      hub: (() => {
        const g = new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10);
        g.rotateZ(Math.PI / 2);
        return g;
      })(),
      light: new THREE.BoxGeometry(0.32, 0.14, 0.08),
    };
    const carBodyColors = [0xfacc15, 0xe2e8f0, 0x1e3a8a, 0xdc2626, 0x0f766e, 0x475569, 0x2563eb];
    const carBodyMats = carBodyColors.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.26,
          metalness: 0.62,
        }),
    );
    const carGlassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.85,
    });
    const carTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.68,
      metalness: 0.22,
    });
    const carTireMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
      metalness: 0.06,
    });
    const carRimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.3,
      metalness: 0.82,
    });
    const carHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    const carTailMat = new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    });
    const carShadowMat = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });

    function createPooledCarGroup(colorIdx: number): THREE.Group {
      const car = new THREE.Group();
      const idx = Math.abs(colorIdx) % carBodyMats.length;
      const bodyMat = carBodyMats[idx];
      const isTaxi = idx === 0;

      const shadow = new THREE.Mesh(carSharedGeos.shadow, carShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      car.add(shadow);

      const chassis = new THREE.Mesh(carSharedGeos.chassis, bodyMat);
      chassis.position.y = 0.54;
      chassis.castShadow = true;
      car.add(chassis);

      const fBumper = new THREE.Mesh(carSharedGeos.bumper, carTrimMat);
      fBumper.position.set(0, 0.36, -1.96);
      const rBumper = new THREE.Mesh(carSharedGeos.bumper, carTrimMat);
      rBumper.position.set(0, 0.36, 1.96);
      car.add(fBumper, rBumper);

      const cabin = new THREE.Mesh(carSharedGeos.cabin, carGlassMat);
      cabin.position.set(0, 1.01, 0.14);
      const roof = new THREE.Mesh(carSharedGeos.roof, bodyMat);
      roof.position.set(0, 1.26, 0.18);
      car.add(cabin, roof);

      if (isTaxi) {
        const sign = new THREE.Mesh(carSharedGeos.taxiSign, carHeadMat);
        sign.position.set(0, 1.37, -0.08);
        car.add(sign);
      }

      for (const side of [-1, 1] as const) {
        const mirror = new THREE.Mesh(carSharedGeos.mirror, bodyMat);
        mirror.position.set(side * 0.94, 0.85, -0.56);
        car.add(mirror);
      }

      for (const wx of [-0.85, 0.85]) {
        for (const wz of [-1.22, 1.18]) {
          const tire = new THREE.Mesh(carSharedGeos.tire, carTireMat);
          tire.position.set(wx, 0.31, wz);
          const hub = new THREE.Mesh(carSharedGeos.hub, carRimMat);
          hub.position.set(wx, 0.31, wz);
          car.add(tire, hub);
        }
      }

      for (const lx of [-0.6, 0.6]) {
        const head = new THREE.Mesh(carSharedGeos.light, carHeadMat);
        head.position.set(lx, 0.58, -1.95);
        const tail = new THREE.Mesh(carSharedGeos.light, carTailMat);
        tail.position.set(lx, 0.6, 1.95);
        car.add(head, tail);
      }
      return car;
    }

    // Subtle background side-road cars (4 total) so traffic stays mainly on the active runner road
    const trafficGroup = new THREE.Group();
    interface TrafficCar {
      mesh: THREE.Group;
      laneX: number;
      dirZ: -1 | 1;
      speed: number;
      z: number;
    }
    const trafficCars: TrafficCar[] = [];
    const sideLanes: Array<{ x: number; dirZ: -1 | 1; startZ: number }> = [
      { x: -6.4, dirZ: -1, startZ: -38 },
      { x: -8.0, dirZ: 1, startZ: -74 },
      { x: 6.4, dirZ: -1, startZ: -56 },
      { x: 8.0, dirZ: 1, startZ: -20 },
    ];
    sideLanes.forEach((cfg, c) => {
      const carMesh = buildCityCarModel(carBodyColors[(c + 1) % carBodyColors.length], false);
      carMesh.position.set(cfg.x, 0, cfg.startZ);
      carMesh.rotation.y = cfg.dirZ === 1 ? Math.PI : 0;
      trafficGroup.add(carMesh);
      trafficCars.push({
        mesh: carMesh,
        laneX: cfg.x,
        dirZ: cfg.dirZ,
        speed: 11 + c * 1.8,
        z: cfg.startZ,
      });
    });
    scene.add(trafficGroup);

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

    function spawnObstacle(zPos: number, forcedKind?: TrackObstacle['kind'], forcedLane?: number) {
      // Keep at least one running lane clear around zPos so traffic stays fun & dodgeable
      const busyLanes = new Set<number>();
      for (const existing of obstacles) {
        if (Math.abs(existing.z - zPos) < 12) {
          busyLanes.add(existing.lane);
        }
      }
      const openLanes = [-1, 0, 1].filter((l) => !busyLanes.has(l));
      if (openLanes.length <= 1 && forcedLane === undefined) return;

      const lane =
        forcedLane !== undefined
          ? forcedLane
          : openLanes[Math.floor(Math.random() * openLanes.length)];

      const roll = Math.random();
      const kind: TrackObstacle['kind'] =
        forcedKind ?? (roll < 0.72 ? 'car' : roll < 0.88 ? 'hurdle' : 'overhead');

      let grp: THREE.Group;
      let speedOffset = 0;

      if (kind === 'car') {
        const colorIdx = Math.floor(Math.random() * carBodyMats.length);
        grp = createPooledCarGroup(colorIdx);
        const oncoming = Math.random() < 0.74;
        // Oncoming lane traffic drives toward player (+Z); parked/stopped cars show red taillights
        grp.rotation.y = oncoming ? Math.PI : 0;
        speedOffset = oncoming ? 5.5 + Math.random() * 4.5 : 0;
      } else if (kind === 'hurdle') {
        grp = new THREE.Group();
        const base = new THREE.Mesh(hurdleGeo, obsDangerMat);
        base.position.y = 0.45;
        base.castShadow = true;
        const stripe = new THREE.Mesh(hurdleStripeGeo, obsStripeMat);
        stripe.position.y = 0.72;
        grp.add(base, stripe);
      } else {
        grp = new THREE.Group();
        const beam = new THREE.Mesh(beamGeo, obsFlyMat);
        beam.position.y = 1.62;
        beam.castShadow = true;
        const pL = new THREE.Mesh(postGeo, obsStripeMat);
        pL.position.set(-0.82, 1.1, 0);
        const pR = new THREE.Mesh(postGeo, obsStripeMat);
        pR.position.set(0.82, 1.1, 0);
        grp.add(beam, pL, pR);
      }

      grp.position.set(lane * LANE_X, 0, zPos);
      scene.add(grp);
      obstacles.push({ mesh: grp, lane, z: zPos, kind, speedOffset, active: true });
    }

    // Populate initial cars ahead on the 3 running lanes right from the start
    spawnObstacle(-28, 'car', 1);
    spawnObstacle(-46, 'car', -1);
    spawnObstacle(-64, 'car', 0);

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

        trackTex.offset.y -= metersDelta * 0.088;
        trackRoughTex.offset.y = trackTex.offset.y;
        sideRoadTex.offset.y -= metersDelta * 0.088;
        cityGroundTex.offset.y -= metersDelta * 0.022;

        // Animate pooled 2-stage New Year 2027 sky fireworks (launch rocket -> expanding bloom)
        for (const fw of fwBursts) {
          const cycle = (elapsed * 0.24 + fw.phase) % 1;
          const attr = fw.geo.getAttribute('position') as THREE.BufferAttribute;
          const coreAttr = fw.coreGeo.getAttribute('position') as THREE.BufferAttribute;
          if (cycle < 0.2) {
            const p = cycle / 0.2;
            const riseY = 5 + (fw.cy - 5) * (1 - (1 - p) * (1 - p));
            fw.mat.opacity = 0.0;
            fw.coreMat.opacity = 0.95;
            fw.coreMat.size = 1.6;
            coreAttr.setXYZ(0, fw.cx, riseY, fw.cz);
            coreAttr.needsUpdate = true;
          } else {
            const t = (cycle - 0.2) / 0.8;
            const dragSpread = (1 - Math.exp(-3.1 * t)) * 1.95;
            const droop = t * t * 5.2;
            const shimmer = Math.max(0, 1 - t * 1.12);
            fw.mat.opacity = shimmer * 0.96;
            fw.coreMat.opacity = Math.max(0, 1 - t * 3.8);
            fw.coreMat.size = 2.6 * (1 - t * 0.4);
            coreAttr.setXYZ(0, fw.cx, fw.cy, fw.cz);
            coreAttr.needsUpdate = true;
            for (let i = 0; i < fwSparksPerBurst; i++) {
              const [vx, vy, vz] = fw.dirs[i];
              attr.setXYZ(
                i,
                fw.cx + vx * dragSpread,
                fw.cy + vy * dragSpread - droop,
                fw.cz + vz * dragSpread,
              );
            }
            attr.needsUpdate = true;
          }
        }

        // Subtle atmospheric city rain / bokeh drift
        const snowAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          let sy = snowAttr.getY(i) - dt * 1.4;
          let sz = snowAttr.getZ(i) + metersDelta * 0.72;
          if (sy < 0.4) sy = 14.5;
          if (sz > 8) sz = -68;
          snowAttr.setY(i, sy);
          snowAttr.setZ(i, sz);
        }
        snowAttr.needsUpdate = true;

        for (const pair of decorItems) {
          pair.position.z += metersDelta;
          if (pair.position.z > 10) {
            pair.position.z -= 12 * 8;
          }
        }
        for (const row of housePairs) {
          row.position.z += metersDelta;
          if (row.position.z > 14) {
            row.position.z -= 6 * 16;
          }
        }
        for (const car of trafficCars) {
          car.z += (metersDelta + car.dirZ * car.speed * dt);
          if (car.z > 16) {
            car.z -= 105;
          } else if (car.z < -89) {
            car.z += 105;
          }
          car.mesh.position.z = car.z;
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
          obs.z += metersDelta + obs.speedOffset * dt;
          obs.mesh.position.z = obs.z;

          const dx = Math.abs(g.playerX - obs.lane * LANE_X);
          const dz = Math.abs(obs.z);
          const hitRadiusX = obs.kind === 'car' ? 1.02 : 0.95;
          const hitHalfZ = obs.kind === 'car' ? 2.05 : 0.62;

          if (dx < hitRadiusX && dz < hitHalfZ) {
            const obsMinY = obs.kind === 'overhead' ? 1.25 : 0;
            const obsMaxY = obs.kind === 'hurdle' ? 0.95 : obs.kind === 'car' ? 1.36 : 2.35;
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

        // Dynamic speed-responsive FOV, subtle run bob, & smooth banking camera tracking
        const targetFov = 55 + Math.min(7, (worldSpeed - 14.8) * 0.34);
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }
        const strideBob = g.playerY <= 0.05 && g.slideTimer <= 0 ? Math.sin(g.distance * 1.65) * 0.09 : 0;
        const targetCamY = 4.05 + strideBob + (g.playerY * 0.22);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.playerX * 0.45, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 10, dt);
        camera.lookAt(g.playerX * 0.26, 1.38 + strideBob * 0.35, -10);
      } else {
        playerRig.group.position.set(0, 0, 0);
        // Idle fireworks & city traffic showcase on ready screen
        for (const car of trafficCars) {
          car.z += car.dirZ * car.speed * dt;
          if (car.z > 16) car.z -= 105;
          else if (car.z < -89) car.z += 105;
          car.mesh.position.z = car.z;
        }
        for (const fw of fwBursts) {
          const cycle = (elapsed * 0.24 + fw.phase) % 1;
          const attr = fw.geo.getAttribute('position') as THREE.BufferAttribute;
          const coreAttr = fw.coreGeo.getAttribute('position') as THREE.BufferAttribute;
          if (cycle < 0.2) {
            const p = cycle / 0.2;
            const riseY = 5 + (fw.cy - 5) * (1 - (1 - p) * (1 - p));
            fw.mat.opacity = 0.0;
            fw.coreMat.opacity = 0.95;
            fw.coreMat.size = 1.6;
            coreAttr.setXYZ(0, fw.cx, riseY, fw.cz);
            coreAttr.needsUpdate = true;
          } else {
            const t = (cycle - 0.2) / 0.8;
            const dragSpread = (1 - Math.exp(-3.1 * t)) * 1.95;
            const droop = t * t * 5.2;
            fw.mat.opacity = Math.max(0, 1 - t * 1.12) * 0.96;
            fw.coreMat.opacity = Math.max(0, 1 - t * 3.8);
            fw.coreMat.size = 2.6 * (1 - t * 0.4);
            coreAttr.setXYZ(0, fw.cx, fw.cy, fw.cz);
            coreAttr.needsUpdate = true;
            for (let i = 0; i < fwSparksPerBurst; i++) {
              const [vx, vy, vz] = fw.dirs[i];
              attr.setXYZ(
                i,
                fw.cx + vx * dragSpread,
                fw.cy + vy * dragSpread - droop,
                fw.cz + vz * dragSpread,
              );
            }
            attr.needsUpdate = true;
          }
        }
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
      disposeObject3D(trafficGroup);
      disposeObject3D(skylineGroup);
      facadeBank.forEach((f) => {
        f.map.dispose();
        f.emissiveMap.dispose();
      });
      fwBursts.forEach((fw) => {
        fw.geo.dispose();
        fw.mat.dispose();
        fw.coreGeo.dispose();
        fw.coreMat.dispose();
      });
      sparks.forEach((s) => scene.remove(s.mesh));
      obstacles.forEach((o) => scene.remove(o.mesh));
      pickups.forEach((p) => scene.remove(p.mesh));
      trackGeo.dispose();
      trackMat.dispose();
      trackTex.dispose();
      trackRoughTex.dispose();
      sideRoadGeo.dispose();
      sideRoadMat.dispose();
      sideRoadTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      cityGroundTex.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      snowSpriteTex.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      decorGeo.dispose();
      lampBaseGeo.dispose();
      armGeo.dispose();
      headGeo.dispose();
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
      Object.values(carSharedGeos).forEach((cg) => cg.dispose());
      carBodyMats.forEach((cm) => cm.dispose());
      carGlassMat.dispose();
      carTrimMat.dispose();
      carTireMat.dispose();
      carRimMat.dispose();
      carHeadMat.dispose();
      carTailMat.dispose();
      carShadowMat.dispose();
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
            <span className="text-[11px] uppercase tracking-widest font-bold text-amber-300">
              BrightRun 2027 · Realistic 3D City Run · 2 Hearts · Auto-Resume
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              BrightRun 2027 City Dash
            </h2>
            <div className="max-w-md space-y-1.5 text-xs sm:text-sm text-white/85">
              <p>
                Dodge oncoming cars &amp; taxis down the wet-asphalt city avenue beneath real skyscrapers and 2027 fireworks as <strong>{activeRunnerObj.name}</strong>! Switch lanes (<strong>A/D or Left/Right</strong>), Jump over cars (<strong>Space/Up</strong>), Slide (<strong>Down/S</strong>), and grab <strong>Magnet</strong> &amp; <strong>Shield</strong> pickups.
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
