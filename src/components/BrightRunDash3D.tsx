import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Gem,
  Heart,
  Play,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { playSound } from '../data/gamesContent';
import { generateRunnerLevel } from '../data/levelGenerator';
import { RUNNER_CHARACTERS } from '../data/themes';
import {
  animateRunnerRig,
  buildRunnerModel,
  detectSoftwareWebGL,
  disposeObject3D,
} from '../three/runnerModels';

const LANE_X = 2.25;
const TRACK_LENGTH = 92;

// Module-scope reusable math helpers (Zero GC in render loop)
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

interface TrackObstacle {
  mesh: THREE.Group;
  lane: number; // -1, 0, 1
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
  isGem: boolean;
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

    // Subtle track ribs
    ctx.fillStyle = groundHex;
    ctx.globalAlpha = 0.25;
    for (let y = 0; y < 512; y += 32) {
      ctx.fillRect(0, y, 512, 8);
    }
    ctx.globalAlpha = 1;

    // 3-lane divider dashed lines
    ctx.fillStyle = '#e2e8f0';
    for (const lx of [170, 341]) {
      for (let y = 16; y < 512; y += 64) {
        ctx.fillRect(lx - 4, y, 8, 36);
      }
    }

    // Outer neon curbs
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

export function BrightRunDash3D({
  level,
  onComplete,
}: {
  level: number;
  onComplete: (
    gameType: string,
    score: number,
    won: boolean,
    coins: number,
    gems: number,
    xp: number,
    label: string,
  ) => void;
}) {
  const { user, setActiveTab } = useApp();
  const activeRunnerId = user.activeRunner || 'volt-sprinter';
  const activeRunnerObj =
    RUNNER_CHARACTERS.find((c) => c.id === activeRunnerId) || RUNNER_CHARACTERS[0];
  const levelData = useMemo(() => generateRunnerLevel(level), [level]);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready');
  const [webglError, setWebglError] = useState(false);

  const [hud, setHud] = useState({
    distance: 0,
    hearts: 3,
    coinsCollected: 0,
    gemsCollected: 0,
    powerActiveSec: 0,
    powerCooldownSec: 0,
    lane: 0,
  });

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const gameRef = useRef({
    running: false,
    ended: false,
    targetLane: 0, // -1, 0, 1
    playerX: 0,
    playerY: 0,
    velY: 0,
    jumpsUsed: 0,
    slideTimer: 0,
    invulnTimer: 0,
    powerActiveTimer: 0,
    powerCooldownTimer: 0,
    hearts: 3,
    distance: 0,
    coinsCollected: 0,
    gemsCollected: 0,
    spawnDistAcc: 0,
    pickupDistAcc: 0,
  });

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
      g.velY = g.jumpsUsed === 0 ? 11.4 : 9.8;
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

    const g = gameRef.current;
    g.running = phase === 'playing';
    g.ended = false;
    g.targetLane = 0;
    g.playerX = 0;
    g.playerY = 0;
    g.velY = 0;
    g.jumpsUsed = 0;
    g.slideTimer = 0;
    g.invulnTimer = 0;
    g.powerActiveTimer = 0;
    g.powerCooldownTimer = 0;
    g.hearts = 3;
    g.distance = 0;
    g.coinsCollected = 0;
    g.gemsCollected = 0;
    g.spawnDistAcc = 0;
    g.pickupDistAcc = 0;

    setHud({
      distance: 0,
      hearts: 3,
      coinsCollected: 0,
      gemsCollected: 0,
      powerActiveSec: 0,
      powerCooldownSec: 0,
      lane: 0,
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

    const width = Math.max(320, container.clientWidth || 760);
    const height = Math.max(280, container.clientHeight || 400);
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
    const skyColor = new THREE.Color(levelData.skyBottom);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.017);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 140);
    camera.position.set(0, 4.1, 6.4);
    camera.lookAt(0, 1.35, -8);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Warm key / cool sky-ground fill / rim backlight rig
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.85);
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

    // Track Surface
    const trackTex = createTrackSurfaceTexture(levelData.groundColor);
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

