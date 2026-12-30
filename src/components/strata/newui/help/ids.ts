// What the help talks about, by name: the pieces of the interface and what there is inside their panels. Each one has its scene (demos.tsx), its
// place (places.ts, inside.ts) and its two texts (i18n/dictionaries/help.*.ts).
import type { CinematicType, PostProcessingEnabled } from '../../../../types/strataTypes';

export type PlaceId = 'file' | 'modes' | 'hide' | 'export' | 'depth' | 'layers' | 'ink' | 'finish' | 'view' | 'blob' | 'brush' | 'eraser' | 'move' | 'text'
	/** Only in CINEMA. */
	| 'cameras' | 'lens' | 'effects' | 'riso' | 'look' | 'take';
/** What there is inside a panel (inside.ts). */
export type InnerId =
	| 'carry' | 'all' | 'flat' | 'gradient' | 'fade' | 'other' | 'light' | 'spread' | 'way' | 'strength'
	| 'add' | 'picture' | 'duplicate' | 'merge' | 'order' | 'eye' | 'pin' | 'trash' | 'closer' | 'pass' | 'home' | 'eyes' | 'crown'
	| 'organic' | 'smooth' | 'inside' | 'behind' | 'symmetry' | 'shapes' | 'perfect' | 'kind' | 'size' | 'box' | 'allLayers' | 'copy' | 'fit' | 'fonts' | 'side' | 'letter'
	| 'save' | 'open' | 'twin' | 'animation' | 'paper' | 'capture' | 'svg' | 'timelapse' | 'diorama' | 'print' | 'centre' | 'format' | 'guide'
	| `cam_${CinematicType}` | 'speed' | 'focal' | 'distance' | 'hand' | `fx_${keyof PostProcessingEnabled}` | 'form' | 'xerox' | 'stencil' | 'settings' | 'aim' | 'every' | 'air' | 'shot' | 'video' | 'takeIt';
