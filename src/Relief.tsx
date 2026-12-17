// Relief light (from VOX-04): a height map lit per frame by a real point light (the "torch"),
// using native SVG lighting filters (feDiffuseLighting / feSpecularLighting) — the same
// gradient → normal → N·L physics as Fluid Paint's painting.frag, without WebGL.
// Fairness rule (spec §4.3): the "flat print" is the SAME element with surfaceScale = 0,
// so light only changes brightness there and no ridge can catch it.
import React from 'react';
import { Img, staticFile } from 'remotion';

export type Torch = { x: number; y: number; z: number }; // in the image's own pixel space

export const Relief: React.FC<{
	id: string;
	color: string; // albedo image (repo path under public/)
	height: string; // greyscale height map, same pixel size
	w: number; // native pixel size of both images
	h: number;
	torch: Torch;
	relief: number; // surfaceScale; 0 = flat print
	spec?: number; // specular strength 0..1
	ambient?: number;
	gain?: number; // exposure match: a bumpy surface averages less N·L than a flat one
	warm?: string; // light colour
	style?: React.CSSProperties; // placement / camera transform of the whole plate
}> = ({ id, color, height, w, h, torch, relief, spec = 0.35, ambient = 0.16, gain = 1, warm = '#fff1dc', style }) => {
	const fid = `rl-${id}`;
	const sid = `rs-${id}`;
	const img: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: w, height: h };
	return (
		<div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', overflow: 'hidden', ...style }}>
			<svg width={0} height={0} style={{ position: 'absolute' }}>
				<defs>
					<filter id={fid} x={0} y={0} width={w} height={h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
						<feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="hgt" />
						<feDiffuseLighting in="hgt" surfaceScale={Math.max(relief, 0.001)} diffuseConstant={1} lightingColor={warm} result="dif">
							<fePointLight x={torch.x} y={torch.y} z={torch.z} />
						</feDiffuseLighting>
						{/* ambient lift so the unlit side is dark, not black */}
						<feComposite in="dif" in2="dif" operator="arithmetic" k1={0} k2={(1 - ambient) * gain} k3={0} k4={ambient} />
					</filter>
					<filter id={sid} x={0} y={0} width={w} height={h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
						<feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="hgt" />
						<feSpecularLighting in="hgt" surfaceScale={Math.max(relief, 0.001)} specularConstant={1} specularExponent={24} lightingColor="#ffffff" result="spc">
							<fePointLight x={torch.x} y={torch.y} z={torch.z} />
						</feSpecularLighting>
						<feComposite in="spc" in2="SourceGraphic" operator="in" />
					</filter>
				</defs>
			</svg>
			<Img src={staticFile(color)} style={img} />
			<Img src={staticFile(height)} style={{ ...img, filter: `url(#${fid})`, mixBlendMode: 'multiply' }} />
			{spec > 0 && <Img src={staticFile(height)} style={{ ...img, filter: `url(#${sid})`, mixBlendMode: 'screen', opacity: spec }} />}
		</div>
	);
};

/** Torch sweeping left→right across a plate of width w (motion always L→R, spec motion-carry rule). */
export const sweep = (p: number, w: number, h: number, z: number, yFrac = 0.42): Torch => ({
	x: -0.25 * w + p * 1.5 * w,
	y: h * yFrac,
	z,
});
