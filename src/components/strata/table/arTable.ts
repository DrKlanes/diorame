// The camera session of Android's table (WebXR): finding the table, standing the drawing on it (arStage.ts), keeping it
// there and moving it with the fingers. The words and controls over the camera are TableOverlay.tsx's.
import * as THREE from 'three';
import type { DiorProject } from '../canvas/diorRender';
import { createArStage, type ArStage } from './arStage';
import { bakeTable, drop, release } from './bakeTable';
import type { TablePick } from '../../../utils/tablePick';
import { fxOf } from './tableFx';
import { livingInkOf } from './tableInk';
import type { Lean } from './tableShadow';
import { freeStamp, grungeWeather, stampPicture } from './tableWeather';

/** look: no table yet · help: still none · tap: there · plain: there, with nothing to hold on to · on: placed · adrift: the phone lost its place. */
export type ArHint = 'look' | 'help' | 'tap' | 'plain' | 'on' | 'adrift';
export type ArEvents = {
	onHint(hint: ArHint): void;
	/** The size or the spacing changed under the fingers. */
	onResized(): void;
	/** A short tap on the room, with the drawing on the table: it does nothing to the drawing. */
	onTapped(): void;
	onEnd(placed: boolean): void;
};
export type ArTable = Awaited<ReturnType<typeof openArTable>>;

/** Everything made before the camera opens. `open` needs a recent tap. `ink`: «Tinta viva» is on. */
export async function prepareArTable(project: DiorProject, ink: boolean, isCurrent: () => boolean) {
	const bake = (walks: boolean, wanted: () => boolean) => bakeTable(project, wanted, walks ? { ...livingInkOf(project), quiet: true } : null);
	let drawing = await bake(ink, isCurrent), inked = ink;
	const fx = fxOf(project);
	// The grunge comes along even when it is off: it can be turned on over the camera.
	const [grunge, stamp] = await Promise.all([grungeWeather(fx.grunge), stampPicture()]);
	const free = () => { release(drawing.layers); if (grunge) drop(grunge.picture); freeStamp(stamp); };
	if (!isCurrent()) { free(); throw new Error('superseded'); }
	/** The ink turned on over the camera: its poses are painted then, once. Not beforehand, as the grunge is made: they are several
	 *  times the painting, and everybody would wait for them. */
	const walk = async (stage: ArStage, isOpen: () => boolean) => {
		if (inked) return;
		inked = true;
		try { const next = await bake(true, isOpen), last = drawing; stage.dress(drawing = next); release(last.layers); }
		catch (e) { inked = false; if (isOpen()) console.warn('[table] ink', e); }
	};
	return {
		free,
		open: (overlay: HTMLElement, pick: TablePick, on: ArEvents) => openArTable(createArStage(drawing, fx, pick, { grunge, stamp }), overlay, on, walk),
	};
}

