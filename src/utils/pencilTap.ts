// The Pencil's double tap in the iPad app (hooks/usePencilDoubleTap.ts): which tool it leads to, given what the user
// chose in the system's settings. «eraser» goes to the eraser and, from the eraser, back to the tool before it;
// «previous» goes to the tool used before this one. null = nothing to change.
import type { ToolType } from '../types/strataTypes';

export type PencilTapWants = 'eraser' | 'previous';

export function toolAfterPencilTap(wants: PencilTapWants, tool: ToolType, previous: ToolType | null): ToolType | null {
	if (wants === 'previous') return previous && previous !== tool ? previous : null;
	if (tool !== 'eraser') return 'eraser';
	return previous && previous !== 'eraser' ? previous : 'blob';
}
