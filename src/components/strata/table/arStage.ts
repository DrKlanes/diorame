// The drawing in three.js for Android's augmented reality (WebXR, the table): its layers, effects, shadow and marks, in one
// group that arTable.ts stands on the real table. WebGL in Diorame needs Moisés's word each time (CLAUDE.md, FX): he gave it
// for this on 22 Dec 2026, only with the camera open. It is made on the press and freed when the camera closes.
import * as THREE from 'three';
import { drop, type TableScene } from './bakeTable';
import { GRUNGE_STEP, LOOP, WIGGLE_FPS, grungePlace, moteAt, moteCount, motesOf, wiggleAt, type FxOf, type Mote } from './tableFx';
import { SPREADS, type TablePick } from '../../../utils/tablePick';
import { layoutOf, type Layout } from './tableLayout';
import { INKS, RISE, landingOf, marksOf, type Ink, type Patch } from './tableMarks';
import { leanOf, shadowOf, type Lean } from './tableShadow';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { TABLE_DEPTH, TABLE_SIDE, TABLE_TURN } from './tableDefaults';
import type { Weather } from './tableTextures';
import type { Stamp } from './tableWeather';
import type { PartedSheets, WholeSheets } from './inkSheets';
import { channelOf, slotOf, STILL } from './inkSplit';
import { inkPoseAt } from './tableInk';

/** What a layer is painted with: its colour at a point (GLSL, premultiplied) and what that reads. `set`: its moment, s; null, its ink does not walk. */
type Look = { reads: string; colour: string; uniforms: Record<string, THREE.IUniform>; set?: (t: number | null) => void };
const stillLook = (map: THREE.Texture): Look => ({ reads: 'uniform sampler2D map;', colour: 'texture2D(map, vUv)', uniforms: { map: { value: map } } });
type Picture = (c: HTMLCanvasElement) => THREE.Texture;
/** A layer painted whole for each pose (inkSheets.ts): one picture after another. Turned off, as it was drawn. */
function posedLook({ poses, quiet }: WholeSheets, picture: Picture): Look {
	const all = poses.map(picture), rest = quiet ? picture(quiet) : all[0], look = stillLook(all[0]);
	return { ...look, set(t) { look.uniforms.map.value = t === null ? rest : all[inkPoseAt(t)]; } };
}
/** Ink that walks over what stays still (inkSheets.ts): the pose that is on, of each of its colours. The next one takes its
 *  place at once. Turned off, the ink as it was drawn takes it. */
function walkingLook(s: PartedSheets, picture: Picture, bytes: (d: Uint8ClampedArray, w: number, h: number) => THREE.Texture): Look {
	const packs = s.packs.map(picture), quiet = s.quiet.map(q => bytes(q, s.packs[0].width, s.packs[0].height)), axis = (slot: number) => new THREE.Vector3().setComponent(channelOf(slot).channel, 1);
	const several = s.still instanceof HTMLCanvasElement, tint = (c: readonly number[]) => new THREE.Vector3(c[0], c[1], c[2]).divideScalar(255);
	const uniforms: Look['uniforms'] = { under: { value: s.still instanceof HTMLCanvasElement ? picture(s.still) : tint(s.still ?? [0, 0, 0]) }, rest: { value: packs[channelOf(STILL).pack] }, restIn: { value: axis(STILL).multiplyScalar(s.still ? 1 : 0) } };
	s.inks.forEach((c, i) => { uniforms[`ink${i}`] = { value: tint(c) }; uniforms[`pose${i}`] = { value: packs[0] }; uniforms[`poseIn${i}`] = { value: axis(0) }; });
	return {
		reads: `uniform ${several ? 'sampler2D' : 'vec3'} under; uniform sampler2D rest; uniform vec3 restIn; ${s.inks.map((_, i) => `uniform sampler2D pose${i}; uniform vec3 ink${i}, poseIn${i};`).join(' ')}
			vec4 walking(vec2 vUv){ float q = dot(texture2D(rest, vUv).rgb, restIn), m; vec4 c = vec4(${several ? 'texture2D(under, vUv).rgb' : 'under'} * q, q);
				${s.inks.map((_, i) => `m = dot(texture2D(pose${i}, vUv).rgb, poseIn${i}); c = mix(c, vec4(ink${i}, 1.0), m);`).join(' ')} return c; }`,
		colour: 'walking(vUv)', uniforms,
		set(t) { s.inks.forEach((_, i) => { const now = slotOf(i, t === null ? 0 : inkPoseAt(t)); uniforms[`pose${i}`].value = t === null && quiet[i] ? quiet[i] : packs[channelOf(now).pack]; uniforms[`poseIn${i}`].value = t === null && quiet[i] ? axis(0) : axis(now); }); },
	};
}