async function openArTable(stage: ArStage, overlay: HTMLElement, on: ArEvents, walk: (stage: ArStage, isOpen: () => boolean) => Promise<void>) {
	const { renderer, diorama, landing, scene } = stage;
	const eye = new THREE.Vector3(), aimed = new THREE.Vector3();
	let session: XRSession;
	try {
		session = await navigator.xr!.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hit-test', 'dom-overlay', 'anchors', 'light-estimation'], domOverlay: { root: overlay } });
	} catch (e) { stage.dispose(); throw e; }

	let over = false, placed = false, found = false, wanted = false, ever = false;
	let hits: XRHitTestSource | null = null, dots: XRHitTestSource | null = null, anchor: XRAnchor | null = null, probe: XRLightProbe | null = null;
	const reticle = new THREE.Group(); reticle.add(landing); reticle.visible = false; scene.add(reticle);
	diorama.visible = false;

	let said: ArHint | null = null;
	const hint = (key: ArHint) => { if (key !== said) { said = key; on.onHint(key); } };
	const watcher = new AbortController(), listen = { signal: watcher.signal };
	const finish = () => {
		if (over) return;
		over = true; watcher.abort(); hits?.cancel?.(); dots?.cancel?.(); anchor = null;
		stage.dispose(); on.onEnd(ever);
	};
	session.addEventListener('end', finish);
	// Android takes the graphics back when memory runs short: the camera closes and the viewer is still there.
	renderer.domElement.addEventListener('webglcontextlost', () => { if (!over) void session.end().catch(finish); }, listen);
	session.addEventListener('select', () => { if (found && !placed && !gesture.moved) wanted = true; });   // done in the next frame: only a frame can fix something to the room
	session.requestLightProbe?.().then(p => { probe = p; }).catch(() => undefined);

	// Fingers, as in Apple's viewer: one drags it over the table, two turn it and resize it.
	const gesture = { moved: false, since: 0, stood: false, x: 0, y: 0, gap: 0, scale: 1, angle: 0 }, fingers = new Map<number, { x: number; y: number }>();
	const grab = new THREE.Vector3(), under = new THREE.Vector3();
	const two = () => { const [a, b] = [...fingers.values()]; return { gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) }; };
	/** The point of the table under a finger. */
	function touch(x: number, y: number): boolean {
		const cam = renderer.xr.getCamera().cameras[0] ?? renderer.xr.getCamera(); cam.getWorldPosition(eye);
		under.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2, 0.5).unproject(cam).sub(eye).normalize();
		const k = (diorama.position.y - eye.y) / under.y;
		if (!(k > 0.1 && k < 6)) return false;
		under.multiplyScalar(k).add(eye); return true;
	}
	const hold1 = (f: { x: number; y: number }) => { gesture.x = f.x; gesture.y = f.y; if (touch(f.x, f.y)) grab.copy(diorama.position).sub(under); };
	const onControl = (e: Event) => (e.target as Element).closest('button, label, .nv-box') !== null;
	overlay.addEventListener('pointerdown', e => {
		if (onControl(e)) return;
		if (!fingers.size) { gesture.moved = false; gesture.since = e.timeStamp; gesture.stood = placed; }
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (!placed) return;
		if (fingers.size === 1) hold1({ x: e.clientX, y: e.clientY });
		if (fingers.size === 2) { Object.assign(gesture, two()); gesture.scale = diorama.scale.x; gesture.moved = true; }
	}, listen);
	overlay.addEventListener('pointermove', e => {
		if (!fingers.has(e.pointerId) || !placed) return;
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (fingers.size === 2) {
			const at = two(), d = at.angle - gesture.angle; gesture.angle = at.angle;
			diorama.rotation.y -= Math.atan2(Math.sin(d), Math.cos(d));
			diorama.scale.setScalar(Math.min(12, Math.max(0.1, gesture.scale * at.gap / gesture.gap))); on.onResized();
		} else if (fingers.size === 1 && (gesture.moved || Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 10)) {
			gesture.moved = true;
			if (touch(e.clientX, e.clientY)) { letGo(); diorama.position.set(under.x + grab.x, diorama.position.y, under.z + grab.z); }
		}
	}, listen);
	const lift = (e: PointerEvent) => {
		// The tap that places it began before it stood there: that one does not count.
		if (e.type === 'pointerup' && fingers.size === 1 && fingers.has(e.pointerId) && gesture.stood && placed && !gesture.moved && e.timeStamp - gesture.since < 350) on.onTapped();
		fingers.delete(e.pointerId);
		const rest = [...fingers.values()][0];
		if (rest && placed) hold1(rest); else if (loose) refix = true;
	};
	overlay.addEventListener('pointerup', lift, listen); overlay.addEventListener('pointercancel', lift, listen);
	// A tap on a button of the overlay is not a tap on the table.
	overlay.addEventListener('beforexrselect', e => { if (onControl(e)) e.preventDefault(); }, listen);

	// Where the table is. Chrome always accepts the FURTHEST plane on the ray, also outside the part of it that was seen
	// (arcore_impl.cc, RequestHitTest): until the table is known, that is the floor behind it. The drawing seems to stand on the
	// table, but it is half a metre lower and slides as soon as the phone moves. The loose points ARCore sees on the table
	// tell: a plane well behind them is not the one in front. If the table's plane does not come, the points themselves will do.
	const spot = new THREE.Vector3(), trail: THREE.Vector3[] = [];
	let grain = 0.5, bare = false, steady = 0, lost = 0, alone = 0, since = 0;
	const at = (r: XRHitTestResult | null | undefined, space: XRReferenceSpace) => r?.getPose(space)?.transform ?? null;
	session.requestReferenceSpace('viewer').then(async eyes => {
		const keep = (h: XRHitTestSource | undefined) => { if (over) { h?.cancel?.(); return null; } return h ?? null; };
		hits = keep(await session.requestHitTestSource?.({ space: eyes }));
		dots = keep(await session.requestHitTestSource?.({ space: eyes, entityTypes: ['point'] }));
	}).catch(() => undefined);
	function aim(frame: XRFrame, space: XRReferenceSpace, t: number) {
		if (placed) return;
		since ||= t;
		renderer.xr.getCamera().getWorldPosition(eye);
		let result: XRHitTestResult | null = null;
		const plane = hits && frame.getHitTestResults(hits).find(r => (at(r, space)?.matrix[5] ?? 0) > 0.9), point = dots && frame.getHitTestResults(dots)[0];
		const p = at(plane, space)?.position, q = at(point, space)?.position;
		const far = p ? Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) : 0, near = q ? Math.hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z) : 0;
		alone = p && !q ? alone + 1 : 0; grain += ((q ? 1 : 0) - grain) * 0.04;
		if (q) { trail.push(new THREE.Vector3(q.x, q.y, q.z)); if (trail.length > 12) trail.shift(); }
		let good = false;
		if (p && far < 4 && (q ? far - near < 0.04 + near * 0.06 : alone > 20)) { good = true; result = plane!; spot.set(p.x, p.y, p.z); }
		else if (q && near < 3 && t - since > 3500 && trail.length === 12) {
			spot.set(0, 0, 0); for (const v of trail) spot.addScaledVector(v, 1 / 12);
			if (trail.every(v => Math.abs(v.y - spot.y) < 0.02 && v.distanceTo(spot) < 0.08)) { good = true; result = point!; }
		}
		steady = good ? steady + 1 : 0; lost = good ? 0 : lost + 1;
		if (good) aimed.lerp(spot, !found || aimed.distanceTo(spot) > 0.25 ? 1 : 0.35);
		found = found ? lost < 8 : steady > 3;
		// A bare table (white, polished) gives the phone nothing to hold on to, and what stands on it sways: it is said before placing.
		bare = dots ? grain < (bare ? 0.35 : 0.2) : false;
		hint(found ? (bare ? 'plain' : 'tap') : t - since > 7000 ? 'help' : 'look');
		if (wanted) { if (found && result) { wanted = false; put(frame, space, result); } else if (!found) wanted = false; }
		reticle.position.copy(aimed); reticle.visible = found && !placed;
		landing.rotation.y = Math.atan2(eye.x - aimed.x, eye.z - aimed.z);        // the footprint faces whoever aims, as the drawing will
	}

	// The drawing is fixed to an anchor: when the phone corrects its idea of the room, the anchor is corrected with it.
	let turned = 0, puts = 0, loose = false, refix = false, blind = 0;
	const held = new THREE.Vector3(), way = new THREE.Vector3(), yawOf = (o: DOMPointReadOnly) => Math.atan2(2 * (o.w * o.y + o.x * o.z), 1 - 2 * (o.y * o.y + o.x * o.x));
	function put(frame: XRFrame, space: XRReferenceSpace, result: XRHitTestResult) {
		diorama.position.copy(aimed); diorama.rotation.y = Math.atan2(eye.x - aimed.x, eye.z - aimed.z);
		placed = ever = diorama.visible = true; stage.touchDown(); on.onResized(); hint('on');
		fix(frame, space, result);
	}
	function letGo() { loose = true; puts++; anchor?.delete(); anchor = null; }
	function fix(frame: XRFrame, space: XRReferenceSpace, result: XRHitTestResult | null) {
		letGo(); loose = refix = false;
		const mine = puts, { x, y, z } = diorama.position;
		// On a bare table its plane keeps being guessed anew, and an anchor tied to it goes along: there it is tied to the room.
		const made = result?.createAnchor && !(bare && frame.createAnchor) ? result.createAnchor() : frame.createAnchor?.(new XRRigidTransform({ x, y, z }), space);
		made?.then(a => { if (mine !== puts || over) { a?.delete(); return; } anchor = a ?? null; turned = NaN; }).catch(() => undefined);
	}
	function hold(frame: XRFrame, space: XRReferenceSpace, pose: XRViewerPose | undefined) {
		if (!placed) return;
		// The phone no longer knows where it is (it sees only white, or it went too fast): said until it does.
		blind = !pose || pose.emulatedPosition ? Math.min(30, blind + 1) : Math.max(0, blind - 1);
		if (blind > 20) hint('adrift'); else if (blind === 0) hint('on');
		if (refix) fix(frame, space, null);
		const fixed = anchor && frame.getPose(anchor.anchorSpace, space);
		if (!fixed) return;
		const p = fixed.transform.position, yaw = yawOf(fixed.transform.orientation);
		if (!Number.isNaN(turned)) diorama.rotation.y += Math.atan2(Math.sin(yaw - turned), Math.cos(yaw - turned));
		turned = yaw;
		way.copy(held.set(p.x, p.y, p.z)).sub(diorama.position);
		const off = way.length();
		if (off < 0.004) return;                                            // trembling, not a correction
		diorama.position.addScaledVector(way, off > 0.1 ? 1 : 0.12);       // a correction glides, it does not jump
	}

	// The room's own light, where the browser estimates it: the shadow falls away from the main lamp, and stays put in the
	// room when the drawing is turned. It is read during the first moments and then left alone: a shadow that keeps moving
	// makes the drawing look loose, and making it takes time a phone needs to follow the room.
	let lamp: Lean | null = null, seen = 0, lampFrom = 0;
	const sun = new THREE.Vector3(), inRoom = new THREE.Quaternion();
	function follow(frame: XRFrame, space: XRReferenceSpace, t: number) {
		if (!placed || t - seen < 400) return;
		seen = t; lampFrom ||= t;
		if (t - lampFrom > 2500) probe = null;
		const e = probe && frame.getLightEstimate?.(probe), pose = e && probe && frame.getPose(probe.probeSpace, space), i = e?.primaryLightIntensity;
		if (e && pose && i && Math.max(i.x, i.y, i.z) > 0) {
			const q = pose.transform.orientation, d = e.primaryLightDirection;
			sun.set(d.x, d.y, d.z).applyQuaternion(inRoom.set(q.x, q.y, q.z, q.w)).normalize();
			const flat = Math.hypot(sun.x, sun.z);
			if (flat > 0.05) {
				const reach = Math.min(0.8, Math.max(0.15, flat / Math.max(0.2, sun.y))), x = -sun.x / flat * reach, z = -sun.z / flat * reach;
				lamp = lamp ? { x: lamp.x + (x - lamp.x) * 0.3, z: lamp.z + (z - lamp.z) * 0.3 } : { x, z };
			}
		}
		if (!lamp) return;
		const a = diorama.rotation.y, c = Math.cos(a), s = Math.sin(a), to = { x: lamp.x * c - lamp.z * s, z: lamp.x * s + lamp.z * c };
		if (Math.hypot(to.x - stage.lean.x, to.z - stage.lean.z) > 0.04) stage.setLean(to);
	}

	renderer.setAnimationLoop((t: number, frame?: XRFrame) => {
		const space = renderer.xr.getReferenceSpace();
		if (over || !frame || !space) return;
		const pose = frame.getViewerPose(space);
		aim(frame, space, t); hold(frame, space, pose); follow(frame, space, t);
		for (const v of pose?.views ?? []) if (v.recommendedViewportScale) v.requestViewportScale?.(Math.max(0.6, v.recommendedViewportScale));      // fewer pixels before fewer frames
		stage.draw(t, pose ? pose.transform.position : null);
	});
	renderer.xr.setReferenceSpaceType('local-floor');
	hint('look');
	try { await renderer.xr.setSession(session); } catch (e) { void session.end().catch(finish); throw e; }

	return {
		end: () => { void session.end().catch(finish); },
		/** Where the footprint is, without touching the table. */
		drop: () => { wanted = true; },
		/** Off the table, to put it elsewhere. */
		again() { letGo(); loose = refix = placed = found = wanted = false; steady = lost = alone = blind = 0; trail.length = 0; since = 0; diorama.visible = false; hint('look'); },
		setPick(pick: TablePick) { stage.setPick(pick); if (pick.ink) void walk(stage, () => !over); },
		size: stage.size, sizeNow: stage.sizeNow, spread: stage.spread, spreadNow: stage.spreadNow,
	};
}
