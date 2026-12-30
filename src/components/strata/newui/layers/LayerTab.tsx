// The options of the chosen layer, beside it: they come out of the strip when it is pressed again. Where they stand is written by
// makeLayers.ts; when they open and close, in useLayerTab.ts; what each one does, in useLayerKeys.tsx.
import { Icon } from '../glyphs';
import type { LayerKey } from './useLayerKeys';

export function LayerKeyButton({ of: k }: { of: LayerKey }) {
	return <button type="button" className="nu-key" data-key={k.id} aria-label={k.name} aria-pressed={k.on} disabled={k.off}><i /><Icon name={k.icon} /></button>;
}

/** The ones of a layer that are not already over the sheets (Layers.tsx), in the same order in the strip and in the larger view: the one that deletes, at
 *  the other end from joining; then what is only there at times; and next to the strip, where nothing moves them, the rest. */
export function LayerActions({ name, keys, without }: { name: string; keys: LayerKey[]; without: string }) {
	const of = (...ids: string[]) => ids.filter(id => id !== without).flatMap(id => keys.filter(k => k.id === id)).map(k => <LayerKeyButton key={k.id} of={k} />);
	return <><span>{name}</span>{of('delete')}<u />{of('spread', 'adjust', 'up', 'down', 'eye', 'pin')}</>;
}

export function LayerTab({ name, keys, isOpen }: { name: string; keys: LayerKey[]; isOpen: boolean }) {
	return (
		<div className="nu-tab" role="group" aria-label={name} data-open={isOpen || undefined}>
			<svg aria-hidden="true"><path /><path /></svg>
			<LayerActions name={name} keys={keys} without="spread" />
		</div>
	);
}
