// The 3D house for VOX-09. Built entirely in code: 1 unit = 10 inches, every size below is in real inches.
import React, { createContext, useContext, useMemo } from 'react';
import { RoundedBox, useTexture } from '@react-three/drei';
import { staticFile } from 'remotion';
import * as THREE from 'three';

export const u = (inch: number) => inch / 10;
export const ROOM = { w: 144, h: 108, d: 120 };
export type V3 = [number, number, number];
const Mode = createContext<'real' | 'blueprint'>('real');
const BP = '#17407a';

// box: size and centre in inches. z = distance from the art wall.
export const B: React.FC<{ s: V3; p: V3; c: string; r?: number; rot?: V3; rough?: number; metal?: number; glow?: number; map?: THREE.Texture; bump?: THREE.Texture }> = ({ s, p, c, r = 0, rot, rough = 0.85, metal = 0, glow = 0, map, bump }) => {
	const mode = useContext(Mode);
	const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(u(s[0]), u(s[1]), u(s[2]))), [s[0], s[1], s[2]]);
	const pos: V3 = [u(p[0]), u(p[1]), u(p[2])];
	if (mode === 'blueprint')
		return (
			<group position={pos} rotation={rot}>
				<mesh><boxGeometry args={[u(s[0]), u(s[1]), u(s[2])]} /><meshBasicMaterial color={BP} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} /></mesh>
				<lineSegments geometry={edges}><lineBasicMaterial color="#dfeaff" /></lineSegments>
			</group>
		);
	const mat = <meshStandardMaterial color={c} roughness={rough} metalness={metal} emissive={c} emissiveIntensity={glow} map={map ?? null} bumpMap={bump ?? null} bumpScale={bump ? 1.2 : 1} />;
	return r > 0 ? (
		<RoundedBox args={[u(s[0]), u(s[1]), u(s[2])]} radius={u(r)} smoothness={3} position={pos} rotation={rot} castShadow receiveShadow>{mat}</RoundedBox>
	) : (
		<mesh position={pos} rotation={rot} castShadow receiveShadow><boxGeometry args={[u(s[0]), u(s[1]), u(s[2])]} />{mat}</mesh>
	);
};
export const Cyl: React.FC<{ rt: number; rb: number; h: number; p: V3; c: string; rot?: V3; glow?: number; rough?: number; metal?: number; open?: boolean }> = ({ rt, rb, h, p, c, rot, glow = 0, rough = 0.8, metal = 0, open }) => {
	const mode = useContext(Mode);
	return (
		<mesh position={[u(p[0]), u(p[1]), u(p[2])]} rotation={rot} castShadow={mode === 'real' && glow === 0} receiveShadow>
			<cylinderGeometry args={[u(rt), u(rb), u(h), mode === 'real' ? 28 : 10, 1, open]} />
			{mode === 'real' ? <meshStandardMaterial color={c} roughness={rough} metalness={metal} emissive={c} emissiveIntensity={glow} side={THREE.DoubleSide} /> : <meshBasicMaterial color="#9fc0f0" wireframe />}
		</mesh>
	);
};

