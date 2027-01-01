import type { Place } from '../../../types/strataActions';
import type { AppState, Point, Shape } from '../../../types/strataTypes';
import type { LayerProjector } from './layerProjector';

type Ctx = CanvasRenderingContext2D;
/** What the layer painter lends (renderLayerBody.ts): its shapes, one shape and the stroke under the pen. */
export type LiveLayer = {
	shapes: Shape[]; state: AppState; z: number; points: Point[]; project: LayerProjector;
	paint: (ctx: Ctx, shape: Shape) => void;
	/** `layer`: the one that is drawn, with each half of the stroke in its place (PEN). */
	stroke: (ctx: Ctx, state: AppState, layer?: Shape[]) => void;
};
/** How the name of each half of the stroke under the pen begins, among the shapes of its layer. */
export const PEN = 'pen-';
/** «Bajo la línea» (canvas/underPaint.ts). */
export type UnderLine = {
	/** Paints the layer with the stroke in its place. False while it touches nothing it could be seen on: the layer is as it was. */
	paint: (ctx: Ctx, layer: LiveLayer) => boolean;
	/** Where the stroke goes once it is let go. */
	place: (state: AppState, z: number, points: Point[]) => Place;
};

let way: UnderLine | null = null;
/** It comes with the new interface, the only one that has it: nothing of it is in the app's main file. */
export const setUnderLine = (to: UnderLine) => { way = to; };

export const underLineOf = (state: Pick<AppState, 'isDrawInside' | 'isDrawUnder'>): UnderLine | null => (state.isDrawInside && state.isDrawUnder ? way : null);
