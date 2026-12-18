import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { config } from './config';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const easeOutBack = (x) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Lotus petal: narrow at the base, widest about two-thirds up, curling outward.
function petalGeometry(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 8, 10);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  const half = w / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const v = Math.min(p.getY(i) / h, 0.995);
    const xn = x / half;
    const width = Math.pow(Math.sin(Math.PI * Math.pow(v, 1.6)), 0.4);
    p.setX(i, xn * half * width);
    p.setZ(i, w * (0.12 * xn * xn * v + 0.15 * v * v));
  }
  g.computeVertexNormals();
  return g;
}

function stemGeometry(from, to, bend) {
  const mid = new THREE.Vector3((from.x + to.x) / 2 + bend, (from.y + to.y) / 2, (from.z + to.z) / 2);
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, to]), 12, 0.035, 6);
}

// [petal count, width, length, outward tilt]
const LAYERS = [
  [5, 0.7, 1.0, 0.95],
  [6, 0.6, 0.85, 0.5],
  [5, 0.45, 0.6, 0.18],
];

const BASE = new THREE.Vector3(0, -1.6, 0);
const HEADS = [
  { x: 0, y: 2.1, z: 0, s: 1.1, delay: 0.3 },
  { x: -0.75, y: 1.75, z: 0.35, s: 0.9, delay: 0.55 },
  { x: 0.8, y: 1.85, z: -0.25, s: 0.95, delay: 0.8 },
  { x: 0.25, y: 1.45, z: 0.7, s: 0.8, delay: 1.05 },
];

const LEAVES = [
  { position: [-0.2, -0.4, 0], rotY: 0.6, tilt: 0.9 },
  { position: [0.25, -0.6, 0.1], rotY: -1.9, tilt: 1.0 },
  { position: [0, 0.2, -0.2], rotY: 3.2, tilt: 0.8 },
];

const HEAD_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0));

// Shared view state, written by the controls in Scene and by App.
export const view = { rotX: 0, rotY: 0, targetRotX: 0, targetRotY: 0, zoom: 9, baseZoom: 9 };
const clampZoom = (z) => Math.max(view.baseZoom * 0.6, Math.min(view.baseZoom * 1.5, z));

// Builds every shared geometry, material and instanced mesh once.
// Petals and stamens are instanced across all heads, so the whole
// bouquet costs a handful of draw calls instead of well over a hundred.
function createAssets() {
  const petals = LAYERS.map(([n, w, h, tilt], L) => {
    const color = config.petalLayers[L];
    const mesh = new THREE.InstancedMesh(
      petalGeometry(w, h),
      new THREE.MeshLambertMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.12,
        side: THREE.DoubleSide,
      }),
      HEADS.length * n
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const local = Array.from({ length: n }, (_, k) =>
      new THREE.Matrix4()
        .makeRotationY(((k + L * 0.5) / n) * Math.PI * 2)
        .multiply(new THREE.Matrix4().makeRotationX(tilt))
    );
    return { n, mesh, local };
  });

  // Center disc plus 12 stamens, all relative to the head.
  const ZERO_Q = new THREE.Quaternion();
  const coreLocal = [
    new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.05, 0), ZERO_Q, new THREE.Vector3(0.14, 0.14, 0.14)
    ),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    coreLocal.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * 0.12, 0.18, Math.sin(a) * 0.12),
        ZERO_Q,
        new THREE.Vector3(0.025, 0.025, 0.025)
      )
    );
  }
  const core = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshLambertMaterial({ color: config.lotusCenter }),
    HEADS.length * coreLocal.length
  );
  core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  core.frustumCulled = false;

  return {
    petals,
    core,
    coreLocal,
    stems: HEADS.map((h) => stemGeometry(BASE, new THREE.Vector3(h.x, h.y, h.z), h.x * 0.15)),
    stemMat: new THREE.MeshLambertMaterial({ color: 0x5c9a63 }),
    leafGeo: petalGeometry(0.6, 1.3),
    leafMat: new THREE.MeshLambertMaterial({ color: 0x4e8f5a, side: THREE.DoubleSide }),
    wrapGeo: new THREE.CylinderGeometry(1.25, 0.22, 1.7, 20, 1, true),
    wrapMat: new THREE.MeshLambertMaterial({ color: 0x164e78, side: THREE.DoubleSide }),
    ringGeo: new THREE.TorusGeometry(1.25, 0.03, 6, 32),
    ringMat: new THREE.MeshStandardMaterial({ color: 0x5b9bd5, roughness: 0.25, metalness: 0.2 }),
  };
}

