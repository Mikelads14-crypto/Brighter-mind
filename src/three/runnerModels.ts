import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RUNNER_CHARACTERS, type RunnerCharacterOption } from '../data/themes';
import type { RunnerId } from '../types/app';

export interface RunnerRig {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  wingLeft?: THREE.Mesh;
  wingRight?: THREE.Mesh;
  auraRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  character: RunnerCharacterOption;
  materials: THREE.MeshStandardMaterial[];
}

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.65, 0.25);
  shape.lineTo(0.82, -0.02);
  shape.lineTo(0.55, -0.2);
  shape.lineTo(0.62, -0.36);
  shape.lineTo(0.18, -0.28);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function makeContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.34)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRunnerModel(runnerId: RunnerId): RunnerRig {
  const char = RUNNER_CHARACTERS.find((c) => c.id === runnerId) || RUNNER_CHARACTERS[0];
  const group = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(char.bodyColor),
    roughness: 0.38,
    metalness: 0.24,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(char.trimColor),
    roughness: 0.16,
    metalness: 0.8,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(char.visorColor),
    roughness: 0.08,
    metalness: 0.92,
    emissive: new THREE.Color(char.trimColor),
    emissiveIntensity: 0.2,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.72,
    metalness: 0.14,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    metalness: 0.06,
  });
  const auraMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(char.trimColor),
    emissive: new THREE.Color(char.trimColor),
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.8,
    transparent: true,
    opacity: 0.35,
  });
  materials.push(bodyMat, trimMat, visorMat, darkJointMat, soleMat, auraMat);

  // Soft Grounded Contact Shadow
  const shadowTex = makeContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex ?? undefined,
    color: 0xffffff,
    transparent: true,
    opacity: shadowTex ? 0.85 : 0.38,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 24), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  group.add(contactShadow);

  // Ground Aura Ring (y = 0.04)
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.032, 10, 32), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.04;
  group.add(auraRing);

  // Pelvis / Belt (grounded legs attach cleanly at y = 0.68)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.68, 0);
  group.add(torsoGroup);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 16), trimMat);
  belt.position.y = 0.06;
  belt.castShadow = true;
  torsoGroup.add(belt);

  // Sculpted Athletic Chest + Collarbone Ridge
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.23, 0.56, 18), bodyMat);
  chest.position.y = 0.36;
  chest.scale.set(1.06, 1, 0.76);
  chest.castShadow = true;
  torsoGroup.add(chest);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.12), darkJointMat);
  chestPlate.position.set(0, 0.42, 0.16);
  chestPlate.rotation.x = -0.1;
  torsoGroup.add(chestPlate);

  const chestBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), trimMat);
  chestBadge.position.set(0, 0.43, 0.23);
  chestBadge.scale.set(1.1, 1.25, 0.52);
  torsoGroup.add(chestBadge);

  // Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.13, 14, 10);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.33, 0.58, 0);
  leftPauldron.scale.set(1.1, 0.8, 0.95);
  torsoGroup.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rightPauldron.position.set(0.33, 0.58, 0);
  rightPauldron.scale.set(1.1, 0.8, 0.95);
  torsoGroup.add(rightPauldron);

  // Articulated Legs (hip at y = 0.68, knee pivot at y = -0.34)
  function createLeg(xOffset: number): { legPivot: THREE.Group; kneePivot: THREE.Group } {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.68, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.092, 0.34, 12), darkJointMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), trimMat);
    kneeCap.position.set(0, -0.34, 0.03);
    legPivot.add(kneeCap);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.34, 0);
    legPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.26, 12), bodyMat);
    shin.position.y = -0.13;
    shin.castShadow = true;
    kneePivot.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.105, 0.28), trimMat);
    shoe.position.set(0, -0.275, 0.045);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), trimMat);
    toeCap.position.set(0, -0.28, 0.17);
    toeCap.scale.set(1.02, 0.65, 1.15);
    kneePivot.add(toeCap);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.034, 0.32), soleMat);
    sole.position.set(0, -0.323, 0.06);
    kneePivot.add(sole);

    return { legPivot, kneePivot };
  }

  const leftLegBuilt = createLeg(-0.14);
  const rightLegBuilt = createLeg(0.14);
  const leftLeg = leftLegBuilt.legPivot;
  const rightLeg = rightLegBuilt.legPivot;
  const leftKnee = leftLegBuilt.kneePivot;
  const rightKnee = rightLegBuilt.kneePivot;
  group.add(leftLeg, rightLeg);

  // Arms (pivot at shoulder inside torsoGroup at y = 0.56)
  function createArm(xOffset: number): THREE.Group {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.56, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.25, 12), darkJointMat);
    upper.position.y = -0.125;
    upper.castShadow = true;
    armPivot.add(upper);

    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.064, 0.24, 12), trimMat);
    gauntlet.position.set(0, -0.34, 0.03);
    gauntlet.rotation.x = -0.28;
    gauntlet.castShadow = true;
    armPivot.add(gauntlet);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), bodyMat);
    glove.position.set(0, -0.47, 0.07);
    armPivot.add(glove);

    return armPivot;
  }

  const leftArm = createArm(-0.36);
  const rightArm = createArm(0.36);
  torsoGroup.add(leftArm, rightArm);

  // Head & Neck
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.1, 12), darkJointMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const headGeo =
    char.accessory === 'pumpkin'
      ? new THREE.SphereGeometry(0.26, 16, 14)
      : new THREE.SphereGeometry(0.23, 20, 16);
  const headMesh = new THREE.Mesh(headGeo, bodyMat);
  headMesh.position.y = 0.24;
  if (char.accessory === 'pumpkin') {
    headMesh.scale.set(1.12, 0.92, 1.06);
  }
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted Visor / Face Plate
  const visorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.225, 0.11, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
    visorMat,
  );
  visorMesh.position.set(0, 0.25, 0.02);
  headGroup.add(visorMesh);

  // Signature 3D Character Accessories & Backpack Powers
  let wingLeft: THREE.Mesh | undefined;
  let wingRight: THREE.Mesh | undefined;

  if (char.accessory === 'headband') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 8, 24), trimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.33;
    headGroup.add(band);

    const finGeo = new THREE.ConeGeometry(0.06, 0.24, 4);
    const finL = new THREE.Mesh(finGeo, trimMat);
    finL.position.set(-0.22, 0.35, -0.05);
    finL.rotation.set(-0.6, 0, 0.85);
    const finR = new THREE.Mesh(finGeo, trimMat);
    finR.position.set(0.22, 0.35, -0.05);
    finR.rotation.set(-0.6, 0, -0.85);
    headGroup.add(finL, finR);
  } else if (char.accessory === 'crown') {
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.08, 12), trimMat);
    baseRing.position.y = 0.44;
    headGroup.add(baseRing);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), trimMat);
      spike.position.set(Math.sin(ang) * 0.16, 0.54, Math.cos(ang) * 0.16);
      headGroup.add(spike);
    }
    const shieldBack = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 6), trimMat);
    shieldBack.rotation.x = Math.PI / 2;
    shieldBack.position.set(0, 0.42, -0.22);
    torsoGroup.add(shieldBack);
  } else if (char.accessory === 'pumpkin') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
    materials.push(stemMat);
    const stem = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), stemMat);
    stem.position.set(0, 0.5, -0.02);
    stem.rotation.x = -0.25;
    headGroup.add(stem);

    const cape = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 6, 1, true, 0, Math.PI), darkJointMat);
    cape.position.set(0, 0.32, -0.18);
    cape.rotation.x = 0.28;
    torsoGroup.add(cape);
  } else if (char.accessory === 'santa') {
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 10, 20), soleMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.38;
    headGroup.add(hatBrim);

    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 14), bodyMat);
    hatCone.position.set(0, 0.54, -0.05);
    hatCone.rotation.x = -0.3;
    headGroup.add(hatCone);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), soleMat);
    pom.position.set(0, 0.71, -0.16);
    headGroup.add(pom);

    const giftPack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.2), trimMat);
    giftPack.position.set(0, 0.4, -0.22);
    torsoGroup.add(giftPack);
  } else if (char.accessory === 'goggles') {
    const lensGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.07, 14);
    const lensL = new THREE.Mesh(lensGeo, trimMat);
    lensL.rotation.x = Math.PI / 2;
    lensL.position.set(-0.09, 0.26, 0.22);
    const lensR = new THREE.Mesh(lensGeo, trimMat);
    lensR.rotation.x = Math.PI / 2;
    lensR.position.set(0.09, 0.26, 0.22);
    headGroup.add(lensL, lensR);

    const tankGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.38, 12);
    const tankL = new THREE.Mesh(tankGeo, trimMat);
    tankL.position.set(-0.11, 0.4, -0.22);
    const tankR = new THREE.Mesh(tankGeo, trimMat);
    tankR.position.set(0.11, 0.4, -0.22);
    torsoGroup.add(tankL, tankR);
  } else if (char.accessory === 'ears') {
    const earGeo = new THREE.ConeGeometry(0.07, 0.25, 4);
    const earL = new THREE.Mesh(earGeo, trimMat);
    earL.position.set(-0.15, 0.48, 0);
    earL.rotation.z = 0.22;
    const earR = new THREE.Mesh(earGeo, trimMat);
    earR.position.set(0.15, 0.48, 0);
    earR.rotation.z = -0.22;
    headGroup.add(earL, earR);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 8), trimMat);
    tail.position.set(0, 0.14, -0.34);
    tail.rotation.x = -1.1;
    torsoGroup.add(tail);
  } else if (char.accessory === 'samurai') {
    const kabutoDome = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), darkJointMat);
    kabutoDome.position.y = 0.27;
    headGroup.add(kabutoDome);

    const hornGeo = new THREE.ConeGeometry(0.04, 0.28, 4);
    const hornL = new THREE.Mesh(hornGeo, trimMat);
    hornL.position.set(-0.16, 0.5, 0.12);
    hornL.rotation.set(0.25, 0, 0.45);
    const hornR = new THREE.Mesh(hornGeo, trimMat);
    hornR.position.set(0.16, 0.5, 0.12);
    hornR.rotation.set(0.25, 0, -0.45);
    headGroup.add(hornL, hornR);

    const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.86, 8), trimMat);
    scabbard.position.set(0.04, 0.45, -0.21);
    scabbard.rotation.z = 0.55;
    torsoGroup.add(scabbard);
  } else if (char.accessory === 'ninja') {
    const scarfBand = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 8, 20), trimMat);
    scarfBand.rotation.x = Math.PI / 2;
    scarfBand.position.y = 0.05;
    headGroup.add(scarfBand);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.52), trimMat);
    scarfTail.position.set(0.08, 0.02, -0.32);
    scarfTail.rotation.x = 0.22;
    headGroup.add(scarfTail);
  } else if (char.accessory === 'helmet') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 20, 16), visorMat);
    dome.position.y = 0.25;
    headGroup.add(dome);

    const jetpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), trimMat);
    jetpack.position.set(0, 0.42, -0.21);
    torsoGroup.add(jetpack);
  } else if (char.accessory === 'wings') {
    const wingGeo = makeWingGeometry();
    wingLeft = new THREE.Mesh(wingGeo, trimMat);
    wingLeft.position.set(-0.48, 0.52, -0.22);
    wingLeft.rotation.y = 0.45;
    wingLeft.scale.x = -1;

    wingRight = new THREE.Mesh(wingGeo, trimMat);
    wingRight.position.set(0.48, 0.52, -0.22);
    wingRight.rotation.y = -0.45;

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 5), trimMat);
    crest.position.y = 0.52;
    headGroup.add(crest);
    torsoGroup.add(wingLeft, wingRight);
  }

  return {
    group,
    torsoGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftArm,
    rightArm,
    wingLeft,
    wingRight,
    auraRing,
    contactShadow,
    character: char,
    materials,
  };
}

