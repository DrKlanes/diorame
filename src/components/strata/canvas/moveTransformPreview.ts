import { transformShape } from '../../../state/layerTransform';
import { transformLayerPayload } from './moveGizmoInteraction';
import type { Shape } from '../../../types/strataTypes';
import type { TransformRefState } from './renderContext';

/**
 * Live Move preview of one shape of the active layer: the very shape TRANSFORM_LAYER commits on release (same function,
 * same payload), so nothing jumps. The whole shape and not only its outline: a Uniform stroke and a loose dot are painted
 * from their spine and thickness (renderUniformLineShape, renderPathShape), a text from its matrix.
 */
export const moveTransformPreview = (shape: Shape, { currentTransform, centerX, centerY }: TransformRefState): Shape =>
	transformShape(shape, transformLayerPayload(0, currentTransform, centerX, centerY).transform);
