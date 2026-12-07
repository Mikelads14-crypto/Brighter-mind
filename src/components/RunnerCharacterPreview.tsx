import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RUNNER_CHARACTERS } from '../data/themes';
import {
  animateRunnerRig,
  buildRunnerModel,
  detectSoftwareWebGL,
  disposeObject3D,
  getRunnerThumbnailDataUrl,
} from '../three/runnerModels';
import type { RunnerId } from '../types/app';

export function RunnerCharacterPreview({
  runnerId,
  width = 116,
  height = 108,
  interactive = false,
}: {
  runnerId: RunnerId;
  width?: number;
  height?: number;
  interactive?: boolean;
}) {
  const char = RUNNER_CHARACTERS.find((c) => c.id === runnerId) || RUNNER_CHARACTERS[0];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const static3DUrl = useMemo(() => {
    return getRunnerThumbnailDataUrl(runnerId);
  }, [runnerId]);

  useEffect(() => {
    if (!interactive) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(1.4, 1.5, 3.1);
    camera.lookAt(0, 0.9, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.8);
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(3, 5, 4);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rimLight.position.set(-3, 3, -3);
    scene.add(hemi, keyLight, rimLight);

    // Subtle ground pedestal disc
    const baseGeo = new THREE.CylinderGeometry(0.76, 0.84, 0.06, 28);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.65,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.03;
    scene.add(baseMesh);

    const rig = buildRunnerModel(runnerId);
    scene.add(rig.group);

    let dragYaw = 0.35;
    let dragging = false;
    let lastX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragYaw += dx * 0.015;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frameId = 0;
    let disposed = false;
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

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      if (!dragging) {
        dragYaw += dt * 0.85;
      }
      rig.group.rotation.y = dragYaw;
      animateRunnerRig(rig, elapsed * 5.2, false, false, true, elapsed);
      renderer.render(scene, camera);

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
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      disposeObject3D(rig.group);
      baseGeo.dispose();
      baseMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [height, interactive, runnerId, width]);

  if (interactive && !contextLost) {
    return (
      <div
        ref={mountRef}
        style={{ width: `${width}px`, height: `${height}px` }}
        title="Drag to rotate 3D character"
        className="mx-auto cursor-grab active:cursor-grabbing select-none"
      />
    );
  }

  return (
    <div
      className="relative flex items-center justify-center mx-auto select-none"
      style={{ width: `${width}px`, height: `${height}px` }}
    >
      <div
        className="absolute bottom-1 w-20 h-4 rounded-full blur-sm pointer-events-none"
        style={{ backgroundColor: char.trailColor }}
      />
      {static3DUrl ? (
        <img
          src={static3DUrl}
          alt={char.name}
          width={width}
          height={height}
          className="relative w-full h-full object-contain drop-shadow-md"
        />
      ) : (
        <div
          className="w-16 h-16 rounded-2xl border-2 border-white/60 flex items-center justify-center text-xs font-extrabold text-white shadow-md"
          style={{ backgroundColor: char.bodyColor }}
        >
          3D
        </div>
      )}
    </div>
  );
}