export function animateRunnerRig(
  rig: RunnerRig,
  phase: number,
  sliding: boolean,
  airborne: boolean,
  powerActive: boolean,
  elapsed: number,
  jumpHeight = 0,
): void {
  const strideSin = Math.sin(phase);
  const swing = sliding ? 0 : airborne ? 0.48 : strideSin * 0.88;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;

  // Articulated knee bend during backswing or airborne tuck
  rig.leftKnee.rotation.x = sliding
    ? -0.35
    : airborne
      ? 0.55
      : Math.max(0, -strideSin * 0.92);
  rig.rightKnee.rotation.x = sliding
    ? -0.2
    : airborne
      ? 0.38
      : Math.max(0, strideSin * 0.92);

  rig.leftArm.rotation.x = airborne ? -1.02 : -swing * 0.9;
  rig.rightArm.rotation.x = airborne ? -0.82 : swing * 0.9;

  if (sliding) {
    rig.torsoGroup.rotation.x = 0.92;
    rig.torsoGroup.rotation.y = 0;
    rig.torsoGroup.position.y = 0.44;
    rig.leftLeg.rotation.x = -1.15;
    rig.rightLeg.rotation.x = -0.9;
    rig.headGroup.rotation.x = -0.42;
  } else {
    rig.torsoGroup.rotation.x = powerActive ? 0.28 : 0.15;
    rig.torsoGroup.rotation.y = airborne ? 0 : strideSin * 0.08;
    rig.torsoGroup.position.y = 0.68 + (airborne ? 0 : Math.abs(strideSin) * 0.045);
    rig.headGroup.rotation.x = airborne ? -0.08 : -0.05;
    rig.headGroup.rotation.y = airborne ? 0 : -strideSin * 0.04;
  }

  if (rig.wingLeft && rig.wingRight) {
    const flap = Math.sin(elapsed * (powerActive ? 14 : 6)) * (powerActive ? 0.42 : 0.2);
    rig.wingLeft.rotation.y = 0.42 + flap;
    rig.wingRight.rotation.y = -0.42 - flap;
  }

  // Keep grounded contact shadow & aura ring anchored cleanly near y = 0 on terrain
  const shadowScale = Math.max(0.42, 1.0 - jumpHeight * 0.26);
  rig.contactShadow.position.y = 0.02 - jumpHeight;
  rig.contactShadow.scale.setScalar(shadowScale);
  const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = Math.max(0.18, 0.85 - jumpHeight * 0.35);

  const auraMat = rig.auraRing.material as THREE.MeshStandardMaterial;
  auraMat.opacity = powerActive ? 0.88 : 0.28;
  rig.auraRing.scale.setScalar(powerActive ? 1.25 + Math.sin(elapsed * 12) * 0.12 : 1.0);
  rig.auraRing.rotation.z = elapsed * (powerActive ? 5 : 1.5);
}

