import { memo, type Dispatch, type MutableRefObject, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { useTranslation } from '../../../i18n';
import type { Action } from '../../../types/strataActions';
import type { AppState } from '../../../types/strataTypes';
import type { TransformRefState } from '../canvas/renderContext';
import { centerAction, flipAction } from '../canvas/sceneBox';

export type GizmoButtonsProps = {
	overlayRef: RefObject<HTMLDivElement>;
	stateRef: MutableRefObject<AppState>;
	transformRef: MutableRefObject<TransformRefState>;
	dispatch: Dispatch<Action>;
	allLayers: boolean;
};

const hold = (e: SyntheticEvent) => { e.stopPropagation(); e.preventDefault(); };

/** The three buttons under the Move box: flip both ways and centre. The render loop places and shows them (canvas/drawGizmo.ts). */
export const GizmoButtons = memo(({ overlayRef, stateRef, transformRef, dispatch, allLayers }: GizmoButtonsProps) => {
	const { t } = useTranslation();
	const button = (title: string, action: () => Action | null, icon: ReactNode) => (
		<button
			onPointerDown={hold}
			onClick={(e) => {
				e.stopPropagation();
				const a = action();
				if (a) dispatch(a);
			}}
			className="flex items-center justify-center w-7 h-7 rounded-md bg-white/90 border border-slate-200 shadow-sm hover:bg-gray-50 hover:border-gray-300 active:bg-gray-100 transition-colors backdrop-blur-sm"
			title={title}
		>
			<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgb(26, 26, 26)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
				{icon}
			</svg>
		</button>
	);
	const box = () => transformRef.current.layerBB;
	return (
		<div
			ref={overlayRef}
			className="absolute top-0 left-0 flex gap-1 z-10"
			style={{ opacity: 0, pointerEvents: 'none', transition: 'opacity 0.15s ease' }}
		>
			{button(t('viewport.flipHorizontal'), () => flipAction(stateRef.current, box(), 'horizontal'), <>
				<path d="M8 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h3" />
				<path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3" />
				<path d="M12 20v2" />
				<path d="M12 14v2" />
				<path d="M12 8v2" />
				<path d="M12 2v2" />
			</>)}
			{button(t('viewport.flipVertical'), () => flipAction(stateRef.current, box(), 'vertical'), <>
				<path d="M3 8V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3" />
				<path d="M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
				<path d="M20 12h2" />
				<path d="M14 12h2" />
				<path d="M8 12h2" />
				<path d="M2 12h2" />
			</>)}
			{button(t(allLayers ? 'viewport.centerScene' : 'viewport.centerLayer'), () => centerAction(stateRef.current, box()), <>
				<circle cx="12" cy="12" r="3" />
				<path d="M12 2v4" />
				<path d="M12 18v4" />
				<path d="M2 12h4" />
				<path d="M18 12h4" />
			</>)}
		</div>
	);
});
