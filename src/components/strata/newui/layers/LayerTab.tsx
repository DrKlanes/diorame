// The options of the chosen layer, beside it: they come out of the strip when it is pressed again. Where they stand is written by
// makeLayers.ts; when they open and close, in useLayerTab.ts; what each one does, in useLayerKeys.tsx.
import { Icon } from '../glyphs';
import type { LayerKey } from './useLayerKeys';

export function LayerKeyButton({ of: k }: { of: LayerKey }) {
	return <button type="button" className="nu-key" data-key={k.id} aria-label={k.name} aria-pressed={k.on} disabled={k.off}><i /><Icon name={k.icon} size={20} /></button>;
}

export function LayerTab({ name, keys, isOpen }: { name: string; keys: LayerKey[]; isOpen: boolean }) {
	const [remove, rest] = [keys.filter(k => k.id === 'delete'), keys.filter(k => k.id !== 'delete' && k.id !== 'spread')];
	return (
		<div className="nu-tab" role="group" aria-label={name} data-open={isOpen || undefined}>
			<svg aria-hidden="true"><path /><path /></svg>
			<span>{name}</span>
			{[...rest, ...remove].map(k => <LayerKeyButton key={k.id} of={k} />)}
		</div>
	);
}