export function disposeObject3D(root: THREE.Object3D): void {
  const disposedTex = new Set<THREE.Texture>();
  const disposeMat = (m: THREE.Material) => {
    const std = m as THREE.MeshStandardMaterial;
    for (const tex of [std.map, std.roughnessMap, std.bumpMap, std.alphaMap, std.emissiveMap]) {
      if (tex && !disposedTex.has(tex)) {
        disposedTex.add(tex);
        tex.dispose();
      }
    }
    m.dispose();
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(disposeMat);
      } else {
        disposeMat(mesh.material);
      }
    }
  });
}

// Single-renderer cached 3D studio thumbnail generator (zero persistent contexts)
const thumbnailCache = new Map<RunnerId, string>();

export function getRunnerThumbnailDataUrl(runnerId: RunnerId): string {
  const existing = thumbnailCache.get(runnerId);
  if (existing) return existing;
  if (typeof document === 'undefined') return '';

  const isSoftware = detectSoftwareWebGL();
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  camera.position.set(1.65, 1.55, 3.15);
  camera.lookAt(0, 0.92, 0);

  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftware,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(200, 200);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.75);
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(3, 5, 4);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-3, 3, -3);
    scene.add(hemi, keyLight, rimLight);

    for (const char of RUNNER_CHARACTERS) {
      if (thumbnailCache.has(char.id)) continue;
      const rig = buildRunnerModel(char.id);
      rig.group.rotation.y = 0.42;
      animateRunnerRig(rig, 0.85, false, false, true, 0.4);
      scene.add(rig.group);
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      thumbnailCache.set(char.id, dataUrl);
      scene.remove(rig.group);
      disposeObject3D(rig.group);
    }

    envTex.dispose();
  } catch {
    // Software environment fallback if WebGL is unavailable
  } finally {
    if (renderer) {
      renderer.dispose();
    }
  }

  return thumbnailCache.get(runnerId) || '';
}