// Ink as drawn: no light, no tone mapping, colours straight to the screen. Premultiplied, like the canvas it comes from.
const inkMaterial = (look: Look) => new THREE.ShaderMaterial({
	uniforms: { ...look.uniforms, grunge: { value: null as THREE.Texture | null }, level: { value: 0 }, place: { value: new THREE.Matrix3() } },
	vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
	// Grunge: the canvas's own «overlay», on the ink's colour and never on its opacity, so the hole stays a hole.
	fragmentShader: `${look.reads} uniform sampler2D grunge; uniform float level; uniform mat3 place; varying vec2 vUv;
		void main(){
			vec4 c = ${look.colour};
			vec4 g = texture2D(grunge, (place * vec3(vUv, 1.0)).xy);
			if (c.a < 0.004) discard;
			vec3 b = c.rgb / c.a, o = mix(2.0 * b * g.rgb, 1.0 - 2.0 * (1.0 - b) * (1.0 - g.rgb), step(0.5, b));
			gl_FragColor = vec4(mix(b, o, level * g.a) * c.a, c.a);
		}`,
	side: THREE.DoubleSide, transparent: true, depthWrite: false,
	blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
});
const flat = (color: THREE.Color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false });

export type ArStage = ReturnType<typeof createArStage>;

export function createArStage(made: TableScene, fx: FxOf, first: TablePick, pictures: { grunge: Weather; stamp: Stamp }) {
	const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
	renderer.xr.enabled = true;
	const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
	const diorama = new THREE.Group(), stack = new THREE.Group(), cloud = new THREE.Group(), sheet = new THREE.Group(), landing = new THREE.Group();
	diorama.add(stack, sheet); stack.add(cloud); scene.add(diorama);
	const eye = new THREE.Vector3();
	let drawing = made, pick = first, depth = TABLE_DEPTH * SPREADS[first.spread], layout: Layout = layoutOf(drawing, TABLE_SIDE, depth), now = 0;

	const prints: THREE.Texture[] = [], looks: Look[] = [], meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
	const asDrawn = <T extends THREE.Texture>(t: T): T => {
		t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
		t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
	};
	const kept = <T extends THREE.Texture>(t: T): T => { prints.push(asDrawn(t)); return t; };
	const premultiplied = (c: HTMLCanvasElement) => { const t = asDrawn(new THREE.CanvasTexture(c)); t.premultiplyAlpha = true; return t; };
	const picture = (c: HTMLCanvasElement) => kept(premultiplied(c));
	const bytes = (d: Uint8ClampedArray, w: number, h: number) => { const t = kept(new THREE.DataTexture(d, w, h, THREE.RedFormat)); t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; return t; };
	function undress() {
		for (const t of prints) t.dispose();
		for (const m of meshes) { stack.remove(m); m.geometry.dispose(); m.material.dispose(); }
		prints.length = looks.length = meshes.length = 0;
	}
	function dress(from: TableScene) {
		undress(); drawing = from;
		for (const l of from.layers) {
			const look = !l.sheets ? stillLook(picture(l.canvas)) : 'poses' in l.sheets ? posedLook(l.sheets, picture) : walkingLook(l.sheets, picture, bytes), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), inkMaterial(look));
			m.frustumCulled = false; stack.add(m); looks.push(look); meshes.push(m);
		}
	}
	dress(made);

	// ── Effects (tableFx.ts) ──
	const weather = pictures.grunge && new THREE.CanvasTexture(pictures.grunge.picture);
	const size = pictures.grunge ? { width: pictures.grunge.picture.width, height: pictures.grunge.picture.height } : { width: 1, height: 1 };
	if (weather) { weather.colorSpace = THREE.NoColorSpace; weather.flipY = false; weather.wrapS = weather.wrapT = THREE.MirroredRepeatWrapping; }
	let motes: Mote[] = [];
	const specks: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>[] = [];
	function scatter() {
		for (const m of specks) { cloud.remove(m); m.geometry.dispose(); m.material.dispose(); }
		specks.length = 0;
		motes = pick.particles ? motesOf(layout, fx.motes, moteCount(fx.motes)) : [];
		for (const m of motes) {
			const g = new THREE.ShapeGeometry(new THREE.Shape(m.outline.map(([x, y]) => new THREE.Vector2(x * m.r, y * m.r))));
			const mat = flat(new THREE.Color(m.grey, m.grey, m.grey)); mat.transparent = true;   // painted in turn with the layers
			const mesh = new THREE.Mesh(g, mat);
			mesh.position.z = m.z; cloud.add(mesh); specks.push(mesh);
		}
	}
	const texture = new THREE.Matrix3(), toUnits = new THREE.Matrix3(), centre = new THREE.Matrix3();
	/** Everything that moves by itself, for a moment of the clock, s. */
	function animate(t: number) {
		now = t;
		const long = Math.max(layout.width, layout.height), step = Math.floor(t * WIGGLE_FPS), gStep = Math.floor(t / GRUNGE_STEP);
		layout.planes.forEach((p, i) => {
			const l = drawing.layers[i], w = pick.wiggle ? wiggleAt(l.index, step) : null, u = meshes[i].material.uniforms;
			meshes[i].position.set(p.cx + (w ? w.x * long : 0), p.cy + (w ? w.y * long : 0), p.z);
			looks[i].set?.(pick.ink ? t : null);
			u.grunge.value = weather; u.level.value = pick.grunge && weather ? fx.grunge : 0;
			if (!u.level.value) return;
			const [a, b, c, d, e, f] = grungePlace(drawing.box, size, l.index, gStep);
			toUnits.set(l.w, 0, l.x, 0, -l.h, l.y + l.h, 0, 0, 1);            // the plane's uv, y up → drawing units, y down
			texture.set(a, c, e, b, d, f, 0, 0, 1).invert();                  // → pixels of the picture, from its centre
			centre.set(1 / size.width, 0, 0.5, 0, 1 / size.height, 0.5, 0, 0, 1);
			(u.place.value as THREE.Matrix3).copy(centre).multiply(texture).multiply(toUnits);
		});
		motes.forEach((m, i) => { const q = moteAt(m, t % LOOP); specks[i].position.set(q.x, q.y, m.z); specks[i].scale.setScalar(q.size); });
		misregister(t);
	}

	// ── The shadow (tableShadow.ts) ──
	const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
	contact.rotation.x = -Math.PI / 2; contact.renderOrder = -1000; diorama.add(contact);
	let lean = leanOf(TABLE_TURN);
	function clearShade() { const m = contact.material.map; if (m) { drop(m.image as HTMLCanvasElement); m.dispose(); contact.material.map = null; } }
	function shade(px: number) {
		contact.visible = pick.shadow;
		if (!pick.shadow) return;
		const s = shadowOf(drawing, layout, px, lean);
		clearShade(); contact.material.map = new THREE.CanvasTexture(s.canvas); contact.material.needsUpdate = true;
		contact.scale.set(s.w, s.d, 1); contact.position.set(s.x + s.w / 2, 0.001, s.z + s.d / 2);
	}

	// ── What is printed on the table (tableMarks.ts) ──
	const names = Object.keys(INKS) as Ink[];
	const inks = Object.fromEntries(names.map(k => [k, flat(new THREE.Color().setRGB(INKS[k][0] / 255, INKS[k][1] / 255, INKS[k][2] / 255, THREE.SRGBColorSpace))])) as Record<Ink, THREE.MeshBasicMaterial>;
	// The one of the new interface is painted as the layers, or the edge of its paper would come out in another colour; and it is under the
	// shadow, as the rest of what is printed: with the light of the room, it may fall that way.
	const piece = pictures.stamp instanceof HTMLCanvasElement && premultiplied(pictures.stamp), map = piece || (pictures.stamp && new THREE.Texture(pictures.stamp)), stampAt = piece ? { y: 0.0008, turn: -1001 } : { y: 0.0012, turn: -999 };
	const stamp = map && new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), piece ? inkMaterial(stillLook(piece)) : new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
	if (map && !piece) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; }
	if (stamp) { stamp.renderOrder = stampAt.turn; diorama.add(stamp); }
	function lay(into: THREE.Group, patches: (Patch & { z?: number })[]) {
		for (const o of [...into.children]) { into.remove(o); (o as THREE.Mesh).geometry.dispose(); }
		for (const ink of names) {
			const at: number[] = [];
			for (const p of patches) if (p.ink === ink) for (let i = 1; i < p.at.length - 1; i++) for (const q of [p.at[0], p.at[i], p.at[i + 1]]) at.push(q[0], 0, q[1] + (p.z ?? 0));
			const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), inks[ink]);
			m.name = ink; m.position.y = RISE[ink]; m.frustumCulled = false; into.add(m);
		}
	}
	function print() {
		const k = marksOf(layout), back = Math.min(...layout.planes.map(p => p.z));
		lay(sheet, [...k.front, ...k.back.map(p => ({ ...p, z: back })), ...layout.planes.flatMap(l => k.tick.map(p => ({ ...p, z: l.z })))]);
		sheet.visible = pick.marks; if (stamp) stamp.visible = pick.marks;
		stamp?.scale.set(k.stamp.w, 1, k.stamp.h); stamp?.position.set(k.stamp.x, stampAt.y, k.stamp.z); if (stamp) stamp.rotation.y = k.stamp.turn;
	}
	/** The pink pass, still looking for its place: it jumps about while one aims and falls into register on landing. The paper of the
	 *  new interface does not move from under its ink. */
	let landed = -10;
	function misregister(t: number) {
		if (NEW_INTERFACE) return;
		const step = Math.floor(t * WIGGLE_FPS), far = Math.max(layout.width, layout.height) * 0.012, since = Math.floor((t - landed) * 12);
		landing.getObjectByName('Rosa')?.position.set(Math.sin(step * 2.4) * far, RISE.Rosa, Math.cos(step * 1.7) * far);
		const k = since >= 0 && since < 5 ? [1, 0.7, -0.25, 0.1, 0][since] : 0;
		sheet.getObjectByName('Rosa')?.position.set(k * far, RISE.Rosa, k * far * 0.7);
	}

	let late = false, shaded = 0;   // spreading live: the shadow follows at its own, slower pace
	function place(live = false) {
		layout = layoutOf(drawing, TABLE_SIDE, depth);
		layout.planes.forEach((p, i) => { meshes[i].position.set(p.cx, p.cy, p.z); meshes[i].scale.set(p.w, p.h, 1); });
		print();
		if (live) late = true; else { shade(384); scatter(); }
		animate(now);
	}
	// Parallel planes never cross: painting the furthest from the eye first, counted along the depth axis, is exact from any
	// side, also from between two layers.
	function sortFrom(x: number, y: number, z: number) {
		stack.updateWorldMatrix(true, false);
		const at = stack.worldToLocal(eye.set(x, y, z)).z;
		for (const m of [...meshes, ...specks]) m.renderOrder = -Math.abs(m.position.z - at);
	}

	place(); lay(landing, landingOf(layout));
	return {
		renderer, scene, camera, diorama, landing,
		/** The same drawing made again, in the place of the one that stands. */
		dress(again: TableScene) { dress(again); place(); },
		setPick(p: TablePick) { pick = p; print(); scatter(); shade(384); animate(now); },
		/** Which way the shadow falls, seen from the drawing. */
		get lean() { return lean; },
		setLean(to: Lean) { lean = to; shade(192); },
		touchDown() { landed = now; },
		size: (metres: number) => { diorama.scale.setScalar(metres / TABLE_SIDE); }, sizeNow: () => TABLE_SIDE * diorama.scale.x,
		spread: (share: number) => { depth = share; place(true); }, spreadNow: () => depth,
		/** One frame. `t`: ms. */
		draw(t: number, seenFrom: { x: number; y: number; z: number } | null) {
			animate(t / 1000);
			if (late && t - shaded > 160) { late = false; shaded = t; shade(192); }
			if (seenFrom) sortFrom(seenFrom.x, seenFrom.y, seenFrom.z);
			renderer.render(scene, camera);
		},
		dispose() {
			renderer.setAnimationLoop(null);
			undress();
			for (const m of specks) { m.geometry.dispose(); m.material.dispose(); }
			for (const g of [sheet, landing]) for (const o of g.children) (o as THREE.Mesh).geometry.dispose();
			for (const k of names) inks[k].dispose();
			clearShade(); contact.geometry.dispose(); contact.material.dispose(); weather?.dispose();
			if (stamp) { map.dispose(); stamp.material.dispose(); stamp.geometry.dispose(); }
			renderer.dispose(); renderer.forceContextLoss();
		},
	};
}
