import { inkGap, inkSamples } from './inkSamples';
import { keptFor } from './keptLines';
import type { Shape } from '../types/strataTypes';

export const generateTaperedStroke = (points: {x:number, y:number}[], maxThickness: number = 20) => {
    if (points.length < 2) return points;

    const leftSide: {x:number, y:number}[] = [];
    const rightSide: {x:number, y:number}[] = [];
    const totalLength = points.length;

    for (let i = 0; i < totalLength; i++) {
        const curr = points[i];
        let dirX = 0, dirY = 0;
        if (i === 0) {
            const next = points[i + 1];
            dirX = next.x - curr.x;
            dirY = next.y - curr.y;
        } else if (i === totalLength - 1) {
            const prev = points[i - 1];
            dirX = curr.x - prev.x;
            dirY = curr.y - prev.y;
        } else {
            const prev = points[i - 1];
            const next = points[i + 1];
            dirX = next.x - prev.x;
            dirY = next.y - prev.y;
        }

        const len = Math.hypot(dirX, dirY);
        if (len === 0) continue;
        const normX = -dirY / len;
        const normY = dirX / len;

        // Tapering logic
        // 0 -> 1 -> 0 based on progress
        const t = i / (totalLength - 1);
        const thicknessFactor = Math.sin(t * Math.PI); // Simple sine arch
        const halfWidth = (maxThickness / 2) * thicknessFactor;

        leftSide.push({
            x: curr.x + normX * halfWidth,
            y: curr.y + normY * halfWidth
        });
        rightSide.push({
            x: curr.x - normX * halfWidth,
            y: curr.y - normY * halfWidth
        });
    }

    // Combine: Left side forward, Right side reversed
    return [...leftSide, ...rightSide.reverse()];
};

export const generateUniformStroke = (points: {x:number, y:number}[], thickness: number = 20) => {
    if (points.length < 2) return points;

    // Step 1: Densify the input points to ensure consistent width
    // This is crucial for fast strokes with few sample points
    const densifiedPoints: {x:number, y:number}[] = [];
    const targetSegmentLength = Math.max(thickness / 4, 2); // Adaptive based on thickness

    for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i];
        const p2 = points[i + 1];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy);

        densifiedPoints.push(p1);

        // Insert intermediate points if segment is too long
        if (dist > targetSegmentLength) {
            const numSegments = Math.ceil(dist / targetSegmentLength);
            for (let j = 1; j < numSegments; j++) {
                const t = j / numSegments;
                densifiedPoints.push({
                    x: p1.x + dx * t,
                    y: p1.y + dy * t
                });
            }
        }
    }
    densifiedPoints.push(points[points.length - 1]);

    // Step 2: Apply aggressive smoothing using weighted averaging (multiple passes)
    // This creates smooth curves while maintaining point density for uniform width
    let smoothedSpine = [...densifiedPoints];
    const smoothingPasses = 3; // Multiple passes for smoother curves
    const smoothingWeight = 0.3; // How much to blend with neighbors

    for (let pass = 0; pass < smoothingPasses; pass++) {
        const tempSpine: {x:number, y:number}[] = [];

        for (let i = 0; i < smoothedSpine.length; i++) {
            if (i === 0 || i === smoothedSpine.length - 1) {
                // Keep endpoints as-is
                tempSpine.push(smoothedSpine[i]);
            } else {
                // Weighted average with neighbors
                const prev = smoothedSpine[i - 1];
                const curr = smoothedSpine[i];
                const next = smoothedSpine[i + 1];

                tempSpine.push({
                    x: curr.x * (1 - smoothingWeight) + (prev.x + next.x) * smoothingWeight * 0.5,
                    y: curr.y * (1 - smoothingWeight) + (prev.y + next.y) * smoothingWeight * 0.5
                });
            }
        }
        smoothedSpine = tempSpine;
    }

    // Step 3: Generate stroke outline with consistent perpendiculars
    const leftSide: {x:number, y:number}[] = [];
    const rightSide: {x:number, y:number}[] = [];
    const totalLength = smoothedSpine.length;
    const halfWidth = thickness / 2;

    for (let i = 0; i < totalLength; i++) {
        const curr = smoothedSpine[i];
        let dirX = 0, dirY = 0;

        if (i === 0 && totalLength > 1) {
            const next = smoothedSpine[i + 1];
            dirX = next.x - curr.x;
            dirY = next.y - curr.y;
        } else if (i > 0) {
            const prev = smoothedSpine[i - 1];
            dirX = curr.x - prev.x;
            dirY = curr.y - prev.y;
        }

        const len = Math.hypot(dirX, dirY);
        if (len === 0) continue;

        const normX = -dirY / len;
        const normY = dirX / len;

        leftSide.push({
            x: curr.x + normX * halfWidth,
            y: curr.y + normY * halfWidth
        });
        rightSide.push({
            x: curr.x - normX * halfWidth,
            y: curr.y - normY * halfWidth
        });
    }

    return [...leftSide, ...rightSide.reverse()];
};

