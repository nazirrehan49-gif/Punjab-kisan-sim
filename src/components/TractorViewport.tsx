import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildPakistaniTractorRig, type TractorRigHandle } from '../rig/buildTractorRig';
import { createSilencerSmokeSystem } from '../rig/exhaustSmoke';
import {
  createGrassMeadowTextureSet,
  createGravelTextureSet,
  createTreeTextures,
} from '../rig/proceduralTextures';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type CargoId,
  computeWheelRotationStep,
  getRigFocusCenter,
  LIVERY_PRESETS,
  type LiveryId,
  RIG_DIMENSIONS,
} from '../rig/rigConfig';

export interface TractorViewportProps {
  livery: LiveryId;
  cargo: CargoId;
  trolleyAttached: boolean;
  dumpPct: number;
  steerDeg: number;
  explodePct: number;
  lightsOn: boolean;
  engineRunning: boolean;
  driveActive: boolean;
  turntable: boolean;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  onSelectPart: (partId: string | null) => void;
}

// Pre-allocated math helpers outside render loop (zero GC)
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function TractorViewport(props: TractorViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Store latest props in refs so WebGL mounts once and never resets on React state changes
  const stateRef = useRef(props);
  stateRef.current = props;

  const rigHandleRef = useRef<TractorRigHandle | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const maxAnisoRef = useRef<number>(1);
  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.hero.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
  });

  // Mount Three.js scene & renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const maxAniso = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was lost. Reload to restore.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRenderRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Crisp Midday Horizon Atmosphere
    const scene = new THREE.Scene();
    const horizonHex = 0xdbe8f4;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.FogExp2(horizonHex, 0.0085);

    // Procedural Sky Dome for seamless clear blue midday gradient
    const skyGeo = new THREE.SphereGeometry(95, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3a76c9) },
        midColor: { value: new THREE.Color(0x88b8ec) },
        bottomColor: { value: new THREE.Color(horizonHex) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.18, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Mandatory studio environment map on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const initialPreset = CAMERA_PRESETS[stateRef.current.cameraPreset];
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.15, 160);
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.08;

    // 3-Point Daylight Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xd2e9ff, 0x5c5b4e, 0.96);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.45);
    keyLight.position.set(10, 16, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    const d = 9.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 1.0);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff5e4, 2.4, 8, 2.5);
      softbox.position.set(0, 6.5, 4.5);
      softbox.lookAt(-1.5, 1.4, 0);
      scene.add(softbox);
    }

    // Meadow Ground Perimeter + High-Detail Crushed Gravel Yard Apron
    const meadowTex = createGrassMeadowTextureSet(maxAniso, 44, 44);
    const gravelTex = createGravelTextureSet(maxAniso, 7, 7);
    const treeTex = createTreeTextures(maxAniso);

    const groundGeo = new THREE.CircleGeometry(75, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meadowTex.map,
      bumpMap: meadowTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.90,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Crushed gravel showcase pad directly under the rig
    const padGeo = new THREE.CylinderGeometry(8.2, 8.6, 0.03, 48);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ed,
      map: gravelTex.map,
      bumpMap: gravelTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(-2.1, 0.006, 0);
    padMesh.receiveShadow = true;
    scene.add(padMesh);

    // Distant multi-layered green & autumn foliage trees (InstancedMesh)
    const treeCount = 26;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 2.8, 9);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: treeTex.barkMap,
      roughness: 0.92,
    });
    const canopyGeo = new THREE.IcosahedronGeometry(1.06, 2);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: treeTex.leafMap,
      bumpMap: treeTex.leafBump,
      bumpScale: 0.12,
      roughness: 0.86,
      metalness: 0.02,
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount * 6);
    const dummy = new THREE.Object3D();
    const greenPalette = [
      new THREE.Color(0x375f21),
      new THREE.Color(0x4a762b),
      new THREE.Color(0x2b4b1b),
      new THREE.Color(0x5c8935),
    ];
    const autumnPalette = [
      new THREE.Color(0xc2421c),
      new THREE.Color(0xd86b20),
      new THREE.Color(0xa62b1c),
      new THREE.Color(0xe18a28),
    ];
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + 0.14;
      const dist = 28 + (i % 5) * 6.0;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      const sc = 0.85 + (i % 4) * 0.18;
      const isAutumn = i % 4 === 2;

      dummy.position.set(tx, 1.35 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, angle, 0.04 * ((i % 3) - 1));
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      const offsets: [number, number, number, number, number][] = [
        [0, 3.35 * sc, 0, 1.32 * sc, 0.92 * sc],
        [0.95 * sc, 2.75 * sc, 0.42 * sc, 1.04 * sc, 0.78 * sc],
        [-0.92 * sc, 2.85 * sc, -0.44 * sc, 1.02 * sc, 0.78 * sc],
        [0.24 * sc, 2.90 * sc, -0.88 * sc, 0.96 * sc, 0.75 * sc],
        [-0.32 * sc, 2.80 * sc, 0.86 * sc, 0.98 * sc, 0.76 * sc],
        [0.14 * sc, 4.02 * sc, 0.08 * sc, 0.88 * sc, 0.70 * sc],
      ];
      offsets.forEach(([ox, oy, oz, sx, sy], cIdx) => {
        dummy.position.set(tx + ox, oy, tz + oz);
        dummy.scale.set(sx, sy, sx);
        dummy.rotation.set((i % 3) * 0.15, angle + cIdx, (cIdx % 2) * 0.15);
        dummy.updateMatrix();
        const idx = i * 6 + cIdx;
        canopies.setMatrixAt(idx, dummy.matrix);
        const pal = isAutumn ? autumnPalette : greenPalette;
        canopies.setColorAt(idx, pal[(i + cIdx) % pal.length]);
      });
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    scene.add(trunks, canopies);

    // Rolling horizon hills framing the Showcase meadow
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x8ea466,
      map: meadowTex.map,
      roughness: 0.94,
      metalness: 0.02,
    });
    const hillGeo = new THREE.SphereGeometry(14, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const dist = 62 + (h % 3) * 8;
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(Math.cos(a) * dist, -0.6, Math.sin(a) * dist);
      hill.rotation.y = -a;
      hill.scale.set(0.95, 0.36 + (h % 2) * 0.14, 1.8);
      scene.add(hill);
    }

    // Build Hero Pakistani Tractor & Trolley Rig
    const rig = buildPakistaniTractorRig(
      LIVERY_PRESETS[stateRef.current.livery],
      maxAniso,
      isSoftwareGl,
    );
    rigHandleRef.current = rig;
    scene.add(rig.root);

    const silencerSmoke = createSilencerSmokeSystem(scene);
    const _exhaustTip = new THREE.Vector3();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Damped kinematic state
    let dampedDump = stateRef.current.dumpPct;
    let dampedSteer = stateRef.current.steerDeg;
    let dampedExplode = stateRef.current.explodePct;
    let wheelSpinRad = 0;
    let idleTime = 0;
    let lastTime = performance.now();

    // Render scheduling (on-demand vs software-WebGL paced loop)
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let continuousActive = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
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

    function stepSimulation(dt: number) {
      const cur = stateRef.current;

      // Damped articulation values
      dampedDump = THREE.MathUtils.damp(dampedDump, cur.dumpPct, 7.5, dt);
      dampedSteer = THREE.MathUtils.damp(dampedSteer, cur.steerDeg, 9.0, dt);
      dampedExplode = THREE.MathUtils.damp(dampedExplode, cur.explodePct, 7.5, dt);

      if (cur.engineRunning || cur.driveActive) {
        idleTime += dt;
      }
      if (cur.driveActive) {
        wheelSpinRad += computeWheelRotationStep(2.6, dt, RIG_DIMENSIONS.rearTireRadius);
      }

      rig.updateArticulation({
        dumpPct: dampedDump,
        steerDeg: dampedSteer,
        explodePct: dampedExplode,
        wheelSpinRad,
        idleTime,
        engineRunning: cur.engineRunning,
        accelPct: cur.driveActive ? 0.8 : 0,
      });

      const fwdAngle = rig.root.rotation.y;
      rig.getExhaustTipWorldPos(_exhaustTip);
      silencerSmoke.update({
        dt,
        engineRunning: cur.engineRunning || cur.driveActive,
        throttleLoad: cur.driveActive ? 0.85 : 0.42,
        tipWorldPos: _exhaustTip,
        tractorFwdX: Math.cos(fwdAngle),
        tractorFwdZ: -Math.sin(fwdAngle),
        tractorSpeed: cur.driveActive ? 2.6 : 0,
        cameraQuat: camera.quaternion,
      });

      if (cur.turntable) {
        rig.root.rotation.y += dt * 0.35;
      }

      // Smoothly damp camera preset transitions unless user cancelled by orbiting
      const tr = camTransitionRef.current;
      if (tr.active) {
        camera.position.lerp(tr.pos, 1 - Math.exp(-6.5 * dt));
        controls.target.lerp(tr.target, 1 - Math.exp(-6.5 * dt));
        if (
          camera.position.distanceTo(tr.pos) < 0.025 &&
          controls.target.distanceTo(tr.target) < 0.025
        ) {
          camera.position.copy(tr.pos);
          controls.target.copy(tr.target);
          tr.active = false;
        }
      }

      controls.update();

      const settled =
        Math.abs(dampedDump - cur.dumpPct) < 0.05 &&
        Math.abs(dampedSteer - cur.steerDeg) < 0.05 &&
        Math.abs(dampedExplode - cur.explodePct) < 0.05 &&
        !tr.active;

      return settled;
    }

    function requestRender() {
      if (disposed || continuousActive) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const settled = stepSimulation(dt);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!settled || renderDirty) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    function startContinuousLoop() {
      if (disposed || continuousActive) return;
      continuousActive = true;
      lastTime = performance.now();
      const tick = () => {
        if (disposed || !continuousActive) return;
        const now = performance.now();
        const dt = Math.min(0.14, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        stepSimulation(dt);
        renderer.render(scene, camera);

        const cur = stateRef.current;
        if (cur.engineRunning || cur.driveActive || cur.turntable) {
          if (isSoftwareGl) afterDraw(tick);
          else frameId = requestAnimationFrame(tick);
        } else {
          continuousActive = false;
          requestRender();
        }
      };
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    requestRenderRef.current = () => {
      const cur = stateRef.current;
      if (cur.engineRunning || cur.driveActive || cur.turntable) {
        startContinuousLoop();
      } else {
        continuousActive = false;
        requestRender();
      }
    };

    // Cancel camera preset lerp as soon as user starts manually orbiting/zooming
    controls.addEventListener('start', () => {
      camTransitionRef.current.active = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Raycasting on pointer click (ignore drag gestures)
    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(rig.interactables, true);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string | undefined;
        stateRef.current.onSelectPart(partId ?? null);
      } else {
        stateRef.current.onSelectPart(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize handling
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    rig.updateArticulation({
      dumpPct: dampedDump,
      steerDeg: dampedSteer,
      explodePct: dampedExplode,
      wheelSpinRad: 0,
      idleTime: 0,
      engineRunning: stateRef.current.engineRunning,
    });
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      silencerSmoke.dispose();
      rig.dispose();
      envTex.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      meadowTex.map.dispose();
      meadowTex.bumpMap.dispose();
      gravelTex.map.dispose();
      gravelTex.bumpMap.dispose();
      treeTex.leafMap.dispose();
      treeTex.leafBump.dispose();
      treeTex.barkMap.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      padGeo.dispose();
      padMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      canopyGeo.dispose();
      canopyMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync Livery
  useEffect(() => {
    rigHandleRef.current?.applyLivery(LIVERY_PRESETS[props.livery], maxAnisoRef.current);
    requestRenderRef.current?.();
  }, [props.livery]);

  // Sync Cargo
  useEffect(() => {
    rigHandleRef.current?.setCargo(props.cargo);
    requestRenderRef.current?.();
  }, [props.cargo]);

  // Sync Trolley Attached
  useEffect(() => {
    rigHandleRef.current?.setTrolleyAttached(props.trolleyAttached);
    const center = getRigFocusCenter(props.trolleyAttached);
    camTransitionRef.current.target.copy(_targetLook.set(...center));
    if (!props.trolleyAttached && props.cameraPreset === 'hero') {
      camTransitionRef.current.pos.copy(_targetCamPos.set(4.5, 2.7, 5.4));
      camTransitionRef.current.active = true;
    } else if (props.trolleyAttached && props.cameraPreset === 'hero') {
      camTransitionRef.current.pos.copy(_targetCamPos.set(...CAMERA_PRESETS.hero.position));
      camTransitionRef.current.active = true;
    }
    requestRenderRef.current?.();
  }, [props.trolleyAttached]);

  // Sync Lights
  useEffect(() => {
    rigHandleRef.current?.setLightsEnabled(props.lightsOn);
    requestRenderRef.current?.();
  }, [props.lightsOn]);

  // Sync Articulation sliders & animation triggers
  useEffect(() => {
    requestRenderRef.current?.();
  }, [
    props.dumpPct,
    props.steerDeg,
    props.explodePct,
    props.engineRunning,
    props.driveActive,
    props.turntable,
  ]);

  // Sync Camera Presets
  useEffect(() => {
    const preset = CAMERA_PRESETS[props.cameraPreset];
    camTransitionRef.current.pos.copy(_targetCamPos.set(...preset.position));
    camTransitionRef.current.target.copy(_targetLook.set(...preset.target));
    camTransitionRef.current.active = true;
    requestRenderRef.current?.();
  }, [props.cameraPreset, props.cameraTrigger]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#18191c] p-6">
        <div className="max-w-md border border-white/10 bg-[#202226] rounded-xl p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-amber-400">
            3D Viewport Unavailable
          </h2>
          <p className="mt-2 text-sm text-stone-300">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="tractor-canvas-mount"
      className="w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
}
