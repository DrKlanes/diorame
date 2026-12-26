// The scenes the diorama viewer opens by name: diorame.dumaker.com/?ver=<name>, a link to share. Each is a
// .dior served from public/ (as .json: the host compresses it on the way, 3.3 MB travel as ~0.8). A name that is not here
// opens the example, as ?ver=1 does. Adding one: the file in public/viewer/ and a line here.
import type { DiorProject } from '../components/strata/canvas/diorRender';
import type { SentLook } from '../utils/viewerFraming';

export type ViewerOpens = { zoom: number; x: number; y: number; focalMm: number };
export type ViewerSceneEntry = {
	url: string;
	/** How it opens, by the screen's shape at load; absent = the whole scene with the drawing's own lens. */
	opens?: ViewerSceneOpens;
	/** Lens and framing taken from a live send, as «Enviar al móvil» carries them: any screen shape reads the same framing. Wins over `opens`. */
	look?: SentLook;
};
export type ViewerSceneOpens = { landscape: ViewerOpens; portrait: ViewerOpens };

/** The lens the viewer opens with, mm, where the drawing has none of its own to bring (utils/viewerLens.ts). Chosen by Moisés. */
export const VIEWER_OPEN_MM = 450;

// How the example opens: close on the wizard, with a long lens. Framed by Moisés on device (15 Dec 2026), iPad landscape
// and Pixel 8a portrait, from the «abre:» line of ?tilt=1.
export const EXAMPLE_SCENE: ViewerSceneEntry = {
	url: '/examples/diorame_onboarding.dior',
	opens: {
		landscape: { zoom: 3.24, x: 0.613, y: 0.702, focalMm: VIEWER_OPEN_MM },
		portrait:  { zoom: 2.19, x: 0.624, y: 0.651, focalMm: VIEWER_OPEN_MM },
	},
};

// The example, by its shapes: it has no identity of its own (each opening gives it a new one).
const EXAMPLE_SHAPES = { count: 2369, first: '18510e46-ef5a-4fd0-836a-0d4f885a989d', last: '3dd192e1-1deb-4c09-beb4-f9ec7246b3b4' };

/** How a drawing opens when it is the example, wherever it comes from: the editor, a file, another device.
 *  Null for any other: drawn over, it is someone's drawing. Null too with a window of its own (a Formato frame, or what
 *  CINEMA was showing): the framing above is about the whole of its ink. */
export function exampleOpensOf(project: DiorProject): ViewerSceneOpens | null {
	const shapes = project.shapes as readonly { id?: unknown }[] | undefined;
	if (!Array.isArray(shapes) || shapes.length !== EXAMPLE_SHAPES.count || shapes[0]?.id !== EXAMPLE_SHAPES.first || shapes[shapes.length - 1]?.id !== EXAMPLE_SHAPES.last) return null;
	const stage = project.cinemaStage as { live?: unknown } | null | undefined;
	return project.format || stage?.live || (stage && project.cinematicType === 'orbit') ? null : EXAMPLE_SCENE.opens!;
}

export const VIEWER_SCENES: Readonly<Record<string, ViewerSceneEntry>> = {
	'diorama-3d': { url: '/viewer/diorama-3d.json' },
	nazgul: { url: '/viewer/nazgul.json' },
	verbena: { url: '/viewer/verbena.json' },
	// On its side the whole sheet leaves the four portraits small: it opens closer on them.
	london: {
		url: '/viewer/london.json',
		opens: {
			landscape: { zoom: 1.75, x: 0.5, y: 0.49, focalMm: VIEWER_OPEN_MM },
			portrait:  { zoom: 1, x: 0.5, y: 0.47, focalMm: VIEWER_OPEN_MM },
		},
	},
	// Framed by Moisés on the iPad and read off the live send (21 Dec 2026): the lens and the framing exactly as they travelled.
	noel: {
		url: '/viewer/noel.json',
		look: { focalMm: 399, framing: { zoom: 0.5513787379743056, x: 0.5617846108918874, y: 0.5670224112124, screen: 0.4619341563786008, ink: 1.333984375 } },
	},
};

/** True when a page address opens the connection test of «Enviar al móvil»: `?conexion=1`, and only that value
 *  (`conexion=recibir` goes with `?ver` and is the viewer asked to receive, utils/sendDior.ts). App.tsx asks this first. */
export const isConnectionTestLaunch = (search: string): boolean => new URLSearchParams(search).get('conexion') === '1';

/** True when a page address opens the diorama viewer (`?ver`, with or without a value): App.tsx routes on this. */
export const isViewerAddress = (search: string): boolean => new URLSearchParams(search).has('ver');

/** The name of the scene a page address asks for (its `?ver=` value), or null: the example. */
export function viewerSceneNameOf(search: string): string | null {
	const name = (new URLSearchParams(search).get('ver') ?? '').toLowerCase();
	return Object.prototype.hasOwnProperty.call(VIEWER_SCENES, name) ? name : null;
}

/** The scene a page address asks for. */
export function viewerSceneOf(search: string): ViewerSceneEntry {
	const name = viewerSceneNameOf(search);
	return name === null ? EXAMPLE_SCENE : VIEWER_SCENES[name];
}