function disposeAssets(a) {
  a.petals.forEach(({ mesh }) => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  a.core.geometry.dispose();
  a.core.material.dispose();
  a.stems.forEach((g) => g.dispose());
  a.stemMat.dispose();
  a.leafGeo.dispose();
  a.leafMat.dispose();
  a.wrapGeo.dispose();
  a.wrapMat.dispose();
  a.ringGeo.dispose();
  a.ringMat.dispose();
}

const scratch = {
  head: new THREE.Matrix4(),
  inst: new THREE.Matrix4(),
  pos: new THREE.Vector3(),
  scl: new THREE.Vector3(),
};

// Writes every head's bloom transform into the instance buffers.
// Returns true once all heads have finished blooming.
function writeBloom(a, t) {
  let done = true;
  HEADS.forEach((H, h) => {
    const k = clamp((t - H.delay) / 1.2, 0, 1);
    if (k < 1) done = false;
    scratch.pos.set(H.x, H.y, H.z);
    scratch.scl.setScalar(Math.max(0.001, easeOutBack(k) * H.s));
    scratch.head.compose(scratch.pos, HEAD_TILT, scratch.scl);

    a.petals.forEach(({ n, mesh, local }) => {
      for (let j = 0; j < n; j++) {
        scratch.inst.multiplyMatrices(scratch.head, local[j]);
        mesh.setMatrixAt(h * n + j, scratch.inst);
      }
    });

    const cn = a.coreLocal.length;
    for (let j = 0; j < cn; j++) {
      scratch.inst.multiplyMatrices(scratch.head, a.coreLocal[j]);
      a.core.setMatrixAt(h * cn + j, scratch.inst);
    }
  });
  a.petals.forEach(({ mesh }) => (mesh.instanceMatrix.needsUpdate = true));
  a.core.instanceMatrix.needsUpdate = true;
  return done;
}

function Scene({ active }) {
  const group = useRef();
  const { gl, camera, size } = useThree();
  const pointers = useRef(new Map());
  const pinchDist = useRef(0);
  const bloomDone = useRef(false);

  const assets = useMemo(() => {
    const a = createAssets();
    writeBloom(a, 0);
    return a;
  }, []);
  useEffect(() => () => disposeAssets(assets), [assets]);

  useEffect(() => {
    const el = gl.domElement;
    const dist = () => {
      const [a, b] = [...pointers.current.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (e) => {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pointers.current.size === 2) pinchDist.current = dist();
    };
    const move = (e) => {
      const p = pointers.current.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pointers.current.size === 2) {
        const d = dist();
        if (pinchDist.current > 0 && d > 0) view.zoom = clampZoom(view.zoom * (pinchDist.current / d));
        pinchDist.current = d;
        return;
      }
      view.targetRotY += dx * 0.008;
      view.targetRotX = clamp(view.targetRotX + dy * 0.005, -0.5, 0.5);
    };
    const up = (e) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinchDist.current = 0;
    };
    const wheel = (e) => {
      e.preventDefault();
      view.zoom = clampZoom(view.zoom + e.deltaY * 0.004 * view.baseZoom / 9);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl]);

  // Frame the bouquet for the shape of the screen.
  useEffect(() => {
    const aspect = size.width / size.height;
    view.baseZoom = aspect < 0.6 ? 14.5 : aspect < 0.9 ? 12 : aspect < 1.4 ? 10 : 9;
    view.zoom = view.baseZoom;
  }, [size.width, size.height]);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const t = clock.elapsedTime;

    // Only touch the instance buffers while the bloom animation runs.
    if (!bloomDone.current) bloomDone.current = writeBloom(assets, t);

    if (active && pointers.current.size === 0) view.targetRotY += 0.002;
    view.rotX += (view.targetRotX - view.rotX) * 0.08;
    view.rotY += (view.targetRotY - view.rotY) * 0.08;
    group.current.rotation.set(view.rotX, view.rotY, 0);
    group.current.position.y = Math.sin(t * 0.8) * 0.08;
    group.current.scale.setScalar(Math.max(0.001, easeOutBack(Math.min(t / 1.8, 1))));

    camera.position.z += (view.zoom - camera.position.z) * 0.08;
    camera.position.y = 0.4;
    camera.lookAt(0, 0.2, 0);
  });

  return (
    <>
      <hemisphereLight args={[0xeaf6ff, 0x0b2545, 0.9]} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <directionalLight position={[-4, 2, -3]} color={0xa9d6f5} intensity={0.6} />

      <group ref={group}>
        {assets.stems.map((geo, i) => (
          <mesh key={`stem-${i}`} geometry={geo} material={assets.stemMat} />
        ))}

        {assets.petals.map((p, L) => (
          <primitive key={`petals-${L}`} object={p.mesh} />
        ))}
        <primitive object={assets.core} />

        {LEAVES.map((l, i) => (
          <group key={`leaf-${i}`} position={l.position} rotation={[0, l.rotY, 0]}>
            <mesh geometry={assets.leafGeo} material={assets.leafMat} rotation={[l.tilt, 0, 0]} />
          </group>
        ))}

        {/* Ocean-blue paper wrap */}
        <mesh geometry={assets.wrapGeo} material={assets.wrapMat} position={[0, -1.1, 0]} />
        <mesh geometry={assets.ringGeo} material={assets.ringMat} position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]} />
      </group>
    </>
  );
}

const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export default function Bouquet({ active }) {
  return (
    <Canvas
      className={`scene${active ? ' show' : ''}`}
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.5]}
      gl={{ antialias: !TOUCH, alpha: true, powerPreference: 'low-power' }}
      camera={{ fov: 40, near: 0.1, far: 100, position: [0, 0.4, 9] }}
      aria-label="Interactive 3D lotus bouquet. Drag to rotate, pinch or scroll to zoom."
    >
      <Scene active={active} />
    </Canvas>
  );
}