// ---- Deterministic noise helpers for INK stroke ----
const _hashU32 = (n: number): number => {
    n = (n + 0x9e3779b9) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return (n ^ (n >>> 16)) >>> 0;
};
const _noise2 = (seed: number, i: number): number => {
	return (_hashU32(seed ^ (i * 2654435761)) / 0xffffffff) * 2 - 1;
};
/** Smooth noise (smoothstep) along a line: its points fall many together between the same two values, which are worked out once. */
const _noiseAlong = (seed: number): ((x: number) => number) => {
	let at = NaN, a = 0, b = 0;
	return x => {
		const ix = Math.floor(x);
		if (ix !== at) { a = _noise2(seed, ix); b = _noise2(seed, ix + 1); at = ix; }
		const fx = x - ix, t = fx * fx * (3 - 2 * fx);
		return a + (b - a) * t;
	};
};
const _spineSeed = (pts: {x:number,y:number}[]): number => {
    if (pts.length === 0) return 0;
    const a = pts[0], b = pts[Math.min(1, pts.length - 1)], c = pts[pts.length - 1];
    return _hashU32(Math.round(a.x*100) ^ Math.round(a.y*73) ^ Math.round(b.x*51) ^ Math.round(c.y*37) ^ (pts.length*7919));
};
// Point at u ∈ [0,1] of the centripetal Catmull-Rom span p1→p2 (Barry–Goldman). A missing or
// coincident neighbour is replaced by the reflection of the other end (2·p1 − p2), so the knot
// intervals are never zero. Centripetal: no cusps or loops at sharp turns.
const _crCentripetal = (p0: {x:number,y:number} | undefined, p1: {x:number,y:number}, p2: {x:number,y:number}, p3: {x:number,y:number} | undefined, u: number) => {
	const d12 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
	if (!p0 || Math.hypot(p1.x - p0.x, p1.y - p0.y) < 1e-6) p0 = { x: 2*p1.x - p2.x, y: 2*p1.y - p2.y };
	if (!p3 || Math.hypot(p3.x - p2.x, p3.y - p2.y) < 1e-6) p3 = { x: 2*p2.x - p1.x, y: 2*p2.y - p1.y };
	const t1 = Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y));
	const t2 = t1 + Math.sqrt(d12);
	const t3 = t2 + Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y));
	const t = t1 + (t2 - t1) * u;
	const lerp = (a: {x:number,y:number}, b: {x:number,y:number}, ta: number, tb: number) => {
		const k = (t - ta) / (tb - ta);
		return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
	};
	const a1 = lerp(p0, p1, 0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3);
	const b1 = lerp(a1, a2, 0, t2), b2 = lerp(a2, a3, t1, t3);
	return lerp(b1, b2, t1, t2);
};
// Densify: the in-between points of a long span lie on the curve through the ORIGINAL
// points, not on the chord — a fast stroke's sparse samples used to come out as straight facets
// that the (deliberately light) smoothing below cannot round. Same segLen, same count per span:
// spans ≤ segLen get nothing inserted, so slow strokes stay byte-identical.
// `at`, when given, receives where along the original points each one is: 2.5 = half way from the third to the fourth.
const _inkDensify = (pts: {x:number,y:number}[], segLen: number, at?: number[]) => {
    const out: {x:number,y:number}[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i], p2 = pts[i+1];
        const dx = p2.x - p1.x, dy = p2.y - p1.y, d = Math.hypot(dx, dy);
        out.push(p1);
        at?.push(i);
        if (d > segLen) { const n = Math.ceil(d / segLen); for (let j = 1; j < n; j++) { out.push(_crCentripetal(pts[i-1], p1, p2, pts[i+2], j / n)); at?.push(i + j / n); } }
    }
    out.push(pts[pts.length - 1]);
    at?.push(pts.length - 1);
    return out;
};
const _inkSmoothPass = (pts: {x:number,y:number}[], w: number) => {
    const out: {x:number,y:number}[] = new Array(pts.length);
    out[0] = pts[0]; out[pts.length - 1] = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
        const prev = pts[i-1], curr = pts[i], next = pts[i+1];
        out[i] = { x: curr.x*(1-w) + (prev.x+next.x)*w*0.5, y: curr.y*(1-w) + (prev.y+next.y)*w*0.5 };
    }
    return out;
};

