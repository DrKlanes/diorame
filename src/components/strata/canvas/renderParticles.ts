import { BASE_DEPTH_STEP } from '../../../constants/layers';
import type { Projection } from './transformPoint';
import { seededRandom, PARTICLES_SEED } from '../../../utils/seededRandom';

/**
 * Particle shape used by the cinematic-mode particle field. Mirrors the
 * inline type held by particlesRef in StrataCanvas (L120). Declared here
 * rather than imported because no shared definition exists; if a shared
 * type is introduced later, swap to that import.
 */
export type Particle = {
	x: number;
	y: number;
	z: number;
	r: number;
	a: number;
	vx: number;
	vy: number;
	shade: number;
	rotation: number;
	rotationSpeed: number;
	strokeShape: { x: number; y: number }[];
};

/**
 * The particle field (moved out of StrataCanvas's init effect, v3.28.5), under a fixed seed: the live field starts the
 * same on every opening, and a GIF / PNG-sequence export starts from a fresh copy, so its frame i is always the same.
 */
export const createParticles = (count: number): Particle[] => {
	const random = seededRandom(PARTICLES_SEED);
	return Array.from({ length: count }).map(() => {
		const shade = random();
		const points = 4 + Math.floor(shade * 3);
		const strokeShape: { x: number; y: number }[] = [];
		const seed = random();
		for (let i = 0; i < points; i++) {
			const angle = (i / points) * Math.PI * 2;
			const radius = 0.5 + (Math.sin(seed * 100 + i) * 0.5 + 0.5) * 1.5;
			const x = Math.cos(angle) * radius;
			const y = Math.sin(angle) * radius * 0.4;
			strokeShape.push({ x, y });
		}

		return {
			x: (random() - 0.5) * 3000,
			y: (random() - 0.5) * 2000,
			z: (random()) * -2500,
			r: random() * 7 + 2.5,
			a: random() * 0.5 + 0.1,
			vx: (random() - 0.5) * 0.45, // Slightly faster (was 0.35)
			vy: (random() - 0.5) * 0.45, // Slightly faster (was 0.35)
			shade,
			rotation: random() * Math.PI * 2,
			rotationSpeed: (random() - 0.5) * 0.02, // Slightly faster rotation (was 0.015)
			strokeShape
		};
	});
};

export type RenderParticlesOpts = {
	z: number;
	intensity: number;
	type: 'circle' | 'square' | 'stroke';
	/** Scale of every particle's radius; 1 = the original size (exact: x * 1 leaves the pixels as they were). */
	size: number;
};

/**
 * Renders particles for one layer of the layer loop. Mutates the
 * particles array IN PLACE: each particle's x, y, rotation are
 * advanced by their velocity once per call. Since this is called
 * once per layer in the renderZs.forEach, particles with N visible
 * layers advance N steps per frame — this is the existing intentional
 * behavior and MUST be preserved.
 *
 * Particles wraparound at |x| > 1500 and |y| > 1000.
 *
 * Only paints a particle when its z falls within the current layer's
 * z range AND its projected opacity is > 0.01.
 *
 * @param layerCtx       Canvas 2D context for this layer
 * @param particles      MUTABLE array of particles (particlesRef.current)
 * @param transformPoint The closure (x, y) => Projection for this layer
 * @param opts           { z (current layer Z), intensity (0-1), type }
 * @returns              true if any particle was painted (caller uses to set hasContent)
 */
export const renderParticles = (
	layerCtx: CanvasRenderingContext2D,
	particles: Particle[],
	transformPoint: (x: number, y: number) => Projection,
	opts: RenderParticlesOpts,
): boolean => {
	let hasContent = false;
	const pIntensity = opts.intensity;
	const pType = opts.type;
	const pSize = opts.size;
	particles.forEach(p => {
		p.x += p.vx; p.y += p.vy; p.rotation += p.rotationSpeed;
		if (p.x > 1500) p.x = -1500; else if (p.x < -1500) p.x = 1500;
		if (p.y > 1000) p.y = -1000; else if (p.y < -1000) p.y = 1000;

		if (p.z <= opts.z + 50 && p.z > opts.z - BASE_DEPTH_STEP + 50) {
			// Reuse projection logic
			const proj = transformPoint(p.x, p.y); // Particles share layer Z roughly
			if (proj.opacity > 0.01) {
				const alpha = Math.min(1, (pIntensity * 1.5) * proj.opacity);
				const colorVal = p.shade < 0.5 ? Math.floor(p.shade * 120) : 195 + Math.floor((p.shade - 0.5) * 120);
				layerCtx.fillStyle = `rgba(${colorVal}, ${colorVal}, ${colorVal}, ${alpha})`;

				if (pType === 'circle') {
					layerCtx.beginPath();
					layerCtx.arc(proj.x, proj.y, p.r * pSize * proj.scale, 0, Math.PI * 2);
					layerCtx.fill();
				} else {
					layerCtx.save();
					layerCtx.translate(proj.x, proj.y);
					layerCtx.rotate(p.rotation);
					if (pType === 'square') {
						const s = p.r * pSize * proj.scale * 2;
						layerCtx.fillRect(-s/2, -s/2, s, s);
					} else {
						const s = p.r * pSize * proj.scale;
						layerCtx.beginPath();
						if (p.strokeShape.length) {
							layerCtx.moveTo(p.strokeShape[0].x * s, p.strokeShape[0].y * s);
							for(let i=1; i<p.strokeShape.length; i++) layerCtx.lineTo(p.strokeShape[i].x * s, p.strokeShape[i].y * s);
						}
						layerCtx.fill();
					}
					layerCtx.restore();
				}
				hasContent = true;
			}
		}
	});
	return hasContent;
};