const Eye: React.FC<{ x: number; y: number; z: number; r: number; look: [number, number]; lid?: number; shades?: boolean }> = ({ x, y, z, r, look, lid = 0 }) => {
	const a = Math.min(1, Math.hypot(look[0], look[1])), k = r * 0.5;
	return (
		<group position={[x, y, z]}>
			<mesh><sphereGeometry args={[r, 28, 20]} /><meshStandardMaterial color="#fffdf6" roughness={0.25} /></mesh>
			<mesh position={[look[0] * k, look[1] * k, r * (0.86 - 0.22 * a)]}><sphereGeometry args={[r * 0.42, 20, 16]} /><meshStandardMaterial color="#17120d" roughness={0.15} /></mesh>
			<mesh position={[look[0] * k + r * 0.14, look[1] * k + r * 0.16, r * (1.2 - 0.2 * a)]}><sphereGeometry args={[r * 0.11, 10, 8]} /><meshBasicMaterial color="#fff" /></mesh>
			{lid > 0 && <mesh rotation={[-0.25 + lid * 0.9, 0, 0]}><sphereGeometry args={[r * 1.07, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#6b4a35" roughness={0.7} side={THREE.DoubleSide} /></mesh>}
		</group>
	);
};
export const Eyes: React.FC<{ y: number; z: number; r: number; gap: number; look: [number, number]; brow?: number; lid?: number; shades?: boolean }> = ({ y, z, r, gap, look, brow, lid, shades }) => (
	<group position={[0, y, z]}>
		<Eye x={-gap} y={0} z={0} r={r} look={look} lid={lid} />
		<Eye x={gap} y={0} z={0} r={r} look={look} lid={lid} />
		{brow !== undefined && [-1, 1].map((s) => (
			<mesh key={s} position={[s * gap, r * 1.5 + Math.abs(brow) * r * 0.25, r * 0.6]} rotation={[0, 0, -s * brow]}><boxGeometry args={[r * 1.7, r * 0.34, r * 0.4]} /><meshStandardMaterial color="#17120d" /></mesh>
		))}
		{shades && (
			<group position={[0, 0, r * 0.95]}>
				{[-1, 1].map((s) => <RoundedBox key={s} args={[r * 2.05, r * 1.35, r * 0.25]} radius={r * 0.12} position={[s * gap, 0, 0]}><meshStandardMaterial color="#0d0b0a" roughness={0.08} metalness={0.4} /></RoundedBox>)}
				<mesh position={[0, r * 0.4, 0]}><boxGeometry args={[gap * 1.2, r * 0.2, r * 0.2]} /><meshStandardMaterial color="#0d0b0a" /></mesh>
			</group>
		)}
	</group>
);

const Arm: React.FC<{ from: V3; elbow: V3; hand: V3; r: number }> = ({ from, elbow, hand, r }) => {
	const geo = useMemo(() => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3(...elbow), new THREE.Vector3(...hand)), 18, r, 10), [from.join(), elbow.join(), hand.join(), r]);
	return (
		<group>
			<mesh geometry={geo} castShadow><meshStandardMaterial color="#17120d" roughness={0.6} /></mesh>
			<mesh position={hand} castShadow><sphereGeometry args={[r * 2.5, 18, 14]} /><meshStandardMaterial color="#f3e9d6" roughness={0.6} /></mesh>
			{[-0.55, 0, 0.55].map((a, i) => {
				const d = new THREE.Vector3(...hand).sub(new THREE.Vector3(...elbow)).normalize().applyAxisAngle(new THREE.Vector3(0, 0, 1), a);
				return <mesh key={i} position={[hand[0] + d.x * r * 3.1, hand[1] + d.y * r * 3.1, hand[2]]}><sphereGeometry args={[r * 1.15, 12, 10]} /><meshStandardMaterial color="#f3e9d6" roughness={0.6} /></mesh>;
			})}
		</group>
	);
};

export type Talk = { amp?: number; look?: [number, number]; brow?: number; lid?: number; shades?: boolean; arms?: { l: [number, number]; r: [number, number] } | null; face?: boolean; fade?: number };
// A hung painting that can come alive. x,y = centre in inches; w,h in inches. arms are hand offsets in units of half-width from the frame side.
export const Art: React.FC<{ img: string; x: number; y: number; w: number; h: number; z?: number; rz?: number; ry?: number; rx?: number; frame?: string } & Talk> = ({ img, x, y, w, h, z = 2, rz = 0, ry = 0, rx = 0, frame = '#4a2f1e', amp = 0, look = [0, 0], brow = 0, lid = 0, shades, arms, face = true, fade = 0 }) => {
	const tex = useTexture(staticFile(`talk/${img}.jpg`));
	tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
	const bw = Math.max(0.7, Math.min(2.4, w * 0.045)); // frame bar, inches
	const W = u(w), H = u(h), b = u(bw), d = u(Math.max(1.4, bw * 1.1));
	const jaw = face ? amp * H * 0.16 : 0;
	const s = Math.min(W, H);
	const bar = (sx: number, sy: number, px: number, py: number, k: string) => (
		<mesh key={k} position={[px, py, 0]} castShadow receiveShadow><boxGeometry args={[sx, sy, d]} /><meshStandardMaterial color={frame} roughness={0.45} /></mesh>
	);
	return (
		<group position={[u(x), u(y), u(z) + d / 2]} rotation={[rx, ry, rz]} scale={[1 - amp * 0.03, 1 + amp * 0.05, 1]}>
			<mesh receiveShadow castShadow>
				<planeGeometry args={[W, H]} />
				<meshStandardMaterial map={tex} bumpMap={tex} bumpScale={2.2} roughness={0.62} />
			</mesh>
			{fade > 0 && <mesh position={[0, 0, 0.012]}><planeGeometry args={[W, H]} /><meshBasicMaterial color="#efe6d2" transparent opacity={fade * 0.78} /></mesh>}
			{bar(W + 2 * b, b, 0, H / 2 + b / 2, 't')}
			{bar(b, H, -W / 2 - b / 2, 0, 'l')}
			{bar(b, H, W / 2 + b / 2, 0, 'r')}
			{/* bottom rail is the jaw */}
			{jaw > 0.002 && (
				<group>
					<mesh position={[0, -H / 2 - jaw / 2, -d * 0.2]}><boxGeometry args={[W * 0.96, jaw, d * 0.3]} /><meshBasicMaterial color="#3a0d0d" /></mesh>
					<mesh position={[0, -H / 2 - jaw * 0.98, 0]} scale={[1, 0.55, 0.5]}><sphereGeometry args={[Math.min(W * 0.2, jaw * 1.1), 18, 12]} /><meshStandardMaterial color="#d4537e" roughness={0.4} /></mesh>
				</group>
			)}
			{bar(W + 2 * b, b, 0, -H / 2 - b / 2 - jaw, 'b')}
			{face && <Eyes y={H / 2 + b + s * 0.085} z={d * 0.3} r={s * 0.105} gap={s * 0.125} look={look} brow={brow} lid={lid} shades={shades} />}
			{face && arms && ([-1, 1] as const).map((k) => {
				const a = k < 0 ? arms.l : arms.r; const fx = k * (W / 2 + b);
				const hand: V3 = [fx + k * a[0] * s * 0.5, a[1] * s * 0.5, d * 1.6];
				return <Arm key={k} from={[fx, -H * 0.12, 0]} elbow={[fx + k * s * 0.34, (hand[1] - H * 0.12) / 2 - s * 0.16, d * 1.2]} hand={hand} r={s * 0.018} />;
			})}
		</group>
	);
};

export const Sofa: React.FC<{ x?: number; z?: number; w?: number; c?: string; pillow?: string; eyes?: { look: [number, number]; brow: number; amt: number } | null; ry?: number }> = ({ x = 0, z = 20, w = 72, c = '#e6dccb', pillow = '#d85a30', eyes, ry = 0 }) => {
	const n = w > 50 ? 2 : 1, cw = (w - 14) / n;
	return (
		<group position={[u(x), 0, u(z)]} rotation={[0, ry, 0]}>
			<B s={[w, 9, 34]} p={[0, 9, 0]} c={c} r={2} />
			<B s={[w - 6, 22, 9]} p={[0, 22, -13]} c={c} r={3} />
			<B s={[8, 19, 34]} p={[-w / 2 + 4, 14, 0]} c={c} r={3} />
			<B s={[8, 19, 34]} p={[w / 2 - 4, 14, 0]} c={c} r={3} />
			{Array.from({ length: n }).map((_, i) => <B key={i} s={[cw - 0.6, 6, 25]} p={[-w / 2 + 7 + cw * (i + 0.5), 16, 3]} c={c} r={2.4} />)}
			{[-1, 1].map((s) => [-1, 1].map((q) => <B key={`${s}${q}`} s={[2, 5, 2]} p={[s * (w / 2 - 5), 2.5, q * 13]} c="#4a2f1e" />))}
			<B s={[14, 14, 5]} p={[-w / 2 + 16, 25, -4]} c={pillow} r={2.2} rot={[-0.25, 0.1, 0.12]} />
			{n > 1 && <B s={[14, 14, 5]} p={[w / 2 - 16, 25, -4]} c="#1d6e60" r={2.2} rot={[-0.25, -0.1, -0.1]} />}
			{eyes && eyes.amt > 0 && <group position={[0, u(33) - (1 - eyes.amt) * 1.2, u(-8)]}><Eyes y={0} z={0} r={0.5} gap={0.62} look={eyes.look} brow={eyes.brow} /></group>}
		</group>
	);
};
export const Plant: React.FC<{ x: number; z: number; h?: number; sway?: number }> = ({ x, z, h = 52, sway = 0 }) => { const bp = useContext(Mode) === 'blueprint'; return (
	<group position={[u(x), 0, u(z)]}>
		<Cyl rt={8} rb={6} h={14} p={[0, 7, 0]} c="#c98a62" />
		{Array.from({ length: 11 }).map((_, i) => {
			const a = i * 2.4, t = 0.35 + ((i * 37) % 60) / 100, L = h * (0.55 + ((i * 53) % 45) / 100);
			return (
				<group key={i} position={[0, u(13), 0]} rotation={[0, a, 0]}>
					<group rotation={[0, 0, -t + sway * 0.03]}>
						<mesh position={[0, u(L) * 0.55, 0]} scale={[0.42, 1, 0.07]} castShadow><sphereGeometry args={[u(L) * 0.42, 14, 10]} />{bp ? <meshBasicMaterial color="#9fc0f0" wireframe /> : <meshStandardMaterial color={['#2f6b4a', '#3f8258', '#265a41'][i % 3]} roughness={0.6} />}</mesh>
					</group>
				</group>
			);
		})}
	</group>
); };
export const Lamp: React.FC<{ x: number; z: number; on?: number }> = ({ x, z, on = 1 }) => (
	<group>
		<Cyl rt={6} rb={7} h={1.4} p={[x, 0.7, z]} c="#c8a870" metal={0.7} rough={0.3} />
		<Cyl rt={0.6} rb={0.6} h={54} p={[x, 28, z]} c="#c8a870" metal={0.7} rough={0.3} />
		<Cyl rt={6} rb={10} h={12} p={[x, 58, z]} c="#ffe2ae" glow={0.75 * on} open />
	</group>
);
export const Fan: React.FC<{ x: number; z: number; a: number }> = ({ x, z, a }) => (
	<group position={[u(x), u(97), u(z)]}>
		<Cyl rt={0.7} rb={0.7} h={12} p={[0, 5, 0]} c="#4a2f1e" />
		<Cyl rt={4} rb={3.2} h={4} p={[0, -1, 0]} c="#c8a870" metal={0.6} rough={0.35} />
		<group rotation={[0, a, 0]}>{[0, 1, 2, 3].map((i) => <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}><B s={[23, 0.6, 5]} p={[14, 0, 0]} c="#6b4a35" rot={[0.16, 0, 0]} /></group>)}</group>
	</group>
);
export const Table: React.FC<{ x?: number; z: number; w: number; d: number; h: number; c?: string }> = ({ x = 0, z, w, d, h, c = '#6b4430' }) => (
	<group>
		<B s={[w, 2.4, d]} p={[x, h - 1.2, z]} c={c} r={0.6} rough={0.5} />
		{[-1, 1].map((s) => [-1, 1].map((q) => <B key={`${s}${q}`} s={[2.2, h - 2.4, 2.2]} p={[x + s * (w / 2 - 3), (h - 2.4) / 2, z + q * (d / 2 - 2.4)]} c={c} />))}
	</group>
);
const Vase: React.FC<{ x: number; y: number; z: number; c?: string; s?: number }> = ({ x, y, z, c = '#e8dfd0', s = 1 }) => (
	<group>
		<Cyl rt={1.6 * s} rb={3.4 * s} h={4 * s} p={[x, y + 7 * s, z]} c={c} /><Cyl rt={3.4 * s} rb={2.2 * s} h={5 * s} p={[x, y + 2.5 * s, z]} c={c} />
		{[-0.4, -0.1, 0.25, 0.5].map((r, i) => <Cyl key={i} rt={0.15} rb={0.25} h={15 * s} p={[x + r * 7 * s, y + 15 * s, z]} c="#7a8a5a" rot={[0, 0, -r]} />)}
	</group>
);
const Chair: React.FC<{ x: number; z: number; ry: number; c?: string }> = ({ x, z, ry, c = '#c8a870' }) => (
	<group position={[u(x), 0, u(z)]} rotation={[0, ry, 0]}>
		<B s={[17, 3, 17]} p={[0, 17.5, 0]} c={c} r={1.2} /><B s={[17, 17, 2]} p={[0, 28, -8]} c={c} r={1} rot={[-0.1, 0, 0]} />
		{[-1, 1].map((s) => [-1, 1].map((q) => <B key={`${s}${q}`} s={[1.4, 16, 1.4]} p={[s * 7, 8, q * 7]} c="#3a2416" />))}
	</group>
);