    // Outer Ground Wings (natural infinite perimeter, zero wall-box feel)
    const groundGeo = new THREE.PlaneGeometry(140, TRACK_LENGTH);
    const groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(levelData.groundColor),
      roughness: 0.9,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.04, -TRACK_LENGTH / 2 + 12);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Roadside Scenery Pillars / Neon Arch Markers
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

    // 3D Player Runner Rig
    const playerRig = buildRunnerModel(activeRunnerId);
    scene.add(playerRig.group);

    // Cryo / Power Shield Sphere around runner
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

    // Checkered 3D Finish Gate (reveals in final 45m)
    const finishGate = new THREE.Group();
    const gatePillarGeo = new THREE.BoxGeometry(0.45, 4.4, 0.45);
    const gateBarGeo = new THREE.BoxGeometry(8.6, 0.7, 0.45);
    const gateMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.7,
      emissive: 0xfacc15,
      emissiveIntensity: 0.35,
    });
    const gpL = new THREE.Mesh(gatePillarGeo, gateMat);
    gpL.position.set(-4.1, 2.2, 0);
    const gpR = new THREE.Mesh(gatePillarGeo, gateMat);
    gpR.position.set(4.1, 2.2, 0);
    const gpTop = new THREE.Mesh(gateBarGeo, gateMat);
    gpTop.position.set(0, 4.3, 0);
    finishGate.add(gpL, gpR, gpTop);
    finishGate.visible = false;
    scene.add(finishGate);

    // Shared geometries & materials for obstacles & pickups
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
        beam.position.y = 1.62; // Slide cleanly underneath!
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
      const isGem = Math.random() < 0.2;
      const mesh = new THREE.Mesh(isGem ? gemGeo : coinGeo, isGem ? gemMat : coinMat);
      const y = Math.random() < 0.35 ? 1.95 : 0.75;
      const x = lane * LANE_X;
      mesh.position.set(x, y, zPos);
      scene.add(mesh);
      pickups.push({ mesh, lane, x, y, z: zPos, isGem, active: true });
    }

    // Touch swipe handler directly on canvas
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
      const nw = Math.max(320, container.clientWidth);
      const nh = Math.max(280, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let hudTick = 0;
    const clock = new THREE.Clock();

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

    function finishRun(won: boolean, reasonLabel: string) {
      if (g.ended) return;
      g.ended = true;
      g.running = false;
      const totalCoins = won ? levelData.tier.coinReward + g.coinsCollected * 2 : 12 + g.coinsCollected;
      const totalGems = won ? levelData.tier.gemReward + g.gemsCollected : 1;
      const totalXp = won ? levelData.tier.xpReward : 35;
      const finalScore =
        Math.floor(g.distance) * 4 + g.coinsCollected * 25 + g.gemsCollected * 60 + g.hearts * 60;
      onCompleteRef.current('runner', finalScore, won, totalCoins, totalGems, totalXp, reasonLabel);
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

        const baseSpeed = 14.5 + Math.min(10, (levelData.baseSpeed - 280) * 0.035);
        const speedMul =
          powerActive && activeRunnerObj.powerId === 'volt-surge'
            ? 1.5
            : powerActive && activeRunnerObj.powerId === 'chrono-glitch'
              ? 0.48
              : 1.0;
        const worldSpeed = baseSpeed * speedMul;
        const metersDelta = worldSpeed * dt;
        g.distance += metersDelta;

        // Scroll track texture & roadside pillars
        trackTex.offset.y -= metersDelta * 0.11;
        for (const pair of decorItems) {
          pair.position.z += metersDelta;
          if (pair.position.z > 10) {
            pair.position.z -= 14 * 6.5;
          }
        }

        // Player lateral lane damping
        const targetX = g.targetLane * LANE_X;
        const prevX = g.playerX;
        g.playerX = THREE.MathUtils.damp(g.playerX, targetX, 15, dt);
        playerRig.group.rotation.z = THREE.MathUtils.damp(
          playerRig.group.rotation.z,
          -(g.playerX - prevX) * 2.2,
          12,
          dt,
        );

        // Zero-G Thrusters hover vs gravity jump physics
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

        // Spawn obstacles & pickups
        g.spawnDistAcc += metersDelta;
        g.pickupDistAcc += metersDelta;
        const obsSpacing = Math.max(10.5, 19.5 - Math.min(8, level * 0.008));
        if (g.spawnDistAcc >= obsSpacing && g.distance < levelData.targetDistance - 24) {
          g.spawnDistAcc = 0;
          spawnObstacle(-68);
        }
        if (g.pickupDistAcc >= 8.5 && g.distance < levelData.targetDistance - 15) {
          g.pickupDistAcc = 0;
          spawnPickup(-68);
        }

        const isInvinciblePower =
          powerActive &&
          ['volt-surge', 'cryo-aegis', 'phantom-phase', 'blade-cleave', 'shadow-blink', 'solar-rebirth'].includes(
            activeRunnerObj.powerId,
          );
        const coinMult = powerActive && activeRunnerObj.powerId === 'solar-rebirth' ? 2 : 1;

        // Move & check pickups
        const isMagnet = powerActive && activeRunnerObj.powerId === 'gift-magnet';
        for (let i = pickups.length - 1; i >= 0; i--) {
          const pk = pickups[i];
          if (!pk.active) continue;
          pk.z += metersDelta;
          pk.mesh.rotation.y += dt * 3.4;

          if (isMagnet && pk.z > -22 && pk.z < 2.2) {
            pk.x = THREE.MathUtils.damp(pk.x, g.playerX, 9, dt);
            pk.y = THREE.MathUtils.damp(pk.y, g.playerY + 0.9, 9, dt);
            pk.z = THREE.MathUtils.damp(pk.z, 0, 7, dt);
          }

          pk.mesh.position.set(pk.x, pk.y + Math.sin(elapsed * 5 + i) * 0.08, pk.z);

          _tmpVecA.set(g.playerX, g.playerY + 0.9, 0);
          _tmpVecB.set(pk.x, pk.y, pk.z);
          if (_tmpVecA.distanceTo(_tmpVecB) < 1.15) {
            pk.active = false;
            scene.remove(pk.mesh);
            pickups.splice(i, 1);
            playSound('success');
            if (pk.isGem) g.gemsCollected += 1;
            else g.coinsCollected += coinMult;
          } else if (pk.z > 6) {
            pk.active = false;
            scene.remove(pk.mesh);
            pickups.splice(i, 1);
          }
        }

        // Move & collide obstacles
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
              if (g.invulnTimer <= 0 && !isInvinciblePower) {
                g.hearts -= 1;
                g.invulnTimer = 1.45;
                obs.active = false;
                scene.remove(obs.mesh);
                obstacles.splice(i, 1);
                playSound('error');
                if (g.hearts <= 0) {
                  finishRun(
                    false,
                    `Crashed at ${Math.floor(g.distance)}m / ${levelData.targetDistance}m — Try Again!`,
                  );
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

        // Finish Gate check
        const remainingM = levelData.targetDistance - g.distance;
        if (remainingM < 55) {
          finishGate.visible = true;
          finishGate.position.z = -remainingM;
        }
        if (g.distance >= levelData.targetDistance) {
          playSound('success');
          finishRun(true, `Level ${level} Finish Gate Cleared (${levelData.targetDistance}m)!`);
          return;
        }

        // Camera smooth horizontal follow
        camera.position.x = THREE.MathUtils.damp(camera.position.x, g.playerX * 0.42, 7, dt);
        camera.lookAt(g.playerX * 0.25, 1.35, -10);
      } else {
        // Ready idle turntable subtle sway
        playerRig.group.position.set(0, 0, 0);
      }

      // Shield & visibility feedback
      shieldMesh.visible = powerActive;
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
        setHud({
          distance: Math.floor(g.distance),
          hearts: g.hearts,
          coinsCollected: g.coinsCollected,
          gemsCollected: g.gemsCollected,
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
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposeObject3D(playerRig.group);
      disposeObject3D(decorGroup);
      disposeObject3D(finishGate);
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
      gatePillarGeo.dispose();
      gateBarGeo.dispose();
      gateMat.dispose();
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
      coinMat.dispose();
      gemMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [activeRunnerId, activeRunnerObj, level, levelData, moveLane, phase, triggerJump, triggerSlide]);

  const progressPct = Math.min(100, Math.round((hud.distance / levelData.targetDistance) * 100));
  const powerReady = phase === 'playing' && hud.powerActiveSec <= 0 && hud.powerCooldownSec <= 0;

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Top Compact HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">{levelData.trackName} · 3D</span>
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
          <span className="inline-flex items-center gap-1" aria-label={`${hud.hearts} hearts remaining`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${i < hud.hearts ? 'fill-red-500 text-red-500' : 'opacity-25'}`}
              />
            ))}
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono-num">
          <span>
            {hud.distance}m / {levelData.targetDistance}m
          </span>
          <span className="inline-flex items-center gap-1">
            <Coins className="w-4 h-4" style={{ color: 'var(--bm-coin-color)' }} />+{hud.coinsCollected}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gem className="w-4 h-4" style={{ color: 'var(--bm-gem-color)' }} />+{hud.gemsCollected}
          </span>
        </div>
      </div>

      {/* Distance Bar */}
      <div className="h-2.5 rounded-full bm-well overflow-hidden">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--bm-accent)' }}
        />
      </div>

      {/* 3D WebGL Viewport (isolated mount div, no backdrop-filter over canvas) */}
      <div className="relative rounded-2xl overflow-hidden border bm-border-hairline shadow-xl bg-slate-950">
        {webglError ? (
          <div className="h-[360px] flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
            <p className="font-display text-lg font-bold">3D Graphics Context Unavailable</p>
            <p className="text-xs text-white/75 max-w-md">
              Your browser paused WebGL hardware acceleration. Refresh or try another browser tab to launch 3D BrightRun Dash.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-[350px] sm:h-[420px] touch-none select-none cursor-pointer"
          />
        )}

        {/* Active Power Readout Top-Left */}
        {phase === 'playing' && (
          <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-slate-950/85 text-white text-xs font-semibold flex items-center gap-2 pointer-events-none">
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
        )}

        {phase === 'ready' && !webglError && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
            <span className="text-[11px] uppercase tracking-widest font-bold text-cyan-300">
              3D Endless Track · 3 Lanes
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              {levelData.trackName} · Lv.{level}
            </h2>
            <div className="max-w-md space-y-1.5 text-xs sm:text-sm text-white/85">
              <p>
                Dash {levelData.targetDistance}m as <strong>{activeRunnerObj.name}</strong>! Switch lanes (<strong>A/D or Left/Right</strong>), Jump (<strong>Space/Up</strong>), Slide (<strong>Down/S</strong>).
              </p>
              <p className="text-amber-300 font-semibold">
                Special Power — {activeRunnerObj.powerName}: {activeRunnerObj.powerDescription}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="bm-btn-accent min-h-[48px] px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Start 3D Run</span>
              </button>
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

      {/* Unified Bottom Control Dock */}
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
