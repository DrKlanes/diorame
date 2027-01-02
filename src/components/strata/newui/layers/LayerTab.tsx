// The options of the chosen layer, beside it: they come out of the strip when it is pressed again. Where they stand is written by
// makeLayers.ts; when they open and close, in useLayerTab.ts; what each one does, in useLayerKeys.tsx.
import { MAX_LAYERS } from '../../../../constants/layers';
import { useTranslation } from '../../../../i18n';
import { Icon } from '../glyphs';
import type { LayerKey } from './useLayerKeys';

export function LayerKeyButton({ of: k }: { of: LayerKey }) {
	return <button type="button" className="nu-key" data-key={k.id} aria-label={k.name} aria-pressed={k.on} disabled={k.off}><i /><Icon name={k.icon} /></button>;
}

/** In the same order beside the strip and in the larger view: first what is only there at times; and next to the strip, where nothing moves them,
 *  the rest. `making`: also the ones over the sheets (Layers.tsx), farthest from the eye, the one that deletes at the very end. The larger view
 *  has those in sight. The one that leaves this layer alone on the canvas is only here, beside the eye. */
export function LayerActions({ name, keys, making }: { name: string; keys: LayerKey[]; making?: boolean }) {
	const { t } = useTranslation();
	const of = (...ids: string[]) => ids.flatMap(id => keys.filter(k => k.id === id)).map(k => <LayerKeyButton key={k.id} of={k} />);
	return <><span data-most={t('layers.row.name', { n: MAX_LAYERS })}>{name}</span>{making ? of('delete', 'merge', 'duplicate') : null}<u />{of(...making ? [] : ['spread'], 'adjust', 'up', 'down', 'pin', ...making ? ['solo'] : [])}</>;
}

export function LayerTab({ name, keys, isOpen }: { name: string; keys: LayerKey[]; isOpen: boolean }) {
	// Held down, Enter deletes one layer and not all of them.
	const keyDown = (e: React.KeyboardEvent) => { if (e.repeat && (e.target as Element).matches('[data-key=delete]')) e.preventDefault(); };
	return (
		<div className="nu-tab" role="group" aria-label={name} data-open={isOpen || undefined} onKeyDown={keyDown}>
			<svg aria-hidden="true"><path /><path /></svg>
			<LayerActions name={name} keys={keys} making />
		</div>
	);
}