const Shell: React.FC<{ wall: string; hide?: string; floor?: string; windowSun?: number; accent?: string }> = ({ wall, hide = '', windowSun, accent }) => {
	const mode = useContext(Mode);
	const [wood, plaster] = useTexture([staticFile('talk/tex/wood.jpg'), staticFile('talk/tex/plaster.jpg')]);
	wood.colorSpace = THREE.SRGBColorSpace; wood.anisotropy = 8;
	const { w, h, d } = ROOM, t = 4;
	const side = accent ?? wall;
	return (
		<group>
			<B s={[w + 2 * t, t, d]} p={[0, -t / 2, d / 2]} c={mode === 'real' ? '#ffffff' : BP} map={wood} rough={0.55} />
			<B s={[w + 2 * t, h, t]} p={[0, h / 2, -t / 2]} c={wall} bump={plaster} rough={0.95} />
			{!hide.includes('C') && <B s={[w + 2 * t, t, d]} p={[0, h + t / 2, d / 2]} c="#f3ebdd" />}
			{!hide.includes('R') && <B s={[t, h, d]} p={[w / 2 + t / 2, h / 2, d / 2]} c={side} rough={0.95} />}
			{!hide.includes('L') && (windowSun === undefined ? <B s={[t, h, d]} p={[-w / 2 - t / 2, h / 2, d / 2]} c={side} rough={0.95} /> : (
				<group>
					{/* wall with a real hole, so the sun genuinely comes through */}
					<B s={[t, 26, d]} p={[-w / 2 - t / 2, 13, d / 2]} c={side} /><B s={[t, 12, d]} p={[-w / 2 - t / 2, h - 6, d / 2]} c={side} />
					<B s={[t, h - 38, 14]} p={[-w / 2 - t / 2, 61, 7]} c={side} /><B s={[t, h - 38, d - 74]} p={[-w / 2 - t / 2, 61, 74 + (d - 74) / 2]} c={side} />
					<B s={[2, h - 38, 2]} p={[-w / 2 - 1, 61, 44]} c="#fbf6ea" /><B s={[2, 2, 60]} p={[-w / 2 - 1, 61, 44]} c="#fbf6ea" />
					<B s={[6, 2.5, 64]} p={[-w / 2 + 2, 25, 44]} c="#fbf6ea" />
					<mesh position={[u(-w / 2 - 30), u(62), u(44)]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[14, 12]} /><meshBasicMaterial color="#fff3cf" /></mesh>
				</group>
			))}
			<B s={[w, 5, 1.4]} p={[0, 2.5, 0.7]} c="#f3ebdd" />
		</group>
	);
};
const Rug: React.FC<{ w: number; d: number; z: number; x?: number }> = ({ w, d, z, x = 0 }) => {
	const rug = useTexture(staticFile('talk/tex/rug.jpg')); rug.colorSpace = THREE.SRGBColorSpace;
	return <B s={[w, 0.6, d]} p={[x, 0.3, z]} c="#ffffff" map={rug} rough={1} />;
};

