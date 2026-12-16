// The diorama viewer's parallax, chosen by Moisés on a Pixel 8a and an iPad (v3.31.8–3.31.14): the front nearly still,
// the back moves. Read by viewer/viewerEngine.ts.
export const VIEWER_PARALLAX = {
	amplitude: 0.16,     // travel on screen of the layer that moves most at full tilt, as a share of the screen's short side
	convergence: 0.7,    // the plane that stays still: 0 = the back layer … 1 = the front one; in between, halfway between two layers (v3.31.34)
	reach: 2,            // the eye's furthest position with a drag added, in units of the amplitude
} as const;