/** The longest step between two points of Ink's centre line. */
export const inkSegment = (thickness: number): number => Math.max(thickness / 5, 1.5);

/** The curve through the points, with no step longer than `step`. `at`: see _inkDensify. */
export const curveThrough = (points: {x:number,y:number}[], step: number, at?: number[]): {x:number,y:number}[] => _inkDensify(points, step, at);

/**
 * Ink's centre line before its wobble: the light smoothing Moisés takes as the reference. Uniforme and Fluido are drawn on
 * this same line (utils/strokeSmoothing.ts), so neither the weight nor the passes can change here (PROTECTED).
 */
export const inkCentreLine = (points: {x:number,y:number}[], thickness: number, at?: number[]): {x:number,y:number}[] => {
	let spine = _inkDensify(points, inkSegment(thickness), at);
	for (let p = 0; p < 3; p++) spine = _inkSmoothPass(spine, 0.3);
	return spine;
};

// The seed a stroke's noise is drawn with when it carries none of its own: a hash of its coordinates.
// A stroke stores it (Shape.inkSeed) so that moving, flipping or resizing it and then
// re-styling it gives the same pattern, not a new one.
export const inkSeedFor = (points: {x:number,y:number}[]): number => _spineSeed(points);

/**
 * A stretch of a longer stroke of Ink, made by itself as it comes out within the whole: its grain goes by point and its thick and
 * thin by length, both counted from the start of the stroke (canvas/growingStroke.ts).
 */
export type InkStretch = {
	/** The number of its first point in the centre line of the stroke. */
	first: number;
	/** One of its points, by number, and the length of the stroke up to it. Null: the stretch is the start of the stroke. */
	known: { node: number; arc: number } | null;
	/** Written: for the points of each side, their number (-1: one that a corner puts in) and the length up to them. */
	nodes: number[];
	arcs: number[];
};

