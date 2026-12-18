import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildSeljukCasket, type CasketRig } from '../three/buildCasket';
import type { CameraPreset, DialPair, MetalFinish } from '../types/puzzle';

export type LockState = 'locked' | 'ready_to_open' | 'open';

interface SeljukCanvasProps {
  currentCombo: [DialPair, DialPair, DialPair, DialPair];
  targetCombo: [DialPair, DialPair, DialPair, DialPair];
  metalFinish: MetalFinish;
  lockState: LockState;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  selectedDial: number;
  selectedRing: 'outer' | 'inner';
  onRotateRing: (dialIndex: number, ringType: 'outer' | 'inner', step: 1 | -1) => void;
  onSelectRing: (dialIndex: number, ringType: 'outer' | 'inner') => void;
  onPressCenterGem: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [0.3, 6.2, 6.4], target: [0, 0.95, 0] },
  top: { pos: [0, 8.6, 0.45], target: [0, 1.45, 0] },
  side: { pos: [6.8, 2.8, 2.8], target: [0, 0.95, 0] },
  interior: { pos: [0.35, 5.4, 5.2], target: [0, 1.05, -0.25] },
};

// Module-level reusable math helpers (zero GC inside render loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function SeljukCanvas({
  currentCombo,
  targetCombo,
  metalFinish,
  lockState,
  cameraPreset,
  presetTrigger,
  selectedDial,
  selectedRing,
  onRotateRing,
  onSelectRing,
  onPressCenterGem,
}: SeljukCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs to share live React props with the single-mount Three.js engine
  const stateRef = useRef({
    currentCombo,
    targetCombo,
    lockState,
    selectedDial,
    selectedRing,
    onRotateRing,
    onSelectRing,
    onPressCenterGem,
  });
  stateRef.current = {
    currentCombo,
    targetCombo,
    lockState,
    selectedDial,
    selectedRing,
    onRotateRing,
    onSelectRing,
    onPressCenterGem,
  };

  const rigRef = useRef<CasketRig | null>(null);
  const triggerCameraRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const targetAnglesRef = useRef<Array<{ outer: number; inner: number }>>(
    currentCombo.map((c) => ({
      outer: c.outer * ((Math.PI * 2) / 16),
      inner: c.inner * ((Math.PI * 2) / 16),
    })),
  );
  const prevComboRef = useRef<Array<{ outer: number; inner: number }>>(
    currentCombo.map((c) => ({ ...c })),
  );
  const finishRef = useRef<MetalFinish>(metalFinish);

  // Keep cumulative rotation angles smooth (shortest-path wrap across 0/15)
  useEffect(() => {
    const stepRad = (Math.PI * 2) / 16;
    for (let d = 0; d < 4; d++) {
      for (const ring of ['outer', 'inner'] as const) {
        const prev = prevComboRef.current[d][ring];
        const next = currentCombo[d][ring];
        if (prev !== next) {
          let delta = next - prev;
          if (delta > 8) delta -= 16;
          if (delta < -8) delta += 16;
          targetAnglesRef.current[d][ring] += delta * stepRad;
          prevComboRef.current[d][ring] = next;
        }
      }
    }
    requestRenderRef.current?.();
  }, [currentCombo]);

  // Apply finish changes live
  useEffect(() => {
    if (rigRef.current && finishRef.current !== metalFinish) {
      finishRef.current = metalFinish;
      rigRef.current.applyFinish(metalFinish);
      requestRenderRef.current?.();
    }
  }, [metalFinish]);

  // Trigger render on highlight / lockState updates
  useEffect(() => {
    if (lockState === 'open') {
      triggerCameraRef.current?.('interior');
    } else if (lockState === 'ready_to_open') {
      triggerCameraRef.current?.('hero');
    }
    requestRenderRef.current?.();
  }, [lockState, selectedDial, selectedRing, targetCombo]);

  // Trigger smooth camera preset transitions
  useEffect(() => {
    if (presetTrigger > 0) {
      triggerCameraRef.current?.(cameraPreset);
    }
  }, [cameraPreset, presetTrigger]);

  // Mount Three.js scene exactly once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0a07);
    scene.fog = new THREE.FogExp2(0x0d0a07, 0.042);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    const initialCam = CAMERA_PRESETS.hero;
    camera.position.set(...initialCam.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Mandatory studio PMREM environment reflection for realistic brass/silver metals
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd9e4f5, 0x3b2611, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6b8, 2.35);
    keyLight.position.set(5.5, 9.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc0e8, 0.95);
    rimLight.position.set(-6.0, 4.8, -5.5);
    scene.add(rimLight);

    const fillWarm = new THREE.DirectionalLight(0xe5a45c, 0.65);
    fillWarm.position.set(-4.0, 2.5, 5.5);
    scene.add(fillWarm);

    // Build hero composite 3D Seljuk Casket
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const rig = buildSeljukCasket(finishRef.current, maxAnisotropy, isSoftwareGl);
    scene.add(rig.root);
    rigRef.current = rig;

    // OrbitControls tuned for responsive desktop & mobile touch rotation
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 3.8;
    controls.maxDistance = 13.5;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI / 2.04;
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Track animated state variables
    const currentAngles = targetAnglesRef.current.map((a) => ({ ...a }));
    let lidProgress = stateRef.current.lockState === 'open' ? 1 : 0;
    let gemPressOffset = 0;
    let pulsePhase = 0;
    let camTransitionActive = false;
    let hoveredKey: string | null = null;
    let lastClockMs = performance.now();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastClockMs) / 1000));
        lastClockMs = now;

        let needsMore = false;
        const {
          currentCombo: liveCombo,
          targetCombo: liveTarget,
          lockState: liveLockState,
          selectedDial: selD,
          selectedRing: selR,
        } = stateRef.current;
        const liveOpen = liveLockState === 'open';
        const liveReady = liveLockState === 'ready_to_open';

        // 1. Damped dial ring rotations + hover/selection/alignment emissive feedback
        let totalAngleDiff = 0;
        for (let d = 0; d < 4; d++) {
          const dial = rig.dials[d];
          const outerGoal = targetAnglesRef.current[d].outer;
          const innerGoal = targetAnglesRef.current[d].inner;

          currentAngles[d].outer = THREE.MathUtils.damp(currentAngles[d].outer, outerGoal, 11, dt);
          currentAngles[d].inner = THREE.MathUtils.damp(currentAngles[d].inner, innerGoal, 11, dt);

          const diffO = Math.abs(currentAngles[d].outer - outerGoal);
          const diffI = Math.abs(currentAngles[d].inner - innerGoal);
          totalAngleDiff += diffO + diffI;
          if (diffO > 0.001 || diffI > 0.001) needsMore = true;

          dial.outer.group.rotation.y = currentAngles[d].outer;
          dial.inner.group.rotation.y = currentAngles[d].inner;

          const oMatch = liveCombo[d].outer === liveTarget[d].outer;
          const iMatch = liveCombo[d].inner === liveTarget[d].inner;
          const bothMatch = oMatch && iMatch;

          dial.bezelMat.emissiveIntensity = THREE.MathUtils.damp(
            dial.bezelMat.emissiveIntensity,
            bothMatch ? 0.52 : 0,
            7,
            dt,
          );
          dial.pointerMat.emissiveIntensity = THREE.MathUtils.damp(
            dial.pointerMat.emissiveIntensity,
            bothMatch ? 0.72 : 0.14,
            7,
            dt,
          );

          const outerHighlight = hoveredKey === `${d}-outer` ? 0.36 : selD === d && selR === 'outer' ? 0.2 : oMatch ? 0.12 : 0;
          const innerHighlight = hoveredKey === `${d}-inner` ? 0.36 : selD === d && selR === 'inner' ? 0.2 : iMatch ? 0.12 : 0;

          dial.outer.bevelMat.emissiveIntensity = THREE.MathUtils.damp(
            dial.outer.bevelMat.emissiveIntensity,
            outerHighlight,
            10,
            dt,
          );
          dial.inner.bevelMat.emissiveIntensity = THREE.MathUtils.damp(
            dial.inner.bevelMat.emissiveIntensity,
            innerHighlight,
            10,
            dt,
          );
        }

        // 1b. Center Blue Gem Illumination (glows vividly when ready_to_open, depresses on push)
        const gemTargetDepth = liveOpen ? 0.048 : 0;
        gemPressOffset = THREE.MathUtils.damp(gemPressOffset, gemTargetDepth, 14, dt);
        rig.centerGem.position.y = 0.22 + 0.14 - gemPressOffset;

        if (liveReady) {
          pulsePhase += dt * 3.2;
          const wave = 0.5 + 0.5 * Math.sin(pulsePhase);
          const hoverBoost = hoveredKey === 'center-gem' ? 0.7 : 0;
          rig.centerGemMat.emissiveIntensity = 1.6 + wave * 1.15 + hoverBoost;
          rig.centerGemLight.intensity = 2.4 + wave * 1.5 + hoverBoost;
          rig.centerGemHaloMat.opacity = 0.32 + wave * 0.38;
          if (!isSoftwareGl) needsMore = true;
        } else if (liveOpen) {
          rig.centerGemMat.emissiveIntensity = THREE.MathUtils.damp(rig.centerGemMat.emissiveIntensity, 0.9, 6, dt);
          rig.centerGemLight.intensity = THREE.MathUtils.damp(rig.centerGemLight.intensity, 0.8, 6, dt);
          rig.centerGemHaloMat.opacity = THREE.MathUtils.damp(rig.centerGemHaloMat.opacity, 0, 8, dt);
        } else {
          rig.centerGemMat.emissiveIntensity = THREE.MathUtils.damp(rig.centerGemMat.emissiveIntensity, 0.06, 6, dt);
          rig.centerGemLight.intensity = THREE.MathUtils.damp(rig.centerGemLight.intensity, 0, 6, dt);
          rig.centerGemHaloMat.opacity = THREE.MathUtils.damp(rig.centerGemHaloMat.opacity, 0, 8, dt);
        }

        // 2. Hinged lid swing on rear barrel hinges, bolt retraction, gear spin & portal glow
        const lidGoal = liveOpen ? 1 : 0;
        lidProgress = THREE.MathUtils.damp(lidProgress, lidGoal, 2.6, dt);
        if (Math.abs(lidProgress - lidGoal) > 0.002) needsMore = true;

        const boltT = Math.min(1, lidProgress * 2.4);
        rig.bolts[0].position.x = THREE.MathUtils.lerp(-1.1, -1.42, boltT);
        rig.bolts[1].position.x = THREE.MathUtils.lerp(1.1, 1.42, boltT);
        rig.bolts[2].position.x = THREE.MathUtils.lerp(-1.1, -1.42, boltT);
        rig.bolts[3].position.x = THREE.MathUtils.lerp(1.1, 1.42, boltT);

        const swingT = Math.max(0, Math.min(1, (lidProgress - 0.1) / 0.9));
        const easedSwing = swingT * swingT * (3 - 2 * swingT);
        // Swing lid straight back on its rear hinge pin (-1.78 rad ≈ 102°) so it stays connected
        rig.lidHingePivot.rotation.x = -easedSwing * 1.78;

        // Spin interior clockwork gears in response to ring motion or open state
        rig.gears.forEach((gear, idx) => {
          const dir = idx % 2 === 0 ? 1 : -1;
          gear.rotation.y += dir * (totalAngleDiff * 0.35 + (liveOpen ? dt * 0.9 : 0));
        });

        rig.portalCoreMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.85, easedSwing);
        rig.portalLight.intensity = THREE.MathUtils.lerp(0.2, 4.4, easedSwing);
        if (liveOpen && !isSoftwareGl) {
          rig.portalRingGroup.rotation.y += dt * 0.55;
          needsMore = true;
        } else if (liveOpen) {
          rig.portalRingGroup.rotation.y = easedSwing * 1.4;
        }

        // 3. Camera preset glide (cancelled immediately when user orbits)
        if (camTransitionActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 4.2, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 4.2, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 4.2, dt);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 4.2, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 4.2, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 4.2, dt);

          const dist =
            camera.position.distanceTo(_camGoalPos) + controls.target.distanceTo(_camGoalTarget);
          if (dist < 0.02) {
            camTransitionActive = false;
          } else {
            needsMore = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;

    triggerCameraRef.current = (preset: CameraPreset) => {
      const cfg = CAMERA_PRESETS[preset];
      _camGoalPos.set(...cfg.pos);
      _camGoalTarget.set(...cfg.target);
      camTransitionActive = true;
      requestRender();
    };

    const handleControlStart = () => {
      camTransitionActive = false;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Raycast helpers for direct 3D ring & center blue gem clicks/taps
    const getHitData = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(rig.hitTargets, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData as {
        isCenterGem?: boolean;
        dialIndex?: number;
        ringType?: 'outer' | 'inner';
      };
    };

    let downX = 0;
    let downY = 0;
    let downButton = 0;
    let lastMoveCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downButton = e.button;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // user dragged to orbit camera
      const liveState = stateRef.current.lockState;
      if (liveState === 'open') return;
      const hit = getHitData(e.clientX, e.clientY);
      if (!hit) return;

      if (hit.isCenterGem && liveState === 'ready_to_open') {
        stateRef.current.onPressCenterGem();
        return;
      }

      if (
        liveState === 'locked' &&
        typeof hit.dialIndex === 'number' &&
        (hit.ringType === 'outer' || hit.ringType === 'inner')
      ) {
        stateRef.current.onSelectRing(hit.dialIndex, hit.ringType);
        stateRef.current.onRotateRing(hit.dialIndex, hit.ringType, downButton === 2 ? -1 : 1);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveCheck < 55) return;
      lastMoveCheck = now;
      const liveState = stateRef.current.lockState;
      if (liveState === 'open') {
        if (hoveredKey !== null) {
          hoveredKey = null;
          renderer.domElement.style.cursor = 'grab';
          requestRender();
        }
        return;
      }
      const hit = getHitData(e.clientX, e.clientY);
      let nextKey: string | null = null;
      if (hit?.isCenterGem && liveState === 'ready_to_open') {
        nextKey = 'center-gem';
      } else if (
        liveState === 'locked' &&
        hit &&
        typeof hit.dialIndex === 'number' &&
        hit.ringType
      ) {
        nextKey = `${hit.dialIndex}-${hit.ringType}`;
      }
      if (nextKey !== hoveredKey) {
        hoveredKey = nextKey;
        renderer.domElement.style.cursor = nextKey ? 'pointer' : 'grab';
        requestRender();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const hit = getHitData(e.clientX, e.clientY);
      if (hit) e.preventDefault();
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      rig.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      requestRenderRef.current = null;
      triggerCameraRef.current = null;
    };
  }, []);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0d0a07] text-[#f5ede0] p-6 text-center">
        <p className="font-display text-lg text-[#ecc77d] mb-2">Graphics Context Interrupted</p>
        <p className="text-sm text-[#b9a88e] max-w-md">
          The 3D WebGL view paused temporarily. You can continue turning the Abjad rings using the dial controls in the dock below.
        </p>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full canvas-touch-lock" />;
}
