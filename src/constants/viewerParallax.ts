// The diorama viewer's parallax, chosen by Moisés on a Pixel 8a and an iPad (v3.31.8–3.31.14): the front nearly still,
// the back moves. One source for the viewer (viewer/viewerEngine.ts) and the editor's guide (viewport/ViewerGuideOverlay).
export const VIEWER_PARALLAX = {
	amplitude: 0.16,     // travel on screen of the layer that moves most at full tilt, as a share of the screen's short side
	convergence: 0.7,    // the plane that stays still: 0 = the back layer … 1 = the front one
	reach: 2,            // the eye's furthest position with a drag added, in units of the amplitude
} as const;

/** The screens the guide draws (width / height): a phone held upright and a tablet on its side. */
export const VIEWER_GUIDE_SCREENS = { phone: 9 / 19.5, tablet: 4 / 3 } as const;
