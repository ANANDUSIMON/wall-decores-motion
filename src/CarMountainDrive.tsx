import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

// ───────────────────────── Timeline ─────────────────────────
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION = 600; // 20s

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// ───────────────────────── Deterministic low-poly terrain ─────────────────────────
// No Math.random() anywhere — pure functions of (x, z) so every parallel
// render worker produces an identical mesh.
const TERRAIN_SIZE = 70;
const TERRAIN_SEGMENTS = 46;

function ridgeHeight(x: number, z: number): number {
  const n =
    Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) * 5.2 +
    Math.sin(x * 0.27 - z * 0.18) * 2.1 +
    Math.cos(x * 0.05 + z * 0.06) * 6.5 +
    Math.sin((x + z) * 0.4) * 0.6;
  // Carve a valley for the road to run through the middle of the range
  const roadDist = Math.abs(z - Math.sin(x * 0.08) * 6);
  const valley = Math.max(0, 1 - roadDist / 7) ** 2;
  return n * (1 - valley * 0.85) - valley * 1.5;
}

function terrainColor(h: number): [number, number, number] {
  // snow cap / rock / grass, by height band
  if (h > 7.5) return [0.94, 0.94, 0.97];
  if (h > 5.2) {
    const t = (h - 5.2) / 2.3;
    return [0.5 + t * 0.44, 0.47 + t * 0.47, 0.5 + t * 0.47];
  }
  if (h > 0.5) return [0.47, 0.42, 0.33];
  const t = Math.max(0, h + 2) / 2.5;
  return [0.2 + t * 0.12, 0.38 + t * 0.22, 0.18 + t * 0.08];
}

const Terrain: React.FC = () => {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      TERRAIN_SIZE,
      TERRAIN_SIZE,
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS,
    );
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = ridgeHeight(x, z);
      pos.setY(i, h);
      const [r, g, b] = terrainColor(h);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.95} metalness={0} />
    </mesh>
  );
};

// ───────────────────────── Road path the car follows ─────────────────────────
const ROAD_POINTS: [number, number, number][] = [
  [-26, 0, 2],
  [-16, 0, -1.3],
  [-6, 0, 2.2],
  [4, 0, -1.8],
  [14, 0, 2.6],
  [24, 0, -1.0],
  [30, 0, 1.5],
];

function getRoadCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    ROAD_POINTS.map(([x, , z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.4,
  );
}

const Road: React.FC = () => {
  const geometry = useMemo(() => {
    const curve = getRoadCurve();
    const divisions = 120;
    const points = curve.getPoints(divisions);
    const positions: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dir = new THREE.Vector3().subVectors(b, a).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(1.6);
      const y = 0.05;
      positions.push(
        a.x - side.x, y, a.z - side.z,
        a.x + side.x, y, a.z + side.z,
        b.x - side.x, y, b.z - side.z,
        a.x + side.x, y, a.z + side.z,
        b.x + side.x, y, b.z + side.z,
        b.x - side.x, y, b.z - side.z,
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} position={[0, 0.01, 0]}>
      <meshStandardMaterial color="#4a4640" flatShading roughness={1} />
    </mesh>
  );
};

// ───────────────────────── Stylized low-poly car ─────────────────────────
const Wheel: React.FC<{ x: number; z: number }> = ({ x, z }) => (
  <group position={[x, 0.38, z]} rotation={[0, 0, Math.PI / 2]}>
    <mesh castShadow>
      <cylinderGeometry args={[0.38, 0.38, 0.26, 10]} />
      <meshStandardMaterial color="#1c1c1e" flatShading roughness={0.7} />
    </mesh>
    <mesh>
      <cylinderGeometry args={[0.18, 0.18, 0.27, 8]} />
      <meshStandardMaterial color="#c9ccd1" flatShading metalness={0.4} roughness={0.4} />
    </mesh>
  </group>
);

const Car: React.FC = () => {
  const bodyColor = '#d85a30'; // Wall Decores burnt-orange, keeps the brand palette in frame
  return (
    <group>
      {/* chassis */}
      <mesh position={[0, 0.62, 0]} castShadow>
        <boxGeometry args={[2.3, 0.5, 1.15]} />
        <meshStandardMaterial color={bodyColor} flatShading roughness={0.4} metalness={0.1} />
      </mesh>
      {/* cabin, tapered toward the back */}
      <mesh position={[-0.15, 1.02, 0]} castShadow>
        <boxGeometry args={[1.25, 0.46, 1.02]} />
        <meshStandardMaterial color={bodyColor} flatShading roughness={0.4} metalness={0.1} />
      </mesh>
      {/* windows */}
      <mesh position={[-0.15, 1.05, 0]}>
        <boxGeometry args={[1.05, 0.3, 1.08]} />
        <meshStandardMaterial color="#9fd3e8" flatShading metalness={0.3} roughness={0.2} />
      </mesh>
      {/* nose / hood */}
      <mesh position={[1.15, 0.68, 0]} castShadow>
        <boxGeometry args={[0.35, 0.3, 1.0]} />
        <meshStandardMaterial color={bodyColor} flatShading roughness={0.4} />
      </mesh>
      {/* headlights */}
      {[0.42, -0.42].map((zOff) => (
        <mesh key={zOff} position={[1.3, 0.62, zOff]}>
          <sphereGeometry args={[0.09, 8, 6]} />
          <meshStandardMaterial color="#fff6d6" emissive="#ffeca0" emissiveIntensity={1.2} />
        </mesh>
      ))}
      {/* rear spoiler */}
      <mesh position={[-1.25, 0.95, 0]}>
        <boxGeometry args={[0.08, 0.3, 1.1]} />
        <meshStandardMaterial color="#232323" flatShading />
      </mesh>
      <Wheel x={0.75} z={0.58} />
      <Wheel x={0.75} z={-0.58} />
      <Wheel x={-0.75} z={0.58} />
      <Wheel x={-0.75} z={-0.58} />
    </group>
  );
};

const DrivingCar: React.FC<{ frame: number }> = ({ frame }) => {
  const curve = useMemo(() => getRoadCurve(), []);
  const progress = interpolate(frame, [0, DURATION - 1], [0.02, 0.98], {
    ...CLAMP,
    easing: Easing.bezier(0.35, 0.1, 0.4, 0.95),
  });
  const pos = curve.getPointAt(progress);
  const tangent = curve.getTangentAt(progress);
  const heading = Math.atan2(tangent.x, tangent.z);
  // gentle deterministic suspension bob tied to frame, not wall-clock time
  const bob = Math.sin(frame * 0.3) * 0.015;
  return (
    <group position={[pos.x, 0.08 + bob, pos.z]} rotation={[0, heading, 0]}>
      <Car />
    </group>
  );
};

// ───────────────────────── Multi-angle camera rig ─────────────────────────
type V3 = [number, number, number];
type Shot = { from: number; to: number; pos: [V3, V3]; look: [V3, V3]; fov: [number, number]; arc: number };

const SHOTS: Shot[] = [
  // 1. Low hero angle — the car sits close, camera creeps in low and wide
  { from: 0, to: 120, pos: [[-28.5, 1.1, 5], [-27, 0.75, 1.5]], look: [[-26, 0.6, 2], [-25.5, 0.6, 2]], fov: [42, 34], arc: 0.6 },
  // 2. Side profile tracking shot as it drives through the first valley
  { from: 120, to: 240, pos: [[-14, 2.2, 7], [2, 2.2, 7]], look: [[-10, 0.6, -1], [6, 0.6, -1]], fov: [35, 35], arc: 0 },
  // 3. Orbit / arc shot circling the car mid-drive
  { from: 240, to: 360, pos: [[8, 3, 10], [8, 3.4, -10]], look: [[6, 0.6, 1], [6, 0.6, 1]], fov: [38, 38], arc: 9 },
  // 4. Aerial pull-back revealing the mountain scale
  { from: 360, to: 480, pos: [[18, 3.5, 6], [16, 16, 22]], look: [[16, 0.5, 1], [10, -2, -2]], fov: [45, 55], arc: -1.2 },
  // 5. Low chase cam through the final turn into a hero finish
  { from: 480, to: 600, pos: [[8, 1.4, 8], [27, 1.0, -4]], look: [[14, 0.5, -1], [30, 0.7, 1]], fov: [38, 32], arc: -1.5 },
];

const lerp3 = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const CameraRig: React.FC<{ frame: number }> = ({ frame }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const shot = SHOTS.find((s) => frame >= s.from && frame < s.to) ?? SHOTS[SHOTS.length - 1];
  const t = interpolate(frame, [shot.from, shot.to - 1], [0, 1], {
    ...CLAMP,
    easing: Easing.bezier(0.42, 0, 0.25, 1),
  });
  const p = lerp3(shot.pos[0], shot.pos[1], t);
  const dx = shot.pos[1][0] - shot.pos[0][0];
  const dz = shot.pos[1][2] - shot.pos[0][2];
  const len = Math.hypot(dx, dz) || 1;
  const bow = Math.sin(Math.PI * t) * shot.arc;
  p[0] += (-dz / len) * bow;
  p[2] += (dx / len) * bow;
  const l = lerp3(shot.look[0], shot.look[1], t);
  camera.position.set(p[0], p[1], p[2]);
  camera.fov = shot.fov[0] + (shot.fov[1] - shot.fov[0]) * t;
  camera.updateProjectionMatrix();
  camera.lookAt(l[0], l[1], l[2]);
  return null;
};

// ───────────────────────── Scene ─────────────────────────
const Scene: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    <color attach="background" args={['#aee3f5']} />
    <fog attach="fog" args={['#cfe9f2', 25, 70]} />
    <ambientLight intensity={0.55} color="#fff6e6" />
    <directionalLight position={[12, 18, 6]} intensity={1.4} color="#fff2d8" castShadow />
    <directionalLight position={[-10, 6, -8]} intensity={0.3} color="#bcd8ff" />
    <CameraRig frame={frame} />
    <Terrain />
    <Road />
    <DrivingCar frame={frame} />
  </>
);

export const CarMountainDrive: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: '#aee3f5' }}>
      <ThreeCanvas width={width} height={height} shadows flat dpr={1}>
        <Scene frame={frame} />
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom intensity={0.3} luminanceThreshold={0.88} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette offset={0.25} darkness={0.4} eskil={false} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
