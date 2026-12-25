import React from 'react';
import { useStrata } from '../StrataContext';
import { DiPill } from '../../../design-system';
import { T, dk } from '../../../design-system/tokens';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { LayerGlow } from './LayerGlow';

interface LayerDotsRailProps { inline?: boolean; }

export function LayerDotsRail({ inline = false }: LayerDotsRailProps) {
	const { state, dispatch } = useStrata();
	const { dark } = useTheme();
	const { t } = useTranslation();

	if (!inline) {
		if (state.mode !== 'drawing') return null;
		if (state.isUIHidden) return null;
	}

	const { totalLayers, currentLayerIndex, hiddenLayers, locked3DLayers } = state;
	const layers = Array.from({ length: totalLayers }, (_, i) => i).reverse();

	const pill = (
		<DiPill
			dark={dark}
			padding="6px 0"
			gap={0}
			style={{ flexDirection: 'column', width: 24, height: 'auto' } as React.CSSProperties}
		>
			{layers.map(i => {
				const isActive = i === currentLayerIndex;
				const isHidden = hiddenLayers.includes(i);
				const isLocked = locked3DLayers.includes(i);
				// «Todas las capas» of Move: the whole strip is what is being moved.
				const dotBgColor = isActive || (state.moveAllLayers && state.tool === 'move')
					? T.purple
					: dk(dark, T.border, T.borderDark) as string;

				return (
					<button
						key={i}
						onClick={() => dispatch({ type: 'SET_CURRENT_LAYER', payload: i })}
						// Immediate action — no focus retention. See DiActionButton.
						onMouseDown={(e) => e.preventDefault()}
						aria-label={t('layers.row.goTo', { n: i + 1 })}
						title={t('layers.row.name', { n: i + 1 })}
						style={{
							background: 'none',
							border: 'none',
							cursor: 'pointer',
							padding: 4,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							flexShrink: 0,
						}}
					>
						<div style={{
							position: 'relative',
							width: 8,
							height: 8,
							borderRadius: '50%',
							backgroundColor: dotBgColor,
							opacity: isHidden ? 0.4 : 1,
							boxShadow: isLocked && dotBgColor !== T.purple ? `inset 0 0 0 1px ${T.purple}` : 'none',
							flexShrink: 0,
						}}>
							<LayerGlow layer={i} radius="50%" width={4} />
						</div>
					</button>
				);
			})}
		</DiPill>
	);

	if (inline) return pill;
	return (
		<div style={{
			position: 'fixed',
			right: 8,
			top: '50%',
			transform: 'translateY(-50%)',
			zIndex: 50,
		}}>
			{pill}
		</div>
	);
}
