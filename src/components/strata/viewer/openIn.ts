// How a drawing opens in the diorama viewer: its lens, its framing and its theme.
import { stateOf, type DiorProject } from '../canvas/diorRender';
import { exampleOpensOf } from '../../../constants/viewerScenes';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { framingOn, type SentLook } from '../../../utils/viewerFraming';
import { viewerLens } from '../../../utils/viewerLens';
import { VIEWER_FOCAL_MM, type ViewerEngine } from './viewerEngine';

export const clampMm = (mm: number) => Math.max(VIEWER_FOCAL_MM.min, Math.min(VIEWER_FOCAL_MM.max, mm));
// The lens a drawing opens with (utils/viewerLens.ts), always inside the viewer's range: the slider used to show 100 mm
// for a 24 mm project while the scene was drawn at 24.
const lensOf = (project: DiorProject): number => {
	const s = stateOf(project);
	return mmToFl(clampMm(flToMm(viewerLens({ drawing: false, cinematicType: s.cinematicType, focalLength: s.focalLength }))));
};
// As it was being looked at when it was sent; if not, the example has a framing of its own, for an upright screen and for
// a wide one; any other shows the whole scene with its own lens. `dark`: the theme chosen while it was on its way.
export const openIn = (engine: ViewerEngine, canvas: HTMLCanvasElement, drawing: DiorProject, look: SentLook, opens = exampleOpensOf(drawing), dark: boolean | null = null) => {
	const on = (screen: number) => opens![screen > 1 ? 'landscape' : 'portrait'], { framing } = look;
	const mm = look.focalMm ?? (opens ? on(canvas.clientWidth / canvas.clientHeight).focalMm : null);
	engine.load(drawing, mm === null ? lensOf(drawing) : mmToFl(clampMm(mm)), dark, framing ? screen => framingOn(framing, screen) : opens ? on : null);
};