export type RoomProps = { t: number; art: React.ReactNode; hide?: string; mode?: 'real' | 'blueprint'; lit?: number; cheap?: boolean; sofaEyes?: { look: [number, number]; brow: number; amt: number } | null; front?: boolean; spotA?: { x: number; y: number; on: number; K?: string; z?: number } };
const Spot: React.FC<{ from: V3; to: V3; k: number; angle?: number; c?: string; shadow?: boolean; pen?: number; size?: number; decay?: number }> = ({ from, to, k, angle = 0.6, c = '#fff1dc', shadow = true, pen = 0.7, size = 1024, decay = 0 }) => {
	const target = useMemo(() => new THREE.Object3D(), []);
	target.position.set(u(to[0]), u(to[1]), u(to[2]));
	return (
		<>
			<primitive object={target} />
			<spotLight position={[u(from[0]), u(from[1]), u(from[2])]} target={target} intensity={k} angle={angle} penumbra={pen} decay={decay} color={c} castShadow={shadow} shadow-mapSize={[size, size]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={4} />
		</>
	);
};
export { Spot };

const Lights: React.FC<{ amb: number; key_: number; c?: string; cheap?: boolean }> = ({ amb, key_, c = '#fff0da', cheap }) => (
	<>
		<hemisphereLight args={['#fff6e6', '#ead3b4', amb]} />
		<Spot from={[50, 104, 150]} to={[-8, 40, 0]} k={key_} angle={0.75} c={c} size={cheap ? 512 : 1024} />
	</>
);

export const Living: React.FC<RoomProps> = ({ t, art, hide, mode = 'real', lit = 1, sofaEyes, cheap }) => (
	<Mode.Provider value={mode}>
		<Shell wall="#c08a6e" hide={hide} />
		{mode === 'blueprint' && <><hemisphereLight args={['#fff', '#cfdcf5', 2.2]} /><directionalLight position={[4, 12, 14]} intensity={1.4} /></>}
		{mode === 'real' && !cheap && <Lights amb={1.35 * lit} key_={2.3 * lit} />}
		<Sofa eyes={sofaEyes} />
		<Rug w={100} d={56} z={62} />
		<Table w={40} d={20} h={15} z={62} />
		<Cyl rt={5} rb={3} h={3} p={[-6, 16.5, 62]} c="#1d9e75" />
		<B s={[10, 1.4, 7]} p={[9, 15.7, 60]} c="#d85a30" /><B s={[9, 1.2, 6.4]} p={[9.4, 17, 60]} c="#e8dfd0" rot={[0, 0.2, 0]} />
		<Lamp x={56} z={14} /><Plant x={-56} z={16} sway={Math.sin(t * 0.04)} />
		<Fan x={-34} z={44} a={t * 0.33} />
		{art}
	</Mode.Provider>
);
export const Hall: React.FC<RoomProps> = ({ art, hide, mode = 'real', lit = 1, cheap, t }) => (
	<Mode.Provider value={mode}>
		<Shell wall="#e3cfae" hide={hide} accent="#d9c09a" />
		{mode === 'real' && !cheap && <Lights amb={1.5 * lit} key_={2.1 * lit} />}
		<Table w={54} d={15} h={30} z={9} c="#7a4e34" />
		<Vase x={-19} y={30} z={9} c="#1d9e75" />
		<Cyl rt={4.5} rb={2.5} h={2.6} p={[17, 31.3, 9]} c="#c8a870" metal={0.5} rough={0.35} />
		<Rug w={84} d={34} z={52} /><Plant x={58} z={18} h={58} sway={Math.sin(t * 0.05)} />
		<Cyl rt={7} rb={7} h={16} p={[-54, 8, 16]} c="#d85a30" />
		{art}
	</Mode.Provider>
);
export const Dining: React.FC<RoomProps> = ({ art, hide, mode = 'real', lit = 0, cheap, front = true, spotA }) => (
	<Mode.Provider value={mode}>
		<Shell wall="#3f6660" hide={hide} />
		{mode === 'real' && !cheap && <hemisphereLight args={['#a9c0dc', '#4a4a48', 0.16 + 1.5 * lit]} />}
		{mode === 'real' && !cheap && lit > 0 && <Spot from={[50, 104, 150]} to={[-8, 40, 0]} k={1.0 * lit} angle={0.75} />}
		<B s={[78, 28, 17]} p={[0, 17, 10]} c="#7a4e34" r={0.8} rough={0.5} />
		{[-1, 0, 1].map((k) => <B key={k} s={[24, 22, 0.6]} p={[k * 25.6, 17, 18.8]} c="#8a5b3e" />)}
		<Vase x={-32} y={31} z={9} c="#d85a30" />
		<Cyl rt={1.2} rb={1.2} h={9} p={[30, 35.5, 9]} c="#e8dfd0" /><Cyl rt={1.2} rb={1.2} h={6} p={[34, 34, 9]} c="#e8dfd0" />
		{front && <><Table w={64} d={34} h={29} z={70} c="#6b4430" /><Chair x={-18} z={48} ry={0} /><Chair x={18} z={48} ry={0} /><Cyl rt={6} rb={3} h={3} p={[0, 30.5, 70]} c="#c8a870" metal={0.5} rough={0.3} /></>}
		{/* ceiling spotlight fixture, aimed at the art centre: 30° from vertical */}
		{spotA && (
			<group position={[u(spotA.x), u(106), u(spotA.z ?? 29.4)]} rotation={[Math.PI / 6, 0, 0]}><Cyl rt={2} rb={2.6} h={7} p={[0, -3, 0]} c="#17120d" /><Cyl rt={2.2} rb={2.2} h={0.5} p={[0, -6.8, 0]} c="#ffe2a8" glow={spotA.on * 1.4} /></group>
		)}
		{spotA && spotA.on > 0 && mode === 'real' && !cheap && <Spot from={[spotA.x, 104, 31]} to={[spotA.x, spotA.y, 0]} k={5.2 * spotA.on} angle={0.62} c="#ffd9a0" pen={0.8} />}
		{art}
	</Mode.Provider>
);
export const SunRoom: React.FC<RoomProps & { sun?: number }> = ({ art, hide, mode = 'real', lit = 1, cheap, sun = 1, t }) => (
	<Mode.Provider value={mode}>
		<Shell wall="#dfc48e" hide={hide} windowSun={sun} accent="#d3b67e" />
		{mode === 'real' && !cheap && <hemisphereLight args={['#fff3d6', '#ead3b4', 1.25 * lit]} />}
		{mode === 'real' && !cheap && sun > 0 && <Spot from={[-190, 128, 118]} to={[-14, 50, 0]} k={7.5 * sun} angle={0.42} c="#ffd98a" pen={0.1} size={2048} />}
		<Sofa x={30} z={34} w={34} c="#8a9a78" pillow="#e8dfd0" ry={-0.5} />
		<Table x={-26} z={12} w={20} d={14} h={24} c="#7a4e34" /><Vase x={-26} y={24} z={12} s={0.8} c="#d4537e" />
		<Rug w={76} d={44} z={62} x={4} /><Plant x={-56} z={98} h={44} sway={Math.sin(t * 0.05)} />
		{art}
	</Mode.Provider>
);
// roof + shell trim for the dollhouse
export const Roof: React.FC<{ y: number }> = ({ y }) => {
	const geo = useMemo(() => {
		const s = new THREE.Shape(); s.moveTo(-17, 0); s.lineTo(0, 7.6); s.lineTo(17, 0); s.closePath();
		return new THREE.ExtrudeGeometry(s, { depth: 12.6, bevelEnabled: false });
	}, []);
	return (
		<group position={[0, y, -0.4]}>
			<mesh geometry={geo} castShadow><meshStandardMaterial color="#b5482a" roughness={0.8} /></mesh>
			{[1, 2, 3, 4].map((i) => <mesh key={i} position={[0, i * 1.42, 12.75]}><boxGeometry args={[(1 - (i * 1.42) / 7.6) * 33.4, 0.16, 0.12]} /><meshStandardMaterial color="#8f3519" /></mesh>)}
			<mesh position={[0, 2.9, 12.8]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.5, 1.5, 0.3, 32]} /><meshStandardMaterial color="#ffe2ae" emissive="#ffd27a" emissiveIntensity={0.7} /></mesh>
		</group>
	);
};