/** `isPulled`: one step of a pull of the thickness, over points that nobody changes in place (utils/keptLines.ts). */
export const generateInkStroke = (points: {x:number,y:number}[], thickness: number = 20, inkSeed?: number, mirrored?: boolean, stretch?: InkStretch, isPulled?: boolean): {x:number,y:number}[] => {
	if (points.length < 2) return points;
	// A stroke flipped after it was drawn (Shape.inkMirrored). The noise is laid along the line's
	// normal, and a mirror turns the normal over: the same seed on the flipped spine would put the wobble and
	// the edge bumps on the other side. So it is drawn as the mirror image of its own mirror.
	if (mirrored) {
		const flipX = (p: {x:number,y:number}) => ({ x: -p.x, y: p.y });
		const flipped = isPulled ? keptFor(points, 'flip', () => points.map(flipX)) : points.map(flipX);
		return generateInkStroke(flipped, thickness, inkSeed ?? _spineSeed(points), false, undefined, isPulled).map(flipX);
	}
	const seed = inkSeed ?? _spineSeed(points), step = inkSegment(thickness);
	const centre = () => inkCentreLine(inkSamples(points, inkGap(step), stretch), thickness);
	const spine = isPulled ? keptFor(points, `ink ${step}`, centre).slice() : centre();
	// Path wobble — organic sway
	const wobbleAmp = thickness * 0.10;
	const wobbleFreq = 0.05, first = stretch?.first ?? 0;
	for (let i = 1; i < spine.length - 1; i++) {
		const prev = spine[i-1], next = spine[Math.min(i+1, spine.length-1)];
		const ddx = next.x - prev.x, ddy = next.y - prev.y;
		const len = Math.hypot(ddx, ddy);
		if (len === 0) continue;
		const nx = -ddy/len, ny = ddx/len;
		const n = _noise2(seed, Math.round((first+i)*wobbleFreq*1000)) + 0.5*_noise2(seed+9991, Math.round((first+i)*wobbleFreq*2000));
		spine[i] = { x: spine[i].x + nx*n*wobbleAmp, y: spine[i].y + ny*n*wobbleAmp };
	}
	return inkOutline(spine, thickness, seed, undefined, stretch, i => first + i);
};

/**
 * Ink's thick and thin, its edge bumps and its round ends around a line that is already as it must be. `turns`: for the points
 * that go round a corner, where its inner edge goes through (`side`: 1 left, -1 right). Moved along the normal like the rest, it
 * would come back on its own steps and leave a hole. `nodeOf`: the number of a point in the whole stroke, for `stretch`.
 */
