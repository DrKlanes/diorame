// The three buttons of the Move box: flip both ways and centre. The render loop places and shows them (canvas/drawGizmo.ts, drawn.ts).
// In the place of viewport/GizmoButtons.tsx, and with its actions.
import { memo } from 'react';
import { useTranslation } from '../../../i18n';
import type { Action } from '../../../types/strataActions';
import { centerAction, flipAction } from '../canvas/sceneBox';
import type { GizmoButtonsProps } from '../viewport/GizmoButtons';
import { usePiece, type Key } from './bar/usePiece';
import { Icon, type GlyphName } from './glyphs';

const KEYS: [string, GlyphName][] = [['flipH', 'flipH'], ['flipV', 'flipV'], ['middle', 'toCentre']];

export const MoveKeys = memo(function MoveKeys({ overlayRef, stateRef, transformRef, dispatch, allLayers }: GizmoButtonsProps) {
	const { t } = useTranslation();
	const key = (name: string, action: () => Action | null): Key => ({ tip: { text: t(name) }, act: () => { const a = action(); if (a) dispatch(a); } });
	const box = () => transformRef.current.layerBB;
	const keys: Record<string, Key> = {
		flipH: key('viewport.flipHorizontal', () => flipAction(stateRef.current, box(), 'horizontal')),
		flipV: key('viewport.flipVertical', () => flipAction(stateRef.current, box(), 'vertical')),
		middle: key(allLayers ? 'viewport.centerScene' : 'viewport.centerLayer', () => centerAction(stateRef.current, box())),
	};
	usePiece(overlayRef, 'below', keys);
	return (
		<div ref={overlayRef} className="nu nu-piece nu-mover" style={{ opacity: 0, pointerEvents: 'none' }}>
			<div className="nu-plate" />
			<div className="nu-keys-row" data-part>
				{KEYS.map(([id, icon]) => <button key={id} type="button" className="nu-key" data-key={id} aria-label={keys[id].tip.text}><Icon name={icon} /></button>)}
			</div>
		</div>
	);
});