export const inkOutline = (spine: {x:number,y:number}[], thickness: number, seed: number, turns?: readonly ({ side: number; pivot: {x:number,y:number} } | undefined)[], stretch?: InkStretch, nodeOf?: (i: number) => number): {x:number,y:number}[] => {
	// Cumulative arc-length
	const arcLen: number[] = new Array(spine.length);
	arcLen[0] = 0;
	for (let i = 1; i < spine.length; i++) { const adx = spine[i].x-spine[i-1].x, ady = spine[i].y-spine[i-1].y; arcLen[i] = arcLen[i-1]+Math.hypot(adx,ady); }
	if (stretch?.known) {
		const { node, arc } = stretch.known, from = arc - arcLen[spine.findIndex((_, i) => nodeOf!(i) === node)];
		for (let i = 0; i < arcLen.length; i++) arcLen[i] += from;
	}
	const halfBase = thickness / 2;
	const wide = _noiseAlong(seed+4441), wider = _noiseAlong(seed+5557);
	const left = _noiseAlong(seed+7727), left2 = _noiseAlong(seed+1123), right = _noiseAlong(seed+8839), right2 = _noiseAlong(seed+2237);
	const leftSide: {x:number,y:number}[] = [];
	const rightSide: {x:number,y:number}[] = [];
	for (let i = 0; i < spine.length; i++) {
		const curr = spine[i];
		let odx = 0, ody = 0;
		if (i === 0) { odx = spine[1].x-curr.x; ody = spine[1].y-curr.y; }
		else if (i === spine.length-1) { odx = curr.x-spine[i-1].x; ody = curr.y-spine[i-1].y; }
		else { odx = spine[i+1].x-spine[i-1].x; ody = spine[i+1].y-spine[i-1].y; }
		const len = Math.hypot(odx, ody);
		if (len === 0) continue;
		const nx = -ody/len, ny = odx/len;
		// Width variation — organic thick/thin, smooth along arc
		const wPos = arcLen[i] / (thickness * 4);
		const widthNoise = 1 + 0.22*wide(wPos) + 0.10*wider(wPos*2.2);
		const halfW = halfBase * widthNoise;
		// Rough edge bumps — ink bleed feel, arc-length spaced
		const bumpWaveLen = Math.max(thickness * 5.0, 35);
		const bumpPos = arcLen[i] / bumpWaveLen;
		const bumpL = 1 + 0.15*left(bumpPos) + 0.08*left2(bumpPos*2.5);
		const bumpR = 1 + 0.15*right(bumpPos+0.5) + 0.08*right2(bumpPos*2.5+0.5);
		const turn = turns?.[i];
		if (stretch) { stretch.nodes.push(nodeOf!(i)); stretch.arcs.push(arcLen[i]); }
		leftSide.push(turn?.side === 1 ? turn.pivot : { x: curr.x + nx*halfW*bumpL, y: curr.y + ny*halfW*bumpL });
		rightSide.push(turn?.side === -1 ? turn.pivot : { x: curr.x - nx*halfW*bumpR, y: curr.y - ny*halfW*bumpR });
	}
	// Round end caps — semi-ellipse seamlessly connecting left and right sides
	const capSteps = 8;
	const startCap: {x:number,y:number}[] = [];
	const endCap: {x:number,y:number}[] = [];
	if (leftSide.length > 0 && rightSide.length > 0) {
		const P_R = rightSide[0], P_L = leftSide[0], s0 = spine[0];
		const sDir = { x: spine[1].x - s0.x, y: spine[1].y - s0.y };
		const sLen = Math.hypot(sDir.x, sDir.y) || 1;
		const sTx = sDir.x / sLen, sTy = sDir.y / sLen;
		const cx1 = (P_L.x + P_R.x) / 2, cy1 = (P_L.y + P_R.y) / 2;
		const rTan1 = Math.hypot(P_L.x - P_R.x, P_L.y - P_R.y) / 2;
		const ax1 = P_L.x - cx1, ay1 = P_L.y - cy1;
		const bx1 = -sTx * rTan1, by1 = -sTy * rTan1;
		for (let j = 1; j < capSteps; j++) {
			const theta = Math.PI * (1 - j / capSteps); // Sweeps from P_R (PI) to P_L (0)
			startCap.push({
				x: cx1 + ax1 * Math.cos(theta) + bx1 * Math.sin(theta),
				y: cy1 + ay1 * Math.cos(theta) + by1 * Math.sin(theta)
			});
		}

		const P_L2 = leftSide[leftSide.length - 1], P_R2 = rightSide[rightSide.length - 1];
		const sE = spine[spine.length - 1], eIdx = Math.max(0, spine.length - 2);
		const eDir = { x: sE.x - spine[eIdx].x, y: sE.y - spine[eIdx].y };
		const eLen = Math.hypot(eDir.x, eDir.y) || 1;
		const eTx = eDir.x / eLen, eTy = eDir.y / eLen;
		const cx2 = (P_L2.x + P_R2.x) / 2, cy2 = (P_L2.y + P_R2.y) / 2;
		const rTan2 = Math.hypot(P_L2.x - P_R2.x, P_L2.y - P_R2.y) / 2;
		const ax2 = P_L2.x - cx2, ay2 = P_L2.y - cy2;
		const bx2 = eTx * rTan2, by2 = eTy * rTan2;
		for (let j = 1; j < capSteps; j++) {
			const theta = Math.PI * (j / capSteps); // Sweeps from P_L2 (0) to P_R2 (PI)
			endCap.push({
				x: cx2 + ax2 * Math.cos(theta) + bx2 * Math.sin(theta),
				y: cy2 + ay2 * Math.cos(theta) + by2 * Math.sin(theta)
			});
		}
	}
	return [...startCap, ...leftSide, ...endCap, ...rightSide.reverse()];
};

/** Route to the correct stroke generator based on Shape.brushMode. */
export const generateStrokeForMode = (
    mode: NonNullable<Shape['brushMode']>,
    points: {x:number, y:number}[],
    thickness: number,
    inkSeed?: number,
    inkMirrored?: boolean,
): {x:number, y:number}[] => {
    if (mode === 'tapered') return generateTaperedStroke(points, thickness);
    if (mode === 'ink') return generateInkStroke(points, thickness, inkSeed, inkMirrored);
    return generateUniformStroke(points, thickness);
};
